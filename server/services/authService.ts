import crypto from 'node:crypto';
import { isDatabaseConnected } from '../config/database';
import { UserModel } from '../models/User';
import { SearchHistoryModel } from '../models/SearchHistory';
import type { SearchHistoryEntry, UserProfile } from '../../src/types/healthcare';

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  saveSearchHistory: boolean;
  createdAt: string;
}

// Ephemeral in-memory fallback secret when SESSION_SECRET is not set.
const TOKEN_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const revokedTokens = new Set<string>();

// In-memory prototype fallback store used only when MONGODB_URI is not configured
const memoryUsersByEmail = new Map<string, StoredUser>();
const memoryUsersById = new Map<string, StoredUser>();
const memoryHistoryByUserId = new Map<string, SearchHistoryEntry[]>();

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

// Seed a single documented prototype account for quick UI testing when running without MongoDB.
function ensurePrototypeDemoAccount(): void {
  const demoEmail = 'demo@careroute.health';
  if (!memoryUsersByEmail.has(demoEmail)) {
    const { hash, salt } = hashPassword('CareRoute2026');
    const demoUser: StoredUser = {
      id: 'usr_demo_prototype',
      fullName: 'Dr. Maya Patel (Demo Patient)',
      email: demoEmail,
      passwordHash: hash,
      passwordSalt: salt,
      saveSearchHistory: true,
      createdAt: new Date().toISOString(),
    };
    memoryUsersByEmail.set(demoEmail, demoUser);
    memoryUsersById.set(demoUser.id, demoUser);
  }
}

ensurePrototypeDemoAccount();

function toPublicProfile(user: StoredUser): UserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    saveSearchHistory: user.saveSearchHistory,
    createdAt: user.createdAt,
  };
}

export function createSessionToken(user: UserProfile): string {
  const payload = {
    sub: user.id,
    email: user.email,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function revokeSessionToken(token: string): void {
  if (token) {
    revokedTokens.add(token);
  }
}

export async function verifySessionToken(token: string): Promise<UserProfile | null> {
  if (!token || revokedTokens.has(token)) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!payload.sub || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return await findUserById(payload.sub);
  } catch {
    return null;
  }
}

export async function findUserById(userId: string): Promise<UserProfile | null> {
  if (typeof userId !== 'string' || !userId.trim()) return null;

  if (isDatabaseConnected()) {
    const doc = await UserModel.findById(userId).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      fullName: doc.fullName,
      email: doc.email,
      saveSearchHistory: Boolean(doc.saveSearchHistory),
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }

  const found = memoryUsersById.get(userId);
  return found ? toPublicProfile(found) : null;
}

export async function registerUser(
  fullName: string,
  email: string,
  password: string,
): Promise<{ user: UserProfile; token: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim();
  const { hash, salt } = hashPassword(password);

  if (isDatabaseConnected()) {
    const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new Error('An account with this email address already exists.');
    }

    const created = await UserModel.create({
      fullName: cleanName,
      email: normalizedEmail,
      passwordHash: hash,
      passwordSalt: salt,
      saveSearchHistory: true,
    });

    const profile: UserProfile = {
      id: String(created._id),
      fullName: created.fullName,
      email: created.email,
      saveSearchHistory: Boolean(created.saveSearchHistory),
      createdAt: created.createdAt.toISOString(),
    };
    return { user: profile, token: createSessionToken(profile) };
  }

  if (memoryUsersByEmail.has(normalizedEmail)) {
    throw new Error('An account with this email address already exists.');
  }

  const newUser: StoredUser = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    fullName: cleanName,
    email: normalizedEmail,
    passwordHash: hash,
    passwordSalt: salt,
    saveSearchHistory: true,
    createdAt: new Date().toISOString(),
  };

  memoryUsersByEmail.set(normalizedEmail, newUser);
  memoryUsersById.set(newUser.id, newUser);

  const profile = toPublicProfile(newUser);
  return { user: profile, token: createSessionToken(profile) };
}

export async function authenticateUser(
  email: string,
  password: string,
): Promise<{ user: UserProfile; token: string } | null> {
  const normalizedEmail = email.trim().toLowerCase();

  if (isDatabaseConnected()) {
    const doc = await UserModel.findOne({ email: normalizedEmail }).lean();
    if (!doc) return null;
    const valid = verifyPassword(password, doc.passwordHash, doc.passwordSalt);
    if (!valid) return null;

    const profile: UserProfile = {
      id: String(doc._id),
      fullName: doc.fullName,
      email: doc.email,
      saveSearchHistory: Boolean(doc.saveSearchHistory),
      createdAt: new Date(doc.createdAt).toISOString(),
    };
    return { user: profile, token: createSessionToken(profile) };
  }

  const found = memoryUsersByEmail.get(normalizedEmail);
  if (!found) return null;
  const valid = verifyPassword(password, found.passwordHash, found.passwordSalt);
  if (!valid) return null;

  const profile = toPublicProfile(found);
  return { user: profile, token: createSessionToken(profile) };
}

export async function updateHistoryPreference(
  userId: string,
  saveSearchHistory: boolean,
): Promise<UserProfile | null> {
  if (isDatabaseConnected()) {
    const updated = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { saveSearchHistory: Boolean(saveSearchHistory) } },
      { new: true },
    ).lean();
    if (!updated) return null;
    return {
      id: String(updated._id),
      fullName: updated.fullName,
      email: updated.email,
      saveSearchHistory: Boolean(updated.saveSearchHistory),
      createdAt: new Date(updated.createdAt).toISOString(),
    };
  }

  const found = memoryUsersById.get(userId);
  if (!found) return null;
  found.saveSearchHistory = Boolean(saveSearchHistory);
  return toPublicProfile(found);
}

export async function recordSearchHistory(
  userId: string,
  entry: Omit<SearchHistoryEntry, 'id' | 'createdAt'>,
): Promise<void> {
  const user = await findUserById(userId);
  if (!user || !user.saveSearchHistory) return;

  if (isDatabaseConnected()) {
    await SearchHistoryModel.create({
      userId,
      concernSummary: entry.concernSummary.slice(0, 300),
      medicalSpecialty: entry.medicalSpecialty.slice(0, 120),
      hospitalDepartment: entry.hospitalDepartment.slice(0, 120),
      locationLabel: entry.locationLabel.slice(0, 200),
      radiusKm: entry.radiusKm,
      resultCount: entry.resultCount,
    });
    return;
  }

  const existing = memoryHistoryByUserId.get(userId) ?? [];
  const next: SearchHistoryEntry = {
    id: `hist_${crypto.randomBytes(6).toString('hex')}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  memoryHistoryByUserId.set(userId, [next, ...existing].slice(0, 20));
}

export async function getUserSearchHistory(userId: string): Promise<SearchHistoryEntry[]> {
  if (isDatabaseConnected()) {
    const rows = await SearchHistoryModel.find({ userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return rows.map((row) => ({
      id: String(row._id),
      concernSummary: row.concernSummary,
      medicalSpecialty: row.medicalSpecialty,
      hospitalDepartment: row.hospitalDepartment,
      locationLabel: row.locationLabel,
      radiusKm: row.radiusKm,
      resultCount: row.resultCount,
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  return memoryHistoryByUserId.get(userId) ?? [];
}

export async function clearUserSearchHistory(userId: string): Promise<void> {
  if (isDatabaseConnected()) {
    await SearchHistoryModel.deleteMany({ userId });
    return;
  }
  memoryHistoryByUserId.delete(userId);
}
