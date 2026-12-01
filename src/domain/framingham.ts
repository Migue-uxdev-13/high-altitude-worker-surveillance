/**
 * 10-year coronary heart disease risk with the Framingham function adapted for Chile (D27).
 *
 * Source: Icaza G, Núñez L, Marrugat J, et al. "Estimación de riesgo de enfermedad coronaria
 * mediante la función de Framingham adaptada para la población chilena". Rev Méd Chile 2009;
 * 137:1273-1282 (the table MINSAL uses in the Programa de Salud Cardiovascular):
 * - Coefficients: Wilson et al. 1998 (Circulation 97:1837-47), categorical model with total
 *   cholesterol, as reproduced in Table 1 of Icaza 2009.
 * - Chilean calibration: prevalence of each category in Chile (Table 1, Encuesta Nacional de
 *   Salud 2003) and 10-year coronary incidence 2.7 % (men) and 1.0 % (women) (Figure 1).
 * - Method (D'Agostino 2001, Marrugat 2003, cited by Icaza): risk = 1 − S^exp(Σβx − Σβx̄), where
 *   S = 1 − Chilean incidence and Σβx̄ uses the Chilean prevalences.
 * Valid for 35–74 years. A suggestion for the clinician (decision support); never stored as a
 * decision. Pure function, no I/O (constitution IV).
 */

export type FraminghamSex = 'male' | 'female';

export interface FraminghamInputs {
  sex: FraminghamSex;
  age: number;
  /** mg/dL */
  totalCholesterol: number;
  /** mg/dL */
  hdl: number;
  /** mmHg */
  systolic: number;
  diastolic: number;
  diabetes: boolean;
  /** Current smoker. */
  smoker: boolean;
}

type Band = { upTo: number; men: number; women: number; prevMen: number; prevWomen: number };

/** Total cholesterol (mg/dL): <160, 160–199 (reference), 200–239, 240–279, ≥280. */
const TC: Band[] = [
  { upTo: 160, men: -0.6595, women: -0.2614, prevMen: 17.5, prevWomen: 14.5 },
  { upTo: 200, men: 0, women: 0, prevMen: 39.1, prevWomen: 36.4 },
  { upTo: 240, men: 0.1769, women: 0.2077, prevMen: 26.8, prevWomen: 31.2 },
  { upTo: 280, men: 0.5054, women: 0.2439, prevMen: 11.8, prevWomen: 13.2 },
  { upTo: Infinity, men: 0.6571, women: 0.5351, prevMen: 4.9, prevWomen: 4.7 },
];

/** HDL (mg/dL): <35, 35–44, 45–49, 50–59, ≥60. */
const HDL: Band[] = [
  { upTo: 35, men: 0.4974, women: 0.8431, prevMen: 30.4, prevWomen: 16.8 },
  { upTo: 45, men: 0.2431, women: 0.378, prevMen: 35.9, prevWomen: 28.7 },
  { upTo: 50, men: 0, women: 0.197, prevMen: 11.3, prevWomen: 11.8 },
  { upTo: 60, men: -0.0511, women: 0, prevMen: 17.7, prevWomen: 19.1 },
  { upTo: Infinity, men: -0.4866, women: -0.4295, prevMen: 4.8, prevWomen: 23.7 },
];

/**
 * Blood pressure categories; the higher of the systolic and diastolic category applies (Wilson
 * 1998). Optimal for men is −0.0023 as in Wilson 1998 (the sign is lost in some copies of Table 1).
 */
const BP = [
  {
    label: 'optimal',
    sys: 120,
    dia: 80,
    men: -0.0023,
    women: -0.5336,
    prevMen: 19.1,
    prevWomen: 31.3,
  },
  { label: 'normal', sys: 130, dia: 85, men: 0, women: 0, prevMen: 15.9, prevWomen: 17.2 },
  {
    label: 'high normal',
    sys: 140,
    dia: 90,
    men: 0.2832,
    women: -0.0677,
    prevMen: 17.5,
    prevWomen: 17.7,
  },
  {
    label: 'grade I',
    sys: 160,
    dia: 100,
    men: 0.5217,
    women: 0.2629,
    prevMen: 30.6,
    prevWomen: 21.6,
  },
  {
    label: 'grade II–III',
    sys: Infinity,
    dia: Infinity,
    men: 0.6186,
    women: 0.4657,
    prevMen: 16.7,
    prevWomen: 12.1,
  },
] as const;

const COEF = {
  male: {
    age: 0.0483,
    age2: 0,
    diabetes: 0.4284,
    smoker: 0.5234,
    meanAge: 53.3,
    meanAge2: 0,
    prevDiabetes: 9.5,
    prevSmoker: 39.2,
    incidence: 0.027,
  },
  female: {
    age: 0.3377,
    age2: -0.0027,
    diabetes: 0.5963,
    smoker: 0.2925,
    meanAge: 54.2,
    meanAge2: 3066.0,
    prevDiabetes: 6.7,
    prevSmoker: 32.6,
    incidence: 0.01,
  },
} as const;

export const FRAMINGHAM_MIN_AGE = 35;
export const FRAMINGHAM_MAX_AGE = 74;

const band = (bands: Band[], value: number) => bands.find((b) => value < b.upTo) as Band;
const bpIndex = (sys: number, dia: number) =>
  Math.max(
    BP.findIndex((c) => sys < c.sys),
    BP.findIndex((c) => dia < c.dia),
  );

/** Σβx̄ with the Chilean prevalences (percentages → proportions). */
function meanLinear(sex: FraminghamSex): number {
  const c = COEF[sex];
  const m = sex === 'male';
  const sum = (
    bands: readonly { men: number; women: number; prevMen: number; prevWomen: number }[],
  ) => bands.reduce((acc, b) => acc + (m ? b.men * b.prevMen : b.women * b.prevWomen) / 100, 0);
  return (
    c.age * c.meanAge +
    c.age2 * c.meanAge2 +
    sum(TC) +
    sum(HDL) +
    sum(BP) +
    (c.diabetes * c.prevDiabetes) / 100 +
    (c.smoker * c.prevSmoker) / 100
  );
}

/** BP category label used for the inputs (shown with the suggestion). */
export function bpCategory(systolic: number, diastolic: number): string {
  return BP[bpIndex(systolic, diastolic)]?.label ?? '';
}

/** 10-year coronary risk in %, one decimal; undefined outside 35–74 years or with invalid input. */
export function framinghamChileRisk(i: FraminghamInputs): number | undefined {
  const values = [i.age, i.totalCholesterol, i.hdl, i.systolic, i.diastolic];
  if (values.some((v) => !Number.isFinite(v) || v <= 0)) return undefined;
  if (i.age < FRAMINGHAM_MIN_AGE || i.age > FRAMINGHAM_MAX_AGE) return undefined;
  const c = COEF[i.sex];
  const m = i.sex === 'male';
  const pick = (b: { men: number; women: number }) => (m ? b.men : b.women);
  const linear =
    c.age * i.age +
    c.age2 * i.age * i.age +
    pick(band(TC, i.totalCholesterol)) +
    pick(band(HDL, i.hdl)) +
    pick(BP[bpIndex(i.systolic, i.diastolic)] as { men: number; women: number }) +
    (i.diabetes ? c.diabetes : 0) +
    (i.smoker ? c.smoker : 0);
  const risk = 1 - Math.pow(1 - c.incidence, Math.exp(linear - meanLinear(i.sex)));
  return Math.round(risk * 1000) / 10;
}

/** Inputs that are still missing for a suggestion, in the order the wizard asks for them. */
export function missingFraminghamInputs(i: Partial<FraminghamInputs>): string[] {
  const missing: string[] = [];
  if (!i.sex) missing.push('sex');
  if (i.age === undefined) missing.push('age');
  if (i.totalCholesterol === undefined) missing.push('total cholesterol');
  if (i.hdl === undefined) missing.push('HDL');
  if (i.systolic === undefined || i.diastolic === undefined) missing.push('blood pressure');
  if (i.smoker === undefined) missing.push('smoking status');
  if (i.diabetes === undefined) missing.push('diabetes status');
  return missing;
}
