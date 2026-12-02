import type { ConditionFact, ConditionGroup, FitnessSnapshot, Measured } from './types';

/** Fixed "today" of the engine tests. */
export const TODAY = '2026-12-01';
const RECENT = '2026-10-01';

export const m = (value: number, unit: string, date = RECENT): Measured => ({
  value,
  unit,
  date,
  source: 'app',
  ref: `Observation/${unit}-${value}`,
});

export const condition = (
  group: ConditionGroup,
  name: string,
  confirmed = true,
): ConditionFact => ({
  group,
  confirmed,
  name,
  date: '2025-03-01',
  source: 'sample',
  ref: `Condition/${group}`,
});

/**
 * A 32-year-old man with every needed value recent and normal, a valid periodic exam and a
 * chest X-ray of under 5 years: green (brief §8, first case).
 */
export function healthy(overrides: Partial<FitnessSnapshot> = {}): FitnessSnapshot {
  return {
    sex: 'male',
    birthDate: '1994-05-10',
    hemoglobin: m(15.2, 'g/dL'),
    bloodPressure: {
      systolic: 120,
      diastolic: 78,
      date: RECENT,
      source: 'app',
      ref: 'Observation/bp',
    },
    weight: m(78, 'kg'),
    height: m(178, 'cm'),
    bmi: m(24.6, 'kg/m2'),
    creatinine: m(0.9, 'mg/dL'),
    hba1c: m(5.4, '%'),
    triglycerides: m(120, 'mg/dL'),
    // Needed at any age for altitude work (spec 010 FR-015)
    framingham: m(1, '%'),
    conditions: [],
    medicationClasses: [],
    unknownMedications: [],
    chestXray: { date: '2025-01-10', result: 'normal', source: 'app', ref: 'DiagnosticReport/xr' },
    lastExam: { type: 'periodic', date: '2026-01-15', ref: 'Encounter/exam' },
    ...overrides,
  };
}

/** Same person at 45, with a Framingham score of 3 %. */
export const healthy45 = (overrides: Partial<FitnessSnapshot> = {}) =>
  healthy({ birthDate: '1981-05-10', framingham: m(3, '%'), ...overrides });
