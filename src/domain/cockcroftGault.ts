import type { Sex } from './fitness/types';

/**
 * Creatinine clearance by Cockcroft-Gault (spec 007 FR-014, D14):
 * ((140 − age) × weight kg) / (72 × creatinine mg/dL), × 0.85 in women. One decimal.
 * Undefined when a value is missing or not positive, or the sex is not evaluable.
 */
export function cockcroftGault(i: {
  age?: number;
  weightKg?: number;
  sex: Sex;
  creatinineMgDl?: number;
}): number | undefined {
  const { age, weightKg, creatinineMgDl, sex } = i;
  if (sex === 'unknown' || age === undefined || weightKg === undefined) return undefined;
  if (creatinineMgDl === undefined || creatinineMgDl <= 0 || weightKg <= 0 || age < 0)
    return undefined;
  const base = ((140 - age) * weightKg) / (72 * creatinineMgDl);
  return Math.round(base * (sex === 'female' ? 0.85 : 1) * 10) / 10;
}
