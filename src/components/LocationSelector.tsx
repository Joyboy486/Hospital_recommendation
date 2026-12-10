import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, LocateFixed, MapPin, Search, X } from 'lucide-react';
import type { LocationSuggestion, SelectedLocation } from '../types/healthcare';
import { apiClient, ApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatSelectedLocation } from '../utils/triage';

interface LocationSelectorProps {
  selectedLocation: SelectedLocation | null;
  onSelectLocation: (location: SelectedLocation) => void;
  validationError?: string;
}

export function LocationSelector({
  selectedLocation,
  onSelectLocation,
  validationError,
}: LocationSelectorProps) {
  const { token } = useAuth();
  const [isEditing, setIsEditing] = useState(!selectedLocation);

  // Autocomplete state
  const [autocompleteQuery, setAutocompleteQuery] = useState('');
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [isSearchingSuggestions, setIsSearchingSuggestions] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  // Manual structured fields
  const [country, setCountry] = useState(selectedLocation?.country ?? '');
  const [stateRegion, setStateRegion] = useState(selectedLocation?.state ?? '');
  const [city, setCity] = useState(selectedLocation?.city ?? '');
  const [area, setArea] = useState(selectedLocation?.area ?? '');
  const [pinCode, setPinCode] = useState(selectedLocation?.pinCode ?? '');

  // Status / error states
  const [manualError, setManualError] = useState('');
  const [isApplyingManual, setIsApplyingManual] = useState(false);
  const [geoStatus, setGeoStatus] = useState('');
  const [geoError, setGeoError] = useState('');
  const [isLocating, setIsLocating] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedLocation) {
      setIsEditing(true);
    }
  }, [selectedLocation]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = autocompleteQuery.trim();
    if (!token || trimmed.length < 2) {
      setSuggestions([]);
      setIsSearchingSuggestions(false);
      return;
    }

    let cancelled = false;
    setIsSearchingSuggestions(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await apiClient.autocompleteLocation(trimmed, token);
        if (!cancelled) {
          setSuggestions(res.suggestions);
          setShowDropdown(true);
        }
      } catch {
        if (!cancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearchingSuggestions(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [autocompleteQuery, token]);

  const applySuggestion = (suggestion: LocationSuggestion) => {
    const next: SelectedLocation = {
      country: suggestion.country,
      state: suggestion.state,
      city: suggestion.city,
      area: suggestion.area,
      pinCode: suggestion.pinCode,
      displayLabel: suggestion.displayLabel,
      latitude: suggestion.latitude,
      longitude: suggestion.longitude,
      source: 'autocomplete',
    };
    setCountry(next.country);
    setStateRegion(next.state);
    setCity(next.city);
    setArea(next.area);
    setPinCode(next.pinCode);
    setAutocompleteQuery(next.displayLabel);
    setShowDropdown(false);
    setManualError('');
    setGeoError('');
    onSelectLocation(next);
    setIsEditing(false);
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setManualError('');
    setGeoError('');

    if (!country.trim() || !city.trim()) {
      setManualError('Please enter at least your Country and City to set your search location.');
      return;
    }

    if (!token) return;

    setIsApplyingManual(true);
    try {
      const res = await apiClient.geocodeLocation(
        {
          country: country.trim(),
          state: stateRegion.trim(),
          city: city.trim(),
          area: area.trim(),
          pinCode: pinCode.trim(),
        },
        token,
      );
      onSelectLocation(res.location);
      setIsEditing(false);
    } catch (error) {
      const displayLabel = formatSelectedLocation({
        country,
        state: stateRegion,
        city,
        area,
        pinCode,
      });
      if (error instanceof ApiError && error.status === 404) {
        setManualError(error.message);
      } else {
        // Still allow saving structured fields if geocoding service is temporarily slow; search will retry geocoding
        onSelectLocation({
          country: country.trim(),
          state: stateRegion.trim(),
          city: city.trim(),
          area: area.trim(),
          pinCode: pinCode.trim(),
          displayLabel,
          latitude: null,
          longitude: null,
          source: 'manual',
        });
        setIsEditing(false);
      }
    } finally {
      setIsApplyingManual(false);
    }
  };

  const handleUseCurrentLocation = () => {
    setGeoError('');
    setManualError('');
    setGeoStatus('');

    if (!navigator.geolocation) {
      setGeoError(
        'Your browser does not support current location lookup. Please enter your location manually below.',
      );
      return;
    }

    if (!token) return;

    setIsLocating(true);
    setGeoStatus('Requesting permission for one-time location lookup...');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          setGeoStatus('Resolving your area name...');
          const res = await apiClient.reverseGeocode(
            position.coords.latitude,
            position.coords.longitude,
            token,
          );
          const loc = res.location;
          setCountry(loc.country);
          setStateRegion(loc.state);
          setCity(loc.city);
          setArea(loc.area);
          setPinCode(loc.pinCode);
          setAutocompleteQuery(loc.displayLabel);
          onSelectLocation(loc);
          setIsEditing(false);
          setGeoStatus('');
        } catch (error) {
          setGeoError(
            error instanceof Error
              ? error.message
              : 'Could not determine your area automatically. Please enter your location manually.',
          );
          setGeoStatus('');
        } finally {
          setIsLocating(false);
        }
      },
      (error) => {
        setIsLocating(false);
        setGeoStatus('');
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was declined. No problem — please search or enter your preferred location manually below.',
          );
        } else {
          setGeoError(
            'Unable to read current location right now. Please search or enter your location manually below.',
          );
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      },
    );
  };

  return (
    <section
      aria-labelledby="location-section-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">Step 1 · Preferred Location</p>
          <h2
            id="location-section-heading"
            className="text-lg font-bold text-slate-900 tracking-tight"
          >
            {selectedLocation ? 'Selected Search Location' : 'Choose Your Search Location'}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-teal-900 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <LocateFixed className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <span>{isLocating ? 'Detecting...' : 'Use My Current Location'}</span>
          </button>

          {selectedLocation && (
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isEditing ? 'Close Editor' : 'Change Location'}
            </button>
          )}
        </div>
      </div>

      {/* Active selected location readout */}
      {selectedLocation && (
        <div
          data-testid="selected-location-display"
          className="mt-4 flex items-start gap-3 rounded-xl bg-sky-50/70 border border-sky-100 px-4 py-3"
        >
          <MapPin className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 break-words">
              {selectedLocation.displayLabel}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Nearby hospitals will be searched around this selected location
              {selectedLocation.source === 'geolocation'
                ? ' · One-time browser lookup (not tracked continuously)'
                : ' · Manually selected'}
            </p>
          </div>
        </div>
      )}

      {validationError && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {validationError}
        </p>
      )}

      {geoStatus && <p className="mt-3 text-xs text-sky-700">{geoStatus}</p>}
      {geoError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900"
        >
          {geoError}
        </div>
      )}

      {isEditing && (
        <div className="mt-5 pt-5 border-t border-slate-100 space-y-5">
          {/* Quick Autocomplete Input */}
          <div ref={dropdownRef} className="relative">
            <label
              htmlFor="location-autocomplete"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Quick location search (autocomplete)
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="location-autocomplete"
                type="text"
                value={autocompleteQuery}
                onChange={(e) => setAutocompleteQuery(e.target.value)}
                onFocus={() => {
                  if (suggestions.length > 0) setShowDropdown(true);
                }}
                placeholder="Type area, city, state, or PIN code (e.g. Benz Circle, Vijayawada or Boston, MA)"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
              />
              {autocompleteQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setAutocompleteQuery('');
                    setSuggestions([]);
                    setShowDropdown(false);
                  }}
                  aria-label="Clear location search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {isSearchingSuggestions && (
              <p className="mt-1.5 text-xs text-slate-500">Searching matching locations...</p>
            )}

            {showDropdown && suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Location suggestions"
                className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden divide-y divide-slate-100"
              >
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => applySuggestion(item)}
                      className="w-full text-left px-4 py-2.5 text-sm text-slate-800 hover:bg-sky-50 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <MapPin
                        className="w-4 h-4 text-sky-600 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item.displayLabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="px-3 text-xs text-slate-500">Or enter location details manually</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {/* Structured Manual Location Form */}
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label
                  htmlFor="loc-country"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Country *
                </label>
                <input
                  id="loc-country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g. India"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="loc-state"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  State / Province
                </label>
                <input
                  id="loc-state"
                  type="text"
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  placeholder="e.g. Andhra Pradesh"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="loc-city"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  City *
                </label>
                <input
                  id="loc-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Vijayawada"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="loc-area"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Area / Locality
                </label>
                <input
                  id="loc-area"
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. Benz Circle"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="loc-pin"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  PIN / ZIP Code (Optional)
                </label>
                <input
                  id="loc-pin"
                  type="text"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="e.g. 520010"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>
            </div>

            {manualError && (
              <p role="alert" className="text-xs sm:text-sm text-red-700">
                {manualError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Your location is never assumed or tracked continuously. You can update it anytime.
              </p>
              <button
                type="submit"
                disabled={isApplyingManual}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{isApplyingManual ? 'Verifying Location...' : 'Set Search Location'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
