import { describe, expect, it } from 'vitest';
import { evaluateFitness } from './evaluate';
import { condition, healthy, m, TODAY } from './testSnapshots';
import { FITNESS_DISCLAIMER, FITNESS_MESSAGE, SEREMI_NOTE } from './types';

describe('evaluateFitness: brief §8 cases (SC-002)', () => {
  it.each([
    ['green: 32 years, everything valid and normal', healthy(), 'green', []],
    [
      'red: polycythemia (Hb 17.2 → 18.9, the latest counts)',
      healthy({ hemoglobin: m(18.9, 'g/dL') }),
      'red',
      ['hb-high'],
    ],
    [
      'yellow: BP 145/92 without hypertension',
      healthy({
        bloodPressure: {
          systolic: 145,
          diastolic: 92,
          date: '2026-10-01',
          source: 'app',
          ref: 'Observation/bp',
        },
      }),
      'yellow',
      ['bp-high-undiagnosed'],
    ],
    ['red: BMI 36', healthy({ bmi: m(36, 'kg/m2') }), 'red', ['bmi-high']],
    [
      'yellow: periodic exam expired (52 years, 2 years and 2 months ago)',
      healthy({
        birthDate: '1974-06-01',
        framingham: m(4, '%'),
        lastExam: { type: 'periodic', date: '2024-10-01', ref: 'Encounter/e' },
      }),
      'yellow',
      ['exam-expired'],
    ],
    [
      'red: worksite at 5,600 m without a stress test',
      healthy({ exposure: { worksite: 'Faena 5600', altitude: 5600, extreme: true } }),
      'red',
      ['extreme-altitude-stress-test'],
    ],
  ] as const)('%s', (_, snapshot, color, rules) => {
    const r = evaluateFitness(snapshot, TODAY);
    expect(r.color).toBe(color);
    expect(r.reasons.map((x) => x.rule)).toEqual(rules);
  });

  it('Lake Louise 7 at 24 h does not change the color: acclimatization is not an input (D13)', () => {
    // The snapshot has no acclimatization fields: a Lake Louise score cannot reach the rules.
    const withScore = { ...healthy(), lakeLouise: 7 } as ReturnType<typeof healthy>;
    expect(evaluateFitness(withScore, TODAY).color).toBe('green');
  });

  it('the extreme-altitude worksite adds the SEREMI note without changing the color', () => {
    const r = evaluateFitness(
      healthy({
        exposure: { worksite: 'Cumbre Andina', altitude: 5520, extreme: true },
        stressTest: {
          date: '2026-06-01',
          result: 'normal',
          source: 'app',
          ref: 'DiagnosticReport/st',
        },
      }),
      TODAY,
    );
    expect(r.color).toBe('green');
    expect(r.notes).toEqual([SEREMI_NOTE]);
  });
});

describe('evaluateFitness: result', () => {
  it('lists every reason, red first, and takes the worst color', () => {
    const r = evaluateFitness(
      healthy({
        creatinine: undefined,
        bmi: m(36, 'kg/m2'),
        bloodPressure: {
          systolic: 150,
          diastolic: 80,
          date: '2026-10-01',
          source: 'app',
          ref: 'Observation/bp',
        },
        conditions: [condition('heart-failure', 'Heart failure')],
        lastExam: undefined,
      }),
      TODAY,
    );
    expect(r.color).toBe('red');
    expect(r.reasons.map((x) => x.rule)).toEqual([
      'bmi-high',
      'condition-contraindication',
      'bp-high-undiagnosed',
      'exam-none',
      'missing-data',
    ]);
  });

  it('a due-soon exam is yellow (US2)', () => {
    const r = evaluateFitness(
      healthy({
        birthDate: '1991-01-01',
        framingham: m(3, '%'),
        lastExam: { type: 'periodic', date: '2023-12-11', ref: 'Encounter/e' },
      }),
      TODAY,
    );
    expect(r.color).toBe('yellow');
    expect(r.reasons.map((x) => x.rule)).toEqual(['exam-due-soon']);
    expect(r.validity).toMatchObject({ status: 'due-soon', expiresOn: '2026-12-11' });
  });

  it('carries the message and the decision-support disclaimer (FR-010)', () => {
    const r = evaluateFitness(healthy(), TODAY);
    expect(r.message).toBe(FITNESS_MESSAGE);
    expect(r.disclaimer).toBe(FITNESS_DISCLAIMER);
  });

  it('is deterministic for the same snapshot and date (SC-003)', () => {
    const s = healthy({
      bmi: m(36, 'kg/m2'),
      hemoglobin: undefined,
      conditions: [condition('epilepsy', 'Epilepsy')],
    });
    expect(evaluateFitness(s, TODAY)).toEqual(evaluateFitness(s, TODAY));
  });
});
