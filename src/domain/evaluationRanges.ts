export type RangeField =
  | 'systolic'
  | 'diastolic'
  | 'heartRate'
  | 'temperature'
  | 'respiratoryRate'
  | 'spo2'
  | 'weight'
  | 'height'
  | 'bmi'
  | 'hemoglobin'
  | 'hematocrit'
  | 'glucose'
  | 'creatinine'
  | 'hba1c'
  | 'totalCholesterol'
  | 'hdl'
  | 'ldl'
  | 'triglycerides'
  | 'llsSymptom'
  | 'llsTotal'
  | 'psqi'
  | 'framingham';

export interface FieldRange {
  /** Readable unit shown in the UI and in messages ('' for scores). */
  unit: string;
  /** Plausible range (measures) or the scale itself (scores, framingham). */
  min: number;
  max: number;
  /** measure: >0 and plausible range; percent: like measure but also hard max 100; scale: hard [min,max]. */
  kind: 'measure' | 'percent' | 'scale';
  /** Only whole numbers accepted (scales lls/psqi). */
  integer?: boolean;
}

export const FIELD_RANGES: Record<RangeField, FieldRange> = {
  systolic: { unit: 'mmHg', min: 50, max: 300, kind: 'measure' },
  diastolic: { unit: 'mmHg', min: 20, max: 200, kind: 'measure' },
  heartRate: { unit: '/min', min: 20, max: 250, kind: 'measure' },
  temperature: { unit: '°C', min: 30, max: 45, kind: 'measure' },
  respiratoryRate: { unit: '/min', min: 4, max: 80, kind: 'measure' },
  spo2: { unit: '%', min: 50, max: 100, kind: 'percent' },
  weight: { unit: 'kg', min: 20, max: 300, kind: 'measure' },
  height: { unit: 'cm', min: 100, max: 230, kind: 'measure' },
  bmi: { unit: 'kg/m²', min: 10, max: 80, kind: 'measure' },
  hemoglobin: { unit: 'g/dL', min: 3, max: 25, kind: 'measure' },
  hematocrit: { unit: '%', min: 10, max: 75, kind: 'percent' },
  glucose: { unit: 'mg/dL', min: 20, max: 1000, kind: 'measure' },
  creatinine: { unit: 'mg/dL', min: 0.1, max: 20, kind: 'measure' },
  hba1c: { unit: '%', min: 3, max: 20, kind: 'percent' },
  totalCholesterol: { unit: 'mg/dL', min: 50, max: 600, kind: 'measure' },
  hdl: { unit: 'mg/dL', min: 5, max: 200, kind: 'measure' },
  ldl: { unit: 'mg/dL', min: 10, max: 500, kind: 'measure' },
  triglycerides: { unit: 'mg/dL', min: 10, max: 5000, kind: 'measure' },
  llsSymptom: { unit: '', min: 0, max: 3, kind: 'scale', integer: true },
  llsTotal: { unit: '', min: 0, max: 12, kind: 'scale', integer: true },
  psqi: { unit: '', min: 0, max: 21, kind: 'scale', integer: true },
  framingham: { unit: '%', min: 0, max: 100, kind: 'scale' },
};

const PLAIN_DECIMAL = /^-?(\d+(\.\d+)?|\.\d+)$/;

/** Trims; accepts '17,2' and '17.2'; '' or whitespace → undefined; anything not a finite plain decimal number → NaN. */
export function parseDecimal(raw: string): number | undefined {
  const text = raw.trim();
  if (text === '') return undefined;
  const normalized = text.replace(',', '.');
  if (!PLAIN_DECIMAL.test(normalized)) return Number.NaN;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : Number.NaN;
}

export type CheckResult =
  | { level: 'empty' }
  | { level: 'ok'; value: number }
  | { level: 'unusual'; value: number; message: string }
  | { level: 'invalid'; message: string };

const invalid = (message: string): CheckResult => ({ level: 'invalid', message });

export function checkValue(field: RangeField, raw: string): CheckResult {
  const value = parseDecimal(raw);
  if (value === undefined) return { level: 'empty' };
  if (Number.isNaN(value)) return invalid('Not a valid value. Enter a number.');

  const { unit, min, max, kind, integer } = FIELD_RANGES[field];

  if (kind === 'scale') {
    if (integer) {
      if (!Number.isInteger(value) || value < min || value > max) {
        return invalid(`Not a valid value. Must be a whole number from ${min} to ${max}.`);
      }
    } else if (value < min || value > max) {
      return invalid(`Not a valid value. Must be from ${min} to ${max} ${unit}.`);
    }
    return { level: 'ok', value };
  }

  if (value <= 0) return invalid(`Not a valid value. Must be greater than 0 ${unit}.`);
  if (kind === 'percent' && value > 100)
    return invalid('Not a valid value. Must be 100 % or less.');
  if (value < min || value > max) {
    return {
      level: 'unusual',
      value,
      message: `Unusual value (plausible range ${min}–${max} ${unit}).`,
    };
  }
  return { level: 'ok', value };
}
