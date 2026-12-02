import { describe, expect, it } from 'vitest';
import {
  ALLOWED_SYSTEMS,
  CODE_CATALOG,
  CODE_GROUPS,
  CONDITION_OPTIONS,
  MEDICATION_GROUPS,
  codesFor,
  conceptByKey,
} from './codes';

describe('code catalog integrity', () => {
  it('has unique keys', () => {
    const keys = CODE_CATALOG.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('uses only the 4 allowed systems (principal and equivalents)', () => {
    expect(ALLOWED_SYSTEMS).toHaveLength(4);
    for (const c of CODE_CATALOG) {
      expect(ALLOWED_SYSTEMS, c.key).toContain(c.system);
      for (const e of c.equivalents) expect(ALLOWED_SYSTEMS, c.key).toContain(e.system);
    }
  });

  it('uses a valid group', () => {
    for (const c of CODE_CATALOG) expect(CODE_GROUPS, c.key).toContain(c.group);
  });

  it('includes the principal code in equivalents', () => {
    for (const c of CODE_CATALOG) {
      expect(
        c.equivalents.some((e) => e.system === c.system && e.code === c.code),
        c.key,
      ).toBe(true);
    }
  });

  it('has a UCUM unit on vital-sign and laboratory concepts', () => {
    for (const c of CODE_CATALOG.filter(
      (x) => x.group === 'vital-sign' || x.group === 'laboratory',
    )) {
      expect(c.unit, c.key).toBeTruthy();
    }
  });

  it('covers the 4 systems', () => {
    const systems = new Set(CODE_CATALOG.flatMap((c) => c.equivalents.map((e) => e.system)));
    expect(systems.size).toBe(4);
  });

  it('exposes helpers', () => {
    expect(conceptByKey('creatinine')?.code).toBe('2160-0');
    expect(conceptByKey('nope')).toBeUndefined();
    expect(codesFor('creatinine')).toEqual(['http://loinc.org|2160-0', 'http://loinc.org|38483-4']);
    expect(codesFor('nope')).toEqual([]);
  });

  it('offers the 12 conditions of spec 005, all in the catalog with their duplicate matches', () => {
    expect(CONDITION_OPTIONS).toHaveLength(12);
    for (const o of CONDITION_OPTIONS) {
      expect(conceptByKey(o.key)?.group, o.key).toBe('condition');
      expect(o.matches, o.key).toContain(o.key);
      for (const m of o.matches) expect(conceptByKey(m), m).toBeDefined();
    }
  });

  it('codes verapamil with RxNorm and its antihypertensive ATC (spec 007 R2)', () => {
    expect(conceptByKey('verapamil')?.equivalents).toEqual([
      { system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: '897685' },
      { system: 'http://www.whocc.no/atc', code: 'C08DA01' },
    ]);
  });

  it('offers curated medications coded with RxNorm and ATC', () => {
    const items = MEDICATION_GROUPS.flatMap((g) => g.items);
    expect(items.map((i) => i.key)).toContain('acetazolamide');
    for (const i of items) {
      const c = conceptByKey(i.key);
      expect(c?.group, i.key).toBe('medication');
      expect(
        c?.equivalents.map((e) => e.system),
        i.key,
      ).toEqual(['http://www.nlm.nih.gov/research/umls/rxnorm', 'http://www.whocc.no/atc']);
    }
  });

  it('has the studies and results of spec 005', () => {
    expect(['ecg', 'chest-xray', 'stress-test'].map((k) => conceptByKey(k)?.group)).toEqual([
      'study',
      'study',
      'study',
    ]);
    expect(conceptByKey('normal')?.code).toBe('17621005');
    expect(conceptByKey('abnormal')?.code).toBe('263654008');
  });

  it('has the occupational codes of spec 006', () => {
    expect(conceptByKey('occupation-history')?.code).toBe('11341-5');
    expect(conceptByKey('work-schedule')?.code).toBe('74159-5');
  });
});
