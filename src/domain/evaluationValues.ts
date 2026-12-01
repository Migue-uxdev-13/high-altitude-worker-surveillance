import type { EvaluationType } from '@/fhir/profiles';

/**
 * Values of the new-evaluation wizard (spec 005 data-model §1 EvaluationFormValues). Inputs are kept
 * as typed text (so "17,2" survives until validation) and converted when building the resources.
 * An empty string means "not recorded".
 */

export type StudyResult = 'normal' | 'abnormal' | 'unspecified';
export type SmokingStatus = 'current' | 'former' | 'never';
export type StudyKey = 'ecg' | 'chestXray' | 'stressTest';

export interface StudyValues {
  date: string; // 'YYYY-MM-DD'
  result: StudyResult | '';
  conclusion: string;
}

export interface LakeLouiseValues {
  headache: string;
  gastrointestinal: string;
  fatigue: string;
  dizziness: string;
  functional: string;
}

export const VITAL_FIELDS = [
  'systolic',
  'diastolic',
  'heartRate',
  'temperature',
  'respiratoryRate',
  'spo2',
  'weight',
  'height',
  'bmi',
] as const;
export const LAB_FIELDS = [
  'hemoglobin',
  'hematocrit',
  'glucose',
  'creatinine',
  'hba1c',
  'totalCholesterol',
  'hdl',
  'ldl',
  'triglycerides',
] as const;
export const LLS_SYMPTOMS = ['headache', 'gastrointestinal', 'fatigue', 'dizziness'] as const;
export const STUDY_KEYS: readonly StudyKey[] = ['ecg', 'chestXray', 'stressTest'];

export type VitalField = (typeof VITAL_FIELDS)[number];
export type LabField = (typeof LAB_FIELDS)[number];

export type EvaluationFormValues = {
  uuid: string;
  type: EvaluationType | '';
  dateTime: string; // local 'YYYY-MM-DDTHH:mm'
  professional: string;
  bmiOverridden: boolean;
  sampleDate: string; // 'YYYY-MM-DD'
  lls: LakeLouiseValues;
  psqi: string;
  smoking: SmokingStatus | '';
  /** Typed by the clinician; empty means "use the app's suggestion" (D27). */
  framingham: string;
  framinghamOverridden: boolean;
  /** Set when saving with the app's suggestion, so the record says it was calculated. */
  framinghamCalculated?: boolean;
  ecg: StudyValues;
  chestXray: StudyValues;
  stressTest: StudyValues;
  /** Per numeric field: the clinician confirmed an unusual value (FR-008). Not stored as data. */
  confirmed: Record<string, boolean>;
} & Record<VitalField | LabField, string>;

const emptyStudy = (): StudyValues => ({ date: '', result: '', conclusion: '' });

export function emptyEvaluationValues(o: {
  uuid: string;
  dateTime: string;
  professional: string;
}): EvaluationFormValues {
  const blank = (keys: readonly string[]) =>
    Object.fromEntries(keys.map((k) => [k, ''])) as Record<string, string>;
  return {
    uuid: o.uuid,
    type: '',
    dateTime: o.dateTime,
    professional: o.professional,
    ...(blank(VITAL_FIELDS) as Record<VitalField, string>),
    ...(blank(LAB_FIELDS) as Record<LabField, string>),
    bmiOverridden: false,
    sampleDate: o.dateTime.slice(0, 10),
    lls: { headache: '', gastrointestinal: '', fatigue: '', dizziness: '', functional: '' },
    psqi: '',
    smoking: '',
    framingham: '',
    framinghamOverridden: false,
    ecg: emptyStudy(),
    chestXray: emptyStudy(),
    stressTest: emptyStudy(),
    confirmed: {},
  };
}

const filled = (s: string | undefined) => !!s && s.trim() !== '';

/** Lake Louise total = sum of the four symptoms (D25); undefined until all four are answered. */
export function lakeLouiseTotal(lls: LakeLouiseValues): number | undefined {
  const values = LLS_SYMPTOMS.map((k) => lls[k].trim());
  if (values.some((v) => v === '')) return undefined;
  const nums = values.map(Number);
  return nums.every((n) => Number.isInteger(n)) ? nums.reduce((a, b) => a + b, 0) : undefined;
}

export const studyHasData = (s: StudyValues) =>
  filled(s.date) || s.result !== '' || filled(s.conclusion);

/** Values recorded per wizard step 2–5 (the stepper shows "7 values"). BMI counts once. */
export function stepValueCounts(v: EvaluationFormValues): {
  vitals: number;
  laboratory: number;
  scores: number;
  studies: number;
} {
  const bp = filled(v.systolic) || filled(v.diastolic) ? 1 : 0;
  const others = (
    ['heartRate', 'temperature', 'respiratoryRate', 'spo2', 'weight', 'height'] as const
  ).filter((f) => filled(v[f])).length;
  const bmi = v.bmiOverridden ? filled(v.bmi) : filled(v.weight) && filled(v.height);
  const vitals = bp + others + (bmi ? 1 : 0);
  const laboratory = LAB_FIELDS.filter((f) => filled(v[f])).length;
  const llsAny = LLS_SYMPTOMS.some((k) => filled(v.lls[k]));
  const scores =
    (llsAny ? 1 : 0) +
    (filled(v.psqi) ? 1 : 0) +
    (v.smoking ? 1 : 0) +
    (filled(v.framingham) ? 1 : 0);
  const studies = STUDY_KEYS.filter((k) => studyHasData(v[k])).length;
  return { vitals, laboratory, scores, studies };
}

/** At least one value in steps 2–5 (an evaluation cannot be saved empty). */
export function hasAnyData(v: EvaluationFormValues): boolean {
  const c = stepValueCounts(v);
  return c.vitals + c.laboratory + c.scores + c.studies > 0;
}
