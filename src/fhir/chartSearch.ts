import { conceptByKey } from './codes';

/**
 * Search parameters of the patient chart (spec 003 contracts/fhir-interactions.md, research R1, R2,
 * R4, R6). Every search is bounded by patient and, for Observation, by code (constitution VII).
 */

type Params = Record<string, string>;

/** Observation statuses that count as a measurement (FR-016). */
export const OBSERVATION_STATUSES = 'final,amended,corrected';

/** `system|code` list of a catalog concept and its equivalents (constitution II). */
export function codeParam(key: string): string {
  const concept = conceptByKey(key);
  if (!concept) throw new Error(`Unknown concept: ${key}`);
  return concept.equivalents.map((c) => `${c.system}|${c.code}`).join(',');
}

/** Observations of one concept for a patient, without paging (for searchByOffset). */
export function observationFilter(patientId: string, key: string): Params {
  return { patient: patientId, code: codeParam(key), status: OBSERVATION_STATUSES };
}

/** Newest measurement of one concept: answers in ~0.1–0.4 s (one result). */
export function latestObservationParams(patientId: string, key: string): Params {
  return { ...observationFilter(patientId, key), _sort: '-date', _count: '1' };
}

/**
 * The 10 newest-value searches of the vital signs section: the 8 tiles plus loose systolic and
 * diastolic readings, which back up the blood pressure panel (research R2).
 */
export const LATEST_VITAL_SEARCHES = [
  'spo2',
  'blood-pressure',
  'systolic-bp',
  'diastolic-bp',
  'heart-rate',
  'respiratory-rate',
  'body-temperature',
  'body-weight',
  'body-height',
  'bmi',
] as const;

export type LatestVitalSearch = (typeof LATEST_VITAL_SEARCHES)[number];

export function activeConditionsFilter(patientId: string): Params {
  return { patient: patientId, 'clinical-status': 'active,recurrence,relapse' };
}

export function activeMedicationFilter(patientId: string): Params {
  return { patient: patientId, status: 'active' };
}

/** Stable sort for searchByOffset where the visible order comes from the domain. */
export const BY_ID = '_id';
export const NEWEST_FIRST = '-date';
/** Upper bound of rows per section (research R6b). */
export const SECTION_MAX = 50;
export const HISTORY_PAGE_SIZE = 10;
