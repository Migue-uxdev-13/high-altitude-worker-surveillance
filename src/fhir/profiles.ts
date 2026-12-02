/**
 * Canonical URLs and code systems used by the app (docs/fhir-profiles.md).
 * Base: GitHub Pages of the repository (research 002 R2).
 */

export const FHIR_CANONICAL_BASE =
  'https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir';

/** Patient extension holding archive date and reason while `active = false`. */
export const PATIENT_ARCHIVE_EXT = `${FHIR_CANONICAL_BASE}/StructureDefinition/patient-archive`;
export const PATIENT_ARCHIVE_DATE = 'date';
export const PATIENT_ARCHIVE_REASON = 'reason';

/** Local CodeSystem for AuditEvent.subtype: archive | restore | delete | entered-in-error. */
export const AUDIT_ACTION_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/audit-action`;

/** Local CodeSystems of the clinical data entry (spec 005, research R8; docs/fhir-profiles.md). */
export const EVALUATION_TYPE_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/evaluation-type`;
export const ALTITUDE_SCORES_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/altitude-scores`;
export const ENTERED_IN_ERROR_REASON_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/entered-in-error-reason`;
/** Client-generated id of an evaluation, used to avoid duplicates on retry (research R3). */
export const EVALUATION_IDENTIFIER_SYSTEM = `${FHIR_CANONICAL_BASE}/identifier/evaluation`;

export const EVALUATION_TYPES = {
  'pre-employment': 'Pre-employment',
  periodic: 'Periodic occupational',
  surveillance: 'Surveillance',
  sporadic: 'Sporadic exposure',
  'extreme-altitude': 'Extreme altitude',
  'pre-exit': 'Pre-exit',
  'acclimatization-arrival': 'Acclimatization · arrival',
  'acclimatization-24h': 'Acclimatization · 24 h',
  'acclimatization-48h': 'Acclimatization · 48 h',
} as const;
export type EvaluationType = keyof typeof EVALUATION_TYPES;

export const ALTITUDE_SCORES = {
  'lake-louise-total': 'Lake Louise score (2018), total',
  'lls-headache': 'Headache',
  'lls-gastrointestinal': 'Gastrointestinal symptoms',
  'lls-fatigue': 'Fatigue and/or weakness',
  'lls-dizziness': 'Dizziness / light-headedness',
  'lls-functional': 'Functional score',
  'psqi-global': 'PSQI global score',
  'framingham-cl': '10-year coronary heart disease risk, Framingham adapted for Chile',
} as const;
export type AltitudeScore = keyof typeof ALTITUDE_SCORES;

export const ENTERED_IN_ERROR_REASONS = {
  'wrong-patient': 'Wrong patient',
  'wrong-value': 'Wrong value',
  duplicate: 'Duplicate',
  other: 'Other',
} as const;
export type EnteredInErrorReason = keyof typeof ENTERED_IN_ERROR_REASONS;

/** Occupational exposure (spec 006, research R7; docs/fhir-profiles.md). */
export const EXPOSURE_TYPE_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/exposure-type`;
export const WORK_SHIFT_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/work-shift`;
export const COMPANY_ROLE_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/company-role`;
export const ALTITUDE_SURVEILLANCE_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/altitude-surveillance`;
export const WORKSITE_EXT = `${FHIR_CANONICAL_BASE}/StructureDefinition/worksite`;
export const ODH_EMPLOYER_EXT =
  'http://hl7.org/fhir/us/odh/StructureDefinition/odh-Employer-extension';
export const COMPANY_RUT_SYSTEM = `${FHIR_CANONICAL_BASE}/identifier/company-rut`;
export const WORKSITE_IDENTIFIER_SYSTEM = `${FHIR_CANONICAL_BASE}/identifier/worksite`;
/** One sample Framingham per patient added by `npm run seed` (spec 010 FR-017). */
export const SEED_FRAMINGHAM_IDENTIFIER_SYSTEM = `${FHIR_CANONICAL_BASE}/identifier/seed-framingham`;

export const EXPOSURE_TYPES = { chronic: 'Chronic intermittent', sporadic: 'Sporadic' } as const;
export type ExposureType = keyof typeof EXPOSURE_TYPES;

export const WORK_SHIFTS = {
  '7x7': '7x7',
  '4x3': '4x3',
  '14x14': '14x14',
  '10x10': '10x10',
  '5x2': '5x2',
  other: 'Other',
} as const;
export type WorkShift = keyof typeof WORK_SHIFTS;

export const COMPANY_ROLES = { principal: 'Principal', contractor: 'Contractor' } as const;
export type CompanyRole = keyof typeof COMPANY_ROLES;

export const ALTITUDE_SURVEILLANCE_CODES = {
  'exposure-type': 'Exposure type',
  'worksite-altitude': 'Worksite altitude',
  fitness: 'Fitness for work',
  'fitness-decision': 'Fitness for high-altitude work',
} as const;

/** Physician's fitness decision (spec 008, research R1; docs/fhir-profiles.md). */
export const FITNESS_DECISION_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/fitness-decision`;
export const FITNESS_RESTRICTION_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/fitness-restriction`;
export const LIGHT_AT_DECISION_EXT = `${FHIR_CANONICAL_BASE}/StructureDefinition/fitness-light-at-decision`;

export const FITNESS_DECISIONS = {
  fit: 'Fit',
  'fit-with-restrictions': 'Fit with restrictions',
  'temporarily-unfit': 'Temporarily unfit',
  'permanently-unfit': 'Permanently unfit',
} as const;
export type FitnessDecisionCode = keyof typeof FITNESS_DECISIONS;

export const FITNESS_RESTRICTIONS = {
  'no-extreme-altitude': 'No work above 5,500 m',
  'no-night-shifts': 'No night shifts',
  'follow-up-3-months': 'Requires follow-up in 3 months',
  other: 'Other',
} as const;
export type FitnessRestrictionCode = keyof typeof FITNESS_RESTRICTIONS;

/** Chilean RUN/RUT identifier (CL Core example). */
export const RUN_SYSTEM = 'http://regcivil.cl/Validacion/RUN';
export const CL_CORE_DNI_TYPE = {
  system: 'https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSCodigoDNI',
  code: 'NNCHL',
} as const;

/** DICOM "Patient Record" audit event type. */
export const DCM_PATIENT_RECORD = {
  system: 'http://dicom.nema.org/resources/ontology/DCM',
  code: '110110',
  display: 'Patient Record',
} as const;
