import {
  activeConditionsFilter,
  activeMedicationFilter,
  codeParam,
  latestObservationParams,
  OBSERVATION_STATUSES,
} from './chartSearch';
import { evaluationListFilter } from './evaluationSearch';
import { currentAssignmentParams } from './occupationalSearch';
import { ALTITUDE_SCORES_SYSTEM } from './profiles';

/**
 * Bounded reads that gather the traffic-light inputs of one patient (spec 007
 * contracts/fhir-reads.md, research R1). All run in parallel; most already back the chart.
 */

type Params = Record<string, string>;

/** Newest value of each concept the rules use. */
export const FITNESS_LATEST_KEYS = [
  'hemoglobin',
  'blood-pressure',
  'systolic-bp',
  'diastolic-bp',
  'body-weight',
  'body-height',
  'bmi',
  'creatinine',
  'hba1c',
  'triglycerides',
] as const;
export type FitnessLatestKey = (typeof FITNESS_LATEST_KEYS)[number];

export type FitnessStudyKey = 'stress-test' | 'chest-xray' | 'ecg';

/** Rows of a list read: the chart's own cap (research R6b of spec 003). */
export const FITNESS_LIST_MAX = '50';

export function framinghamParams(patientId: string): Params {
  return {
    patient: patientId,
    code: `${ALTITUDE_SCORES_SYSTEM}|framingham-cl`,
    status: OBSERVATION_STATUSES,
    _sort: '-date',
    _count: '1',
  };
}

export function latestStudyParams(patientId: string, key: FitnessStudyKey): Params {
  return {
    patient: patientId,
    code: codeParam(key),
    'status:not': 'entered-in-error',
    _sort: '-date',
    _count: '1',
  };
}

/** Newest ECG (exams table, spec 008). */
export function ecgParams(patientId: string): Params {
  return latestStudyParams(patientId, 'ecg');
}

/** Newest Pittsburgh (PSQI) global score (exams table, spec 008). */
export function psqiParams(patientId: string): Params {
  return {
    patient: patientId,
    code: `${ALTITUDE_SCORES_SYSTEM}|psqi-global`,
    status: OBSERVATION_STATUSES,
    _sort: '-date',
    _count: '1',
  };
}

export type FitnessSearchName =
  | `latest:${FitnessLatestKey}`
  | 'framingham'
  | 'conditions'
  | 'medication-requests'
  | 'medication-statements'
  | `study:${FitnessStudyKey}`
  | 'evaluations'
  | 'assignments';

export interface FitnessSearch {
  name: FitnessSearchName;
  type:
    | 'Observation'
    | 'Condition'
    | 'MedicationRequest'
    | 'MedicationStatement'
    | 'DiagnosticReport'
    | 'Encounter';
  params: Params;
}

const list = (p: Params): Params => ({ ...p, _count: FITNESS_LIST_MAX });

/** The 18 reads of contracts/fhir-reads.md for one patient. */
export function fitnessSearches(patientId: string, today: string): FitnessSearch[] {
  return [
    ...FITNESS_LATEST_KEYS.map((key): FitnessSearch => ({
      name: `latest:${key}`,
      type: 'Observation',
      params: latestObservationParams(patientId, key),
    })),
    { name: 'framingham', type: 'Observation', params: framinghamParams(patientId) },
    { name: 'conditions', type: 'Condition', params: list(activeConditionsFilter(patientId)) },
    {
      name: 'medication-requests',
      type: 'MedicationRequest',
      params: list(activeMedicationFilter(patientId)),
    },
    {
      name: 'medication-statements',
      type: 'MedicationStatement',
      params: list(activeMedicationFilter(patientId)),
    },
    {
      name: 'study:stress-test',
      type: 'DiagnosticReport',
      params: latestStudyParams(patientId, 'stress-test'),
    },
    {
      name: 'study:chest-xray',
      type: 'DiagnosticReport',
      params: latestStudyParams(patientId, 'chest-xray'),
    },
    {
      name: 'evaluations',
      type: 'Encounter',
      params: { ...evaluationListFilter(patientId), _sort: '-date', _count: FITNESS_LIST_MAX },
    },
    { name: 'assignments', type: 'Observation', params: currentAssignmentParams(patientId, today) },
  ];
}
