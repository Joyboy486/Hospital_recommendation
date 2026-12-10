import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, ShieldCheck, Trash2, User } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { useSearch } from '../context/SearchContext';
import { apiClient } from '../services/api';
import type { SearchHistoryEntry } from '../types/healthcare';

export function ProfilePage() {
  const { user, token, updateUserProfile } = useAuth();
  const { selectedLocation, setSelectedLocation } = useSearch();

  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [savingPref, setSavingPref] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoadingHistory(true);
    apiClient
      .getSearchHistory(token)
      .then((res) => {
        if (!cancelled) setHistory(res.history);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleToggleHistory = async () => {
    if (!token || !user) return;
    setSavingPref(true);
    setStatusMessage('');
    try {
      const res = await apiClient.updatePrivacyPreferences(!user.saveSearchHistory, token);
      updateUserProfile(res.user);
      setStatusMessage(
        res.user.saveSearchHistory
          ? 'Search history saving enabled (stores area label and specialty only — never exact GPS coordinates).'
          : 'Search history saving paused. Future hospital searches will not be recorded.',
      );
    } catch {
      setStatusMessage('Unable to update privacy preference right now.');
    } finally {
      setSavingPref(false);
    }
  };

  const handleClearHistory = async () => {
    if (!token) return;
    setClearingHistory(true);
    setStatusMessage('');
    try {
      await apiClient.clearSearchHistory(token);
      setHistory([]);
      setStatusMessage('Your saved search history has been cleared.');
    } catch {
      setStatusMessage('Unable to clear search history right now.');
    } finally {
      setClearingHistory(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="space-y-1">
          <p className="text-sm font-medium text-teal-700">Account & Privacy</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">User Profile</h1>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
          >
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Account Info */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <User className="w-5 h-5 text-sky-700" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900">Account Details</h2>
            </div>

            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Full Name</dt>
                <dd className="text-slate-900 font-semibold mt-0.5">{user?.fullName}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Email Address</dt>
                <dd className="text-slate-900 font-mono text-xs sm:text-sm mt-0.5">
                  {user?.email}
                </dd>
              </div>
            </dl>
          </section>

          {/* Active Location & Privacy Controls */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-teal-700" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900">Location & Privacy Controls</h2>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className="text-xs font-medium text-slate-500">Active Session Location</p>
                {selectedLocation ? (
                  <div className="mt-1 flex items-start justify-between gap-3">
                    <p className="text-slate-900 flex items-start gap-1.5">
                      <MapPin className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{selectedLocation.displayLabel}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedLocation(null)}
                      className="text-xs font-medium text-slate-600 hover:text-red-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-slate-600">
                    No location selected yet.{' '}
                    <Link to="/#find-hospitals" className="text-sky-700 hover:underline">
                      Choose a location
                    </Link>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium text-slate-900">Save search history</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Only stores high-level area name and specialty. Exact coordinates are never saved.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(user?.saveSearchHistory)}
                  disabled={savingPref}
                  onClick={() => void handleToggleHistory()}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    user?.saveSearchHistory
                      ? 'bg-teal-700 text-white hover:bg-teal-800'
                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  }`}
                >
                  {user?.saveSearchHistory ? 'Enabled' : 'Paused'}
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Search History List */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-sky-700" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900">Recent Hospital Searches</h2>
            </div>

            {history.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearHistory()}
                disabled={clearingHistory}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{clearingHistory ? 'Clearing...' : 'Clear History'}</span>
              </button>
            )}
          </div>

          {loadingHistory ? (
            <p className="text-sm text-slate-500">Loading search history...</p>
          ) : history.length === 0 ? (
            <p className="text-sm text-slate-600">
              No saved hospital searches yet. Run a search from the{' '}
              <Link to="/#find-hospitals" className="text-sky-700 font-medium hover:underline">
                Find Hospitals
              </Link>{' '}
              workspace.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.medicalSpecialty} · {item.hospitalDepartment}
                    </p>
                    <p className="text-xs text-slate-600">{item.concernSummary}</p>
                    <p className="text-xs text-slate-500">
                      {item.locationLabel} · Within {item.radiusKm} km · {item.resultCount}{' '}
                      {item.resultCount === 1 ? 'hospital' : 'hospitals'} found
                    </p>
                  </div>
                  <time className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
                    {new Date(item.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
