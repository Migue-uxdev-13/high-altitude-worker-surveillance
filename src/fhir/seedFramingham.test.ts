import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { measuredFrom } from './fitnessSnapshot';
import { ALTITUDE_SCORES_SYSTEM, SEED_FRAMINGHAM_IDENTIFIER_SYSTEM } from './profiles';
import {
  SAMPLE_FRAMINGHAM_METHOD,
  sampleFraminghamRisk,
  seedFraminghamCondition,
  seedFraminghamFor,
} from './seedFramingham';
import { PROJECT_TAG_SYSTEM } from './tags';

const TODAY = '2026-12-02';
const patient = (birthDate?: string): Patient & { id: string } => ({
  resourceType: 'Patient',
  id: 'p1',
  birthDate,
});

describe('sampleFraminghamRisk (data-model §4)', () => {
  it.each([
    ['2009-12-03', undefined], // 16
    ['2008-12-03', undefined], // 17, one day before 18
    ['2008-12-02', 1], // 18
    ['1991-12-03', 1], // 34
    ['1991-12-02', 4], // 35
    ['1952-12-02', 4], // 74
    ['1951-12-02', 5], // 75
    [undefined, undefined],
  ])('born %s → %s %', (birthDate, risk) => {
    expect(sampleFraminghamRisk(birthDate, TODAY)).toBe(risk);
  });
});

describe('seedFraminghamFor', () => {
  it('builds a tagged sample Framingham with one identifier per patient', () => {
    const o = seedFraminghamFor(patient('1980-01-01'), TODAY)!;
    expect(o.meta?.tag).toEqual([{ system: PROJECT_TAG_SYSTEM, code: 'seed' }]);
    expect(o.identifier).toEqual([{ system: SEED_FRAMINGHAM_IDENTIFIER_SYSTEM, value: 'p1' }]);
    expect(o.code.coding?.[0]).toMatchObject({
      system: ALTITUDE_SCORES_SYSTEM,
      code: 'framingham-cl',
    });
    expect(o.subject?.reference).toBe('Patient/p1');
    expect(o.method?.text).toBe(SAMPLE_FRAMINGHAM_METHOD);
    expect(o.encounter).toBeUndefined();
    expect(seedFraminghamCondition('p1')).toBe(
      `identifier=${SEED_FRAMINGHAM_IDENTIFIER_SYSTEM}|p1`,
    );
  });

  it('is read by the engine mapper as a 4 % Framingham dated 30 days ago', () => {
    const m = measuredFrom(seedFraminghamFor(patient('1980-01-01'), TODAY), 'framingham');
    expect(m).toMatchObject({ value: 4, date: '2026-11-02', source: 'app' });
  });

  it('adds nothing for patients under 18', () => {
    expect(seedFraminghamFor(patient('2009-05-01'), TODAY)).toBeUndefined();
  });
});
