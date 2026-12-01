import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { formatLongDate, formatOpenedAt, greetingFor } from './greeting';
import {
  addRecent,
  forgetRecentPatient,
  loadRecent,
  MAX_RECENT,
  parseRecent,
  RECENT_KEY,
  recordRecentPatient,
  type RecentPatient,
} from './recentPatients';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

const at = (h: number, m = 0) => new Date(2026, 11, 1, h, m);
const r = (id: string): RecentPatient => ({
  id,
  name: `P ${id}`,
  openedAt: '2026-12-01T08:00:00.000Z',
});

describe('greetingFor', () => {
  it.each([
    [4, 'Good evening'],
    [5, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [18, 'Good afternoon'],
    [19, 'Good evening'],
    [23, 'Good evening'],
  ])('%i h → %s', (h, expected) => expect(greetingFor(at(h))).toBe(expected));
});

describe('date formats', () => {
  it('long date', () => expect(formatLongDate(at(9))).toBe('Tuesday, 1 Dec 2026'));
  it('opened today shows only the time', () =>
    expect(formatOpenedAt(at(8, 40).toISOString(), at(10))).toBe('Today, 08:40'));
  it('opened before today shows the date', () =>
    expect(formatOpenedAt(new Date(2026, 10, 30, 17, 15).toISOString(), at(10))).toBe(
      '30 Nov 2026, 17:15',
    ));
  it('invalid date → empty', () => expect(formatOpenedAt('nope', at(10))).toBe(''));
});

describe('recent patients', () => {
  it('addRecent puts the patient first, without duplicates, capped', () => {
    expect(addRecent([r('a'), r('b'), r('c')], r('b')).map((x) => x.id)).toEqual(['b', 'a', 'c']);
    expect(addRecent([r('a'), r('b'), r('c')], r('d')).map((x) => x.id)).toEqual(['d', 'a', 'b']);
    expect(addRecent([r('a'), r('b'), r('c')], r('d'))).toHaveLength(MAX_RECENT);
  });

  it('parseRecent drops malformed data', () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('{"id":"a"}')).toEqual([]);
    expect(parseRecent(JSON.stringify([r('a'), { id: 1 }, { ...r('b'), rut: 5 }]))).toEqual([
      r('a'),
    ]);
  });

  it('records the name and RUT of an opened chart and forgets deleted patients', () => {
    const storage = memoryStorage();
    const patient: Patient & { id: string } = {
      resourceType: 'Patient',
      id: 'p1',
      name: [{ given: ['Ana'], family: 'Rojas' }],
      identifier: [{ system: 'http://regcivil.cl/Validacion/RUN', value: '12345678-5' }],
    };
    recordRecentPatient(patient, at(8), storage);
    const [entry] = loadRecent(storage);
    expect(entry).toMatchObject({ id: 'p1', openedAt: at(8).toISOString() });
    expect(entry?.name).toContain('Rojas');

    forgetRecentPatient('p1', storage);
    expect(loadRecent(storage)).toEqual([]);
    expect(storage.data.get(RECENT_KEY)).toBe('[]');
  });

  it('works without storage', () => {
    expect(loadRecent(undefined)).toEqual([]);
    expect(() =>
      recordRecentPatient({ resourceType: 'Patient', id: 'x' }, at(8), undefined),
    ).not.toThrow();
  });
});
