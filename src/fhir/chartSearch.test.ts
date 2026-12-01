import { describe, expect, it } from 'vitest';
import {
  activeConditionsFilter,
  activeMedicationFilter,
  codeParam,
  LATEST_VITAL_SEARCHES,
  latestObservationParams,
  observationFilter,
} from './chartSearch';

const L = 'http://loinc.org|';

describe('codeParam', () => {
  it.each([
    ['spo2', `${L}2708-6,${L}59408-5`],
    ['blood-pressure', `${L}85354-9`],
    ['body-temperature', `${L}8310-5`],
    ['bmi', `${L}39156-5`],
  ])('%s → %s', (key, expected) => {
    expect(codeParam(key)).toBe(expected);
  });

  it('throws on an unknown concept', () => {
    expect(() => codeParam('nope')).toThrow('Unknown concept');
  });
});

describe('observation params', () => {
  it('filters by patient, equivalent codes and measurement statuses', () => {
    expect(observationFilter('p1', 'spo2')).toEqual({
      patient: 'p1',
      code: `${L}2708-6,${L}59408-5`,
      status: 'final,amended,corrected',
    });
  });

  it('asks only the newest result', () => {
    expect(latestObservationParams('p1', 'heart-rate')).toEqual({
      patient: 'p1',
      code: `${L}8867-4`,
      status: 'final,amended,corrected',
      _sort: '-date',
      _count: '1',
    });
  });

  it('covers the 8 tiles plus loose systolic and diastolic', () => {
    expect(LATEST_VITAL_SEARCHES).toHaveLength(10);
    for (const key of LATEST_VITAL_SEARCHES) expect(() => codeParam(key)).not.toThrow();
  });
});

describe('condition and medication filters', () => {
  it('active conditions', () => {
    expect(activeConditionsFilter('p1')).toEqual({ patient: 'p1', 'clinical-status': 'active,recurrence,relapse' });
  });
  it('active medications', () => {
    expect(activeMedicationFilter('p1')).toEqual({ patient: 'p1', status: 'active' });
  });
});
