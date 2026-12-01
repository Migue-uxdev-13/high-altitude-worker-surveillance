/**
 * Fixed, fictitious clinician shown on Home (DS41). The app has no sign-in yet; this profile is a
 * placeholder agreed with the project owner and will be replaced when authentication exists.
 * The RUT has a valid check digit but belongs to no one known; the email uses example.cl.
 */
export const DEMO_CLINICIAN = {
  name: 'Dr. Paula Vergara Ríos',
  greetingName: 'Dr. Vergara',
  initials: 'PV',
  role: 'Occupational physician',
  clinic: 'Altiplano Occupational Health Clinic',
  worksite: 'Demo worksite',
  altitudeM: 4200,
  rut: '15628347-9',
  email: 'paula.vergara@example.cl',
} as const;
