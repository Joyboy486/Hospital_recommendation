import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarClock,
  ExternalLink,
  Phone,
  ShieldCheck,
  Star,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { useSearch } from '../context/SearchContext';
import { apiClient, ApiError } from '../services/api';
import { getSampleDemonstrationHospitals } from '../data/sampleHospitals';
import { isSafeHttpUrl } from '../utils/triage';
import type { HospitalRecord } from '../types/healthcare';

export function HospitalDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { selectedLocation, analysis, getCachedHospital } = useSearch();

  const stateHospital = (location.state as { hospital?: HospitalRecord } | null)?.hospital;

  const [hospital, setHospital] = useState<HospitalRecord | null>(() => {
    if (stateHospital) return stateHospital;
    if (id) {
      const cached = getCachedHospital(id);
      if (cached) return cached;
      if (id.startsWith('sample-demo-')) {
        return (
          getSampleDemonstrationHospitals(
            analysis?.medicalSpecialty ?? 'Orthopedics',
            selectedLocation?.displayLabel ?? 'Your Selected Location',
          ).find((h) => h.id === id) ?? null
        );
      }
    }
    return null;
  });

  const [loading, setLoading] = useState(!hospital);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [id]);

  useEffect(() => {
    if (hospital || !id || !token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    apiClient
      .getHospitalDetails(id, token)
      .then((res) => {
        if (!cancelled) {
          setHospital(res.hospital);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load hospital details. Please return to the hospital search.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hospital, id, token]);

  const emergencyLabel = hospital
    ? {
        available: 'Emergency services listed as available',
        limited: 'No 24/7 emergency department listed in public registry',
        unverified: 'Emergency availability not listed in public registry — call hospital to confirm',
      }[hospital.emergencyServices]
    : '';

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/#find-hospitals')}
            className="inline-flex items-center gap-2 text-sm font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Recommended Hospitals</span>
          </button>

          <Link
            to="/#find-hospitals"
            className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Search Another Hospital
          </Link>
        </div>

        {loading && (
          <div className="rounded-2xl border border-slate-200 p-8 space-y-4 animate-pulse">
            <div className="h-7 w-1/2 bg-slate-200 rounded" />
            <div className="h-4 w-3/4 bg-slate-100 rounded" />
            <div className="h-28 w-full bg-slate-100 rounded-xl" />
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-6 space-y-3 text-red-900"
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-5 h-5 text-red-600" aria-hidden="true" />
              <span>Hospital Details Unavailable</span>
            </div>
            <p className="text-sm">{error}</p>
            <Link
              to="/#find-hospitals"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-700 text-white text-sm font-semibold hover:bg-sky-800"
            >
              Search Another Hospital
            </Link>
          </div>
        )}

        {!loading && hospital && (
          <article className="space-y-8">
            {hospital.isDemoSample && (
              <div
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950"
              >
                <strong>UI Demonstration Record:</strong> This page is previewing sample layout data. Run a live search from the homepage to view real verified hospital records.
              </div>
            )}

            {/* Header Block (No Map — clean architectural banner or typographic header) */}
            <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              {hospital.imageUrl && !imgFailed && (
                <div className="h-56 sm:h-64 w-full bg-slate-100 overflow-hidden">
                  <img
                    src={hospital.imageUrl}
                    alt={`${hospital.name} exterior`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-teal-800">
                  <span>{hospital.recommendationLabel}</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-500">Data Source: {hospital.sourceProvider}</span>
                  {hospital.operator && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-600">Operated by {hospital.operator}</span>
                    </>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  {hospital.name}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-700">
                  <span className="font-semibold text-sky-800">
                    {hospital.matchedSpecialty || hospital.primarySpecialty}
                  </span>

                  {hospital.distanceKm !== null && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-slate-900 font-medium">
                        {hospital.distanceKm.toFixed(1)} km from{' '}
                        {selectedLocation?.displayLabel ?? 'selected location'}
                      </span>
                    </>
                  )}

                  {hospital.rating !== null && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums font-medium text-slate-900">
                        <Star
                          className="w-4 h-4 text-amber-500 fill-amber-500"
                          aria-hidden="true"
                        />
                        {hospital.rating.toFixed(1)} / 5
                        {hospital.reviewCount ? ` (${hospital.reviewCount} reviews)` : ''}
                      </span>
                    </>
                  )}
                </div>

                {hospital.recommendationReason && (
                  <p className="text-sm text-slate-700 bg-sky-50/60 border border-sky-100 rounded-xl px-4 py-3 leading-relaxed">
                    <span className="font-semibold text-slate-900">Recommendation match: </span>
                    {hospital.recommendationReason}
                  </p>
                )}
              </div>
            </section>

            {/* Primary Details Grid (Strict plain-text address, zero map) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Complete Address & Contact */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-sky-700" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-slate-900">Address & Contact</h2>
                </div>

                <dl className="space-y-4 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Complete Address</dt>
                    <dd
                      data-testid="hospital-full-address"
                      className="mt-1 text-slate-900 leading-relaxed"
                    >
                      {hospital.address}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Contact Number</dt>
                    <dd className="mt-1 flex items-center gap-2 text-slate-900 font-mono">
                      <Phone className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>{hospital.phone ?? 'Not listed in public directory'}</span>
                    </dd>
                  </div>

                  {hospital.distanceKm !== null && (
                    <div>
                      <dt className="text-xs font-semibold text-slate-500">
                        Distance from Selected Location
                      </dt>
                      <dd className="mt-1 text-slate-900 font-mono tabular-nums">
                        {hospital.distanceKm.toFixed(1)} km
                        {selectedLocation?.displayLabel
                          ? ` (${selectedLocation.displayLabel})`
                          : ''}
                      </dd>
                    </div>
                  )}

                  {isSafeHttpUrl(hospital.website) && (
                    <div>
                      <dt className="text-xs font-semibold text-slate-500">Official Website</dt>
                      <dd className="mt-1">
                        <a
                          href={hospital.website!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sky-700 hover:text-sky-900 hover:underline break-all"
                        >
                          <span>{hospital.website}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              {/* Emergency Services & Appointments */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex items-center gap-2.5">
                  <CalendarClock className="w-5 h-5 text-teal-700" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Appointments & Emergency Services
                  </h2>
                </div>

                <dl className="space-y-4 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Emergency Services</dt>
                    <dd className="mt-1 flex items-start gap-2 text-slate-900">
                      <ShieldCheck
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          hospital.emergencyServices === 'available'
                            ? 'text-teal-700'
                            : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{emergencyLabel}</span>
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-semibold text-slate-500">
                      Opening Hours / Availability
                    </dt>
                    <dd className="mt-1 text-slate-900">
                      {hospital.openingHours ?? 'Hours not published in public directory'}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-semibold text-slate-500">
                      Appointment Information
                    </dt>
                    <dd className="mt-1 text-slate-700 leading-relaxed">
                      {hospital.appointmentInfo}
                    </dd>
                  </div>

                  {hospital.beds !== null && (
                    <div>
                      <dt className="text-xs font-semibold text-slate-500">Listed Bed Capacity</dt>
                      <dd className="mt-1 font-mono tabular-nums text-slate-900">
                        {hospital.beds} beds
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              {/* Medical Departments & Facilities */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex items-center gap-2.5">
                  <Stethoscope className="w-5 h-5 text-sky-700" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Medical Departments & Facilities
                  </h2>
                </div>

                <div className="space-y-4 text-sm">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-2">
                      Listed Medical Departments
                    </h3>
                    <ul className="space-y-1.5 text-slate-800">
                      {hospital.departments.map((dept) => (
                        <li key={dept} className="flex items-center gap-2">
                          <span className="text-teal-600" aria-hidden="true">
                            ·
                          </span>
                          <span>{dept}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-slate-500 mb-2">
                      Hospital Facilities
                    </h3>
                    <ul className="space-y-1.5 text-slate-800">
                      {hospital.facilities.map((facility) => (
                        <li key={facility} className="flex items-center gap-2">
                          <span className="text-sky-600" aria-hidden="true">
                            ·
                          </span>
                          <span>{facility}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>

              {/* Verified Doctors & Specialties */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex items-center gap-2.5">
                  <UserRound className="w-5 h-5 text-teal-700" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Doctors & Specialist Roster
                  </h2>
                </div>

                {hospital.doctors.length > 0 ? (
                  <ul className="divide-y divide-slate-100">
                    {hospital.doctors.map((doc) => (
                      <li key={`${doc.name}-${doc.specialty}`} className="py-3 first:pt-0 last:pb-0">
                        <p className="text-sm font-semibold text-slate-900">{doc.name}</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {doc.specialty}
                          {doc.qualification ? ` · ${doc.qualification}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="space-y-2 text-sm text-slate-600 leading-relaxed">
                    <p>
                      Individual doctor names and live outpatient schedules are not published by{' '}
                      <span className="font-medium text-slate-800">{hospital.sourceProvider}</span>.
                    </p>
                    <p className="text-xs text-slate-500">
                      To protect accuracy, CareRoute never generates or fabricates doctor names. Please contact the hospital directly to confirm on-duty specialists in{' '}
                      <span className="font-medium text-slate-700">
                        {hospital.matchedSpecialty || hospital.primarySpecialty}
                      </span>
                      .
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* Bottom Action Bar */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                Always confirm department availability and emergency intake directly with the hospital before travelling.
              </p>
              <Link
                to="/#find-hospitals"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>Search Another Hospital</span>
              </Link>
            </div>
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
}
