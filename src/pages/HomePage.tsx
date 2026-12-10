import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Building2,
  ClipboardCheck,
  Expand,
  Search,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { LocationSelector } from '../components/LocationSelector';
import { EmergencyWarningBanner } from '../components/EmergencyWarningBanner';
import { HospitalCard } from '../components/HospitalCard';
import { useAuth } from '../context/AuthContext';
import { useSearch } from '../context/SearchContext';
import { apiClient, ApiError } from '../services/api';
import { detectEmergencySymptoms, validateHealthQuery } from '../utils/triage';
import { getSampleDemonstrationHospitals } from '../data/sampleHospitals';
import type { SelectedLocation } from '../types/healthcare';

const HERO_IMAGE_PATH = '/src/assets/images/hero_healthcare_care_1796550363066.jpg';
const RADIUS_OPTIONS = [5, 15, 30, 50];

const EXAMPLE_CONCERNS = [
  {
    label: 'Knee pain',
    text: 'Persistent right knee pain and swelling when climbing stairs for the past two weeks.',
  },
  {
    label: 'Skin rash',
    text: 'Itchy red skin rash spreading on both forearms for five days without fever.',
  },
  {
    label: 'Frequent migraines',
    text: 'Recurring throbbing headaches with light sensitivity and mild dizziness over the last month.',
  },
  {
    label: 'Heart palpitations',
    text: 'Mild occasional heart palpitations after caffeine or light exercise, seeking cardiac evaluation.',
  },
];

export function HomePage() {
  const { user, token } = useAuth();
  const {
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
  } = useSearch();

  const routerLocation = useLocation();
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSearchingHospitals, setIsSearchingHospitals] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Instant client-side emergency check — never make the user wait for AI in an emergency
  const instantEmergency = useMemo(
    () => detectEmergencySymptoms(healthQuery),
    [healthQuery],
  );

  useEffect(() => {
    if (routerLocation.hash === '#find-hospitals') {
      const el = document.getElementById('find-hospitals');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [routerLocation.hash]);

  const runHospitalLookup = async (
    loc: SelectedLocation,
    specialty: string,
    department: string,
    concernSummary: string,
    nextRadius: number,
    urgentMode: boolean,
  ) => {
    if (!token) return;
    setIsSearchingHospitals(true);
    setSearchError('');
    try {
      const result = await apiClient.searchHospitals(
        {
          location: loc,
          medicalSpecialty: specialty,
          hospitalDepartment: department,
          concernSummary,
          radiusKm: nextRadius,
          urgentMode,
        },
        token,
      );
      setSelectedLocation(result.resolvedLocation);
      setHospitals(result.hospitals);
      setProviderUsed(result.providerUsed);
      setRadiusKm(result.radiusKm);
      setHasSearched(true);
      setShowSamplePreview(false);
    } catch (error) {
      setHospitals([]);
      setHasSearched(true);
      setSearchError(
        error instanceof ApiError
          ? error.message
          : 'Unable to retrieve nearby hospitals right now. Please try expanding the radius or trying again.',
      );
    } finally {
      setIsSearchingHospitals(false);
    }
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSearchError('');

    const validation = validateHealthQuery(healthQuery, selectedLocation);
    setFormErrors(validation.errors);
    if (!validation.valid || !selectedLocation || !token) {
      return;
    }

    setIsAnalyzing(true);
    setShowSamplePreview(false);
    try {
      const { analysis: nextAnalysis } = await apiClient.analyzeHealth(healthQuery, token);
      setAnalysis(nextAnalysis);
      setIsAnalyzing(false);

      await runHospitalLookup(
        selectedLocation,
        nextAnalysis.medicalSpecialty,
        nextAnalysis.hospitalDepartment,
        nextAnalysis.concernSummary,
        radiusKm,
        nextAnalysis.urgencyLevel === 'urgent' || nextAnalysis.urgencyLevel === 'emergency',
      );
    } catch (error) {
      setIsAnalyzing(false);
      setSearchError(
        error instanceof ApiError
          ? error.message
          : 'Unable to analyze your health concern right now. Please try again.',
      );
    }
  };

  const handleRadiusChange = async (nextRadius: number) => {
    setRadiusKm(nextRadius);
    if (selectedLocation && analysis && !showSamplePreview) {
      await runHospitalLookup(
        selectedLocation,
        analysis.medicalSpecialty,
        analysis.hospitalDepartment,
        analysis.concernSummary,
        nextRadius,
        analysis.urgencyLevel === 'urgent' || analysis.urgencyLevel === 'emergency',
      );
    }
  };

  const handleExpandRadius = () => {
    const nextIdx = RADIUS_OPTIONS.findIndex((r) => r > radiusKm);
    const nextRadius = nextIdx >= 0 ? RADIUS_OPTIONS[nextIdx] : 50;
    void handleRadiusChange(nextRadius);
  };

  const displayedHospitals = showSamplePreview
    ? getSampleDemonstrationHospitals(
        analysis?.medicalSpecialty ?? 'Orthopedics',
        selectedLocation?.displayLabel ?? 'Your Selected Area',
      )
    : hospitals;

  const scrollToIntake = () => {
    const el = document.getElementById('find-hospitals');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const urgencyMeta = analysis
    ? {
        routine: { label: 'Routine Outpatient Care', color: 'text-teal-800' },
        prompt: { label: 'Prompt Consultation (1–3 Days)', color: 'text-sky-800' },
        urgent: { label: 'Same-Day Urgent Evaluation', color: 'text-amber-800' },
        emergency: { label: 'Emergency Care Advised', color: 'text-red-800' },
      }[analysis.urgencyLevel]
    : null;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-100 bg-gradient-to-b from-sky-50/50 via-white to-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <p className="text-sm font-medium text-teal-700">
                Welcome, {user?.fullName ?? 'Patient'} · AI Hospital Recommendation System
              </p>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
                Match your symptoms to the right specialty and nearby hospitals.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Describe what you are experiencing, choose any city or locality you prefer, and receive verified nearby hospital recommendations ranked by specialty alignment, distance, and facilities.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToIntake}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Search Hospitals</span>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="text-xs text-slate-500">
                  Manual or one-time location · No map clutter · Verified directory data
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="Sunlit modern medical center consultation suite and reception atrium"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[260px] bg-gradient-to-br from-sky-100 to-teal-50 flex items-center justify-center p-8 text-sky-900 font-semibold">
                    CareRoute Clinical Care Navigation
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Core Interactive Workspace */}
        <section
          id="find-hospitals"
          className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8"
        >
          {/* Step 1: User Location Selection */}
          <LocationSelector
            selectedLocation={selectedLocation}
            onSelectLocation={(loc) => {
              setSelectedLocation(loc);
              setFormErrors((prev) => ({ ...prev, location: '' }));
            }}
            validationError={formErrors.location}
          />

          {/* Immediate Emergency Warning Banner (never waits for AI) */}
          <EmergencyWarningBanner assessment={instantEmergency} />

          {/* Step 2: Health Problem Input */}
          <section
            aria-labelledby="symptom-input-heading"
            className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
          >
            <form onSubmit={handleSearchSubmit} noValidate className="space-y-4">
              <div>
                <p className="text-xs font-medium text-teal-700 mb-1">
                  Step 2 · Health Problem or Symptoms
                </p>
                <h2
                  id="symptom-input-heading"
                  className="text-lg font-bold text-slate-900 tracking-tight"
                >
                  Describe your health concern
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Enter symptoms, a known medical condition, or the type of care you are seeking. Gemini AI identifies the appropriate medical specialty and hospital department.
                </p>
              </div>

              <div>
                <label htmlFor="health-problem-input" className="sr-only">
                  Describe your symptoms or health concern
                </label>
                <textarea
                  id="health-problem-input"
                  rows={4}
                  value={healthQuery}
                  onChange={(e) => {
                    setHealthQuery(e.target.value);
                    if (formErrors.query) {
                      setFormErrors((prev) => ({ ...prev, query: '' }));
                    }
                  }}
                  placeholder="Describe your symptoms or the disease you are facing..."
                  aria-invalid={Boolean(formErrors.query)}
                  className={`w-full px-4 py-3.5 rounded-xl border text-base text-slate-900 placeholder:text-slate-400 leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600 resize-y ${
                    formErrors.query ? 'border-red-400 bg-red-50/30' : 'border-slate-300'
                  }`}
                />
                {formErrors.query && (
                  <p role="alert" className="mt-1.5 text-xs sm:text-sm text-red-700">
                    {formErrors.query}
                  </p>
                )}
              </div>

              {/* Quick symptom starter buttons (functional controls) */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 mr-1">Common examples:</span>
                {EXAMPLE_CONCERNS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setHealthQuery(item.text);
                      setFormErrors((prev) => ({ ...prev, query: '' }));
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <label htmlFor="search-radius-select" className="font-medium text-slate-700">
                    Search radius:
                  </label>
                  <select
                    id="search-radius-select"
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono text-xs focus:outline-none focus:border-sky-600"
                  >
                    {RADIUS_OPTIONS.map((km) => (
                      <option key={km} value={km}>
                        Within {km} km
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzing || isSearchingHospitals}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-sky-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isAnalyzing
                      ? 'Analyzing with AI...'
                      : isSearchingHospitals
                        ? 'Finding Nearby Hospitals...'
                        : 'Search Hospitals'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Error Banner */}
          {searchError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 flex items-start gap-3 text-sm text-red-900"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Unable to complete hospital lookup</p>
                <p>{searchError}</p>
              </div>
            </div>
          )}

          {/* AI Health Problem Analysis Summary */}
          {analysis && (
            <section
              id="ai-results-anchor"
              aria-labelledby="ai-analysis-heading"
              data-testid="ai-analysis-panel"
              className="scroll-mt-20 rounded-2xl border border-sky-200 bg-sky-50/40 p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-700 text-white flex items-center justify-center shrink-0">
                    <Stethoscope className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-sky-800">
                      AI Specialty Identification (Non-Diagnostic Guidance)
                    </p>
                    <h2
                      id="ai-analysis-heading"
                      className="text-xl font-bold text-slate-900 mt-0.5"
                    >
                      {analysis.medicalSpecialty} · {analysis.hospitalDepartment}
                    </h2>
                  </div>
                </div>

                {urgencyMeta && (
                  <span className={`text-xs font-semibold ${urgencyMeta.color}`}>
                    {urgencyMeta.label}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-sky-100">
                <div className="md:col-span-2 space-y-2">
                  <p className="text-xs font-semibold text-slate-600">Summary of Concern</p>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {analysis.concernSummary}
                  </p>
                  <p className="text-xs text-slate-700 pt-1">
                    <span className="font-semibold">Recommended next step: </span>
                    {analysis.urgencyGuidance}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600">
                    Relevant Facilities to Prioritize
                  </p>
                  <ul className="space-y-1 text-xs text-slate-800">
                    {analysis.recommendedFacilities.map((fac) => (
                      <li key={fac} className="flex items-start gap-1.5">
                        <ClipboardCheck
                          className="w-3.5 h-3.5 text-teal-700 mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{fac}</span>
                      </li>
                    ))}
                  </ul>
                  {analysis.secondarySpecialties.length > 0 && (
                    <p className="text-xs text-slate-600 pt-1">
                      Related specialties: {analysis.secondarySpecialties.join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-600 pt-2 border-t border-sky-100 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{analysis.disclaimer}</span>
              </p>
            </section>
          )}

          {/* Hospital Recommendations Section */}
          <section aria-labelledby="results-heading" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2
                  id="results-heading"
                  className="text-2xl font-bold text-slate-900 tracking-tight"
                >
                  Recommended Nearby Hospitals
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {showSamplePreview
                    ? 'Viewing clearly-labelled UI demonstration cards (not live hospital data).'
                    : hasSearched && selectedLocation
                      ? `Showing ${hospitals.length} verified ${hospitals.length === 1 ? 'hospital' : 'hospitals'} within ${radiusKm} km of ${selectedLocation.displayLabel}${providerUsed ? ` · Source: ${providerUsed}` : ''}.`
                      : 'Select your location and describe your health concern above to retrieve verified nearby hospitals.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasSearched && !showSamplePreview && (
                  <div
                    role="group"
                    aria-label="Search radius filter"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100"
                  >
                    {RADIUS_OPTIONS.map((km) => (
                      <button
                        key={km}
                        type="button"
                        onClick={() => void handleRadiusChange(km)}
                        disabled={isSearchingHospitals}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          radiusKm === km
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {km} km
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowSamplePreview(!showSamplePreview)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showSamplePreview
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {showSamplePreview ? 'Exit Sample UI Preview' : 'Preview Sample UI Layout'}
                </button>
              </div>
            </div>

            {showSamplePreview && (
              <div
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950"
              >
                <strong>UI Demonstration Mode:</strong> The cards below use placeholder sample data strictly to preview the card and details layout. They are never shown as real hospital search results.
              </div>
            )}

            {/* Loading Skeleton */}
            {(isAnalyzing || isSearchingHospitals) && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 p-6 space-y-4 animate-pulse"
                  >
                    <div className="h-4 w-2/3 bg-slate-200 rounded" />
                    <div className="h-5 w-5/6 bg-slate-200 rounded" />
                    <div className="h-14 w-full bg-slate-100 rounded-xl" />
                    <div className="space-y-2">
                      <div className="h-3.5 w-full bg-slate-100 rounded" />
                      <div className="h-3.5 w-3/4 bg-slate-100 rounded" />
                    </div>
                    <div className="h-10 w-full bg-slate-200 rounded-xl" />
                  </div>
                ))}
              </div>
            )}

            {/* Populated Hospital Cards Grid */}
            {!isAnalyzing && !isSearchingHospitals && displayedHospitals.length > 0 && (
              <div
                data-testid="hospital-results-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {displayedHospitals.map((hospital) => (
                  <HospitalCard key={hospital.id} hospital={hospital} />
                ))}
              </div>
            )}

            {/* Empty State when search ran and returned 0 hospitals */}
            {!isAnalyzing &&
              !isSearchingHospitals &&
              !showSamplePreview &&
              hasSearched &&
              hospitals.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-8 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
                    <Building2 className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="max-w-md mx-auto space-y-1.5">
                    <h3 className="text-lg font-bold text-slate-900">
                      No verified hospitals found within {radiusKm} km
                    </h3>
                    <p className="text-sm text-slate-600">
                      We did not find registered hospitals matching that tight search radius around{' '}
                      <span className="font-medium text-slate-800">
                        {selectedLocation?.displayLabel}
                      </span>
                      . Expand the search radius or adjust your selected city/area.
                    </p>
                  </div>
                  {radiusKm < 50 && (
                    <button
                      type="button"
                      onClick={handleExpandRadius}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <Expand className="w-4 h-4" aria-hidden="true" />
                      <span>Expand Search Radius</span>
                    </button>
                  )}
                </div>
              )}

            {/* Initial Empty Prompt before first search */}
            {!isAnalyzing && !isSearchingHospitals && !showSamplePreview && !hasSearched && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/40 p-8 sm:p-10 text-center space-y-2">
                <p className="text-base font-semibold text-slate-900">
                  Ready to recommend hospitals near your chosen location
                </p>
                <p className="text-sm text-slate-600 max-w-lg mx-auto">
                  Select a location in Step 1, describe your symptoms in Step 2, and click{' '}
                  <span className="font-semibold text-slate-800">Search Hospitals</span> to see AI specialty guidance and verified nearby hospitals.
                </p>
              </div>
            )}
          </section>
        </section>
      </main>

      <Footer />
    </div>
  );
}
