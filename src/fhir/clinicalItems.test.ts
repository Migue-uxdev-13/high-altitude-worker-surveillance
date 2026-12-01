import type { Condition } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import {
  buildCondition,
  buildMedicationStatement,
  conditionOptions,
  findActiveDuplicate,
} from './clinicalItems';
import { SYSTEM_SNOMED, conceptByKey } from './codes';
import { projectTag } from './tags';

const now = new Date('2026-12-01T10:00:00.000Z');
const cond = {
  clinicalStatus: 'active',
  verificationStatus: 'confirmed',
  patientId: 'p1',
  now,
} as const;

describe('buildCondition', () => {
  it('builds the full shape', () => {
    const c = buildCondition({ ...cond, key: 'hypertension', onset: '2025-03', note: ' on meds ' });
    const concept = conceptByKey('hypertension')!;
    expect(c).toEqual({
      resourceType: 'Condition',
      meta: { tag: [projectTag('app')] },
      clinicalStatus: {
        coding: [
          { system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' },
        ],
      },
      verificationStatus: {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status',
            code: 'confirmed',
          },
        ],
      },
      category: [
        {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/condition-category',
              code: 'problem-list-item',
            },
          ],
        },
      ],
      code: {
        coding: [{ system: SYSTEM_SNOMED, code: concept.code, display: concept.display }],
        text: 'Hypertension',
      },
      subject: { reference: 'Patient/p1' },
      onsetDateTime: '2025-03',
      recordedDate: '2026-12-01T10:00:00.000Z',
      note: [{ text: 'on meds' }],
    });
  });
  it('uses catalog display and option label for polycythemia', () => {
    const c = buildCondition({ ...cond, key: 'polycythemia' });
    expect(c.code?.coding?.[0]?.display).toBe('Erythrocytosis');
    expect(c.code?.text).toBe('Polycythemia');
  });
  it.each([undefined, '', '  '])('omits onset and note when empty (%j)', (v) => {
    const c = buildCondition({ ...cond, key: 'obesity', onset: v, note: v });
    expect(c).not.toHaveProperty('onsetDateTime');
    expect(c).not.toHaveProperty('note');
  });
  it('throws for unknown keys', () => {
    expect(() => buildCondition({ ...cond, key: 'nope' })).toThrow();
    expect(() => buildCondition({ ...cond, key: 'essential-hypertension' })).toThrow();
  });
});

describe('buildMedicationStatement', () => {
  it('builds losartan with RxNorm and ATC', () => {
    const m = buildMedicationStatement({
      key: 'losartan',
      dose: ' 50 mg daily ',
      start: '2026-12-01',
      patientId: 'p1',
      now,
    });
    expect(m.resourceType).toBe('MedicationStatement');
    expect(m.meta).toEqual({ tag: [projectTag('app')] });
    expect(m.status).toBe('active');
    expect(m.medicationCodeableConcept?.coding).toEqual([
      {
        system: 'http://www.nlm.nih.gov/research/umls/rxnorm',
        code: '979492',
        display: conceptByKey('losartan')!.display,
      },
      { system: 'http://www.whocc.no/atc', code: 'C09CA01', display: 'losartan' },
    ]);
    expect(m.medicationCodeableConcept?.text).toBe('Losartan');
    expect(m.subject).toEqual({ reference: 'Patient/p1' });
    expect(m.effectivePeriod).toEqual({ start: '2026-12-01' });
    expect(m.dateAsserted).toBe('2026-12-01T10:00:00.000Z');
    expect(m.dosage).toEqual([{ text: '50 mg daily' }]);
  });
  it('builds an Other Synthea drug', () => {
    const m = buildMedicationStatement({
      key: 'lisinopril',
      start: '2026-01-02',
      patientId: 'p2',
      now,
    });
    expect(m.medicationCodeableConcept?.text).toBe('Lisinopril');
    expect(m.medicationCodeableConcept?.coding?.[0]?.code).toBe(conceptByKey('lisinopril')!.code);
    expect(m.medicationCodeableConcept?.coding?.[1]?.display).toBe('lisinopril');
  });
  it.each([undefined, '', '   '])('omits dosage when dose is empty (%j)', (dose) => {
    const m = buildMedicationStatement({
      key: 'metformin',
      dose,
      start: '2026-01-02',
      patientId: 'p',
      now,
    });
    expect(m).not.toHaveProperty('dosage');
  });
  it('throws for unknown keys', () => {
    expect(() =>
      buildMedicationStatement({ key: 'nope', start: '2026-01-01', patientId: 'p', now }),
    ).toThrow();
  });
});

describe('conditionOptions', () => {
  it.each([['female'], [undefined], ['other'], ['unknown']] as const)('offers 12 for %s', (g) => {
    expect(conditionOptions(g)).toHaveLength(12);
  });
  it('hides pregnancy for male', () => {
    const o = conditionOptions('male');
    expect(o).toHaveLength(11);
    expect(o.some((c) => c.key === 'pregnancy')).toBe(false);
  });
});

function existing(code: string, clinical: string, verification = 'confirmed'): Condition {
  return {
    resourceType: 'Condition',
    clinicalStatus: { coding: [{ system: 'x', code: clinical }] },
    verificationStatus: { coding: [{ system: 'y', code: verification }] },
    code: { coding: [{ system: SYSTEM_SNOMED, code }] },
    subject: { reference: 'Patient/p1' },
  };
}

describe('findActiveDuplicate', () => {
  const essential = conceptByKey('essential-hypertension')!.code;
  it('finds a Synthea-style active essential hypertension for hypertension', () => {
    const c = existing(essential, 'active');
    expect(findActiveDuplicate('hypertension', [c])).toBe(c);
  });
  it.each([
    ['resolved', 'confirmed'],
    ['remission', 'confirmed'],
    ['active', 'entered-in-error'],
    ['active', 'refuted'],
  ])('ignores %s / %s', (clinical, verification) => {
    expect(
      findActiveDuplicate('hypertension', [existing(essential, clinical, verification)]),
    ).toBeUndefined();
  });
  it('counts recurrence as active', () => {
    expect(findActiveDuplicate('hypertension', [existing(essential, 'recurrence')])).toBeDefined();
  });
  it('does not match a different code or unknown key', () => {
    expect(findActiveDuplicate('hypertension', [existing('1', 'active')])).toBeUndefined();
    expect(findActiveDuplicate('nope', [existing(essential, 'active')])).toBeUndefined();
  });
});
