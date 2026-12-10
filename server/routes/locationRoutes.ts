import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import {
  geocodeStructuredLocation,
  reverseGeocodeCoordinates,
  searchLocationAutocomplete,
} from '../services/hospitalProviderService';

export const locationRouter = Router();

locationRouter.get('/autocomplete', requireAuth, async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 2 || query.length > 160) {
      res.json({ suggestions: [] });
      return;
    }

    const suggestions = await searchLocationAutocomplete(query);
    res.json({ suggestions });
  } catch {
    res.status(502).json({
      error: 'Unable to fetch location suggestions right now. You can enter your location manually below.',
      suggestions: [],
    });
  }
});

locationRouter.post('/geocode', requireAuth, async (req, res) => {
  try {
    const country = typeof req.body?.country === 'string' ? req.body.country.trim() : '';
    const state = typeof req.body?.state === 'string' ? req.body.state.trim() : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
    const area = typeof req.body?.area === 'string' ? req.body.area.trim() : '';
    const pinCode = typeof req.body?.pinCode === 'string' ? req.body.pinCode.trim() : '';

    if (!country && !city && !pinCode) {
      res.status(400).json({ error: 'Please provide at least a city or country.' });
      return;
    }

    const resolved = await geocodeStructuredLocation({
      country,
      state,
      city,
      area,
      pinCode,
      source: 'manual',
    });

    if (!resolved) {
      res.status(404).json({
        error:
          'We could not locate that exact area. Please verify the spelling of the city, state, and country, or pick an autocomplete suggestion.',
      });
      return;
    }

    res.json({ location: resolved });
  } catch {
    res.status(502).json({
      error: 'Unable to verify location coordinates right now. Please try again.',
    });
  }
});

locationRouter.post('/reverse', requireAuth, async (req, res) => {
  try {
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      res.status(400).json({ error: 'Invalid coordinates provided.' });
      return;
    }

    const location = await reverseGeocodeCoordinates(latitude, longitude);
    res.json({ location });
  } catch {
    res.status(502).json({
      error:
        'Could not resolve your current address automatically. Please enter your location manually.',
    });
  }
});
