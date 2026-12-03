import { describe, expect, it } from 'vitest';
import { descendAlert } from './acclimatization';
import {
  controlBlockedReason,
  controlHasData,
  controlKindOf,
  controlPreview,
  defaultControlValues,
  isControlType,
  lakeLouiseNotRequired,
  validateControl,
} from './acclimatizationForm';
import type { EvaluationFormValues } from './evaluationValues';

const NOW = new Date('2026-12-02T10:00:00');
const base = (type: string | null = 'acclimatization-24h') =>
  defaultControlValues(NOW, 'Dr. Rojas', type, 'uuid-1');
const withLls = (
  v: EvaluationFormValues,
  h: string,
  g: string,
  f: string,
  d: string,
): EvaluationFormValues => ({
  ...v,
  lls: { ...v.lls, headache: h, gastrointestinal: g, fatigue: f, dizziness: d },
});

describe('control type', () => {
  it('accepts only the three acclimatization types', () => {
    expect(isControlType('acclimatization-arrival')).toBe(true);
    expect(isControlType('acclimatization-48h')).toBe(true);
    expect(isControlType('periodic')).toBe(false);
    expect(isControlType('acclimatization-72h')).toBe(false);
  });

  it('reads the kind from the type', () => {
    expect(controlKindOf('acclimatization-24h')).toBe('24h');
    expect(controlKindOf('periodic')).toBeUndefined();
    expect(controlKindOf('')).toBeUndefined();
  });

  it('defaults to the suggested type, or arrival when it is not a control', () => {
    expect(base('acclimatization-48h').type).toBe('acclimatization-48h');
    expect(base('periodic').type).toBe('acclimatization-arrival');
    expect(base(null).type).toBe('acclimatization-arrival');
    expect(base().professional).toBe('Dr. Rojas');
  });
});

describe('validateControl', () => {
  it('ignores rules of fields the control does not show', () => {
    const v = { ...base(), spo2: '91', hemoglobin: 'abc', psqi: '99' };
    expect(validateControl(v, NOW)).toEqual({});
  });

  it('requires a control type', () => {
    expect(validateControl({ ...base(), type: 'periodic' }, NOW).type?.level).toBe('required');
  });

  it('keeps blood pressure, SpO₂, Lake Louise and date rules', () => {
    const v = withLls({ ...base(), systolic: '120', spo2: '150' }, '1', '', '', '');
    const issues = validateControl(v, NOW);
    expect(issues.diastolic?.level).toBe('required');
    expect(issues.spo2?.level).toBe('invalid');
    expect(issues['lls.gastrointestinal']?.level).toBe('required');
    expect(validateControl({ ...base(), dateTime: '2026-12-03T10:00' }, NOW).dateTime?.level).toBe(
      'invalid',
    );
  });
});

describe('controlBlockedReason', () => {
  it('asks for one measurement when the control is empty', () => {
    const v = base();
    expect(controlHasData(v)).toBe(false);
    expect(controlBlockedReason(v, validateControl(v, NOW))).toBe(
      'Record SpO₂, blood pressure or Lake Louise',
    );
  });

  it('counts the fields to fix', () => {
    const v = { ...base(), systolic: '120', professional: '' };
    expect(controlBlockedReason(v, validateControl(v, NOW))).toBe('Fix 2 fields before saving');
  });

  it('allows saving with only SpO₂', () => {
    const v = { ...base(), spo2: '88' };
    expect(controlBlockedReason(v, validateControl(v, NOW))).toBeUndefined();
  });

  it('a lone functional item is not a measurement', () => {
    const v = { ...base(), lls: { ...base().lls, functional: '2' } };
    expect(controlHasData(v)).toBe(false);
  });
});

describe('controlPreview', () => {
  it('builds the values the tab shows', () => {
    const v = withLls(
      { ...base(), spo2: '89,5', systolic: '135', diastolic: '85' },
      '2',
      '1',
      '0',
      '1',
    );
    expect(controlPreview(v)).toEqual({
      spo2: 89.5,
      systolic: 135,
      diastolic: 85,
      hasLakeLouise: true,
      symptoms: { headache: 2, gastrointestinal: 1, fatigue: 0, dizziness: 1 },
      total: 4,
      functional: undefined,
    });
  });

  it('marks an incomplete Lake Louise and none when no symptom is answered', () => {
    expect(controlPreview(withLls(base(), '1', '', '', '')).total).toBe('incomplete');
    const empty = controlPreview(base());
    expect(empty.hasLakeLouise).toBe(false);
    expect(empty.total).toBeUndefined();
  });

  it('feeds the same descend rule as the tab', () => {
    expect(descendAlert(controlPreview(withLls(base(), '3', '0', '0', '0')))).toEqual([
      '3 points in headache',
    ]);
    expect(descendAlert(controlPreview(withLls(base(), '2', '2', '2', '1')))).toEqual([
      'Total 7 above 6',
    ]);
    expect(descendAlert(controlPreview(withLls(base(), '2', '2', '1', '1')))).toBeUndefined();
  });
});

describe('lakeLouiseNotRequired', () => {
  it('applies only to 24 h and 48 h controls of sporadic exposure', () => {
    expect(lakeLouiseNotRequired('24h', 'sporadic')).toBe(true);
    expect(lakeLouiseNotRequired('48h', 'sporadic')).toBe(true);
    expect(lakeLouiseNotRequired('arrival', 'sporadic')).toBe(false);
    expect(lakeLouiseNotRequired('24h', 'chronic')).toBe(false);
    expect(lakeLouiseNotRequired('24h', undefined)).toBe(false);
  });
});
