import { describe, expect, it } from 'vitest';
import {
  ecgParams,
  FITNESS_LATEST_KEYS,
  fitnessSearches,
  framinghamParams,
  latestStudyParams,
  psqiParams,
} from './fitnessSearch';

describe('fitnessSearches (contracts/fhir-reads.md)', () => {
  const searches = fitnessSearches('p1', '2026-12-01');

  it('lists the 18 bounded reads of one patient', () => {
    expect(searches).toHaveLength(18);
    expect(searches.map((s) => s.name)).toEqual([
      ...FITNESS_LATEST_KEYS.map((k) => `latest:${k}`),
      'framingham',
      'conditions',
      'medication-requests',
      'medication-statements',
      'study:stress-test',
      'study:chest-xray',
      'evaluations',
      'assignments',
    ]);
  });

  it('bounds every read by patient', () => {
    for (const s of searches) {
      const patient = s.params.patient ?? s.params.subject;
      expect(patient, s.name).toMatch(/^(Patient\/)?p1$/);
    }
  });

  it('asks one result for latest values and caps the lists at 50', () => {
    for (const s of searches) {
      const expected =
        s.name.startsWith('latest:') || s.name.startsWith('study:') || s.name === 'framingham'
          ? '1'
          : s.name === 'assignments'
            ? '2'
            : '50';
      expect(s.params._count, s.name).toBe(expected);
    }
  });

  it('reuses the chart filters', () => {
    const byName = Object.fromEntries(searches.map((s) => [s.name, s.params]));
    expect(byName['latest:hemoglobin']).toMatchObject({
      code: 'http://loinc.org|718-7',
      _sort: '-date',
    });
    expect(byName.conditions).toMatchObject({ 'clinical-status': 'active,recurrence,relapse' });
    expect(byName['medication-statements']).toMatchObject({ status: 'active' });
    expect(byName.evaluations).toMatchObject({ 'status:not': 'entered-in-error' });
    expect(byName.assignments).toMatchObject({
      code: 'http://loinc.org|11341-5',
      date: 'gt2026-12-01',
    });
  });
});

describe('exams table reads (spec 008)', () => {
  it('ecgParams reads the newest ECG without annulled reports', () =>
    expect(ecgParams('p1')).toEqual({
      patient: 'p1',
      code: 'http://loinc.org|11524-6',
      'status:not': 'entered-in-error',
      _sort: '-date',
      _count: '1',
    }));
  it('psqiParams reads the newest PSQI global score', () =>
    expect(psqiParams('p1')).toMatchObject({
      patient: 'p1',
      code: 'https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir/CodeSystem/altitude-scores|psqi-global',
      _count: '1',
    }));
});

describe('new reads', () => {
  it('framinghamParams reads the newest Framingham score', () =>
    expect(framinghamParams('p1')).toEqual({
      patient: 'p1',
      code: 'https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir/CodeSystem/altitude-scores|framingham-cl',
      status: 'final,amended,corrected',
      _sort: '-date',
      _count: '1',
    }));

  it.each([
    ['stress-test', 'http://loinc.org|18752-6'],
    ['chest-xray', 'http://loinc.org|30745-4'],
  ] as const)('latestStudyParams(%s) without annulled reports', (key, code) =>
    expect(latestStudyParams('p1', key)).toEqual({
      patient: 'p1',
      code,
      'status:not': 'entered-in-error',
      _sort: '-date',
      _count: '1',
    }),
  );
});
