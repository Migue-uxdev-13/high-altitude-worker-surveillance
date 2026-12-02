import { describe, expect, it } from 'vitest';
import { evaluateFitness } from './evaluate';
import { condition, healthy, healthy45, m, TODAY } from './testSnapshots';
import type { FitnessSnapshot, RuleId } from './types';

/** Rule ids of the reasons, in order. */
const rules = (s: FitnessSnapshot) => evaluateFitness(s, TODAY).reasons.map((r) => r.rule);
const reason = (s: FitnessSnapshot, rule: RuleId) =>
  evaluateFitness(s, TODAY).reasons.find((r) => r.rule === rule);

const bp = (systolic?: number, diastolic?: number) => ({
  bloodPressure: {
    systolic,
    diastolic,
    date: '2026-10-01',
    source: 'app' as const,
    ref: 'Observation/bp',
  },
});
const normalStress = (date = '2026-01-01') => ({
  stressTest: {
    date,
    result: 'normal' as const,
    source: 'app' as const,
    ref: 'DiagnosticReport/st',
  },
});

describe('baseline', () => {
  it('a healthy 32-year-old has no reasons', () => expect(rules(healthy())).toEqual([]));
  it('a healthy 45-year-old with Framingham 3 % has no reasons', () =>
    expect(rules(healthy45())).toEqual([]));
});

describe('hemoglobin (FR-003)', () => {
  it.each([
    ['male', 18.5, []],
    ['male', 18.6, ['hb-high']],
    ['female', 17.5, []],
    ['female', 17.6, ['hb-high']],
    ['male', 12, []],
    ['male', 11.9, ['hb-low']],
    ['female', 11, []],
    ['female', 10.9, ['hb-low']],
  ] as const)('%s %d g/dL → %o', (sex, hb, expected) =>
    expect(rules(healthy({ sex, hemoglobin: m(hb, 'g/dL') }))).toEqual(expected),
  );

  it('explains value, cut-off, date, source and resource', () => {
    const r = reason(healthy({ hemoglobin: m(18.9, 'g/dL') }), 'hb-high');
    expect(r).toMatchObject({
      color: 'red',
      classification: 'transitory',
      text: 'Hemoglobin 18.9 g/dL above 18.5 (male): polycythemia',
      values: [
        {
          label: 'Hemoglobin',
          value: '18.9',
          unit: 'g/dL',
          date: '2026-10-01',
          source: 'app',
          ref: 'Observation/g/dL-18.9',
        },
      ],
    });
  });
});

describe('BMI (FR-003, FR-006)', () => {
  it.each([
    [35, []],
    [35.1, ['bmi-high']],
  ])('BMI %d → %o', (bmi, expected) =>
    expect(rules(healthy({ bmi: m(bmi, 'kg/m2') }))).toEqual(expected),
  );

  it.each([
    [29.9, 7, []],
    [30, 7, ['bmi-framingham-stress-test']],
    [35, 7, ['bmi-framingham-stress-test']],
    [32, 5, []],
    [32, 6, ['bmi-framingham-stress-test']],
    [32, 9, ['bmi-framingham-stress-test']],
  ])('BMI %d with Framingham %d % → %o', (bmi, f, expected) =>
    expect(rules(healthy45({ bmi: m(bmi, 'kg/m2'), framingham: m(f, '%') }))).toEqual(expected),
  );

  it('a normal stress test of the last year removes the stress test reason', () =>
    expect(
      rules(healthy45({ bmi: m(32, 'kg/m2'), framingham: m(7, '%'), ...normalStress() })),
    ).toEqual([]));
});

describe('Framingham ≥ 10 % (FR-003)', () => {
  const high = (extra: Partial<FitnessSnapshot> = {}) =>
    healthy45({ framingham: m(10, '%'), ...extra });
  it('9 % → no red; 10 % → red', () => {
    expect(rules(healthy45({ framingham: m(9, '%') }))).toEqual([]);
    expect(rules(high())).toEqual(['framingham-high']);
  });
  it('a normal stress test of 11 months exempts', () =>
    expect(rules(high(normalStress('2026-01-01')))).toEqual([]));
  it('a normal stress test of 13 months does not', () =>
    expect(rules(high(normalStress('2025-11-01')))).toEqual(['framingham-high']));
  it('an abnormal stress test does not', () =>
    expect(
      rules(
        high({
          stressTest: {
            date: '2026-06-01',
            result: 'abnormal',
            source: 'app',
            ref: 'DiagnosticReport/st',
          },
        }),
      ),
    ).toEqual(['framingham-high']));
  it('lipid-lowering treatment exempts', () =>
    expect(rules(high({ medicationClasses: ['lipid-lowering'] }))).toEqual([]));
});

describe('HbA1c in diabetes (FR-003)', () => {
  const dm = { conditions: [condition('diabetes', 'Diabetes mellitus type 2')] };
  it.each([
    [6.9, dm, []],
    [7, dm, ['hba1c-diabetic']],
    [7.5, {}, []],
  ])('HbA1c %d → %o', (a, extra, expected) =>
    expect(rules(healthy({ hba1c: m(a, '%'), ...extra }))).toEqual(expected),
  );
});

describe('Cockcroft-Gault (FR-003, FR-014)', () => {
  // 60 years old, creatinine 1.0: weight 54 → 60.0, 53.9 → 59.9
  const at60 = (kg: number) =>
    healthy45({ birthDate: '1966-06-01', weight: m(kg, 'kg'), creatinine: m(1, 'mg/dL') });
  it('60.0 ml/min → no red', () => expect(rules(at60(54))).toEqual([]));
  it('59.9 ml/min → red with the inputs used', () => {
    const r = reason(at60(53.9), 'creatinine-clearance');
    expect(r?.text).toBe('Creatinine clearance 59.9 ml/min below 60 (Cockcroft-Gault)');
    expect(r?.values.map((v) => v.label)).toEqual([
      'Clearance (Cockcroft-Gault)',
      'Age',
      'Sex',
      'Weight',
      'Creatinine',
    ]);
  });
});

describe('triglycerides (FR-003)', () => {
  it.each([
    [500, [], []],
    [501, [], ['triglycerides-high']],
    [700, ['lipid-lowering'], []],
  ] as const)('TG %d with %o → %o', (tg, classes, expected) =>
    expect(
      rules(healthy({ triglycerides: m(tg, 'mg/dL'), medicationClasses: [...classes] })),
    ).toEqual(expected),
  );
});

describe('blood pressure and hypertension (FR-003, FR-006)', () => {
  const htn = { conditions: [condition('hypertension', 'Hypertension')] };
  it.each([
    ['no HTA', {}, 139, 89, []],
    ['no HTA', {}, 140, 89, ['bp-high-undiagnosed']],
    ['no HTA', {}, 139, 90, ['bp-high-undiagnosed']],
    ['no HTA, systolic only', {}, 145, undefined, ['bp-high-undiagnosed']],
    ['HTA untreated', htn, 120, 80, ['hypertension-untreated']],
    ['HTA treated', { ...htn, medicationClasses: ['antihypertensive' as const] }, 139, 89, []],
    [
      'HTA treated',
      { ...htn, medicationClasses: ['antihypertensive' as const] },
      150,
      95,
      ['hypertension-uncontrolled'],
    ],
    [
      'HTA treated',
      { ...htn, medicationClasses: ['antihypertensive' as const] },
      130,
      90,
      ['hypertension-uncontrolled'],
    ],
  ])('%s, %s/%s → %o', (_, extra, sys, dia, expected) =>
    expect(rules(healthy({ ...extra, ...bp(sys, dia) }))).toEqual(expected),
  );

  it('the undiagnosed reason asks for study', () =>
    expect(reason(healthy(bp(145, 92)), 'bp-high-undiagnosed')?.text).toBe(
      'Blood pressure 145/92 mm Hg above 139/89 without a hypertension diagnosis: requires study',
    ));
});

describe('conditions (FR-004, FR-005, FR-006)', () => {
  it.each([
    ['pregnancy', 'Pregnancy', 'transitory'],
    ['sleep-apnea', 'Sleep apnea', 'transitory'],
    ['altitude-edema', 'High altitude pulmonary edema', 'transitory'],
    ['polycythemia', 'Erythrocytosis', 'transitory'],
    ['heart-failure', 'Heart failure', 'absolute'],
    ['arrhythmia', 'Cardiac arrhythmia', 'unclassified'],
    ['epilepsy', 'Epilepsy', 'unclassified'],
  ] as const)('%s confirmed → red %s; unconfirmed → yellow', (group, name, classification) => {
    expect(
      reason(healthy({ conditions: [condition(group, name)] }), 'condition-contraindication'),
    ).toMatchObject({
      color: 'red',
      classification,
    });
    expect(rules(healthy({ conditions: [condition(group, name, false)] }))).toEqual([
      'condition-unconfirmed',
    ]);
  });

  it('two codes of the same group give one reason', () =>
    expect(
      rules(
        healthy({
          conditions: [
            condition('sleep-apnea', 'Sleep apnea'),
            condition('sleep-apnea', 'Obstructive sleep apnea'),
          ],
        }),
      ),
    ).toEqual(['condition-contraindication']));

  it('an unconfirmed diagnosis next to a confirmed one is not reported', () =>
    expect(
      rules(
        healthy({
          conditions: [
            condition('epilepsy', 'Epilepsy'),
            condition('epilepsy', 'Seizure disorder', false),
          ],
        }),
      ),
    ).toEqual(['condition-contraindication']));

  it('the absolute reason names the relocation', () =>
    expect(
      reason(
        healthy({ conditions: [condition('heart-failure', 'Heart failure')] }),
        'condition-contraindication',
      )?.text,
    ).toBe('Heart failure: relocation below 3,000 m'));
});

describe('extreme altitude (FR-009, clarification 2)', () => {
  const extreme = { exposure: { worksite: 'Cumbre Andina', altitude: 5520, extreme: true } };
  it.each([
    ['no stress test', {}, ['extreme-altitude-stress-test']],
    ['normal test of 13 months', normalStress('2025-11-01'), ['extreme-altitude-stress-test']],
    [
      'abnormal test',
      {
        stressTest: {
          date: '2026-06-01',
          result: 'abnormal' as const,
          source: 'app' as const,
          ref: 'x',
        },
      },
      ['extreme-altitude-stress-test'],
    ],
    ['normal test of 11 months', normalStress('2026-01-01'), []],
  ])('%s → %o', (_, extra, expected) =>
    expect(rules(healthy({ ...extreme, ...extra }))).toEqual(expected),
  );

  it('is red and transitory with the altitude', () =>
    expect(reason(healthy(extreme), 'extreme-altitude-stress-test')).toMatchObject({
      color: 'red',
      classification: 'transitory',
      text: 'Exercise stress test required for extreme altitude (5,520 m): no normal test in the last year',
    }));

  it('a non-extreme worksite needs no stress test', () =>
    expect(
      rules(healthy({ exposure: { worksite: 'Pampa Norte', altitude: 3100, extreme: false } })),
    ).toEqual([]));
});

describe('missing and outdated data (FR-008)', () => {
  it.each([
    ['hemoglobin', { hemoglobin: undefined }, 'Missing hemoglobin'],
    ['blood pressure', { bloodPressure: undefined }, 'Missing blood pressure'],
    ['BMI', { bmi: undefined }, 'Missing BMI (weight and height)'],
    ['weight', { weight: undefined }, 'Missing weight'],
    ['creatinine', { creatinine: undefined }, 'Missing creatinine'],
    ['triglycerides', { triglycerides: undefined }, 'Missing triglycerides'],
    ['birth date', { birthDate: undefined }, 'Missing birth date'],
  ])('%s', (_, extra, text) =>
    expect(evaluateFitness(healthy(extra), TODAY).reasons.map((r) => r.text)).toContain(text),
  );

  // Framingham is needed at any age for altitude work (spec 010 FR-015)
  it.each([
    ['2007-05-10'], // 19
    ['1992-05-10'], // 34
    ['1991-05-10'], // 35
    ['1952-05-10'], // 74
    ['1951-05-10'], // 75
  ])('Framingham missing for a person born %s → yellow "Missing Framingham score"', (birthDate) => {
    const r = evaluateFitness(healthy({ birthDate, framingham: undefined }), TODAY);
    expect(r.color).toBe('yellow');
    expect(r.reasons.map((x) => x.text)).toContain('Missing Framingham score');
  });

  it.each([
    ['2025-12-01', []], // exactly 12 months
    ['2025-11-30', ['outdated-data']], // 12 months and 1 day
  ])('hemoglobin dated %s → %o', (date, expected) =>
    expect(rules(healthy({ hemoglobin: m(15, 'g/dL', date) }))).toEqual(expected),
  );

  it('an outdated red value is still red, with its date', () =>
    expect(rules(healthy({ hemoglobin: m(19, 'g/dL', '2024-11-01') }))).toEqual([
      'hb-high',
      'outdated-data',
    ]));

  it('a missing value never makes a rule pass (constitution V)', () =>
    expect(evaluateFitness(healthy({ hemoglobin: undefined }), TODAY).color).toBe('yellow'));
});

describe('sex, medications', () => {
  it('sex unknown → yellow, and no Hb or clearance cut-offs', () =>
    expect(rules(healthy({ sex: 'unknown', hemoglobin: m(19, 'g/dL') }))).toEqual([
      'sex-not-evaluable',
    ]));

  it('a medication without a code → yellow', () =>
    expect(
      reason(
        healthy({ unknownMedications: [{ name: 'Losartan 50', ref: 'MedicationStatement/1' }] }),
        'medication-unknown',
      )?.text,
    ).toBe('Medication without a recognizable code: Losartan 50'));
});
