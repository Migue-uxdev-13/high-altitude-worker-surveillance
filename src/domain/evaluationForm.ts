import dayjs from 'dayjs';
import { checkValue, type RangeField } from './evaluationRanges';
import {
  LAB_FIELDS,
  LLS_SYMPTOMS,
  STUDY_KEYS,
  VITAL_FIELDS,
  emptyEvaluationValues,
  hasAnyData,
  stepValueCounts,
  studyHasData,
  type EvaluationFormValues,
} from './evaluationValues';
import {
  bpCategory,
  framinghamChileRisk,
  FRAMINGHAM_MAX_AGE,
  FRAMINGHAM_MIN_AGE,
  missingFraminghamInputs,
  type FraminghamInputs,
  type FraminghamSex,
} from './framingham';
import { ageInYears } from './patient';
import { computeBmi } from './vitals';

/**
 * Validation of the new-evaluation wizard (spec 005 FR-002–FR-010, data-model §1, research R12).
 * Pure: the wizard wraps it in a react-hook-form resolver. Field paths match the form ('lls.headache',
 * 'ecg.date'). Two levels for numbers: invalid blocks; unusual blocks until confirmed (FR-008).
 */

export type FieldIssue = { level: 'required' | 'invalid' | 'unusual'; message: string };
export type Issues = Record<string, FieldIssue>;

export const WIZARD_STEPS = [
  'type',
  'vitals',
  'laboratory',
  'scores',
  'studies',
  'review',
] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];
export const STEP_LABELS: Record<WizardStep, string> = {
  type: 'Type & date',
  vitals: 'Vital signs',
  laboratory: 'Laboratory',
  scores: 'Scores',
  studies: 'Studies',
  review: 'Review',
};

export const PROFESSIONAL_MAX = 100;
export const CONCLUSION_MAX = 500;

const RANGE_OF: Record<string, RangeField> = {
  ...Object.fromEntries([...VITAL_FIELDS, ...LAB_FIELDS].map((f) => [f, f])),
  psqi: 'psqi',
  framingham: 'framingham',
  'lls.headache': 'llsSymptom',
  'lls.gastrointestinal': 'llsSymptom',
  'lls.fatigue': 'llsSymptom',
  'lls.dizziness': 'llsSymptom',
  'lls.functional': 'llsSymptom',
};

export function defaultEvaluationValues(
  now: Date,
  lastProfessional = '',
  uuid: string = crypto.randomUUID(),
) {
  return emptyEvaluationValues({
    uuid,
    dateTime: dayjs(now).format('YYYY-MM-DDTHH:mm'),
    professional: lastProfessional,
  });
}

/** The BMI the evaluation records: the override, or the value calculated from weight and height. */
export function effectiveBmi(v: EvaluationFormValues): string {
  if (v.bmiOverridden) return v.bmi;
  const n = (s: string) => (s.trim() === '' ? undefined : Number(s.trim().replace(',', '.')));
  const bmi = computeBmi(n(v.weight), n(v.height));
  return bmi === undefined ? '' : String(bmi);
}

const get = (v: EvaluationFormValues, path: string): string => {
  const [a, b] = path.split('.') as [string, string | undefined];
  const value = (v as unknown as Record<string, unknown>)[a];
  return String((b ? (value as Record<string, unknown>)?.[b] : value) ?? '');
};

const isFuture = (value: string, now: Date) => dayjs(value).isAfter(dayjs(now));

export function validateEvaluation(v: EvaluationFormValues, now: Date = new Date()): Issues {
  const issues: Issues = {};
  const required = (path: string, message: string) =>
    (issues[path] = { level: 'required', message });
  const invalid = (path: string, message: string) => (issues[path] = { level: 'invalid', message });

  // Type & date
  if (!v.type) required('type', 'Select an evaluation type.');
  if (!v.dateTime) required('dateTime', 'Enter the date and time.');
  else if (!dayjs(v.dateTime).isValid()) invalid('dateTime', 'Not a valid date.');
  else if (isFuture(v.dateTime, now)) invalid('dateTime', 'Cannot be in the future.');
  const professional = v.professional.trim();
  if (!professional) required('professional', 'Enter the name of the professional.');
  else if (professional.length > PROFESSIONAL_MAX)
    invalid('professional', `Use ${PROFESSIONAL_MAX} characters or fewer.`);

  // Numbers: two levels (the BMI checked is the one that will be recorded)
  for (const [path, field] of Object.entries(RANGE_OF)) {
    const raw = path === 'bmi' ? effectiveBmi(v) : get(v, path);
    const r = checkValue(field, raw);
    if (r.level === 'invalid' || r.level === 'unusual')
      issues[path] = { level: r.level, message: r.message };
  }

  // Blood pressure: both or none; systolic above diastolic
  const sys = v.systolic.trim();
  const dia = v.diastolic.trim();
  if (sys && !dia && !issues.systolic)
    required('diastolic', 'Enter the diastolic value too, or clear both.');
  if (dia && !sys && !issues.diastolic)
    required('systolic', 'Enter the systolic value too, or clear both.');
  if (sys && dia && !issues.systolic && !issues.diastolic) {
    if (Number(sys.replace(',', '.')) <= Number(dia.replace(',', '.'))) {
      invalid('systolic', 'Systolic must be higher than diastolic.');
    }
  }

  // Laboratory sample date
  if (LAB_FIELDS.some((f) => v[f].trim() !== '')) {
    if (!v.sampleDate) required('sampleDate', 'Enter the sample date.');
    else if (isFuture(v.sampleDate, now)) invalid('sampleDate', 'Cannot be in the future.');
  }

  // Lake Louise: one symptom answered → all four
  if (LLS_SYMPTOMS.some((k) => v.lls[k].trim() !== '')) {
    for (const k of LLS_SYMPTOMS) {
      if (v.lls[k].trim() === '') required(`lls.${k}`, 'Answer all four symptoms.');
    }
  }

  // Studies: once any field is filled, date and result are required (DS50)
  for (const key of STUDY_KEYS) {
    const s = v[key];
    if (!studyHasData(s)) continue;
    if (!s.date) required(`${key}.date`, 'Enter the date.');
    else if (isFuture(s.date, now)) invalid(`${key}.date`, 'Cannot be in the future.');
    if (!s.result) required(`${key}.result`, 'Choose a result.');
    if (s.conclusion.trim().length > CONCLUSION_MAX)
      invalid(`${key}.conclusion`, `Use ${CONCLUSION_MAX} characters or fewer.`);
  }
  return issues;
}

/** Issues that prevent saving: everything but unusual values the clinician confirmed. */
export function blockingIssues(v: EvaluationFormValues, issues: Issues): Issues {
  return Object.fromEntries(
    Object.entries(issues).filter(([path, i]) => i.level !== 'unusual' || !v.confirmed[path]),
  );
}

export function stepOf(path: string): WizardStep {
  const head = path.split('.')[0] as string;
  if (['type', 'dateTime', 'professional'].includes(head)) return 'type';
  if ((VITAL_FIELDS as readonly string[]).includes(head)) return 'vitals';
  if ((LAB_FIELDS as readonly string[]).includes(head) || head === 'sampleDate')
    return 'laboratory';
  if (['lls', 'psqi', 'framingham'].includes(head)) return 'scores';
  return 'studies';
}

export type StepState = 'current' | 'done' | 'data' | 'empty' | 'error';
export type StepStatus = { step: WizardStep; label: string; state: StepState; caption: string };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Stepper state and caption per step (DS44). Errors show only for steps already visited or on review. */
export function stepStatus(
  v: EvaluationFormValues,
  issues: Issues,
  current: WizardStep,
  visited: ReadonlySet<WizardStep>,
): StepStatus[] {
  const blocking = blockingIssues(v, issues);
  const counts = stepValueCounts(v);
  const issueCount = (step: WizardStep) =>
    Object.keys(blocking).filter((p) => stepOf(p) === step).length;
  return WIZARD_STEPS.map((step) => {
    const label = STEP_LABELS[step];
    if (step === 'review')
      return {
        step,
        label,
        state: step === current ? 'current' : 'empty',
        caption: 'Check and save',
      };
    const n = issueCount(step);
    const showErrors = visited.has(step) || current === 'review';
    if (step === current) {
      const caption = step === 'type' ? 'Required' : n && showErrors ? plural(n, 'issue') : '';
      return { step, label, state: 'current', caption };
    }
    if (n && showErrors) return { step, label, state: 'error', caption: plural(n, 'issue') };
    if (step === 'type')
      return { step, label, state: n ? 'empty' : 'done', caption: n ? 'Required' : 'Complete' };
    const count = counts[step === 'laboratory' ? 'laboratory' : step];
    return count
      ? { step, label, state: 'data', caption: plural(count, 'value') }
      : { step, label, state: 'empty', caption: 'No data' };
  });
}

/** Why Save evaluation is disabled, or undefined when the evaluation can be saved (DS45, DS51). */
export function blockedReason(v: EvaluationFormValues, issues: Issues): string | undefined {
  const blocking = blockingIssues(v, issues);
  const steps = new Set(Object.keys(blocking).map(stepOf));
  if (steps.size) return `Fix ${plural(steps.size, 'step')} before saving`;
  if (!hasAnyData(v)) return 'Add at least one measurement, score or study';
  return undefined;
}

// ---- Framingham suggestion (D27) ----

export interface FraminghamContext {
  gender?: 'male' | 'female' | 'other' | 'unknown';
  birthDate?: string;
  /** From the patient's active conditions; undefined while they load. */
  diabetes?: boolean;
}

export type FraminghamSuggestion =
  | { status: 'ready'; risk: number; inputs: string }
  | { status: 'missing'; missing: string[] }
  | { status: 'not-applicable'; reason: string };

const numOf = (s: string) => (s.trim() === '' ? undefined : Number(s.trim().replace(',', '.')));

/** The app's suggested Framingham % for this evaluation, or why there is none. */
export function framinghamSuggestion(
  v: EvaluationFormValues,
  ctx: FraminghamContext,
): FraminghamSuggestion {
  if (ctx.gender && ctx.gender !== 'male' && ctx.gender !== 'female') {
    return { status: 'not-applicable', reason: 'The Chilean table needs sex male or female.' };
  }
  const when = v.dateTime && dayjs(v.dateTime).isValid() ? dayjs(v.dateTime).toDate() : new Date();
  const age = ageInYears(ctx.birthDate, when);
  if (age !== undefined && (age < FRAMINGHAM_MIN_AGE || age > FRAMINGHAM_MAX_AGE)) {
    return {
      status: 'not-applicable',
      reason: `The Chilean table applies to ages ${FRAMINGHAM_MIN_AGE}–${FRAMINGHAM_MAX_AGE} (patient is ${age}). Type the value from your protocol: it is needed at any age.`,
    };
  }
  const issues = validateEvaluation(v);
  const valid = (path: string, value: string) =>
    issues[path]?.level === 'invalid' ? undefined : numOf(value);
  const partial: Partial<FraminghamInputs> = {
    sex: ctx.gender as FraminghamSex | undefined,
    age,
    totalCholesterol: valid('totalCholesterol', v.totalCholesterol),
    hdl: valid('hdl', v.hdl),
    systolic: issues.systolic || issues.diastolic ? undefined : numOf(v.systolic),
    diastolic: issues.systolic || issues.diastolic ? undefined : numOf(v.diastolic),
    smoker: v.smoking ? v.smoking === 'current' : undefined,
    diabetes: ctx.diabetes,
  };
  const missing = missingFraminghamInputs(partial);
  if (missing.length) return { status: 'missing', missing };
  const i = partial as FraminghamInputs;
  const risk = framinghamChileRisk(i);
  if (risk === undefined) return { status: 'missing', missing: ['valid values'] };
  const inputs = [
    `${i.age} y`,
    i.sex,
    `TC ${i.totalCholesterol}`,
    `HDL ${i.hdl}`,
    `BP ${i.systolic}/${i.diastolic} (${bpCategory(i.systolic, i.diastolic)})`,
    i.diabetes ? 'diabetes' : 'no diabetes',
    i.smoker ? 'current smoker' : 'non-smoker',
  ].join(', ');
  return { status: 'ready', risk, inputs };
}

/** The Framingham % the evaluation records: the clinician's value, or the suggestion. */
export function effectiveFramingham(v: EvaluationFormValues, s: FraminghamSuggestion): string {
  if (v.framinghamOverridden) return v.framingham;
  return s.status === 'ready' ? String(s.risk) : '';
}

/** Values to save: the suggestion is written in and marked as calculated (D27). */
export function withFraminghamSuggestion(
  v: EvaluationFormValues,
  s: FraminghamSuggestion,
): EvaluationFormValues {
  if (v.framinghamOverridden || s.status !== 'ready') return { ...v, framinghamCalculated: false };
  return { ...v, framingham: String(s.risk), framinghamCalculated: true };
}

const MISSING_WHERE: Record<string, string> = {
  'total cholesterol': 'Laboratory step',
  HDL: 'Laboratory step',
  'blood pressure': 'Vital signs step',
  'smoking status': 'this step',
  'diabetes status': 'loading the active conditions',
  sex: 'patient record',
  age: 'patient record',
};

/** "total cholesterol and HDL (Laboratory step), blood pressure (Vital signs step)" (EvaluationWizardScoresMissing). */
export function missingWithSteps(missing: string[]): string {
  const groups = new Map<string, string[]>();
  for (const m of missing) {
    const where = MISSING_WHERE[m] ?? '';
    groups.set(where, [...(groups.get(where) ?? []), m]);
  }
  return [...groups.entries()]
    .map(([where, items]) => {
      const list =
        items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0];
      return where ? `${list} (${where})` : list;
    })
    .join(', ');
}
