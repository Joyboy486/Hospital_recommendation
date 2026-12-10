import { AlertTriangle, PhoneCall } from 'lucide-react';
import type { EmergencyAssessment } from '../types/healthcare';

interface EmergencyWarningBannerProps {
  assessment: EmergencyAssessment;
}

export function EmergencyWarningBanner({ assessment }: EmergencyWarningBannerProps) {
  if (!assessment.isEmergency) return null;

  return (
    <section
      role="alert"
      aria-live="assertive"
      data-testid="emergency-warning-banner"
      className="rounded-2xl border border-red-300 bg-red-50 p-5 sm:p-6 text-red-950"
    >
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-2.5 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-bold text-red-900">
              Immediate Medical Emergency Warning
            </h3>
            <span className="text-xs font-semibold text-red-800 font-mono">
              Urgent Action Required
            </span>
          </div>

          <p className="text-sm text-red-900 leading-relaxed">{assessment.guidance}</p>

          {assessment.matchedSignals.length > 0 && (
            <div className="text-xs text-red-800 pt-1">
              <span className="font-semibold">Flagged urgent indicators: </span>
              <span>{assessment.matchedSignals.join(' · ')}</span>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-semibold text-red-900">
            <span className="inline-flex items-center gap-1.5">
              <PhoneCall className="w-4 h-4 text-red-700" aria-hidden="true" />
              Emergency Numbers: 112 (International / India) · 108 (Ambulance India) · 911 (US/Canada) · 999 (UK)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
