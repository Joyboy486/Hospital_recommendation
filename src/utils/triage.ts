import type {
  EmergencyAssessment,
  HospitalRecord,
  SelectedLocation,
} from '../types/healthcare';

interface EmergencyPattern {
  label: string;
  regex: RegExp;
}

const EMERGENCY_PATTERNS: EmergencyPattern[] = [
  {
    label: 'Severe chest pain or heart attack symptoms',
    regex:
      /\b(severe\s+chest\s+pain|crushing\s+chest|chest\s+tightness|chest\s+pressure|heart\s+attack|pain\s+radiating\s+to\s+(left\s+)?arm|cardiac\s+arrest)\b/i,
  },
  {
    label: 'Difficulty breathing or severe shortness of breath',
    regex:
      /\b(difficulty\s+breathing|can'?t\s+breathe|cannot\s+breathe|unable\s+to\s+breathe|severe\s+shortness\s+of\s+breath|gasping\s+for\s+air|choking|blue\s+lips|turning\s+blue)\b/i,
  },
  {
    label: 'Possible signs of stroke',
    regex:
      /\b(stroke|face\s+droop(ing)?|facial\s+droop|slurred\s+speech|sudden\s+numbness|sudden\s+weakness\s+on\s+one\s+side|paralysis|sudden\s+confusion|sudden\s+loss\s+of\s+vision)\b/i,
  },
  {
    label: 'Severe or uncontrolled bleeding',
    regex:
      /\b(severe\s+bleeding|uncontrolled\s+bleeding|heavy\s+bleeding|coughing\s+up\s+blood|vomiting\s+blood|hemorrhage|haemorrhage|bleeding\s+won'?t\s+stop)\b/i,
  },
  {
    label: 'Loss of consciousness, seizure, or severe allergic reaction',
    regex:
      /\b(unconscious|passed\s+out|unresponsive|seizure|convulsion|anaphylaxis|throat\s+swelling|swollen\s+tongue|severe\s+allergic\s+reaction|poisoning|overdose|major\s+head\s+injury)\b/i,
  },
];

export function detectEmergencySymptoms(input: string): EmergencyAssessment {
  const cleaned = input.trim();
  if (!cleaned) {
    return {
      isEmergency: false,
      matchedSignals: [],
      guidance: '',
    };
  }

  const matchedSignals: string[] = [];
  for (const pattern of EMERGENCY_PATTERNS) {
    if (pattern.regex.test(cleaned)) {
      matchedSignals.push(pattern.label);
    }
  }

  if (matchedSignals.length > 0) {
    return {
      isEmergency: true,
      matchedSignals,
      guidance:
        'Your description mentions symptoms that may indicate a life-threatening medical emergency. Please call your local emergency services immediately (such as 911, 112, 108, or 999) or go to the nearest emergency room right away. Do not wait for automated recommendations.',
    };
  }

  return {
    isEmergency: false,
    matchedSignals: [],
    guidance: '',
  };
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const SPECIALTY_KEYWORDS: Record<string, string[]> = {
  cardiology: ['cardio', 'heart', 'cardiac', 'vascular', 'coronary'],
  orthopedics: ['ortho', 'bone', 'joint', 'spine', 'trauma', 'fracture', 'musculoskeletal'],
  dermatology: ['derma', 'skin', 'cosmetology'],
  neurology: ['neuro', 'brain', 'stroke', 'nerve', 'spine'],
  pulmonology: ['pulmo', 'chest', 'respiratory', 'lung', 'asthma'],
  gastroenterology: ['gastro', 'digestive', 'liver', 'hepatology'],
  ophthalmology: ['eye', 'ophthal', 'vision', 'retina'],
  ent: ['ent', 'ear', 'nose', 'throat', 'otolaryngology'],
  pediatrics: ['pediatr', 'paediatr', 'child', 'children', 'neonatal'],
  gynecology: ['gynec', 'gynaec', 'maternity', 'obstetric', 'women'],
  oncology: ['onco', 'cancer', 'tumor'],
  urology: ['urol', 'kidney', 'renal', 'nephro'],
  psychiatry: ['psych', 'mental', 'behavioral'],
  dentistry: ['dental', 'dentist', 'oral'],
  'general medicine': ['general', 'multi', 'multispecial', 'super', 'medical center', 'teaching'],
};

export function getSpecialtyKeywords(specialty: string): string[] {
  const lower = specialty.trim().toLowerCase();
  if (!lower) return [];

  for (const [key, keywords] of Object.entries(SPECIALTY_KEYWORDS)) {
    if (lower.includes(key) || keywords.some((kw) => lower.includes(kw))) {
      return Array.from(new Set([lower, key, ...keywords]));
    }
  }

  return lower
    .split(/[\s/&,-]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 3);
}

export function buildRecommendationReason(
  hospital: Pick<
    HospitalRecord,
    | 'name'
    | 'departments'
    | 'facilities'
    | 'distanceKm'
    | 'emergencyServices'
    | 'rating'
    | 'beds'
  >,
  targetSpecialty: string,
  targetDepartment: string,
  hasDirectSpecialtyMatch: boolean,
  isMultispeciality: boolean,
): string {
  const parts: string[] = [];

  if (hasDirectSpecialtyMatch) {
    parts.push(`Direct ${targetSpecialty} / ${targetDepartment} alignment in hospital registry`);
  } else if (isMultispeciality) {
    parts.push(`Full-service multispeciality facility equipped to handle ${targetSpecialty} care`);
  } else {
    parts.push(`Verified nearby hospital accessible for initial ${targetSpecialty} evaluation`);
  }

  if (hospital.distanceKm !== null) {
    parts.push(`${hospital.distanceKm.toFixed(1)} km from your selected location`);
  }

  if (hospital.emergencyServices === 'available') {
    parts.push('24/7 emergency care listed');
  }

  if (hospital.rating !== null) {
    parts.push(`verified ${hospital.rating.toFixed(1)}/5 rating`);
  }

  return parts.join(' · ');
}

export function scoreAndRankHospitals(
  hospitals: HospitalRecord[],
  targetSpecialty: string,
  targetDepartment: string,
  urgentMode = false,
): HospitalRecord[] {
  const keywords = getSpecialtyKeywords(targetSpecialty);
  const deptKeywords = getSpecialtyKeywords(targetDepartment);
  const allTargetTokens = Array.from(new Set([...keywords, ...deptKeywords]));

  const scored = hospitals.map((hospital) => {
    const searchable = [
      hospital.name,
      hospital.primarySpecialty,
      ...hospital.departments,
      ...hospital.facilities,
    ]
      .join(' ')
      .toLowerCase();

    const hasDirectSpecialtyMatch =
      allTargetTokens.length > 0 &&
      allTargetTokens.some((token) => searchable.includes(token));

    const isMultispeciality =
      /\b(multi[\s-]?special|super[\s-]?special|general hospital|medical center|medical centre|institute of medical|teaching hospital)\b/i.test(
        searchable,
      );

    // 1. Specialty relevance (0 - 45 points)
    let specialtyScore = 10;
    if (hasDirectSpecialtyMatch) {
      specialtyScore = 45;
    } else if (isMultispeciality) {
      specialtyScore = 28;
    }

    // 2. Distance score (0 - 30 points; closer scores higher)
    let distanceScore = 12;
    if (hospital.distanceKm !== null) {
      distanceScore = Math.max(0, 30 - hospital.distanceKm * 0.85);
    }

    // 3. Facilities & completeness score (0 - 15 points)
    let facilityScore = Math.min(8, hospital.facilities.length * 2);
    if (hospital.emergencyServices === 'available') {
      facilityScore += urgentMode ? 12 : 5;
    }
    if (hospital.phone) {
      facilityScore += 2;
    }
    if (hospital.beds && hospital.beds >= 50) {
      facilityScore += 2;
    }

    // 4. Verified rating score (0 - 10 points)
    let ratingScore = 0;
    if (hospital.rating !== null && hospital.rating > 0) {
      ratingScore = Math.min(10, (hospital.rating / 5) * 10);
    }

    const totalScore = Math.round(
      (specialtyScore + distanceScore + facilityScore + ratingScore) * 10,
    ) / 10;

    const recommendationLabel = hasDirectSpecialtyMatch
      ? `Recommended for ${targetSpecialty}`
      : 'Recommended for your selected medical specialty';

    const recommendationReason = buildRecommendationReason(
      hospital,
      targetSpecialty,
      targetDepartment,
      hasDirectSpecialtyMatch,
      isMultispeciality,
    );

    return {
      ...hospital,
      matchedSpecialty: targetSpecialty,
      recommendationLabel,
      recommendationReason,
      relevanceScore: totalScore,
    };
  });

  return scored.sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    const distA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
    const distB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
    if (distA !== distB) {
      return distA - distB;
    }
    return a.name.localeCompare(b.name);
  });
}

export function formatSelectedLocation(loc: Partial<SelectedLocation>): string {
  const parts = [loc.area, loc.city, loc.state, loc.country]
    .map((v) => (v ?? '').trim())
    .filter(Boolean);
  const base = parts.join(', ');
  const pin = (loc.pinCode ?? '').trim();
  if (base && pin) {
    return `${base} - ${pin}`;
  }
  return base || pin || '';
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateSignInInput(email: string, password: string): ValidationResult {
  const errors: Record<string, string> = {};
  if (!email.trim()) {
    errors.email = 'Please enter your email address.';
  } else if (!validateEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Please enter your password.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters long.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateRegistrationInput(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!fullName.trim() || fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name (at least 2 characters).';
  }

  if (!email.trim()) {
    errors.email = 'Please enter your email address.';
  } else if (!validateEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Please create a password.';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = 'Password must include both letters and numbers.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateHealthQuery(
  query: string,
  location: SelectedLocation | null,
): ValidationResult {
  const errors: Record<string, string> = {};
  const cleaned = query.trim();

  if (!cleaned) {
    errors.query = 'Please describe your symptoms, condition, or health concern.';
  } else if (cleaned.length < 5) {
    errors.query = 'Please provide a few more details about your health concern.';
  }

  if (!location || !location.displayLabel.trim()) {
    errors.location = 'Please select your preferred location before searching for nearby hospitals.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
