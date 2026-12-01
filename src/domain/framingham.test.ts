import { describe, expect, it } from 'vitest';
import {
  bpCategory,
  framinghamChileRisk,
  missingFraminghamInputs,
  type FraminghamInputs,
} from './framingham';

const base: FraminghamInputs = {
  sex: 'male',
  age: 38,
  totalCholesterol: 190,
  hdl: 50,
  systolic: 128,
  diastolic: 82,
  diabetes: false,
  smoker: false,
};

describe('framinghamChileRisk', () => {
  // Expected values from an independent implementation of Icaza 2009 (Table 1 + Figure 1).
  it.each([
    [{}, 0.6],
    [{ smoker: true }, 0.9],
    [
      {
        age: 55,
        totalCholesterol: 250,
        hdl: 38,
        systolic: 150,
        diastolic: 95,
        diabetes: true,
        smoker: true,
      },
      11.7,
    ],
    [{ sex: 'female', age: 50, totalCholesterol: 210, hdl: 55, systolic: 125, diastolic: 82 }, 1.0],
    [
      {
        sex: 'female',
        age: 65,
        totalCholesterol: 290,
        hdl: 32,
        systolic: 165,
        diastolic: 100,
        diabetes: true,
        smoker: true,
      },
      17.1,
    ],
    [{ age: 74, totalCholesterol: 159, hdl: 60, systolic: 119, diastolic: 79 }, 1.1],
    [{ sex: 'female', age: 35, totalCholesterol: 160, hdl: 45, systolic: 120, diastolic: 80 }, 0.2],
  ] as [Partial<FraminghamInputs>, number][])('%o → %s %', (patch, expected) => {
    expect(framinghamChileRisk({ ...base, ...patch })).toBe(expected);
  });

  it('is undefined outside 35–74 years', () => {
    expect(framinghamChileRisk({ ...base, age: 34 })).toBeUndefined();
    expect(framinghamChileRisk({ ...base, age: 75 })).toBeUndefined();
    expect(framinghamChileRisk({ ...base, age: 35 })).toBeDefined();
    expect(framinghamChileRisk({ ...base, age: 74 })).toBeDefined();
  });

  it('rejects invalid values', () => {
    expect(framinghamChileRisk({ ...base, hdl: 0 })).toBeUndefined();
    expect(framinghamChileRisk({ ...base, totalCholesterol: Number.NaN })).toBeUndefined();
  });

  it('increases with each risk factor', () => {
    const r = (p: Partial<FraminghamInputs>) =>
      framinghamChileRisk({ ...base, age: 55, ...p }) as number;
    expect(r({ smoker: true })).toBeGreaterThan(r({}));
    expect(r({ diabetes: true })).toBeGreaterThan(r({}));
    expect(r({ totalCholesterol: 285 })).toBeGreaterThan(r({}));
    expect(r({ hdl: 30 })).toBeGreaterThan(r({}));
    expect(r({ systolic: 170 })).toBeGreaterThan(r({}));
  });

  it.each([
    [159, 'below', 160],
    [199, 'below', 200],
  ])('total cholesterol band edges (%s mg/dL %s %s)', (low, _, high) => {
    const a = framinghamChileRisk({ ...base, age: 60, totalCholesterol: low });
    const b = framinghamChileRisk({ ...base, age: 60, totalCholesterol: high });
    expect(a).not.toBe(b);
  });
});

describe('bpCategory', () => {
  it.each([
    [119, 79, 'optimal'],
    [120, 79, 'normal'],
    [119, 85, 'high normal'],
    [139, 89, 'high normal'],
    [140, 70, 'grade I'],
    [128, 100, 'grade II–III'],
    [160, 60, 'grade II–III'],
  ])('%s/%s → %s (the higher category applies)', (s, d, label) =>
    expect(bpCategory(s, d)).toBe(label),
  );
});

describe('missingFraminghamInputs', () => {
  it('lists what is missing', () => {
    expect(missingFraminghamInputs({ sex: 'male', age: 40, hdl: 50, diabetes: false })).toEqual([
      'total cholesterol',
      'blood pressure',
      'smoking status',
    ]);
    expect(missingFraminghamInputs(base)).toEqual([]);
  });
});
