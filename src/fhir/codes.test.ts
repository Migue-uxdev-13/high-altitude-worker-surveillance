import { describe, expect, it } from 'vitest';
import { ALLOWED_SYSTEMS, CODE_CATALOG, CODE_GROUPS, codesFor, conceptByKey } from './codes';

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
});
