import type { DiagnosticReport } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { buildDecision, decisionsParams, readDecision } from './fitnessDecision';

const BASE = 'https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir';
const NOW = new Date('2026-12-02T13:00:00Z');

describe('decisionsParams', () => {
  it('reads the newest decisions by the local code, without annulled ones', () =>
    expect(decisionsParams('p1')).toEqual({
      patient: 'p1',
      code: `${BASE}/CodeSystem/altitude-surveillance|fitness-decision`,
      'status:not': 'entered-in-error',
      _sort: '-date',
      _count: '10',
    }));
});

describe('buildDecision (research R1)', () => {
  const report = buildDecision({
    patientId: 'p1',
    values: {
      outcome: 'fit-with-restrictions',
      restrictions: ['follow-up-3-months', 'no-night-shifts'],
      date: '2026-12-02',
      notes: '  Repeat hemoglobin in 3 months. ',
      recordedBy: ' Dr. Paula Vergara ',
    },
    validUntil: '2028-12-01',
    lightColor: 'red',
    encounterId: 'enc-1',
    now: NOW,
  });

  it('is a tagged DiagnosticReport with the local code', () => {
    expect(report).toMatchObject({
      resourceType: 'DiagnosticReport',
      status: 'final',
      meta: { tag: [{ code: 'app' }] },
      code: {
        coding: [{ system: `${BASE}/CodeSystem/altitude-surveillance`, code: 'fitness-decision' }],
      },
      category: [{ coding: [{ code: 'fitness' }] }],
      subject: { reference: 'Patient/p1' },
      encounter: { reference: 'Encounter/enc-1' },
      issued: '2026-12-02T13:00:00.000Z',
    });
  });

  it('stores the period, performer, notes, decision, restrictions and light color', () => {
    expect(report.effectivePeriod).toEqual({ start: '2026-12-02', end: '2028-12-01' });
    expect(report.performer).toEqual([{ display: 'Dr. Paula Vergara' }]);
    expect(report.conclusion).toBe('Repeat hemoglobin in 3 months.');
    expect(report.conclusionCode?.map((c) => c.coding?.[0]?.code)).toEqual([
      'fit-with-restrictions',
      'follow-up-3-months',
      'no-night-shifts',
    ]);
    expect(report.extension).toEqual([
      { url: `${BASE}/StructureDefinition/fitness-light-at-decision`, valueCode: 'red' },
    ]);
  });

  it('an unfit decision has no end, no restrictions and no empty notes', () => {
    const r = buildDecision({
      patientId: 'p1',
      values: {
        outcome: 'temporarily-unfit',
        restrictions: ['other'],
        date: '2026-12-02',
        notes: 'Hb high',
        recordedBy: 'Dr. X',
      },
      now: NOW,
    });
    expect(r.effectivePeriod).toEqual({ start: '2026-12-02' });
    expect(r.conclusionCode).toHaveLength(1);
    expect(r.extension).toBeUndefined();
    expect(r.encounter).toBeUndefined();
  });

  it('round-trips through readDecision', () =>
    expect(readDecision({ ...report, id: 'd1' })).toEqual({
      id: 'd1',
      outcome: 'fit-with-restrictions',
      restrictions: ['follow-up-3-months', 'no-night-shifts'],
      date: '2026-12-02',
      validUntil: '2028-12-01',
      notes: 'Repeat hemoglobin in 3 months.',
      recordedBy: 'Dr. Paula Vergara',
      lightColor: 'red',
      encounterId: 'enc-1',
    }));
});

describe('readDecision', () => {
  const valid = {
    ...buildDecision({
      patientId: 'p1',
      values: {
        outcome: 'fit',
        restrictions: [],
        date: '2026-12-02',
        notes: '',
        recordedBy: 'Dr. X',
      },
      now: NOW,
    }),
    id: 'd2',
  };
  it.each([
    ['without the project tag', { ...valid, meta: {} }],
    ['annulled', { ...valid, status: 'entered-in-error' as const }],
    [
      'with another code',
      { ...valid, code: { coding: [{ system: 'http://loinc.org', code: '18752-6' }] } },
    ],
    ['without a decision code', { ...valid, conclusionCode: [] }],
  ])('ignores a report %s', (_, r) => expect(readDecision(r as DiagnosticReport)).toBeUndefined());
});
