import type { Classification, FitnessColor, Source } from '@/domain/fitness/types';

/** UI texts of the Surveillance tab (DS68–DS74, research R9). Reasons come from the engine. */

export const LIGHT_LABEL: Record<FitnessColor, string> = {
  green: 'No contraindications found',
  yellow: 'Requires medical review',
  red: 'Contraindication found',
};

export const LIGHT_CLASS: Record<FitnessColor, string> = {
  green: 'haws-fl-fit',
  yellow: 'haws-fl-review',
  red: 'haws-fl-unfit',
};

export const COLOR_WORD: Record<FitnessColor, string> = {
  green: 'green',
  yellow: 'yellow',
  red: 'red',
};

export const CLASSIFICATION_LABEL: Record<Classification, string> = {
  transitory: 'Transitory: study or treatment and re-evaluation',
  absolute: 'Absolute: relocation below 3,000 m',
  unclassified: 'Requires specialist assessment',
};

export const SOURCE_LABEL: Record<Source, string> = {
  app: 'Recorded in this app',
  sample: 'Sample data',
};

export const GREEN_TEXT =
  'All rules were checked against the latest data. Lake Louise scores are not part of the fitness light.';

/** "Needed for …" of each missing value (DS68). Keys are the engine's labels after "Missing ". */
export const NEEDED_FOR: Record<string, string> = {
  'birth date': 'Age-based rules and exam validity',
  hemoglobin: 'Polycythemia and anemia rules',
  'blood pressure': 'Hypertension rules',
  'BMI (weight and height)': 'BMI rules',
  weight: 'Creatinine clearance (Cockcroft-Gault)',
  creatinine: 'Creatinine clearance (Cockcroft-Gault)',
  triglycerides: 'Cardiovascular risk rules',
  'Framingham score': 'Cardiovascular risk rules',
};

export const reasonsCount = (n: number) => `${n} ${n === 1 ? 'reason' : 'reasons'}`;
