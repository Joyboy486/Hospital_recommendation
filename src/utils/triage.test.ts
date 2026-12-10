import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectEmergencySymptoms,
  formatSelectedLocation,
  haversineDistanceKm,
  isSafeHttpUrl,
  scoreAndRankHospitals,
  validateHealthQuery,
  validateRegistrationInput,
  validateSignInInput,
} from './triage';
import type { HospitalRecord, SelectedLocation } from '../types/healthcare';

test('detectEmergencySymptoms flags life-threatening symptoms immediately', () => {
  const chest = detectEmergencySymptoms('I am having severe chest pain and sweating');
  assert.equal(chest.isEmergency, true);
  assert.ok(chest.matchedSignals.length >= 1);

  const breathing = detectEmergencySymptoms('Sudden difficulty breathing for the last 10 minutes');
  assert.equal(breathing.isEmergency, true);

  const stroke = detectEmergencySymptoms('My father has slurred speech and facial droop');
  assert.equal(stroke.isEmergency, true);

  const bleeding = detectEmergencySymptoms('Severe bleeding after an accident');
  assert.equal(bleeding.isEmergency, true);

  const routine = detectEmergencySymptoms('Mild knee pain when climbing stairs for two weeks');
  assert.equal(routine.isEmergency, false);
  assert.equal(routine.matchedSignals.length, 0);
});

test('haversineDistanceKm computes accurate great-circle distance', () => {
  // Same coordinate -> 0 km
  assert.equal(haversineDistanceKm(16.5062, 80.648, 16.5062, 80.648), 0);

  // Approx 11.1 km north of equator (0.1 deg lat)
  const dist = haversineDistanceKm(0, 0, 0.1, 0);
  assert.ok(dist >= 11.0 && dist <= 11.2, `Expected ~11.1km, got ${dist}`);
});

test('scoreAndRankHospitals prioritizes specialty match, distance, facilities, and ratings', () => {
  const baseHospital: Omit<HospitalRecord, 'id' | 'externalId' | 'name' | 'primarySpecialty' | 'distanceKm' | 'departments' | 'facilities' | 'emergencyServices' | 'rating'> = {
    sourceProvider: 'OpenStreetMap',
    imageUrl: null,
    matchedSpecialty: '',
    address: '123 Main Rd',
    phone: '+1-555-0100',
    website: null,
    reviewCount: null,
    openingHours: '24/7',
    appointmentInfo: 'Call reception',
    doctors: [],
    operator: null,
    beds: null,
    recommendationLabel: '',
    recommendationReason: '',
    relevanceScore: 0,
  };

  const candidates: HospitalRecord[] = [
    {
      ...baseHospital,
      id: 'h1',
      externalId: 'osm:1',
      name: 'Far General Clinic',
      primarySpecialty: 'General Care',
      distanceKm: 18.5,
      departments: ['General Medicine'],
      facilities: ['Outpatient'],
      emergencyServices: 'unverified',
      rating: null,
    },
    {
      ...baseHospital,
      id: 'h2',
      externalId: 'osm:2',
      name: 'City Bone & Orthopedic Hospital',
      primarySpecialty: 'Orthopedics',
      distanceKm: 3.2,
      departments: ['Orthopedics', 'Trauma Surgery'],
      facilities: ['24/7 Emergency', 'Wheelchair Accessible', 'Inpatient Wards'],
      emergencyServices: 'available',
      rating: 4.6,
    },
    {
      ...baseHospital,
      id: 'h3',
      externalId: 'osm:3',
      name: 'Metro Multispeciality Hospital',
      primarySpecialty: 'Multispeciality',
      distanceKm: 2.1,
      departments: ['General Medicine', 'Emergency'],
      facilities: ['24/7 Emergency'],
      emergencyServices: 'available',
      rating: 4.2,
    },
  ];

  const ranked = scoreAndRankHospitals(candidates, 'Orthopedics', 'Department of Orthopedics');
  assert.equal(ranked[0].id, 'h2');
  assert.equal(ranked[1].id, 'h3');
  assert.equal(ranked[2].id, 'h1');
  assert.ok(ranked[0].recommendationReason.includes('Orthopedics'));
  assert.ok(ranked[0].relevanceScore > ranked[1].relevanceScore);
});

test('formatSelectedLocation formats structured fields cleanly', () => {
  assert.equal(
    formatSelectedLocation({
      country: 'India',
      state: 'Andhra Pradesh',
      city: 'Vijayawada',
      area: 'Benz Circle',
      pinCode: '520010',
    }),
    'Benz Circle, Vijayawada, Andhra Pradesh, India - 520010',
  );

  assert.equal(
    formatSelectedLocation({
      country: 'United States',
      state: 'Massachusetts',
      city: 'Boston',
      area: '',
      pinCode: '',
    }),
    'Boston, Massachusetts, United States',
  );
});

test('authentication and health query validators enforce required fields', () => {
  const badSignIn = validateSignInInput('invalid-email', '123');
  assert.equal(badSignIn.valid, false);
  assert.ok(badSignIn.errors.email);
  assert.ok(badSignIn.errors.password);

  const goodSignIn = validateSignInInput('patient@example.com', 'Secure123');
  assert.equal(goodSignIn.valid, true);

  const badReg = validateRegistrationInput('A', 'bad', 'short', 'mismatch');
  assert.equal(badReg.valid, false);
  assert.ok(badReg.errors.fullName);
  assert.ok(badReg.errors.email);
  assert.ok(badReg.errors.password);
  assert.ok(badReg.errors.confirmPassword);

  const goodReg = validateRegistrationInput(
    'Ananya Rao',
    'ananya@example.com',
    'HealthPass2026',
    'HealthPass2026',
  );
  assert.equal(goodReg.valid, true);

  const loc: SelectedLocation = {
    country: 'India',
    state: 'Andhra Pradesh',
    city: 'Vijayawada',
    area: 'Benz Circle',
    pinCode: '520010',
    displayLabel: 'Benz Circle, Vijayawada, Andhra Pradesh, India - 520010',
    latitude: 16.4971,
    longitude: 80.6561,
    source: 'manual',
  };

  assert.equal(validateHealthQuery('', loc).valid, false);
  assert.equal(validateHealthQuery('Knee pain when walking', null).valid, false);
  assert.equal(validateHealthQuery('Knee pain when walking', loc).valid, true);
});

test('isSafeHttpUrl rejects javascript and data URLs', () => {
  assert.equal(isSafeHttpUrl('https://hospital.example.org'), true);
  assert.equal(isSafeHttpUrl('http://hospital.example.org'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<h1>x</h1>'), false);
  assert.equal(isSafeHttpUrl(null), false);
});
