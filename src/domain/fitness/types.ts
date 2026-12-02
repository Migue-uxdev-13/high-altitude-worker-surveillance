/**
 * Types of the fitness engine (spec 007, data-model.md). Everything lives in memory: the traffic
 * light and the validity are computed when shown and never stored (D15, constitution V).
 */

export type Source = 'app' | 'sample';
export type Sex = 'male' | 'female' | 'unknown';

/** A measured value already in its canonical unit and within the physiological range (R6). */
export interface Measured {
  value: number;
  unit: string;
  date: string;
  source: Source;
  /** Resource of origin, e.g. "Observation/123" (constitution IV). */
  ref: string;
  /** Id of the app evaluation (Encounter) the value belongs to, for "Open evaluation" (spec 008). */
  encounter?: string;
}

export interface BloodPressureFact {
  systolic?: number;
  diastolic?: number;
  date: string;
  source: Source;
  ref: string;
}

export type ConditionGroup =
  | 'pregnancy'
  | 'sleep-apnea'
  | 'altitude-edema'
  | 'polycythemia'
  | 'heart-failure'
  | 'arrhythmia'
  | 'epilepsy'
  | 'hypertension'
  | 'diabetes';

export interface ConditionFact {
  group: ConditionGroup;
  confirmed: boolean;
  name: string;
  date?: string;
  source: Source;
  ref: string;
}

export type MedicationClass = 'antihypertensive' | 'lipid-lowering' | 'hypoglycemic';

export type StudyResult = 'normal' | 'abnormal' | 'unspecified';

export interface StudyFact {
  date: string;
  result: StudyResult;
  source: Source;
  ref: string;
  encounter?: string;
}

export type OccupationalExamType = 'pre-employment' | 'periodic' | 'sporadic' | 'extreme-altitude';

export interface ExamFact {
  type: OccupationalExamType;
  date: string;
  ref: string;
}

export interface ExposureFact {
  worksite: string;
  altitude?: number;
  extreme: boolean;
}

export interface FitnessSnapshot {
  sex: Sex;
  birthDate?: string;
  hemoglobin?: Measured;
  bloodPressure?: BloodPressureFact;
  weight?: Measured;
  height?: Measured;
  bmi?: Measured;
  creatinine?: Measured;
  hba1c?: Measured;
  triglycerides?: Measured;
  framingham?: Measured;
  conditions: ConditionFact[];
  medicationClasses: MedicationClass[];
  unknownMedications: { name: string; ref: string }[];
  stressTest?: StudyFact;
  chestXray?: StudyFact;
  lastExam?: ExamFact;
  exposure?: ExposureFact;
}

/** Stable rule identifiers, in catalog order (contracts/fitness-engine.md). */
export const RULE_ORDER = [
  'hb-high',
  'hb-low',
  'bmi-high',
  'framingham-high',
  'hba1c-diabetic',
  'creatinine-clearance',
  'triglycerides-high',
  'hypertension-untreated',
  'hypertension-uncontrolled',
  'condition-contraindication',
  'extreme-altitude-stress-test',
  'bp-high-undiagnosed',
  'bmi-framingham-stress-test',
  'exam-expired',
  'exam-due-soon',
  'exam-none',
  'chest-xray-old',
  'chest-xray-none',
  'condition-unconfirmed',
  'medication-unknown',
  'sex-not-evaluable',
  'missing-data',
  'outdated-data',
] as const;

export type RuleId = (typeof RULE_ORDER)[number];
export type ReasonColor = 'red' | 'yellow';
export type FitnessColor = 'green' | 'yellow' | 'red';
export type Classification = 'transitory' | 'absolute' | 'unclassified';

export interface ReasonValue {
  label: string;
  value: string;
  unit?: string;
  date?: string;
  source?: Source;
  ref?: string;
  encounter?: string;
}

export interface Reason {
  rule: RuleId;
  color: ReasonColor;
  text: string;
  values: ReasonValue[];
  /** Red reasons only (FR-002). */
  classification?: Classification;
}

export type ValidityStatus = 'valid' | 'due-soon' | 'expired' | 'none';
export type ChestXrayStatus = 'ok' | 'older-than-5-years' | 'none';

export interface ExamValidity {
  exam?: ExamFact;
  intervalYears?: 1 | 2 | 3;
  expiresOn?: string;
  status: ValidityStatus;
  chestXray: ChestXrayStatus;
  chestXrayDate?: string;
}

export interface FitnessResult {
  color: FitnessColor;
  reasons: Reason[];
  notes: string[];
  message: typeof FITNESS_MESSAGE;
  disclaimer: typeof FITNESS_DISCLAIMER;
  validity: ExamValidity;
}

export const FITNESS_MESSAGE = 'Evaluated on recorded conditions';
export const FITNESS_DISCLAIMER = 'Decision support. Fitness for work is signed by a physician.';
export const SEREMI_NOTE = 'Verify SEREMI authorization (MINSAL responsibility)';
