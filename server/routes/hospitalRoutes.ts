import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import {
  getHospitalById,
  searchNearbyHospitals,
} from '../services/hospitalProviderService';
import { recordSearchHistory } from '../services/authService';
import type { SelectedLocation } from '../../src/types/healthcare';

export const hospitalRouter = Router();

hospitalRouter.post('/search', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawLoc = req.body?.location;
    if (!rawLoc || typeof rawLoc !== 'object') {
      res.status(400).json({ error: 'Please select a location before searching for hospitals.' });
      return;
    }

    const location: SelectedLocation = {
      country: typeof rawLoc.country === 'string' ? rawLoc.country.trim() : '',
      state: typeof rawLoc.state === 'string' ? rawLoc.state.trim() : '',
      city: typeof rawLoc.city === 'string' ? rawLoc.city.trim() : '',
      area: typeof rawLoc.area === 'string' ? rawLoc.area.trim() : '',
      pinCode: typeof rawLoc.pinCode === 'string' ? rawLoc.pinCode.trim() : '',
      displayLabel: typeof rawLoc.displayLabel === 'string' ? rawLoc.displayLabel.trim() : '',
      latitude: typeof rawLoc.latitude === 'number' && Number.isFinite(rawLoc.latitude) ? rawLoc.latitude : null,
      longitude: typeof rawLoc.longitude === 'number' && Number.isFinite(rawLoc.longitude) ? rawLoc.longitude : null,
      source:
        rawLoc.source === 'autocomplete' || rawLoc.source === 'geolocation'
          ? rawLoc.source
          : 'manual',
    };

    if (!location.displayLabel && !location.city && !location.country) {
      res.status(400).json({ error: 'Please specify a valid city, area, or country.' });
      return;
    }

    const medicalSpecialty =
      typeof req.body?.medicalSpecialty === 'string' && req.body.medicalSpecialty.trim()
        ? req.body.medicalSpecialty.trim()
        : 'General Medicine';

    const hospitalDepartment =
      typeof req.body?.hospitalDepartment === 'string' && req.body.hospitalDepartment.trim()
        ? req.body.hospitalDepartment.trim()
        : `Department of ${medicalSpecialty}`;

    const concernSummary =
      typeof req.body?.concernSummary === 'string' ? req.body.concernSummary.trim() : '';

    const radiusKm = Number(req.body?.radiusKm) || 15;
    const urgentMode = Boolean(req.body?.urgentMode);

    const searchResult = await searchNearbyHospitals({
      location,
      medicalSpecialty,
      hospitalDepartment,
      radiusKm,
      urgentMode,
    });

    if (req.user) {
      await recordSearchHistory(req.user.id, {
        concernSummary: concernSummary || `${medicalSpecialty} hospital lookup`,
        medicalSpecialty,
        hospitalDepartment,
        locationLabel: searchResult.resolvedLocation.displayLabel,
        radiusKm: searchResult.radiusKm,
        resultCount: searchResult.hospitals.length,
      });
    }

    res.json(searchResult);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Unable to search nearby hospitals right now. Please try again.';
    res.status(502).json({ error: message });
  }
});

hospitalRouter.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id.length > 160) {
      res.status(400).json({ error: 'Invalid hospital ID.' });
      return;
    }

    const hospital = await getHospitalById(id);
    if (!hospital) {
      res.status(404).json({
        error: 'Hospital record not found in current session cache. Please run a nearby search first.',
      });
      return;
    }

    res.json({ hospital });
  } catch {
    res.status(500).json({ error: 'Unable to load hospital details right now.' });
  }
});
