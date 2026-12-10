import type { NextFunction, Request, Response } from 'express';
import { verifySessionToken } from '../services/authService';
import type { UserProfile } from '../../src/types/healthcare';

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
  authToken?: string;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const user = await verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }

  req.user = user;
  req.authToken = token;
  next();
}
