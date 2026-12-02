import type { Encounter, Observation } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { conceptByKey } from '@/fhir/codes';
import { ALTITUDE_SCORES_SYSTEM, EVALUATION_TYPE_SYSTEM } from '@/fhir/profiles';
import {
  ascentAlert,
  controlInfo,
  controlValues,
  descendAlert,
  groupAscents,
  suggestedControlType,
  tabIndicator,
  type ControlInfo,
  type ControlKind,
  type ControlValues,
} from './acclimatization';

const code = (key: string) => conceptByKey(key)!.equivalents[0]!.code;

function lls(scores: Partial<Record<string, number>>): Observation {
  return {
    resourceType: 'Observation',
    status: 'final',
    code: { coding: [{ system: ALTITUDE_SCORES_SYSTEM, code: 'lake-louise-total' }] },
    component: Object.entries(scores).map(([k, v]) => ({
      code: { coding: [{ system: ALTITUDE_SCORES_SYSTEM, code: `lls-${k}` }] },
      valueQuantity: { value: v, code: '{score}' },
    })),
  };
}

const values = (s: Partial<Record<string, number>>) => controlValues({ lls: lls(s) });
const scores = (h: number, g: number, f: number, d: number) =>
  values({ headache: h, gastrointestinal: g, fatigue: f, dizziness: d });

const ctl = (id: string, kind: ControlKind, dateTime: string): ControlInfo => ({
  encounterId: id,
  kind,
  dateTime,
});

describe('controlInfo', () => {
  const enc = (code: string): Encounter => ({
    resourceType: 'Encounter',
    id: 'e1',
    status: 'finished',
    class: { code: 'AMB' },
    type: [{ coding: [{ system: EVALUATION_TYPE_SYSTEM, code }] }],
    period: { start: '2026-11-23T09:30:00-03:00' },
    participant: [{ individual: { display: 'Enf. Daniela Soto' } }],
  });

  it('reads the kind, time and professional of an acclimatization evaluation', () => {
    expect(controlInfo(enc('acclimatization-24h'))).toEqual({
      encounterId: 'e1',
      kind: '24h',
      dateTime: '2026-11-23T09:30:00-03:00',
      recordedBy: 'Enf. Daniela Soto',
    });
  });

  it('ignores other evaluation types', () => {
    expect(controlInfo(enc('periodic'))).toBeUndefined();
  });
});

describe('controlValues (research R5)', () => {
  it('sums the four symptoms; functional is not added', () => {
    const v = values({ headache: 2, gastrointestinal: 1, fatigue: 3, dizziness: 1, functional: 2 });
    expect(v).toMatchObject({ total: 7, functional: 2, hasLakeLouise: true });
  });

  it('marks a missing symptom as incomplete', () => {
    expect(values({ headache: 1, fatigue: 1 }).total).toBe('incomplete');
  });

  it('reads SpO₂ and blood pressure of the same evaluation', () => {
    const spo2: Observation = {
      resourceType: 'Observation',
      status: 'final',
      code: { coding: [{ code: code('spo2') }] },
      effectiveDateTime: '2026-11-23T09:30:00',
      valueQuantity: { value: 88, code: '%' },
    };
    const comp = (key: string, value: number) => ({
      code: { coding: [{ code: code(key) }] },
      valueQuantity: { value, code: 'mm[Hg]' },
    });
    const bp: Observation = {
      resourceType: 'Observation',
      status: 'final',
      code: { coding: [{ code: code('blood-pressure') }] },
      effectiveDateTime: '2026-11-23T09:30:00',
      component: [comp('systolic-bp', 132), comp('diastolic-bp', 84)],
    };
    expect(controlValues({ spo2, bp })).toMatchObject({
      spo2: 88,
      systolic: 132,
      diastolic: 84,
      hasLakeLouise: false,
      total: undefined,
    });
  });
});

describe('descendAlert (FR-009, SC-003)', () => {
  it.each([
    ['total 6', scores(2, 2, 1, 1), undefined],
    ['total 7', scores(2, 2, 2, 1), ['Total 7 above 6']],
    ['symptom at 2', scores(2, 0, 0, 0), undefined],
    ['headache at 3', scores(3, 0, 0, 0), ['3 points in headache']],
    ['3 and total 9', scores(3, 2, 2, 2), ['3 points in headache', 'Total 9 above 6']],
  ])('%s', (_name, v, expected) => {
    expect(descendAlert(v)).toEqual(expected);
  });

  it('with an incomplete score, only symptoms at 3 count', () => {
    expect(descendAlert(values({ headache: 2, fatigue: 2 }))).toBeUndefined();
    expect(descendAlert(values({ dizziness: 3 }))).toEqual(['3 points in dizziness']);
  });

  it('without Lake Louise there is no alert', () => {
    expect(descendAlert(controlValues({}))).toBeUndefined();
  });
});

describe('groupAscents (FR-010, research R6)', () => {
  it('groups arrival, 24 h and 48 h of one stay; most recent ascent first', () => {
    const a = groupAscents([
      ctl('a2', 'arrival', '2026-11-22T09:30:00'),
      ctl('b1', '24h', '2026-06-03T09:30:00'),
      ctl('a3', '24h', '2026-11-23T09:30:00'),
      ctl('b0', 'arrival', '2026-06-02T09:30:00'),
      ctl('a4', '48h', '2026-11-24T09:30:00'),
    ]);
    expect(a.map((x) => x.key)).toEqual(['a2', 'b0']);
    expect(a[0]!.current).toBe(true);
    expect(a[1]!.current).toBe(false);
    expect(Object.keys(a[0]!.controls)).toEqual(['arrival', '24h', '48h']);
  });

  it('joins within 7 days of the first control, never later (another stay)', () => {
    const inside = groupAscents([
      ctl('a', 'arrival', '2026-01-01T09:00:00'),
      ctl('b', '24h', '2026-01-08T09:00:00'),
    ]);
    expect(inside).toHaveLength(1);
    const outside = groupAscents([
      ctl('a', 'arrival', '2026-01-01T09:00:00'),
      ctl('b', '24h', '2026-01-08T09:01:00'),
    ]);
    expect(outside.map((x) => Object.keys(x.controls))).toEqual([['24h'], ['arrival']]);
  });

  it('a year later a 24 h control is its own ascent without arrival', () => {
    const a = groupAscents([
      ctl('a', 'arrival', '2025-11-22T09:30:00'),
      ctl('b', '24h', '2026-11-23T09:30:00'),
    ]);
    expect(a[0]!.controls.arrival).toBeUndefined();
    expect(a[0]!.controls['24h']?.encounterId).toBe('b');
  });

  it('a repeated type opens a new ascent, so no control is lost', () => {
    const a = groupAscents([
      ctl('a', 'arrival', '2026-01-01T09:00:00'),
      ctl('b', '24h', '2026-01-02T09:00:00'),
      ctl('c', '24h', '2026-01-02T15:00:00'),
    ]);
    expect(a.map((x) => x.key)).toEqual(['c', 'a']);
  });

  it('names the worksite of the assignment that covers the start date', () => {
    const [a] = groupAscents(
      [ctl('a', 'arrival', '2026-11-22T09:30:00-03:00')],
      [
        { start: '2026-01-01', end: '2026-06-30', worksiteName: 'Cerro Alto', altitude: 4200 },
        { start: '2026-07-01', worksiteName: 'Cumbre Andina', altitude: 5520 },
      ],
    );
    expect(a!.worksite).toEqual({ name: 'Cumbre Andina', altitude: 5520 });
    expect(groupAscents([ctl('x', 'arrival', '2020-01-01')], [])[0]!.worksite).toBeUndefined();
  });
});

describe('ascentAlert and tabIndicator (FR-010, FR-014)', () => {
  const [current, previous] = groupAscents([
    ctl('p1', 'arrival', '2026-06-02T09:00:00'),
    ctl('c1', 'arrival', '2026-11-22T09:30:00'),
    ctl('c2', '24h', '2026-11-23T09:30:00'),
    ctl('c3', '48h', '2026-11-24T09:30:00'),
  ]);
  const high = scores(2, 2, 2, 1);
  const ok = scores(1, 0, 0, 0);

  it('shows one alert per ascent, on the most recent control that meets the rule', () => {
    const v: Record<string, ControlValues> = { c1: high, c2: high, c3: ok };
    expect(ascentAlert(current!, v)?.encounterId).toBe('c2');
    expect(ascentAlert(current!, { c1: ok, c2: ok, c3: ok })).toBeUndefined();
  });

  it('lights the tab only when the last control of the most recent ascent has the alert', () => {
    expect(tabIndicator([current!, previous!], { c3: high })).toBe(true);
    expect(tabIndicator([current!, previous!], { c2: high, c3: ok })).toBe(false);
    expect(tabIndicator([current!, previous!], { p1: high, c3: ok })).toBe(false);
    expect(tabIndicator([], {})).toBe(false);
  });
});

describe('suggestedControlType (FR-011, research R8)', () => {
  const now = '2026-11-23T12:00:00';
  it.each([
    ['no controls', [], 'acclimatization-arrival'],
    ['arrival only', [ctl('a', 'arrival', '2026-11-22T09:00:00')], 'acclimatization-24h'],
    [
      'arrival and 24 h',
      [ctl('a', 'arrival', '2026-11-22T09:00:00'), ctl('b', '24h', '2026-11-23T09:00:00')],
      'acclimatization-48h',
    ],
    [
      'complete ascent',
      [
        ctl('a', 'arrival', '2026-11-20T09:00:00'),
        ctl('b', '24h', '2026-11-21T09:00:00'),
        ctl('c', '48h', '2026-11-22T09:00:00'),
      ],
      'acclimatization-arrival',
    ],
    [
      'old arrival (another stay)',
      [ctl('a', 'arrival', '2026-10-01T09:00:00')],
      'acclimatization-arrival',
    ],
  ])('%s → %s', (_name, controls, expected) => {
    expect(suggestedControlType(groupAscents(controls as ControlInfo[]), now)).toBe(expected);
  });
});
