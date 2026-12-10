import { Link } from 'react-router-dom';
import { Building2, MapPin, ShieldAlert, Stethoscope } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';

export function AboutPage() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 space-y-12">
        <section className="max-w-3xl space-y-4">
          <p className="text-sm font-medium text-teal-700">About CareRoute</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
            Transparent AI specialty routing paired with verified hospital directories.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            AI Hospital Recommendation System helps patients bridge the gap between describing a health concern and identifying the right hospital department near their chosen location — without fabricating hospital listings or making clinical diagnoses.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 p-6 space-y-3">
            <Stethoscope className="w-5 h-5 text-sky-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">01. Specialty Identification with Gemini AI</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your description is analyzed server-side via the Gemini API to identify a concise concern summary, the primary medical specialty, appropriate hospital department, and urgency level. It never issues a medical diagnosis and never invents hospital names.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-6 space-y-3">
            <MapPin className="w-5 h-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">02. User-Controlled Location</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              You choose any country, state, city, area, or PIN code manually or via autocomplete — or use a one-time browser location check with explicit consent. Your location is never assumed or continuously tracked.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-6 space-y-3">
            <Building2 className="w-5 h-5 text-sky-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">03. Verified Hospital Data Sources</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Nearby hospitals are queried live from public geographic hospital registries (OpenStreetMap Overpass/Nominatim by default, or Google Places API when configured locally) and ranked transparently by specialty match, calculated distance, facilities, and verified ratings.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-6 space-y-3">
            <ShieldAlert className="w-5 h-5 text-red-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">04. Emergency-First Safety</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Red-flag emergency symptoms such as severe chest pain, breathing distress, stroke signs, or uncontrolled bleeding trigger an immediate emergency warning right on screen so you never wait for an AI response in a crisis.
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">Ready to find care near you?</h2>
            <p className="text-sm text-slate-600">
              Choose your location and describe your health concern to view recommended nearby hospitals.
            </p>
          </div>
          <Link
            to="/#find-hospitals"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Find Hospitals
          </Link>
        </section>
      </main>

      <Footer />
    </div>
  );
}
