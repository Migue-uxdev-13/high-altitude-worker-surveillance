import { describe, expect, it } from 'vitest';
import { checkValue, FIELD_RANGES, parseDecimal, type RangeField } from './evaluationRanges';

const fields = Object.keys(FIELD_RANGES) as RangeField[];
const measures = fields.filter((f) => FIELD_RANGES[f].kind !== 'scale');
const percents = fields.filter((f) => FIELD_RANGES[f].kind === 'percent');
const integerScales = fields.filter((f) => FIELD_RANGES[f].integer);

/** Number as a user would type it, without float noise. */
const typed = (n: number) => String(Number(n.toFixed(6)));

describe('FIELD_RANGES', () => {
  it('covers 22 fields with min < max', () => {
    expect(fields).toHaveLength(22);
    for (const f of fields) expect(FIELD_RANGES[f].min).toBeLessThan(FIELD_RANGES[f].max);
  });
});

describe('parseDecimal', () => {
  it.each([
    ['17,2', 17.2],
    ['17.2', 17.2],
    ['  5 ', 5],
    ['0.1', 0.1],
    ['', undefined],
    ['   ', undefined],
  ])('parses %j', (raw, expected) => {
    expect(parseDecimal(raw)).toBe(expected);
  });

  it.each(['abc', '1.2.3', '12abc', '1e3', 'Infinity', '1,2,3', '--1', '.'])(
    'NaN for %j',
    (raw) => {
      expect(parseDecimal(raw)).toBeNaN();
    },
  );
});

describe.each(fields)('checkValue %s', (field) => {
  const { min, max, kind } = FIELD_RANGES[field];
  const outside = kind === 'scale' ? 'invalid' : 'unusual';
  // Just below min must stay > 0 for measures (creatinine min is 0.1).
  const below = kind === 'scale' || min >= 1 ? min - 1 : min / 2;
  // Percent fields whose max is 100 have no "unusual" above: that is invalid.
  const above = max + 1;
  const aboveLevel = kind === 'percent' && above > 100 ? 'invalid' : outside;

  it('min and max are ok', () => {
    expect(checkValue(field, typed(min))).toEqual({ level: 'ok', value: min });
    expect(checkValue(field, typed(max))).toEqual({ level: 'ok', value: max });
  });

  it(`just below min is ${outside}`, () => {
    // scale min is 0, so below it is -1 (invalid)
    expect(checkValue(field, typed(below)).level).toBe(outside);
  });

  it(`just above max is ${aboveLevel}`, () => {
    expect(checkValue(field, typed(above)).level).toBe(aboveLevel);
  });

  it('empty and whitespace are empty', () => {
    expect(checkValue(field, '')).toEqual({ level: 'empty' });
    expect(checkValue(field, '  ')).toEqual({ level: 'empty' });
  });

  it.each(['abc', '1.2.3', '12abc'])('%j is invalid', (raw) => {
    expect(checkValue(field, raw)).toEqual({
      level: 'invalid',
      message: 'Not a valid value. Enter a number.',
    });
  });

  it('comma decimal equals dot decimal', () => {
    const text = typed(Math.round(((min + max) / 2) * 10) / 10 + 0.2);
    expect(checkValue(field, text.replace('.', ','))).toEqual(checkValue(field, text));
  });
});

describe.each(measures)('measure %s', (field) => {
  const { unit } = FIELD_RANGES[field];

  it.each(['0', '-0', '-5'])('%j is invalid (must be > 0)', (raw) => {
    expect(checkValue(field, raw)).toEqual({
      level: 'invalid',
      message: `Not a valid value. Must be greater than 0 ${unit}.`,
    });
  });
});

describe.each(percents)('percent %s', (field) => {
  it('above 100 is invalid', () => {
    expect(checkValue(field, '100.5')).toEqual({
      level: 'invalid',
      message: 'Not a valid value. Must be 100 % or less.',
    });
    expect(checkValue(field, '101').level).toBe('invalid');
  });
});

describe.each(integerScales)('integer scale %s', (field) => {
  const { min, max } = FIELD_RANGES[field];
  const message = `Not a valid value. Must be a whole number from ${min} to ${max}.`;

  it.each(['1.5', '-1', String(max + 1)])('%j is invalid', (raw) => {
    expect(checkValue(field, raw)).toEqual({ level: 'invalid', message });
  });
});

describe('messages and spot checks', () => {
  it.each([
    ['hemoglobin', '2', 'Unusual value (plausible range 3–25 g/dL).'],
    ['creatinine', '25', 'Unusual value (plausible range 0.1–20 mg/dL).'],
    ['triglycerides', '6000', 'Unusual value (plausible range 10–5000 mg/dL).'],
    ['spo2', '40', 'Unusual value (plausible range 50–100 %).'],
    ['temperature', '46', 'Unusual value (plausible range 30–45 °C).'],
  ] as const)('%s %s is unusual', (field, raw, message) => {
    expect(checkValue(field, raw)).toEqual({ level: 'unusual', value: Number(raw), message });
  });

  it('glucose 0 mentions the unit', () => {
    expect(checkValue('glucose', '0')).toEqual({
      level: 'invalid',
      message: 'Not a valid value. Must be greater than 0 mg/dL.',
    });
  });

  it('framingham accepts decimals and rejects out of scale', () => {
    expect(checkValue('framingham', '4.5')).toEqual({ level: 'ok', value: 4.5 });
    expect(checkValue('framingham', '4,5')).toEqual({ level: 'ok', value: 4.5 });
    expect(checkValue('framingham', '100.1')).toEqual({
      level: 'invalid',
      message: 'Not a valid value. Must be from 0 to 100 %.',
    });
    expect(checkValue('framingham', '-1').level).toBe('invalid');
  });

  it('17,2 equals 17.2 for hemoglobin', () => {
    expect(checkValue('hemoglobin', '17,2')).toEqual(checkValue('hemoglobin', '17.2'));
    expect(checkValue('hemoglobin', '17,2')).toEqual({ level: 'ok', value: 17.2 });
  });
});
