import type { Observation } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { conceptByKey } from '@/fhir/codes';
import { PROJECT_TAG_SYSTEM } from '@/fhir/tags';
import { cutoffsFor, markOf, trendPoints, trendSummary, type TrendPoint } from './trends';

const code = (key: string) => conceptByKey(key)!.equivalents[0]!.code;

function obs(
  value: number | undefined,
  date: string | undefined,
  unit = 'g/dL',
  extra: Partial<Observation> = {},
): Observation {
  return {
    resourceType: 'Observation',
    id: `o-${date ?? 'x'}-${value}`,
    status: 'final',
    code: { coding: [{ code: code('hemoglobin') }] },
    effectiveDateTime: date,
    valueQuantity: value === undefined ? undefined : { value, unit, code: unit },
    ...extra,
  };
}

function bp(systolic: number, diastolic: number, date: string): Observation {
  const comp = (key: string, value: number) => ({
    code: { coding: [{ code: code(key) }] },
    valueQuantity: { value, unit: 'mm[Hg]', code: 'mm[Hg]' },
  });
  return {
    resourceType: 'Observation',
    id: `bp-${date}`,
    status: 'final',
    code: { coding: [{ code: code('blood-pressure') }] },
    effectiveDateTime: date,
    component: [comp('systolic-bp', systolic), comp('diastolic-bp', diastolic)],
  };
}

describe('cutoffsFor (research R4)', () => {
  it('uses the engine cut-offs by sex for hemoglobin', () => {
    expect(cutoffsFor('hemoglobin', 'male').cutoffs.map((c) => c.value)).toEqual([18.5, 12]);
    expect(cutoffsFor('hemoglobin', 'female').cutoffs.map((c) => c.value)).toEqual([17.5, 11]);
  });

  it('has no hemoglobin cut-offs without evaluable sex, with a note', () => {
    expect(cutoffsFor('hemoglobin', 'unknown')).toEqual({
      cutoffs: [],
      note: 'Cut-offs depend on sex',
    });
  });

  it('draws 139/89 for blood pressure, 30 and 35 for BMI, none for SpO₂', () => {
    expect(cutoffsFor('blood-pressure', 'male').cutoffs.map((c) => [c.series, c.value])).toEqual([
      ['systolic', 139],
      ['diastolic', 89],
    ]);
    expect(cutoffsFor('bmi', 'female').cutoffs.map((c) => c.value)).toEqual([35, 30]);
    expect(cutoffsFor('spo2', 'male').cutoffs).toEqual([]);
  });
});

describe('markOf (strict cut-offs)', () => {
  const male = cutoffsFor('hemoglobin', 'male');
  const female = cutoffsFor('hemoglobin', 'female');
  it.each([
    [18.5, undefined],
    [18.6, 'Above 18.5'],
    [12, undefined],
    [11.9, 'Below 12'],
  ])('man %s → %s', (value, mark) => {
    expect(markOf({ value }, 'hemoglobin', male)?.mark).toBe(mark);
  });
  it.each([
    [17.5, undefined],
    [17.6, 'Above 17.5'],
    [10.9, 'Below 11'],
  ])('woman %s → %s', (value, mark) => {
    expect(markOf({ value }, 'hemoglobin', female)?.mark).toBe(mark);
  });
  it.each([
    [139, 89, undefined],
    [140, 89, 'Above 139/89'],
    [130, 90, 'Above 139/89'],
  ])('blood pressure %s/%s → %s', (systolic, diastolic, mark) => {
    expect(
      markOf({ systolic, diastolic }, 'blood-pressure', cutoffsFor('blood-pressure', 'male'))?.mark,
    ).toBe(mark);
  });
  it.each([
    [30, undefined],
    [30.1, 'Above 30'],
    [35, 'Above 30'],
    [35.1, 'Above 35'],
  ])('BMI %s → %s', (value, mark) => {
    expect(markOf({ value }, 'bmi', cutoffsFor('bmi', 'male'))?.mark).toBe(mark);
  });
  it('never marks SpO₂ or hemoglobin without sex', () => {
    expect(markOf({ value: 70 }, 'spo2', cutoffsFor('spo2', 'male'))).toBeUndefined();
    expect(
      markOf({ value: 20 }, 'hemoglobin', cutoffsFor('hemoglobin', 'unknown')),
    ).toBeUndefined();
  });
});

describe('trendPoints (data-model §3)', () => {
  const rodrigo = [
    obs(18.9, '2026-12-01T09:00:00-03:00', 'g/dL', {
      meta: { tag: [{ system: PROJECT_TAG_SYSTEM, code: 'seed' }] },
      encounter: { reference: 'Encounter/e3' },
    }),
    obs(17.2, '2025-12-01T09:00:00-03:00'),
    obs(18.0, '2026-06-01T09:00:00-03:00'),
  ];

  it('orders oldest first and marks the point above the cut-off', () => {
    const { points, skipped } = trendPoints(rodrigo, 'hemoglobin', 'male', {
      e3: 'Periodic occupational',
    });
    expect(points.map((p) => p.value)).toEqual([17.2, 18, 18.9]);
    expect(points.map((p) => p.mark)).toEqual([undefined, undefined, 'Above 18.5']);
    expect(points[2]).toMatchObject({ source: 'app', evaluationType: 'Periodic occupational' });
    expect(points[0]!.source).toBe('sample');
    expect(skipped).toBe(0);
  });

  it('converts g/L to g/dL and skips records without date or recognizable unit', () => {
    const { points, skipped } = trendPoints(
      [obs(172, '2026-01-01', 'g/L'), obs(17, undefined), obs(17, '2026-02-01', 'mmol/L')],
      'hemoglobin',
      'male',
    );
    expect(points.map((p) => p.value)).toEqual([17.2]);
    expect(skipped).toBe(2);
  });

  it('reads systolic and diastolic from blood pressure panels', () => {
    const { points } = trendPoints([bp(142, 88, '2026-01-01')], 'blood-pressure', 'male');
    expect(points[0]).toMatchObject({
      systolic: 142,
      diastolic: 88,
      unit: 'mmHg',
      mark: 'Above 139/89',
    });
  });

  it('reads SpO₂ in % only', () => {
    const spo2 = (v: number, unit: string) =>
      obs(v, '2026-01-01', unit, { code: { coding: [{ code: code('spo2') }] } });
    const { points, skipped } = trendPoints([spo2(91, '%'), spo2(0.91, '1')], 'spo2', 'female');
    expect(points.map((p) => p.value)).toEqual([91]);
    expect(skipped).toBe(1);
  });
});

describe('trendSummary (data-model §4)', () => {
  const pts = (values: number[]): TrendPoint[] =>
    trendPoints(
      values.map((v, i) => obs(v, `2026-0${i + 1}-01T09:00:00`)),
      'hemoglobin',
      'male',
    ).points;

  it('says the series crossed the cut-off (SC-001, SC-005)', () => {
    const s = trendSummary(pts([17.2, 18, 18.9]), 3)!;
    expect(s.text).toBe(
      'Last 18.9 g/dL on 1 Mar 2026 · 3 measurements · crossed the polycythemia cut-off',
    );
    expect(s).toMatchObject({
      last: '18.9 g/dL',
      mark: 'Above 18.5',
      capped: false,
      single: false,
    });
  });

  it('flags a single measurement', () => {
    const s = trendSummary(pts([15]), 1)!;
    expect(s.single).toBe(true);
    expect(s.text).toBe('Last 15 g/dL on 1 Jan 2026 · 1 measurement');
  });

  it('is capped above 20 measurements (FR-005)', () => {
    expect(trendSummary(pts([15, 16]), 20)!.capped).toBe(false);
    expect(trendSummary(pts([15, 16]), 21)!.capped).toBe(true);
  });

  it('notes earlier values outside when the last one is back within range', () => {
    expect(trendSummary(pts([19, 17]), 2)!.text).toContain('within the cut-offs now');
  });

  it('is undefined without points', () => {
    expect(trendSummary([], 0)).toBeUndefined();
  });
});
