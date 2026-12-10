import type {
  HealthAnalysisResult,
  HospitalRecord,
  LocationSuggestion,
  SearchHistoryEntry,
  SelectedLocation,
  UserProfile,
} from '../types/healthcare';

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const res = await fetch(`${API_BASE_URL}${url}`, {
  ...options,
  headers,
});

  const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (!res.ok) {
    throw new ApiError(
      typeof payload.error === 'string'
        ? payload.error
        : `Request failed with status ${res.status}`,
      res.status,
      payload.fieldErrors as Record<string, string> | undefined,
    );
  }

  return payload as T;
}

export const apiClient = {
  register(body: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) {
    return requestJson<{ user: UserProfile; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  login(body: { email: string; password: string }) {
    return requestJson<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  logout(token: string) {
    return requestJson<{ success: boolean }>(
      '/api/auth/logout',
      { method: 'POST' },
      token,
    );
  },

  forgotPassword(email: string) {
    return requestJson<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  analyzeHealth(query: string, token: string) {
    return requestJson<{ analysis: HealthAnalysisResult }>(
      '/api/health/analyze',
      {
        method: 'POST',
        body: JSON.stringify({ query }),
      },
      token,
    );
  },

  autocompleteLocation(query: string, token: string) {
    const params = new URLSearchParams({ q: query });
    return requestJson<{ suggestions: LocationSuggestion[] }>(
      `/api/locations/autocomplete?${params.toString()}`,
      { method: 'GET' },
      token,
    );
  },

  geocodeLocation(location: Partial<SelectedLocation>, token: string) {
    return requestJson<{ location: SelectedLocation }>(
      '/api/locations/geocode',
      {
        method: 'POST',
        body: JSON.stringify(location),
      },
      token,
    );
  },

  reverseGeocode(latitude: number, longitude: number, token: string) {
    return requestJson<{ location: SelectedLocation }>(
      '/api/locations/reverse',
      {
        method: 'POST',
        body: JSON.stringify({ latitude, longitude }),
      },
      token,
    );
  },

  searchHospitals(
    body: {
      location: SelectedLocation;
      medicalSpecialty: string;
      hospitalDepartment: string;
      concernSummary?: string;
      radiusKm: number;
      urgentMode?: boolean;
    },
    token: string,
  ) {
    return requestJson<{
      hospitals: HospitalRecord[];
      providerUsed: 'OpenStreetMap' | 'Google Places';
      resolvedLocation: SelectedLocation;
      radiusKm: number;
    }>(
      '/api/hospitals/search',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      token,
    );
  },

  getHospitalDetails(id: string, token: string) {
    return requestJson<{ hospital: HospitalRecord }>(
      `/api/hospitals/${encodeURIComponent(id)}`,
      { method: 'GET' },
      token,
    );
  },

  getSearchHistory(token: string) {
    return requestJson<{ history: SearchHistoryEntry[] }>(
      '/api/profile/history',
      { method: 'GET' },
      token,
    );
  },

  clearSearchHistory(token: string) {
    return requestJson<{ success: boolean }>(
      '/api/profile/history',
      { method: 'DELETE' },
      token,
    );
  },

  updatePrivacyPreferences(saveSearchHistory: boolean, token: string) {
    return requestJson<{ user: UserProfile }>(
      '/api/profile/preferences',
      {
        method: 'PATCH',
        body: JSON.stringify({ saveSearchHistory }),
      },
      token,
    );
  },
};
