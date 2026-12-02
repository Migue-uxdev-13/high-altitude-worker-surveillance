import { describe, expect, it } from 'vitest';
import { CONTRAINDICATIONS, conditionGroup, medicationClass } from './catalog';

const SNOMED = 'http://snomed.info/sct';
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const ATC = 'http://www.whocc.no/atc';
const snomed = (code: string) => ({ coding: [{ system: SNOMED, code }] });

describe('conditionGroup', () => {
  it.each([
    ['77386006', 'pregnancy'],
    ['73430006', 'sleep-apnea'],
    ['78275009', 'sleep-apnea'],
    ['233707008', 'altitude-edema'],
    ['230762003', 'altitude-edema'],
    ['127062003', 'polycythemia'],
    ['84114007', 'heart-failure'],
    ['698247007', 'arrhythmia'],
    ['84757009', 'epilepsy'],
    ['38341003', 'hypertension'],
    ['59621000', 'hypertension'],
    ['73211009', 'diabetes'],
    ['44054006', 'diabetes'],
  ])('%s → %s', (code, group) => expect(conditionGroup(snomed(code))).toBe(group));

  it('ignores conditions outside the list and empty codes', () => {
    expect(conditionGroup(snomed('271737000'))).toBeUndefined(); // anemia: covered by the Hb rule
    expect(conditionGroup({ text: 'Pregnancy' })).toBeUndefined();
    expect(conditionGroup(undefined)).toBeUndefined();
  });

  it('finds the group in any coding', () => {
    expect(
      conditionGroup({
        coding: [
          { system: 'urn:x', code: '1' },
          { system: SNOMED, code: '84114007' },
        ],
      }),
    ).toBe('heart-failure');
  });
});

describe('CONTRAINDICATIONS (clarification 2026-12-01)', () => {
  it.each([
    ['pregnancy', 'transitory'],
    ['sleep-apnea', 'transitory'],
    ['altitude-edema', 'transitory'],
    ['polycythemia', 'transitory'],
    ['heart-failure', 'absolute'],
    ['arrhythmia', 'unclassified'],
    ['epilepsy', 'unclassified'],
  ] as const)('%s is %s', (group, classification) =>
    expect(CONTRAINDICATIONS[group]?.classification).toBe(classification),
  );

  it('diagnoses are not contraindications by themselves', () => {
    expect(CONTRAINDICATIONS.hypertension).toBeUndefined();
    expect(CONTRAINDICATIONS.diabetes).toBeUndefined();
  });
});

describe('medicationClass (research R2)', () => {
  it.each([
    [{ coding: [{ system: RXNORM, code: '314076' }] }, 'antihypertensive'], // lisinopril
    [{ coding: [{ system: RXNORM, code: '897685' }] }, 'antihypertensive'], // verapamil
    [{ coding: [{ system: RXNORM, code: '310798' }] }, 'antihypertensive'], // hydrochlorothiazide
    [{ coding: [{ system: RXNORM, code: '312961' }] }, 'lipid-lowering'], // simvastatin
    [{ coding: [{ system: RXNORM, code: '861007' }] }, 'hypoglycemic'], // metformin
    [{ coding: [{ system: ATC, code: 'C07AB07' }] }, 'antihypertensive'], // ATC only, outside the catalog
    [{ coding: [{ system: ATC, code: 'C10AA07' }] }, 'lipid-lowering'],
    [{ coding: [{ system: RXNORM, code: '197304' }] }, 'other'], // acetazolamide (S01EC01)
    [{ coding: [{ system: RXNORM, code: '309362' }] }, 'other'], // clopidogrel, not in the catalog
    [{ text: 'Losartan 50' }, 'unknown'],
    [undefined, 'unknown'],
  ])('%o → %s', (concept, cls) => expect(medicationClass(concept)).toBe(cls));
});
