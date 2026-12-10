export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  saveSearchHistory: boolean;
  createdAt: string;
}

export interface SelectedLocation {
  country: string;
  state: string;
  city: string;
  area: string;
  pinCode: string;
  displayLabel: string;
  latitude: number | null;
  longitude: number | null;
  source: 'manual' | 'autocomplete' | 'geolocation';
}

export interface LocationSuggestion {
  id: string;
  displayLabel: string;
  country: string;
  state: string;
  city: string;
  area: string;
  pinCode: string;
  latitude: number;
  longitude: number;
}

export type UrgencyLevel = 'routine' | 'prompt' | 'urgent' | 'emergency';

export interface EmergencyAssessment {
  isEmergency: boolean;
  matchedSignals: string[];
  guidance: string;
}

export interface HealthAnalysisResult {
  concernSummary: string;
  medicalSpecialty: string;
  hospitalDepartment: string;
  secondarySpecialties: string[];
  urgencyLevel: UrgencyLevel;
  urgencyGuidance: string;
  recommendedFacilities: string[];
  disclaimer: string;
  isEmergency: boolean;
}

export interface VerifiedDoctor {
  name: string;
  specialty: string;
  qualification?: string;
}

export interface HospitalRecord {
  id: string;
  externalId: string;
  sourceProvider: 'OpenStreetMap' | 'Google Places' | 'UI Sample Preview';
  isDemoSample?: boolean;
  name: string;
  imageUrl: string | null;
  primarySpecialty: string;
  matchedSpecialty: string;
  distanceKm: number | null;
  address: string;
  phone: string | null;
  website: string | null;
  departments: string[];
  facilities: string[];
  rating: number | null;
  reviewCount: number | null;
  emergencyServices: 'available' | 'limited' | 'unverified';
  openingHours: string | null;
  appointmentInfo: string;
  doctors: VerifiedDoctor[];
  operator: string | null;
  beds: number | null;
  recommendationLabel: string;
  recommendationReason: string;
  relevanceScore: number;
}

export interface SearchHistoryEntry {
  id: string;
  concernSummary: string;
  medicalSpecialty: string;
  hospitalDepartment: string;
  locationLabel: string;
  radiusKm: number;
  resultCount: number;
  createdAt: string;
}
