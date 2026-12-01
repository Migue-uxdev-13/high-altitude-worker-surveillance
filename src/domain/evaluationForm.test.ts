import { describe, expect, it } from 'vitest';
import {
  blockedReason,
  blockingIssues,
  defaultEvaluationValues,
  effectiveBmi,
  effectiveFramingham,
  missingWithSteps,
  framinghamSuggestion,
  withFraminghamSuggestion,
  stepOf,
  stepStatus,
  validateEvaluation,
  type WizardStep,
} from './evaluationForm';
import {
  emptyEvaluationValues,
  hasAnyData,
  lakeLouiseTotal,
  type EvaluationFormValues,
} from './evaluationValues';

const NOW = new Date(2026, 11, 1, 10, 0);

function values(patch: Partial<EvaluationFormValues> = {}): EvaluationFormValues {
  return {
    ...emptyEvaluationValues({
      uuid: 'u',
      dateTime: '2026-12-01T09:40',
      professional: 'Dr. Paula Vergara',
    }),
    type: 'periodic',
    ...patch,
  };
}
const issues = (v: EvaluationFormValues) => validateEvaluation(v, NOW);

describe('defaults', () => {
  it('starts now, with the last professional and a uuid', () => {
    const v = defaultEvaluationValues(NOW, 'Enf. Daniela Soto', 'fixed');
    expect(v).toMatchObject({
      uuid: 'fixed',
      dateTime: '2026-12-01T10:00',
      professional: 'Enf. Daniela Soto',
      sampleDate: '2026-12-01',
      type: '',
    });
  });
});

describe('Type & date', () => {
  it('requires type and professional', () => {
    const i = issues(values({ type: '', professional: '  ' }));
    expect(i.type?.message).toBe('Select an evaluation type.');
    expect(i.professional?.message).toBe('Enter the name of the professional.');
  });

  it.each([
    ['2026-12-01T10:01', 'Cannot be in the future.'],
    ['2026-12-01T10:00', undefined],
    ['2020-01-01T08:00', undefined],
  ])('date %s → %s', (dateTime, message) => {
    expect(issues(values({ dateTime })).dateTime?.message).toBe(message);
  });

  it('limits the professional to 100 characters', () => {
    expect(issues(values({ professional: 'x'.repeat(100) })).professional).toBeUndefined();
    expect(issues(values({ professional: 'x'.repeat(101) })).professional?.level).toBe('invalid');
  });
});

describe('numbers in two levels', () => {
  it('marks an unusual value and lets a confirmation unblock it', () => {
    const v = values({ hemoglobin: '26' });
    expect(issues(v).hemoglobin).toEqual({
      level: 'unusual',
      message: 'Unusual value (plausible range 3–25 g/dL).',
    });
    expect(blockingIssues(v, issues(v)).hemoglobin).toBeDefined();
    const confirmed = { ...v, confirmed: { hemoglobin: true } };
    expect(blockingIssues(confirmed, issues(confirmed)).hemoglobin).toBeUndefined();
  });

  it('blocks an invalid value even if "confirmed"', () => {
    const v = values({ glucose: '0', confirmed: { glucose: true } });
    expect(blockingIssues(v, issues(v)).glucose?.level).toBe('invalid');
  });

  it('accepts the decimal comma', () => {
    expect(issues(values({ hemoglobin: '17,2' })).hemoglobin).toBeUndefined();
  });

  it('checks the calculated BMI and the override', () => {
    expect(effectiveBmi(values({ weight: '80', height: '175' }))).toBe('26.1');
    expect(
      effectiveBmi(values({ weight: '80', height: '175', bmi: '30', bmiOverridden: true })),
    ).toBe('30');
    expect(issues(values({ weight: '200', height: '120' })).bmi?.level).toBe('unusual');
  });
});

describe('blood pressure', () => {
  it.each([
    [{ systolic: '128' }, 'diastolic', 'Enter the diastolic value too, or clear both.'],
    [{ diastolic: '82' }, 'systolic', 'Enter the systolic value too, or clear both.'],
    [{ systolic: '80', diastolic: '82' }, 'systolic', 'Systolic must be higher than diastolic.'],
    [{ systolic: '82', diastolic: '82' }, 'systolic', 'Systolic must be higher than diastolic.'],
  ] as const)('%o → %s', (patch, path, message) => {
    expect(issues(values(patch))[path]?.message).toBe(message);
  });

  it('accepts a complete reading', () => {
    const i = issues(values({ systolic: '128', diastolic: '82' }));
    expect(i.systolic).toBeUndefined();
    expect(i.diastolic).toBeUndefined();
  });
});

describe('Lake Louise', () => {
  it('requires the four symptoms once one is answered', () => {
    const i = issues(
      values({
        lls: { headache: '1', gastrointestinal: '', fatigue: '0', dizziness: '', functional: '' },
      }),
    );
    expect(Object.keys(i).sort()).toEqual(['lls.dizziness', 'lls.gastrointestinal']);
  });

  it.each([
    [{ headache: '1', gastrointestinal: '0', fatigue: '0', dizziness: '0', functional: '3' }, 1],
    [{ headache: '3', gastrointestinal: '3', fatigue: '3', dizziness: '3', functional: '' }, 12],
    [
      { headache: '1', gastrointestinal: '', fatigue: '0', dizziness: '0', functional: '' },
      undefined,
    ],
  ])('total of %o is %s', (lls, total) => expect(lakeLouiseTotal(lls)).toBe(total));

  it('rejects a symptom outside 0–3', () => {
    const i = issues(
      values({
        lls: { headache: '4', gastrointestinal: '0', fatigue: '0', dizziness: '0', functional: '' },
      }),
    );
    expect(i['lls.headache']?.level).toBe('invalid');
  });
});

describe('studies', () => {
  it('requires date and result once any field is filled', () => {
    const i = issues(
      values({ stressTest: { date: '', result: '', conclusion: 'Ischemic changes' } }),
    );
    expect(i['stressTest.date']?.message).toBe('Enter the date.');
    expect(i['stressTest.result']?.message).toBe('Choose a result.');
  });

  it('rejects a future study date and a long conclusion', () => {
    const i = issues(
      values({ ecg: { date: '2026-12-02', result: 'normal', conclusion: 'x'.repeat(501) } }),
    );
    expect(i['ecg.date']?.message).toBe('Cannot be in the future.');
    expect(i['ecg.conclusion']?.level).toBe('invalid');
  });

  it('ignores an untouched study', () => {
    expect(Object.keys(issues(values()))).toEqual([]);
  });
});

describe('laboratory sample date', () => {
  it('cannot be in the future when results are entered', () => {
    expect(issues(values({ hemoglobin: '15', sampleDate: '2026-12-02' })).sampleDate?.message).toBe(
      'Cannot be in the future.',
    );
    expect(issues(values({ sampleDate: '2026-12-02' })).sampleDate).toBeUndefined();
  });
});

describe('saving', () => {
  it('needs at least one value in steps 2–5', () => {
    const v = values();
    expect(hasAnyData(v)).toBe(false);
    expect(blockedReason(v, issues(v))).toBe('Add at least one measurement, score or study');
  });

  it('counts the steps with blocking issues', () => {
    const v = values({ type: '', hemoglobin: '26', systolic: '128' });
    expect(blockedReason(v, issues(v))).toBe('Fix 3 steps before saving');
  });

  it('can save a valid evaluation', () => {
    const v = values({ heartRate: '72' });
    expect(blockedReason(v, issues(v))).toBeUndefined();
  });
});

describe('stepper', () => {
  it.each([
    ['type', 'type'],
    ['professional', 'type'],
    ['diastolic', 'vitals'],
    ['sampleDate', 'laboratory'],
    ['lls.headache', 'scores'],
    ['ecg.date', 'studies'],
  ])('%s belongs to %s', (path, step) => expect(stepOf(path)).toBe(step));

  it('shows current, data, empty, errors and review', () => {
    const v = values({ heartRate: '72', spo2: '93', hemoglobin: '26' });
    const visited = new Set<WizardStep>(['type', 'vitals', 'laboratory']);
    const s = stepStatus(v, issues(v), 'scores', visited);
    expect(s.map((x) => [x.step, x.state, x.caption])).toEqual([
      ['type', 'done', 'Complete'],
      ['vitals', 'data', '2 values'],
      ['laboratory', 'error', '1 issue'],
      ['scores', 'current', ''],
      ['studies', 'empty', 'No data'],
      ['review', 'empty', 'Check and save'],
    ]);
  });

  it('hides errors of steps not visited until review', () => {
    const v = values({ type: '' });
    expect(stepStatus(v, issues(v), 'vitals', new Set())[0]?.state).toBe('empty');
    expect(stepStatus(v, issues(v), 'review', new Set())[0]?.state).toBe('error');
  });
});

describe('framinghamSuggestion (D27)', () => {
  const ctx = { gender: 'male' as const, birthDate: '1988-03-03', diabetes: false };
  const ready = values({
    dateTime: '2026-12-01T09:40',
    totalCholesterol: '190',
    hdl: '50',
    systolic: '128',
    diastolic: '82',
    smoking: 'never',
  });

  it('suggests the Chilean Framingham % with the inputs used', () => {
    const s = framinghamSuggestion(ready, ctx);
    expect(s).toEqual({
      status: 'ready',
      risk: 0.6,
      inputs: '38 y, male, TC 190, HDL 50, BP 128/82 (normal), no diabetes, non-smoker',
    });
  });

  it('lists what is missing', () => {
    expect(framinghamSuggestion(values(), ctx)).toEqual({
      status: 'missing',
      missing: ['total cholesterol', 'HDL', 'blood pressure', 'smoking status'],
    });
    expect(framinghamSuggestion(ready, { ...ctx, diabetes: undefined })).toEqual({
      status: 'missing',
      missing: ['diabetes status'],
    });
  });

  it('does not apply outside 35–74 years or without male/female', () => {
    expect(framinghamSuggestion(ready, { ...ctx, birthDate: '2000-01-01' }).status).toBe(
      'not-applicable',
    );
    expect(framinghamSuggestion(ready, { ...ctx, gender: 'unknown' }).status).toBe(
      'not-applicable',
    );
  });

  it('ignores invalid lab values', () => {
    expect(framinghamSuggestion({ ...ready, hdl: '0' }, ctx)).toEqual({
      status: 'missing',
      missing: ['HDL'],
    });
  });

  it('records the suggestion unless the clinician typed a value', () => {
    const s = framinghamSuggestion(ready, ctx);
    expect(effectiveFramingham(ready, s)).toBe('0.6');
    expect(withFraminghamSuggestion(ready, s)).toMatchObject({
      framingham: '0.6',
      framinghamCalculated: true,
    });
    const typed = { ...ready, framingham: '5', framinghamOverridden: true };
    expect(effectiveFramingham(typed, s)).toBe('5');
    expect(withFraminghamSuggestion(typed, s)).toMatchObject({
      framingham: '5',
      framinghamCalculated: false,
    });
  });
});

describe('missingWithSteps', () => {
  it.each([
    [
      ['total cholesterol', 'HDL', 'blood pressure'],
      'total cholesterol and HDL (Laboratory step), blood pressure (Vital signs step)',
    ],
    [['smoking status'], 'smoking status (this step)'],
    [['valid values'], 'valid values'],
  ])('%o → %s', (missing, text) => expect(missingWithSteps(missing)).toBe(text));
});
