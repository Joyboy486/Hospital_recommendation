import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50/60 mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-sm font-bold text-slate-900">
            CareRoute — AI Hospital Recommendation System
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            AI specialty guidance is provided for care navigation only and is not a confirmed medical diagnosis. In a medical emergency, contact local emergency services immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
          <Link to="/" className="hover:text-slate-900 transition-colors">
            Home
          </Link>
          <Link to="/about" className="hover:text-slate-900 transition-colors">
            About Us
          </Link>
          <Link to="/profile" className="hover:text-slate-900 transition-colors">
            User Profile
          </Link>
        </div>
      </div>
    </footer>
  );
}
