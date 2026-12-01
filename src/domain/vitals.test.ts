import type { Bundle, Observation } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import fixture from '@/fhir/__fixtures__/synthea-vitals.json';
import {
  bmiSummary,
  computeBmi,
  latestKeyOf,
  mergeLatestVitals,
  displayUnit,
  formatVitalValue,
  historyReadings,
  isOlderThanMonths,
  latestBloodPressure,
  summarizeVitals,
  VITAL_KEYS,
  vitalReadingFrom,
  type LatestVitals,
  type VitalReading,
} from './vitals';

const TODAY = new Date('2026-11-30T12:00:00Z');
const observations = ((fixture as unknown as Bundle).entry ?? []).map(
  (e) => e.resource as Observation,
);
/** Newest Observation in the fixture with this LOINC code (the bundle is sorted newest first). */
const newest = (code: string) =>
  observations.find((o) => o.code.coding?.some((c) => c.code === code));

function obs(
  code: string,
  value: number | undefined,
  date: string,
  extra: Partial<Observation> = {},
): Observation {
  return {
    resourceType: 'Observation',
    id: `${code}-${date}`,
    status: 'final',
    code: { coding: [{ system: 'http://loinc.org', code }] },
    effectiveDateTime: date,
    ...(value === undefined
      ? {}
      : { valueQuantity: { value, unit: 'x', code: extra.valueQuantity?.code ?? 'x' } }),
    ...extra,
  };
}

const reading = (r: Partial<VitalReading> & Pick<VitalReading, 'key' | 'date'>): VitalReading => ({
  sourceId: 's',
  ...r,
});

describe('summarizeVitals with the Synthea fixture', () => {
  const latest: LatestVitals = {
    spo2: undefined,
    'blood-pressure': newest('85354-9'),
    'heart-rate': newest('8867-4'),
    'respiratory-rate': newest('9279-1'),
    'body-temperature': newest('8310-5'),
    'body-weight': newest('29463-7'),
    'body-height': newest('8302-2'),
    bmi: newest('39156-5'),
  };
  const tiles = summarizeVitals(latest, TODAY);
  const tile = (key: string) => tiles.find((t) => t.key === key)!;

  it('returns the 8 tiles in display order', () => {
    expect(tiles.map((t) => t.key)).toEqual([...VITAL_KEYS]);
  });

  it.each([
    ['blood-pressure', '138/99', 'mmHg'],
    ['heart-rate', '62', '/min'],
    ['respiratory-rate', '15', '/min'],
    ['body-temperature', '37.8', '°C'],
    ['body-weight', '77.4', 'kg'],
    ['body-height', '167.2', 'cm'],
    ['bmi', '27.7', 'kg/m2'],
  ])('%s shows %s %s', (key, display, unit) => {
    expect(tile(key)).toMatchObject({ display, unit });
  });

  it('SpO₂ without data is "Not recorded" (reading null)', () => {
    expect(tile('spo2')).toEqual({ key: 'spo2', reading: null, calculated: false, stale: false });
  });

  it('flags the temperature from Sep 2024 as over 12 months old, but not the April 2026 values', () => {
    expect(tile('body-temperature').stale).toBe(true);
    expect(tile('heart-rate').stale).toBe(false);
  });

  it('uses the recorded BMI of the same day instead of calculating', () => {
    expect(tile('bmi').calculated).toBe(false);
  });

  it('keeps the source Observation id for traceability', () => {
    expect(tile('heart-rate').reading?.sourceId).toBe(latest['heart-rate']?.id);
  });
});

describe('vitalReadingFrom', () => {
  it.each([
    ['entered-in-error', 'entered-in-error'],
    ['cancelled', 'cancelled'],
    ['preliminary', 'preliminary'],
  ] as const)('ignores status %s', (_label, status) => {
    expect(vitalReadingFrom(obs('8867-4', 70, '2026-01-01', { status }), 'heart-rate')).toBeNull();
  });

  it.each(['amended', 'corrected'] as const)('accepts status %s', (status) => {
    expect(vitalReadingFrom(obs('8867-4', 70, '2026-01-01', { status }), 'heart-rate')?.value).toBe(
      70,
    );
  });

  it('ignores an Observation without a numeric value or without a date', () => {
    expect(vitalReadingFrom(obs('8867-4', undefined, '2026-01-01'), 'heart-rate')).toBeNull();
    expect(
      vitalReadingFrom(
        obs('8867-4', 70, '2026-01-01', { effectiveDateTime: undefined }),
        'heart-rate',
      ),
    ).toBeNull();
  });

  it('falls back to effectivePeriod.start, then issued', () => {
    const p = obs('8867-4', 70, '', {
      effectiveDateTime: undefined,
      effectivePeriod: { start: '2026-02-02' },
    });
    const i = obs('8867-4', 70, '', {
      effectiveDateTime: undefined,
      issued: '2026-03-03T00:00:00Z',
    });
    expect(vitalReadingFrom(p, 'heart-rate')?.date).toBe('2026-02-02');
    expect(vitalReadingFrom(i, 'heart-rate')?.date).toBe('2026-03-03T00:00:00Z');
  });

  it('reads a partial blood pressure panel', () => {
    const panel = obs('85354-9', undefined, '2026-01-01', {
      component: [
        { code: { coding: [{ code: '8480-6' }] }, valueQuantity: { value: 128, code: 'mm[Hg]' } },
      ],
    });
    expect(formatVitalValue(vitalReadingFrom(panel, 'blood-pressure')!)).toBe('Systolic 128');
  });
});

describe('latestBloodPressure', () => {
  const panel = (date: string) =>
    obs('85354-9', undefined, date, {
      component: [
        { code: { coding: [{ code: '8480-6' }] }, valueQuantity: { value: 120, code: 'mm[Hg]' } },
        { code: { coding: [{ code: '8462-4' }] }, valueQuantity: { value: 80, code: 'mm[Hg]' } },
      ],
    });
  const sys = (date: string, v = 130) =>
    obs('8480-6', v, date, { valueQuantity: { value: v, code: 'mm[Hg]' } });
  const dia = (date: string, v = 85) =>
    obs('8462-4', v, date, { valueQuantity: { value: v, code: 'mm[Hg]' } });

  it.each([
    ['panel only', panel('2026-01-01'), undefined, undefined, '120/80'],
    [
      'panel newer than loose readings',
      panel('2026-02-01'),
      sys('2026-01-01'),
      dia('2026-01-01'),
      '120/80',
    ],
    [
      'panel and loose at the same time → panel',
      panel('2026-01-01'),
      sys('2026-01-01'),
      dia('2026-01-01'),
      '120/80',
    ],
    [
      'loose pair newer than panel',
      panel('2026-01-01'),
      sys('2026-03-01'),
      dia('2026-03-01'),
      '130/85',
    ],
    ['loose pair, no panel', undefined, sys('2026-03-01'), dia('2026-03-01'), '130/85'],
    ['only a loose systolic', undefined, sys('2026-03-01'), undefined, 'Systolic 130'],
    [
      'loose readings at different times → the newest alone',
      undefined,
      sys('2026-03-01'),
      dia('2026-03-05'),
      'Diastolic 85',
    ],
  ])('%s', (_label, p, s, d, expected) => {
    expect(formatVitalValue(latestBloodPressure(p, s, d)!)).toBe(expected);
  });

  it('returns null with nothing to show', () => {
    expect(latestBloodPressure(undefined, undefined, undefined)).toBeNull();
  });
});

describe('bmiSummary', () => {
  const w = (date: string, value = 80, unit = 'kg') =>
    reading({ key: 'body-weight', value, unit, date });
  const h = (date: string, value = 180, unit = 'cm') =>
    reading({ key: 'body-height', value, unit, date });
  const b = (date: string, value = 25) => reading({ key: 'bmi', value, unit: 'kg/m2', date });

  it.each([
    [
      'same day, no recorded BMI → calculated',
      null,
      w('2026-01-01T08:00:00Z'),
      h('2026-01-01T09:00:00Z'),
      24.7,
      true,
    ],
    ['height in metres', null, w('2026-01-01'), h('2026-01-01', 1.8, 'm'), 24.7, true],
    [
      'recorded BMI of the same day wins',
      b('2026-01-01'),
      w('2026-01-01'),
      h('2026-01-01'),
      25,
      false,
    ],
    [
      'older recorded BMI → calculated from the newer pair',
      b('2025-06-01'),
      w('2026-01-01'),
      h('2026-01-01'),
      24.7,
      true,
    ],
    [
      'different days → recorded BMI kept',
      b('2025-06-01'),
      w('2026-01-01'),
      h('2025-12-31'),
      25,
      false,
    ],
    [
      'different days, no recorded BMI → none',
      null,
      w('2026-01-01'),
      h('2025-12-31'),
      undefined,
      false,
    ],
    [
      'weight in lb → not calculated',
      null,
      w('2026-01-01', 176, '[lb_av]'),
      h('2026-01-01'),
      undefined,
      false,
    ],
  ])('%s', (_label, bmi, weight, height, value, calculated) => {
    const res = bmiSummary(bmi, weight, height);
    expect(res.reading?.value).toBe(value);
    expect(res.calculated).toBe(calculated);
  });

  it('dates the calculated BMI with the later of weight and height', () => {
    expect(
      bmiSummary(null, w('2026-01-01T08:00:00Z'), h('2026-01-01T09:00:00Z')).reading?.date,
    ).toBe('2026-01-01T09:00:00Z');
  });
});

describe('isOlderThanMonths', () => {
  it.each([
    ['exactly 12 months', '2025-11-30T12:00:00Z', false],
    ['12 months and a day', '2025-11-29T12:00:00Z', true],
    ['11 months', '2025-12-30T12:00:00Z', false],
  ])('%s', (_label, date, expected) => {
    expect(isOlderThanMonths(date, 12, TODAY)).toBe(expected);
  });
});

describe('displayUnit', () => {
  it.each([
    ['Cel', '°C'],
    ['mm[Hg]', 'mmHg'],
    ['[degF]', '°F'],
    ['%', '%'],
    ['kg/m2', 'kg/m2'],
    [undefined, undefined],
  ])('%s → %s', (ucum, expected) => {
    expect(displayUnit(ucum)).toBe(expected);
  });
});

describe('historyReadings', () => {
  it('lists the fixture weights newest first, with their source ids', () => {
    const weights = observations.filter((o) => o.code.coding?.some((c) => c.code === '29463-7'));
    const history = historyReadings([...weights].reverse(), 'body-weight');
    expect(history).toHaveLength(weights.length);
    expect(history[0]!.value).toBe(77.4);
    for (let i = 1; i < history.length; i++)
      expect(history[i - 1]!.date >= history[i]!.date).toBe(true);
  });

  it('reads blood pressure panels and drops readings that do not count', () => {
    const panels = observations.filter((o) => o.code.coding?.some((c) => c.code === '85354-9'));
    const history = historyReadings(
      [...panels, obs('85354-9', undefined, '2027-01-01', { status: 'entered-in-error' })],
      'blood-pressure',
    );
    expect(history).toHaveLength(panels.length);
    expect(formatVitalValue(history[0]!)).toBe('138/99');
  });
});

describe('computeBmi', () => {
  it.each([
    [80, 175, 26.1],
    [70, 170, 24.2],
    [50, 150, 22.2],
    [undefined, 175, undefined],
    [80, undefined, undefined],
    [0, 175, undefined],
    [80, 0, undefined],
    [-1, 175, undefined],
  ])('%s kg, %s cm → %s', (w, h, expected) => expect(computeBmi(w, h)).toBe(expected));
});

describe('mergeLatestVitals', () => {
  const obs = (
    code: string,
    date: string,
    status: 'final' | 'entered-in-error' = 'final',
  ): Observation => ({
    resourceType: 'Observation',
    status,
    code: { coding: [{ system: 'http://loinc.org', code }] },
    effectiveDateTime: date,
  });

  it.each([
    ['85354-9', 'blood-pressure'],
    ['2708-6', 'spo2'],
    ['59408-5', 'spo2'],
    ['8867-4', 'heart-rate'],
    ['39156-5', 'bmi'],
    ['718-7', undefined],
  ])('%s fills %s', (code, key) => expect(latestKeyOf(obs(code, '2026-01-01'))).toBe(key));

  it('replaces older or missing values and keeps newer ones', () => {
    const older = obs('8867-4', '2025-01-01');
    const newer = obs('2708-6', '2027-01-01');
    const { latest, changed } = mergeLatestVitals({ 'heart-rate': older, spo2: newer }, [
      obs('8867-4', '2026-12-01T09:40:00-03:00'),
      obs('2708-6', '2026-12-01T09:40:00-03:00'),
      obs('8302-2', '2026-12-01T09:40:00-03:00'),
    ]);
    expect(changed).toEqual(['heart-rate', 'body-height']);
    expect(latest['heart-rate']?.effectiveDateTime).toBe('2026-12-01T09:40:00-03:00');
    expect(latest.spo2).toBe(newer);
  });

  it('ignores annulled observations', () => {
    expect(
      mergeLatestVitals({}, [obs('8867-4', '2026-12-01', 'entered-in-error')]).changed,
    ).toEqual([]);
  });
});
