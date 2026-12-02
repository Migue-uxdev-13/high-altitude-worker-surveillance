import { describe, expect, it } from 'vitest';
import type { ExamValidity } from './fitness/types';
import {
  BEFORE_LAST_EVALUATION_NOTE,
  decisionValidUntil,
  decisionView,
  DIFFERS_NOTE,
  differsFromLight,
  NO_VALID_EXAM_NOTE,
  validateDecision,
  type DecisionFormValues,
  type DecisionRecord,
} from './fitnessDecision';

const TODAY = '2026-12-02';
const base = (o: Partial<DecisionFormValues> = {}): DecisionFormValues => ({
  outcome: 'fit',
  restrictions: [],
  date: TODAY,
  notes: '',
  recordedBy: 'Dr. Paula Vergara',
  ...o,
});

describe('validateDecision (R5)', () => {
  it('accepts a plain Fit', () => expect(validateDecision(base(), TODAY)).toEqual({}));

  it.each([
    [{ outcome: undefined }, 'outcome', 'Choose a decision.'],
    [{ date: '' }, 'date', 'Enter the date.'],
    [{ date: '2026-12-03' }, 'date', 'The date cannot be in the future.'],
    [
      { outcome: 'fit-with-restrictions' as const },
      'restrictions',
      'Select at least one restriction.',
    ],
    [
      { outcome: 'fit-with-restrictions' as const, restrictions: ['other' as const] },
      'notes',
      'Describe the restriction.',
    ],
    [{ outcome: 'temporarily-unfit' as const }, 'notes', 'Describe the reason.'],
    [{ outcome: 'permanently-unfit' as const, notes: '   ' }, 'notes', 'Describe the reason.'],
    [{ notes: 'x'.repeat(501) }, 'notes', 'Notes can have up to 500 characters.'],
    [{ recordedBy: ' ' }, 'recordedBy', 'Enter who records the decision.'],
    [{ recordedBy: 'x'.repeat(101) }, 'recordedBy', 'Use up to 100 characters.'],
  ] as const)('%o → %s: %s', (o, field, message) =>
    expect(validateDecision(base(o as Partial<DecisionFormValues>), TODAY)[field]).toBe(message),
  );

  it.each([
    [{ outcome: 'fit-with-restrictions' as const, restrictions: ['no-night-shifts' as const] }],
    [
      {
        outcome: 'fit-with-restrictions' as const,
        restrictions: ['other' as const],
        notes: 'No driving',
      },
    ],
    [{ outcome: 'temporarily-unfit' as const, notes: 'Hemoglobin above the cut-off' }],
    [{ notes: 'x'.repeat(500), date: '2026-12-02' }],
  ])('accepts %o', (o) => expect(validateDecision(base(o), TODAY)).toEqual({}));
});

describe('decisionValidUntil (clarification 1)', () => {
  const v = (status: ExamValidity['status']): ExamValidity => ({
    status,
    expiresOn: '2028-12-01',
    chestXray: 'ok',
  });
  it.each([
    ['fit', 'valid', '2028-12-01'],
    ['fit-with-restrictions', 'due-soon', '2028-12-01'],
    ['fit', 'expired', undefined],
    ['fit', 'none', undefined],
    ['temporarily-unfit', 'valid', undefined],
    ['permanently-unfit', 'valid', undefined],
  ] as const)('%s with exam %s → %s', (outcome, status, until) =>
    expect(decisionValidUntil(outcome, v(status))).toBe(until),
  );
});

describe('differsFromLight (R4)', () => {
  it.each([
    ['fit', 'red', true],
    ['fit-with-restrictions', 'red', true],
    ['fit', 'yellow', false],
    ['fit', 'green', false],
    ['temporarily-unfit', 'green', true],
    ['permanently-unfit', 'yellow', false],
    ['temporarily-unfit', 'red', false],
    ['fit', undefined, false],
  ] as const)('%s with %s → %s', (outcome, color, differs) =>
    expect(differsFromLight(outcome, color)).toBe(differs),
  );
});

describe('decisionView (DS71)', () => {
  const record = (o: Partial<DecisionRecord> = {}): DecisionRecord => ({
    id: 'd1',
    outcome: 'fit-with-restrictions',
    restrictions: ['follow-up-3-months'],
    date: '2026-11-20',
    validUntil: '2028-11-20',
    notes: 'Repeat hemoglobin in 3 months.',
    recordedBy: 'Dr. Paula Vergara',
    lightColor: 'yellow',
    ...o,
  });

  it('shows label, tone, validity and restrictions', () =>
    expect(decisionView(record(), { today: TODAY })).toMatchObject({
      label: 'Fit with restrictions',
      tone: 'review',
      validity: { kind: 'until', date: '2028-11-20' },
      restrictions: ['Requires follow-up in 3 months'],
      systemNotes: [],
    }));

  it('an expired fitness decision says so', () =>
    expect(decisionView(record({ validUntil: '2026-12-01' }), { today: TODAY }).validity).toEqual({
      kind: 'expired',
      date: '2026-12-01',
    }));

  it('adds the system notes', () =>
    expect(
      decisionView(
        record({
          outcome: 'fit',
          restrictions: [],
          validUntil: undefined,
          lightColor: 'red',
          date: '2026-01-10',
        }),
        {
          today: TODAY,
          lastExamDate: '2026-06-01T10:00:00Z',
        },
      ).systemNotes,
    ).toEqual([DIFFERS_NOTE, BEFORE_LAST_EVALUATION_NOTE, NO_VALID_EXAM_NOTE]));

  it.each([
    ['fit', 'fit'],
    ['temporarily-unfit', 'unfit'],
    ['permanently-unfit', 'unfit'],
  ] as const)('%s → tone %s, no expiry for unfit', (outcome, tone) => {
    const v = decisionView(record({ outcome, restrictions: [], validUntil: undefined }), {
      today: TODAY,
    });
    expect(v.tone).toBe(tone);
    if (tone === 'unfit') expect(v.validity).toEqual({ kind: 'none' });
  });
});
