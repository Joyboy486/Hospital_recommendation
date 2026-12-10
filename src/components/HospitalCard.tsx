import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Phone, Star } from 'lucide-react';
import type { HospitalRecord } from '../types/healthcare';

interface HospitalCardProps {
  hospital: HospitalRecord;
}

export function HospitalCard({ hospital }: HospitalCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article
      data-testid="hospital-card"
      className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between transition-colors hover:border-sky-300"
    >
      <div>
        {hospital.imageUrl && !imgFailed ? (
          <div className="h-40 w-full overflow-hidden bg-slate-100">
            <img
              src={hospital.imageUrl}
              alt={`${hospital.name} exterior`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="px-6 pt-5 pb-3 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
              <Building2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span>{hospital.recommendationLabel}</span>
            </div>
            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              {hospital.sourceProvider}
            </span>
          </div>
        )}

        <div className="p-6 space-y-4">
          {hospital.imageUrl && !imgFailed && (
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-teal-800">
              <span>{hospital.recommendationLabel}</span>
              <span className="text-slate-500">{hospital.sourceProvider}</span>
            </div>
          )}

          <div>
            <h3 className="text-lg font-bold text-slate-900 leading-snug">
              {hospital.name}
            </h3>

            {/* Unboxed metadata row with clean separators */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <span className="font-medium text-sky-800">
                {hospital.matchedSpecialty || hospital.primarySpecialty}
              </span>
              {hospital.distanceKm !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-800 font-medium">
                    {hospital.distanceKm.toFixed(1)} km away
                  </span>
                </>
              )}
              {hospital.rating !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-800 font-medium">
                    <Star
                      className="w-3.5 h-3.5 text-amber-500 fill-amber-500"
                      aria-hidden="true"
                    />
                    {hospital.rating.toFixed(1)}
                    {hospital.reviewCount ? ` (${hospital.reviewCount})` : ''}
                  </span>
                </>
              )}
              {hospital.emergencyServices === 'available' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-700 font-medium">Emergency Services Listed</span>
                </>
              )}
            </div>
          </div>

          {/* Why recommended */}
          <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
            <span className="font-semibold text-slate-800">Why recommended: </span>
            {hospital.recommendationReason}
          </p>

          {/* Address & contact */}
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500">Address</dt>
              <dd className="text-slate-800 leading-snug mt-0.5">{hospital.address}</dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Contact Number</dt>
              <dd className="text-slate-800 mt-0.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="font-mono text-xs sm:text-sm">
                  {hospital.phone ?? 'Not listed in public directory'}
                </span>
              </dd>
            </div>

            {hospital.departments.length > 0 && (
              <div>
                <dt className="text-xs font-medium text-slate-500">Available Departments</dt>
                <dd className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                  {hospital.departments.join(' · ')}
                </dd>
              </div>
            )}

            {hospital.facilities.length > 0 && (
              <div>
                <dt className="text-xs font-medium text-slate-500">Facilities</dt>
                <dd className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                  {hospital.facilities.join(' · ')}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      <div className="px-6 pb-6 pt-2">
        <Link
          to={`/hospitals/${encodeURIComponent(hospital.id)}`}
          state={{ hospital }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          <span>View Details</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
