import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  HealthAnalysisResult,
  HospitalRecord,
  SelectedLocation,
} from '../types/healthcare';

interface SearchContextValue {
  selectedLocation: SelectedLocation | null;
  setSelectedLocation: (loc: SelectedLocation | null) => void;
  healthQuery: string;
  setHealthQuery: (q: string) => void;
  analysis: HealthAnalysisResult | null;
  setAnalysis: (a: HealthAnalysisResult | null) => void;
  hospitals: HospitalRecord[];
  setHospitals: (list: HospitalRecord[]) => void;
  providerUsed: 'OpenStreetMap' | 'Google Places' | null;
  setProviderUsed: (p: 'OpenStreetMap' | 'Google Places' | null) => void;
  radiusKm: number;
  setRadiusKm: (r: number) => void;
  hasSearched: boolean;
  setHasSearched: (v: boolean) => void;
  showSamplePreview: boolean;
  setShowSamplePreview: (v: boolean) => void;
  getCachedHospital: (id: string) => HospitalRecord | undefined;
  resetSearchState: () => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation | null>(null);
  const [healthQuery, setHealthQuery] = useState('');
  const [analysis, setAnalysis] = useState<HealthAnalysisResult | null>(null);
  const [hospitals, setHospitals] = useState<HospitalRecord[]>([]);
  const [providerUsed, setProviderUsed] = useState<'OpenStreetMap' | 'Google Places' | null>(null);
  const [radiusKm, setRadiusKm] = useState(15);
  const [hasSearched, setHasSearched] = useState(false);
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  const getCachedHospital = useCallback(
    (id: string) => hospitals.find((item) => item.id === id),
    [hospitals],
  );

  const resetSearchState = useCallback(() => {
    setHealthQuery('');
    setAnalysis(null);
    setHospitals([]);
    setProviderUsed(null);
    setHasSearched(false);
    setShowSamplePreview(false);
  }, []);

  const value = useMemo<SearchContextValue>(
    () => ({
      selectedLocation,
      setSelectedLocation,
      healthQuery,
      setHealthQuery,
      analysis,
      setAnalysis,
      hospitals,
      setHospitals,
      providerUsed,
      setProviderUsed,
      radiusKm,
      setRadiusKm,
      hasSearched,
      setHasSearched,
      showSamplePreview,
      setShowSamplePreview,
      getCachedHospital,
      resetSearchState,
    }),
    [
      selectedLocation,
      healthQuery,
      analysis,
      hospitals,
      providerUsed,
      radiusKm,
      hasSearched,
      showSamplePreview,
      getCachedHospital,
      resetSearchState,
    ],
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) {
    throw new Error('useSearch must be used inside a SearchProvider');
  }
  return ctx;
}
