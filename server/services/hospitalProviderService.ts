import { isDatabaseConnected } from '../config/database';
import { HospitalCacheModel } from '../models/HospitalCache';
import type {
  HospitalRecord,
  LocationSuggestion,
  SelectedLocation,
} from '../../src/types/healthcare';
import {
  formatSelectedLocation,
  haversineDistanceKm,
  isSafeHttpUrl,
  scoreAndRankHospitals,
} from '../../src/utils/triage';

const NOMINATIM_USER_AGENT = 'CareRouteHospitalFinder/1.0 (healthcare-directory-app)';
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// Cache verified hospitals by ID so /api/hospitals/:id loads reliably
const hospitalMemoryCache = new Map<string, HospitalRecord>();
const autocompleteCache = new Map<string, { expiresAt: number; results: LocationSuggestion[] }>();

interface NominatimAddress {
  country?: string;
  state?: string;
  region?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  road?: string;
  postcode?: string;
}

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
  name?: string;
  extratags?: Record<string, string>;
}

function mapNominatimToSuggestion(item: NominatimItem): LocationSuggestion {
  const addr = item.address ?? {};
  const country = addr.country ?? '';
  const state = addr.state ?? addr.region ?? '';
  const city =
    addr.city ?? addr.town ?? addr.village ?? addr.municipality ?? addr.county ?? '';
  const area =
    addr.suburb ?? addr.neighbourhood ?? addr.quarter ?? addr.city_district ?? addr.road ?? '';
  const pinCode = addr.postcode ?? '';

  const formatted = formatSelectedLocation({ country, state, city, area, pinCode });

  return {
    id: `nom_${item.place_id}`,
    displayLabel: formatted || item.display_name,
    country,
    state,
    city,
    area,
    pinCode,
    latitude: Number(item.lat),
    longitude: Number(item.lon),
  };
}

export async function searchLocationAutocomplete(
  query: string,
): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const cacheKey = trimmed.toLowerCase();
  const cached = autocompleteCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.results;
  }

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    'accept-language': 'en',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        'User-Agent': NOMINATIM_USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Location service returned status ${res.status}`);
    }

    const data = (await res.json()) as NominatimItem[];
    const results = data
      .filter((item) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon)))
      .map(mapNominatimToSuggestion);

    autocompleteCache.set(cacheKey, {
      expiresAt: Date.now() + 5 * 60 * 1000,
      results,
    });

    return results;
  } finally {
    clearTimeout(timeout);
  }
}

export async function geocodeStructuredLocation(
  location: Partial<SelectedLocation>,
): Promise<SelectedLocation | null> {
  const queryText = formatSelectedLocation(location);
  if (!queryText) return null;

  const suggestions = await searchLocationAutocomplete(queryText);
  if (suggestions.length > 0) {
    const best = suggestions[0];
    return {
      country: location.country?.trim() || best.country,
      state: location.state?.trim() || best.state,
      city: location.city?.trim() || best.city,
      area: location.area?.trim() || best.area,
      pinCode: location.pinCode?.trim() || best.pinCode,
      displayLabel: queryText,
      latitude: best.latitude,
      longitude: best.longitude,
      source: location.source ?? 'manual',
    };
  }

  // Fallback to city + state + country if area/PIN was too granular
  const broaderText = formatSelectedLocation({
    city: location.city,
    state: location.state,
    country: location.country,
  });
  if (broaderText && broaderText !== queryText) {
    const broaderSuggestions = await searchLocationAutocomplete(broaderText);
    if (broaderSuggestions.length > 0) {
      const best = broaderSuggestions[0];
      return {
        country: location.country?.trim() || best.country,
        state: location.state?.trim() || best.state,
        city: location.city?.trim() || best.city,
        area: location.area?.trim() || '',
        pinCode: location.pinCode?.trim() || '',
        displayLabel: queryText,
        latitude: best.latitude,
        longitude: best.longitude,
        source: location.source ?? 'manual',
      };
    }
  }

  return null;
}

export async function reverseGeocodeCoordinates(
  latitude: number,
  longitude: number,
): Promise<SelectedLocation> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: 'jsonv2',
    addressdetails: '1',
    'accept-language': 'en',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: {
        'User-Agent': NOMINATIM_USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Reverse geocoding returned status ${res.status}`);
    }

    const item = (await res.json()) as NominatimItem;
    const mapped = mapNominatimToSuggestion(item);

    return {
      country: mapped.country,
      state: mapped.state,
      city: mapped.city,
      area: mapped.area,
      pinCode: mapped.pinCode,
      displayLabel: mapped.displayLabel,
      latitude,
      longitude,
      source: 'geolocation',
    };
  } finally {
    clearTimeout(timeout);
  }
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function titleCaseSpecialty(raw: string): string {
  return raw
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function buildOsmAddress(tags: Record<string, string>, fallbackLocationLabel: string): string {
  if (tags['addr:full']?.trim()) {
    return tags['addr:full'].trim();
  }

  const streetLine = [tags['addr:housenumber'], tags['addr:street']]
    .filter(Boolean)
    .join(' ')
    .trim();
  const parts = [
    streetLine,
    tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:district'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
    tags['addr:state'],
    tags['addr:postcode'],
  ]
    .map((p) => p?.trim())
    .filter(Boolean);

  if (parts.length > 0) {
    return parts.join(', ');
  }

  return `Near ${fallbackLocationLabel} (Exact street address not listed in public OpenStreetMap record)`;
}

function parseOsmHospital(
  el: OverpassElement,
  originLat: number,
  originLng: number,
  fallbackLocationLabel: string,
): HospitalRecord | null {
  const tags = el.tags ?? {};
  const name = (tags.name || tags['name:en'] || '').trim();
  if (!name) return null;

  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  const distanceKm =
    typeof lat === 'number' && typeof lon === 'number'
      ? haversineDistanceKm(originLat, originLng, lat, lon)
      : null;

  const rawSpecialtyList = (tags['healthcare:speciality'] || tags.speciality || '')
    .split(/[;,]/)
    .map((s) => titleCaseSpecialty(s))
    .filter(Boolean);

  const departments = Array.from(new Set(rawSpecialtyList));
  if (tags.emergency === 'yes' && !departments.includes('Emergency Medicine')) {
    departments.push('Emergency Medicine');
  }
  if (departments.length === 0) {
    if (/multi[\s-]?special|super[\s-]?special/i.test(name)) {
      departments.push('Multispeciality Care');
    } else {
      departments.push('Hospital & Inpatient Services');
    }
  }

  const facilities: string[] = [];
  if (tags.emergency === 'yes') {
    facilities.push('Emergency Department');
  }
  if (tags.wheelchair === 'yes') {
    facilities.push('Wheelchair Accessible');
  } else if (tags.wheelchair === 'limited') {
    facilities.push('Limited Wheelchair Access');
  }
  if (tags.beds && Number.isFinite(Number(tags.beds)) && Number(tags.beds) > 0) {
    facilities.push(`${Number(tags.beds)} Inpatient Beds Listed`);
  }
  if (tags.opening_hours === '24/7') {
    facilities.push('24/7 Operations');
  }
  if (tags.ambulance === 'yes') {
    facilities.push('Ambulance Access');
  }
  if (tags.pharmacy === 'yes') {
    facilities.push('On-Site Pharmacy');
  }
  if (tags.healthcare === 'hospital' || tags.amenity === 'hospital') {
    if (facilities.length === 0) {
      facilities.push('Registered Hospital Facility');
    }
  }

  const phone = (tags.phone || tags['contact:phone'] || tags['phone:mobile'] || '').trim() || null;
  const rawWebsite = (tags.website || tags['contact:website'] || tags.url || '').trim();
  const website = isSafeHttpUrl(rawWebsite) ? rawWebsite : null;
  const openingHours = (tags.opening_hours || '').trim() || null;
  const emergencyServices: HospitalRecord['emergencyServices'] =
    tags.emergency === 'yes'
      ? 'available'
      : tags.emergency === 'no'
        ? 'limited'
        : 'unverified';

  const parsedBeds = tags.beds && Number.isFinite(Number(tags.beds)) ? Number(tags.beds) : null;

  const appointmentInfo = phone
    ? `Contact the hospital appointment desk directly at ${phone}${openingHours ? ` (Listed hours: ${openingHours})` : ''}.`
    : website
      ? `Visit the hospital's official website for appointment scheduling and department timings.`
      : 'Appointment scheduling details are not published in the public OpenStreetMap directory. Please verify reception hours directly before visiting.';

  const id = `osm_${el.type}_${el.id}`;

  return {
    id,
    externalId: `${el.type}/${el.id}`,
    sourceProvider: 'OpenStreetMap',
    name,
    imageUrl: null,
    primarySpecialty: departments[0] || 'Hospital',
    matchedSpecialty: '',
    distanceKm,
    address: buildOsmAddress(tags, fallbackLocationLabel),
    phone,
    website,
    departments,
    facilities,
    rating: null,
    reviewCount: null,
    emergencyServices,
    openingHours,
    appointmentInfo,
    doctors: [],
    operator: (tags.operator || '').trim() || null,
    beds: parsedBeds,
    recommendationLabel: 'Recommended for your selected medical specialty',
    recommendationReason: '',
    relevanceScore: 0,
  };
}

async function searchViaOverpass(
  latitude: number,
  longitude: number,
  radiusKm: number,
  locationLabel: string,
): Promise<HospitalRecord[]> {
  const radiusMeters = Math.min(Math.max(Math.round(radiusKm * 1000), 1000), 50000);
  const query = `
[out:json][timeout:6];
(
  node["amenity"="hospital"](around:${radiusMeters},${latitude},${longitude});
  way["amenity"="hospital"](around:${radiusMeters},${latitude},${longitude});
  relation["amenity"="hospital"](around:${radiusMeters},${latitude},${longitude});
  node["healthcare"="hospital"](around:${radiusMeters},${latitude},${longitude});
  way["healthcare"="hospital"](around:${radiusMeters},${latitude},${longitude});
);
out center tags 60;
`;

  let lastError: Error | null = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': NOMINATIM_USER_AGENT,
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controller.signal,
      });

      if (!res.ok) {
        lastError = new Error(`Overpass endpoint responded with ${res.status}`);
        continue;
      }

      const payload = (await res.json()) as { elements?: OverpassElement[] };
      const elements = payload.elements ?? [];
      const seenNames = new Set<string>();
      const hospitals: HospitalRecord[] = [];

      for (const el of elements) {
        const parsed = parseOsmHospital(el, latitude, longitude, locationLabel);
        if (!parsed) continue;
        const dedupKey = parsed.name.toLowerCase();
        if (seenNames.has(dedupKey)) continue;
        seenNames.add(dedupKey);
        hospitals.push(parsed);
      }

      if (hospitals.length > 0) {
        return hospitals;
      }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    } finally {
      clearTimeout(timeout);
    }
  }

  // Fallback to Nominatim bounded hospital search if Overpass mirrors are busy or empty
  try {
    return await searchViaNominatimHospitals(latitude, longitude, radiusKm, locationLabel);
  } catch {
    throw lastError ?? new Error('Unable to reach public hospital directory service.');
  }
}

async function searchViaNominatimHospitals(
  latitude: number,
  longitude: number,
  radiusKm: number,
  locationLabel: string,
): Promise<HospitalRecord[]> {
  const latDelta = radiusKm / 111;
  const lonDelta = radiusKm / (111 * Math.max(0.2, Math.cos((latitude * Math.PI) / 180)));

  const viewbox = [
    (longitude - lonDelta).toFixed(5),
    (latitude + latDelta).toFixed(5),
    (longitude + lonDelta).toFixed(5),
    (latitude - latDelta).toFixed(5),
  ].join(',');

  const params = new URLSearchParams({
    q: 'hospital',
    format: 'jsonv2',
    addressdetails: '1',
    extratags: '1',
    bounded: '1',
    viewbox,
    limit: '25',
    'accept-language': 'en',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        'User-Agent': NOMINATIM_USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Nominatim hospital search failed with status ${res.status}`);
    }

    const items = (await res.json()) as NominatimItem[];
    const seenNames = new Set<string>();
    const results: HospitalRecord[] = [];

    for (const item of items) {
      const name = (item.name || item.display_name.split(',')[0] || '').trim();
      if (!name || seenNames.has(name.toLowerCase())) continue;
      seenNames.add(name.toLowerCase());

      const lat = Number(item.lat);
      const lon = Number(item.lon);
      const distanceKm =
        Number.isFinite(lat) && Number.isFinite(lon)
          ? haversineDistanceKm(latitude, longitude, lat, lon)
          : null;

      if (distanceKm !== null && distanceKm > radiusKm * 1.2) continue;

      const extratags = item.extratags ?? {};
      const phone = (extratags.phone || extratags['contact:phone'] || '').trim() || null;
      const rawWebsite = (extratags.website || extratags['contact:website'] || '').trim();
      const website = isSafeHttpUrl(rawWebsite) ? rawWebsite : null;

      // Strip leading hospital name from display_name so the address reads cleanly
      let cleanAddress = item.display_name || `Near ${locationLabel}`;
      if (cleanAddress.toLowerCase().startsWith(`${name.toLowerCase()},`)) {
        cleanAddress = cleanAddress.slice(name.length + 1).trim();
      }

      results.push({
        id: `nom_hosp_${item.place_id}`,
        externalId: `nominatim/${item.place_id}`,
        sourceProvider: 'OpenStreetMap',
        name,
        imageUrl: null,
        primarySpecialty: 'Hospital',
        matchedSpecialty: '',
        distanceKm,
        address: cleanAddress || `Near ${locationLabel}`,
        phone,
        website,
        departments: ['Hospital & Clinical Services'],
        facilities:
          extratags.emergency === 'yes'
            ? ['Emergency Department', 'Registered Hospital Facility']
            : ['Registered Hospital Facility'],
        rating: null,
        reviewCount: null,
        emergencyServices: extratags.emergency === 'yes' ? 'available' : 'unverified',
        openingHours: extratags.opening_hours || null,
        appointmentInfo: phone
          ? `Contact the hospital reception at ${phone} for appointments.`
          : 'Contact details are not listed in the public directory. Verify directly with the hospital.',
        doctors: [],
        operator: extratags.operator || null,
        beds:
          extratags.beds && Number.isFinite(Number(extratags.beds))
            ? Number(extratags.beds)
            : null,
        recommendationLabel: 'Recommended for your selected medical specialty',
        recommendationReason: '',
        relevanceScore: 0,
      });
    }

    return results;
  } finally {
    clearTimeout(timeout);
  }
}

interface GooglePlaceNew {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  location?: { latitude?: number; longitude?: number };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  types?: string[];
}

async function searchViaGooglePlaces(
  apiKey: string,
  latitude: number,
  longitude: number,
  radiusKm: number,
  medicalSpecialty: string,
  locationLabel: string,
): Promise<HospitalRecord[]> {
  const radiusMeters = Math.min(Math.max(radiusKm * 1000, 1000), 50000);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.location,places.regularOpeningHours,places.types',
      },
      body: JSON.stringify({
        textQuery: `${medicalSpecialty} hospital near ${locationLabel}`,
        includedType: 'hospital',
        locationBias: {
          circle: {
            center: { latitude, longitude },
            radius: radiusMeters,
          },
        },
        maxResultCount: 18,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Google Places API returned status ${res.status}`);
    }

    const payload = (await res.json()) as { places?: GooglePlaceNew[] };
    const places = payload.places ?? [];

    return places
      .filter((p) => Boolean(p.displayName?.text))
      .map((place) => {
        const lat = place.location?.latitude;
        const lon = place.location?.longitude;
        const distanceKm =
          typeof lat === 'number' && typeof lon === 'number'
            ? haversineDistanceKm(latitude, longitude, lat, lon)
            : null;
        const phone = place.internationalPhoneNumber || place.nationalPhoneNumber || null;
        const website = isSafeHttpUrl(place.websiteUri) ? place.websiteUri! : null;
        const hours = place.regularOpeningHours?.weekdayDescriptions?.[0] ?? null;

        return {
          id: `gplaces_${place.id}`,
          externalId: place.id,
          sourceProvider: 'Google Places' as const,
          name: place.displayName!.text!.trim(),
          imageUrl: null,
          primarySpecialty: medicalSpecialty,
          matchedSpecialty: medicalSpecialty,
          distanceKm,
          address: place.formattedAddress || `Near ${locationLabel}`,
          phone,
          website,
          departments: ['Hospital Services', medicalSpecialty],
          facilities: ['Verified Hospital Listing'],
          rating: typeof place.rating === 'number' ? place.rating : null,
          reviewCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
          emergencyServices: 'unverified' as const,
          openingHours: hours,
          appointmentInfo: phone
            ? `Call ${phone} for department appointment availability.`
            : 'Please visit the hospital website or reception desk for appointment scheduling.',
          doctors: [],
          operator: null,
          beds: null,
          recommendationLabel: 'Recommended for your selected medical specialty',
          recommendationReason: '',
          relevanceScore: 0,
        };
      });
  } finally {
    clearTimeout(timeout);
  }
}

async function persistHospitalsToCache(hospitals: HospitalRecord[]): Promise<void> {
  for (const hospital of hospitals) {
    hospitalMemoryCache.set(hospital.id, hospital);
  }

  if (!isDatabaseConnected() || hospitals.length === 0) return;

  try {
    const ops = hospitals
      .filter((h) => h.sourceProvider !== 'UI Sample Preview')
      .map((h) => ({
        updateOne: {
          filter: { hospitalId: h.id },
          update: {
            $set: {
              hospitalId: h.id,
              externalId: h.externalId,
              sourceProvider: h.sourceProvider,
              name: h.name,
              imageUrl: h.imageUrl,
              primarySpecialty: h.primarySpecialty,
              address: h.address,
              phone: h.phone,
              website: h.website,
              departments: h.departments,
              facilities: h.facilities,
              rating: h.rating,
              reviewCount: h.reviewCount,
              emergencyServices: h.emergencyServices,
              openingHours: h.openingHours,
              appointmentInfo: h.appointmentInfo,
              operator: h.operator,
              beds: h.beds,
              fetchedAt: new Date(),
            },
          },
          upsert: true,
        },
      }));

    if (ops.length > 0) {
      await HospitalCacheModel.bulkWrite(ops);
    }
  } catch (error) {
    console.warn(
      '[hospitals] Failed to cache hospitals in MongoDB:',
      error instanceof Error ? error.message : String(error),
    );
  }
}

export interface HospitalSearchResult {
  hospitals: HospitalRecord[];
  providerUsed: 'OpenStreetMap' | 'Google Places';
  resolvedLocation: SelectedLocation;
  radiusKm: number;
}

export async function searchNearbyHospitals(params: {
  location: SelectedLocation;
  medicalSpecialty: string;
  hospitalDepartment: string;
  radiusKm: number;
  urgentMode?: boolean;
}): Promise<HospitalSearchResult> {
  let resolvedLocation = params.location;

  if (
    typeof resolvedLocation.latitude !== 'number' ||
    typeof resolvedLocation.longitude !== 'number'
  ) {
    const geocoded = await geocodeStructuredLocation(resolvedLocation);
    if (!geocoded || geocoded.latitude === null || geocoded.longitude === null) {
      throw new Error(
        `Could not resolve coordinates for "${resolvedLocation.displayLabel}". Please verify the city/state/country or pick a suggestion from autocomplete.`,
      );
    }
    resolvedLocation = geocoded;
  }

  const lat = resolvedLocation.latitude!;
  const lng = resolvedLocation.longitude!;
  const safeRadius = Math.min(Math.max(Number(params.radiusKm) || 15, 2), 50);

  const googlePlacesKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  let rawHospitals: HospitalRecord[] = [];
  let providerUsed: 'OpenStreetMap' | 'Google Places' = 'OpenStreetMap';

  if (googlePlacesKey) {
    try {
      rawHospitals = await searchViaGooglePlaces(
        googlePlacesKey,
        lat,
        lng,
        safeRadius,
        params.medicalSpecialty,
        resolvedLocation.displayLabel,
      );
      providerUsed = 'Google Places';
    } catch (err) {
      console.warn(
        '[hospitals] Google Places search failed, falling back to OpenStreetMap:',
        err instanceof Error ? err.message : String(err),
      );
      rawHospitals = await searchViaOverpass(
        lat,
        lng,
        safeRadius,
        resolvedLocation.displayLabel,
      );
      providerUsed = 'OpenStreetMap';
    }
  } else {
    rawHospitals = await searchViaOverpass(
      lat,
      lng,
      safeRadius,
      resolvedLocation.displayLabel,
    );
    providerUsed = 'OpenStreetMap';
  }

  const ranked = scoreAndRankHospitals(
    rawHospitals,
    params.medicalSpecialty,
    params.hospitalDepartment,
    Boolean(params.urgentMode),
  ).slice(0, 18);

  await persistHospitalsToCache(ranked);

  return {
    hospitals: ranked,
    providerUsed,
    resolvedLocation,
    radiusKm: safeRadius,
  };
}

export async function getHospitalById(hospitalId: string): Promise<HospitalRecord | null> {
  if (typeof hospitalId !== 'string' || !hospitalId.trim()) return null;

  const fromMemory = hospitalMemoryCache.get(hospitalId);
  if (fromMemory) return fromMemory;

  if (isDatabaseConnected()) {
    const doc = await HospitalCacheModel.findOne({ hospitalId }).lean();
    if (doc) {
      return {
        id: doc.hospitalId,
        externalId: doc.externalId,
        sourceProvider: doc.sourceProvider,
        name: doc.name,
        imageUrl: doc.imageUrl,
        primarySpecialty: doc.primarySpecialty,
        matchedSpecialty: doc.primarySpecialty,
        distanceKm: null,
        address: doc.address,
        phone: doc.phone,
        website: doc.website,
        departments: doc.departments,
        facilities: doc.facilities,
        rating: doc.rating,
        reviewCount: doc.reviewCount,
        emergencyServices: doc.emergencyServices,
        openingHours: doc.openingHours,
        appointmentInfo: doc.appointmentInfo,
        doctors: [],
        operator: doc.operator,
        beds: doc.beds,
        recommendationLabel: 'Verified hospital record',
        recommendationReason: 'Retrieved from verified hospital directory cache',
        relevanceScore: 0,
      };
    }
  }

  return null;
}
