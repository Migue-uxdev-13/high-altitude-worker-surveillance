import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { MAX_DEPENDENTS } from './patientTransactions';
import { planSeedReset, resetLine } from './seedReset';
import { PROJECT_TAG_SYSTEM } from './tags';

const patient = (code?: string): Patient & { id: string } => ({
  resourceType: 'Patient',
  id: 'p1',
  meta: code ? { tag: [{ system: PROJECT_TAG_SYSTEM, code }] } : undefined,
});
const deps = [
  { type: 'Encounter', id: 'e1' },
  { type: 'Observation', id: 'o1' },
  { type: 'AuditEvent', id: 'a1' },
];

describe('planSeedReset (FR-013, data-model §5)', () => {
  it('is absent when no patient has the RUT', () => {
    expect(planSeedReset(undefined, [], 0)).toEqual({ kind: 'absent' });
  });

  it('deletes a seed patient whose records are all seed, keeping audit events', () => {
    const p = planSeedReset(patient('seed'), deps, 0);
    expect(p).toEqual({
      kind: 'delete',
      plan: {
        patientId: 'p1',
        dependents: [
          { type: 'Encounter', id: 'e1' },
          { type: 'Observation', id: 'o1' },
        ],
        tooMany: false,
      },
    });
    expect(resetLine(p, false)).toBe('would delete 3 records');
    expect(resetLine(p, true)).toBe('deleted 3 records');
  });

  it('skips a patient with records created in the app', () => {
    const p = planSeedReset(patient('seed'), deps, 1);
    expect(p).toEqual({ kind: 'skip', reason: 'has records created in the app' });
    expect(resetLine(p, false)).toBe('skipped: has records created in the app');
  });

  it.each([['app'], [undefined]])('skips a patient tagged %s (not the seed)', (code) => {
    expect(planSeedReset(patient(code), deps, 0)).toEqual({
      kind: 'skip',
      reason: 'not created by the seed',
    });
  });

  it('skips when there are too many linked records', () => {
    const many = Array.from({ length: MAX_DEPENDENTS }, (_, i) => ({
      type: 'Observation',
      id: `o${i}`,
    }));
    expect(planSeedReset(patient('seed'), many, 0).kind).toBe('skip');
  });

  it('prints "not found" for an absent patient', () => {
    expect(resetLine({ kind: 'absent' }, false)).toBe('not found');
  });
});

describe('planSeedReset with linked records', () => {
  it('deletes a calculated BMI before its weight and height', () => {
    const p = planSeedReset(
      patient('seed'),
      [
        { type: 'Observation', id: 'w' },
        { type: 'Observation', id: 'h' },
        { type: 'Observation', id: 'bmi', refs: ['Observation/w', 'Observation/h'] },
      ],
      0,
    );
    expect(p.kind === 'delete' && p.plan.phases).toEqual([[{ type: 'Observation', id: 'bmi' }]]);
    expect(resetLine(p, false)).toBe('would delete 4 records');
  });
});
