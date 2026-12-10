import type { HospitalRecord } from '../types/healthcare';

export const HOSPITAL_BANNER_IMAGE =
  '/src/assets/images/hospital_architecture_banner_1796550364442.jpg';

/**
 * Clearly-labelled UI demonstration records.
 * NEVER returned by live hospital search APIs — only rendered if the user
 * explicitly activates the "Preview Sample UI Layout" toggle.
 */
export function getSampleDemonstrationHospitals(
  targetSpecialty: string,
  locationLabel: string,
): HospitalRecord[] {
  const specialty = targetSpecialty || 'Orthopedics';
  const area = locationLabel || 'Selected Location';

  return [
    {
      id: 'sample-demo-1',
      externalId: 'sample-demo-1',
      sourceProvider: 'UI Sample Preview',
      isDemoSample: true,
      name: `[Sample UI] Meridian ${specialty} & Multispeciality Center`,
      imageUrl: HOSPITAL_BANNER_IMAGE,
      primarySpecialty: specialty,
      matchedSpecialty: specialty,
      distanceKm: 2.4,
      address: `Sample Demonstration Address, Central Medical Avenue, near ${area}`,
      phone: 'Sample Phone (Not a live hospital)',
      website: null,
      departments: [specialty, 'Emergency Medicine', 'Diagnostic Imaging', 'Rehabilitation'],
      facilities: [
        '24/7 Emergency Triage',
        'Digital X-Ray & MRI',
        'Outpatient Consultation Wing',
        'Wheelchair Accessible',
      ],
      rating: 4.7,
      reviewCount: 312,
      emergencyServices: 'available',
      openingHours: 'Open 24 hours (Sample UI data)',
      appointmentInfo:
        'Sample preview only. Switch off Sample Preview mode to contact real verified hospitals near your location.',
      doctors: [
        {
          name: 'Dr. Sample Clinician (Demo Entry)',
          specialty,
          qualification: 'MD, Board-Certified Specialist',
        },
      ],
      operator: 'Sample Healthcare Group (UI Demo)',
      beds: 180,
      recommendationLabel: `Sample UI Card · ${specialty}`,
      recommendationReason: `UI layout demonstration for ${specialty} · 2.4 km sample distance · Not real hospital data`,
      relevanceScore: 95,
    },
    {
      id: 'sample-demo-2',
      externalId: 'sample-demo-2',
      sourceProvider: 'UI Sample Preview',
      isDemoSample: true,
      name: '[Sample UI] Crestview Regional Medical Institute',
      imageUrl: HOSPITAL_BANNER_IMAGE,
      primarySpecialty: 'Multispeciality',
      matchedSpecialty: specialty,
      distanceKm: 4.8,
      address: `Sample Demonstration Address, North Health Corridor, near ${area}`,
      phone: 'Sample Phone (Not a live hospital)',
      website: null,
      departments: ['Internal Medicine', specialty, 'Critical Care ICU', 'Pathology Lab'],
      facilities: [
        '24/7 Emergency Services',
        'Inpatient Surgical Suites',
        'On-site Pharmacy',
      ],
      rating: 4.5,
      reviewCount: 194,
      emergencyServices: 'available',
      openingHours: 'Open 24 hours (Sample UI data)',
      appointmentInfo:
        'Sample preview only. Use live search to see real verified hospital phone numbers and addresses.',
      doctors: [
        {
          name: 'Dr. Sample Attending Physician (Demo Entry)',
          specialty: 'Internal Medicine',
          qualification: 'MBBS, MD',
        },
      ],
      operator: 'Regional Medical Trust (UI Demo)',
      beds: 240,
      recommendationLabel: 'Sample UI Card · Multispeciality',
      recommendationReason: `UI layout demonstration · 4.8 km sample distance · Not real hospital data`,
      relevanceScore: 86,
    },
  ];
}
