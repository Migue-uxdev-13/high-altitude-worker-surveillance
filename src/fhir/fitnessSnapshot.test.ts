import type {
  Bundle,
  Condition,
  DiagnosticReport,
  Encounter,
  MedicationRequest,
  MedicationStatement,
  Observation,
  Patient,
} from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { evaluateFitness } from '@/domain/fitness/evaluate';
import conditionsBundle from './__fixtures__/synthea-conditions.json';
import medicationsBundle from './__fixtures__/synthea-medication-requests.json';
import synthea from './__fixtures__/synthea-patient.json';
import { buildAssignment } from './assignmentTransactions';
import { EVALUATION_TYPE_SYSTEM } from './profiles';
import { PROJECT_TAG_SYSTEM } from './tags';
import {
  conditionFacts,
  lastExam,
  measuredFrom,
  studyFact,
  toSnapshot,
  type FitnessResources,
} from './fitnessSnapshot';

const LOINC = 'http://loinc.org';
const SNOMED = 'http://snomed.info/sct';
const APP = { tag: [{ system: PROJECT_TAG_SYSTEM, code: 'app' }] };

const obs = (
  id: string,
  code: string,
  value: number,
  unit: string,
  date = '2026-10-01',
  extra: Partial<Observation> = {},
): Observation => ({
  resourceType: 'Observation',
  id,
  status: 'final',
  code: { coding: [{ system: LOINC, code }] },
  effectiveDateTime: date,
  valueQuantity: { value, unit, code: unit, system: 'http://unitsofmeasure.org' },
  ...extra,
});

const cond = (id: string, code: string, text: string, verification?: string): Condition => ({
  resourceType: 'Condition',
  id,
  subject: { reference: 'Patient/p1' },
  code: { coding: [{ system: SNOMED, code }], text },
  ...(verification ? { verificationStatus: { coding: [{ code: verification }] } } : {}),
  recordedDate: '2025-03-01',
});

const entries = <T>(b: unknown) => ((b as Bundle).entry ?? []).map((e) => e.resource as T);

function resources(extra: Partial<FitnessResources> = {}): FitnessResources {
  return {
    patient: { resourceType: 'Patient', id: 'p1', gender: 'male', birthDate: '1990-01-01' },
    latest: {},
    conditions: [],
    medicationRequests: [],
    medicationStatements: [],
    encounters: [],
    assignments: [],
    ...extra,
  };
}

describe('measuredFrom (research R6)', () => {
  it('keeps the value, date, source and resource', () =>
    expect(
      measuredFrom(obs('h1', '718-7', 15.2, 'g/dL', '2026-10-01', { meta: APP }), 'hemoglobin'),
    ).toEqual({
      value: 15.2,
      unit: 'g/dL',
      date: '2026-10-01',
      source: 'app',
      ref: 'Observation/h1',
    }));

  it.each([
    ['hemoglobin g/L', obs('a', '718-7', 152, 'g/L'), 'hemoglobin', 15.2],
    ['creatinine µmol/L', obs('b', '2160-0', 88.4, 'umol/L'), 'creatinine', 1],
    ['height in m', obs('c', '8302-2', 1.78, 'm'), 'body-height', 178],
  ] as const)('converts %s', (_, o, kind, value) =>
    expect(measuredFrom(o, kind)?.value).toBe(value),
  );

  it.each([
    ['implausible hemoglobin', obs('a', '718-7', 60, 'g/dL'), 'hemoglobin'],
    ['unknown unit', obs('b', '718-7', 9, 'mmol/L'), 'hemoglobin'],
    [
      'annulled',
      obs('c', '718-7', 15, 'g/dL', '2026-10-01', { status: 'entered-in-error' }),
      'hemoglobin',
    ],
    [
      'no date',
      obs('d', '718-7', 15, 'g/dL', '2026-10-01', { effectiveDateTime: undefined }),
      'hemoglobin',
    ],
  ] as const)('ignores an %s value', (_, o, kind) => expect(measuredFrom(o, kind)).toBeUndefined());

  it('keeps the evaluation (Encounter) of an app value for "Open evaluation"', () =>
    expect(
      measuredFrom(
        obs('e2', '718-7', 15, 'g/dL', '2026-10-01', { encounter: { reference: 'Encounter/enc-1' } }),
        'hemoglobin',
      )?.encounter,
    ).toBe('enc-1'));

  it('a sample-data value has source "sample"', () =>
    expect(measuredFrom(obs('e', '718-7', 15, 'g/dL'), 'hemoglobin')?.source).toBe('sample'));
});

describe('conditionFacts (research R3, R4)', () => {
  it('maps the Synthea fixture: only essential hypertension is relevant', () =>
    expect(conditionFacts(entries<Condition>(conditionsBundle))).toEqual([
      expect.objectContaining({
        group: 'hypertension',
        confirmed: true,
        name: 'Essential hypertension',
        source: 'sample',
      }),
    ]));

  it.each([
    [undefined, true],
    ['confirmed', true],
    ['provisional', false],
    ['unconfirmed', false],
    ['differential', false],
  ])('verification %s → confirmed %s', (vs, confirmed) =>
    expect(conditionFacts([cond('c1', '73430006', 'Sleep apnea', vs)])[0]?.confirmed).toBe(
      confirmed,
    ),
  );

  it.each(['refuted', 'entered-in-error'])('excludes %s', (vs) =>
    expect(conditionFacts([cond('c1', '84114007', 'Heart failure', vs)])).toEqual([]),
  );

  it('strips the SNOMED semantic tag from the name', () =>
    expect(conditionFacts([cond('c1', '84114007', 'Heart failure (disorder)')])[0]?.name).toBe(
      'Heart failure',
    ));
});

describe('medications (research R2)', () => {
  const statement = (
    id: string,
    concept: MedicationStatement['medicationCodeableConcept'],
  ): MedicationStatement => ({
    resourceType: 'MedicationStatement',
    id,
    status: 'active',
    subject: { reference: 'Patient/p1' },
    medicationCodeableConcept: concept,
  });

  it('classes the Synthea fixture: hydrochlorothiazide is antihypertensive', () => {
    const s = toSnapshot(
      resources({ medicationRequests: entries<MedicationRequest>(medicationsBundle) }),
    );
    expect(s.medicationClasses).toEqual(['antihypertensive']);
    expect(s.unknownMedications).toEqual([]);
  });

  it('verapamil → antihypertensive; unknown RxNorm → other; text only → unknown', () => {
    const s = toSnapshot(
      resources({
        medicationStatements: [
          statement('m1', {
            coding: [{ system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: '897685' }],
          }),
          statement('m2', {
            coding: [{ system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: '309362' }],
          }),
          statement('m3', { text: 'Losartan 50' }),
          { ...statement('m4', { text: 'Old drug' }), status: 'stopped' },
        ],
      }),
    );
    expect(s.medicationClasses).toEqual(['antihypertensive']);
    expect(s.unknownMedications).toEqual([{ name: 'Losartan 50', ref: 'MedicationStatement/m3' }]);
  });
});

describe('studyFact (research R5)', () => {
  const report = (extra: Partial<DiagnosticReport>): DiagnosticReport => ({
    resourceType: 'DiagnosticReport',
    id: 'd1',
    status: 'final',
    code: { coding: [{ system: LOINC, code: '18752-6' }] },
    effectiveDateTime: '2026-06-01',
    ...extra,
  });
  it.each([
    [{ conclusionCode: [{ coding: [{ system: SNOMED, code: '17621005' }] }] }, 'normal'],
    [{ conclusionCode: [{ coding: [{ system: SNOMED, code: '263654008' }] }] }, 'abnormal'],
    [{}, 'unspecified'],
  ])('%o → %s', (extra, result) => expect(studyFact(report(extra))?.result).toBe(result));

  it('ignores an annulled report', () =>
    expect(studyFact(report({ status: 'entered-in-error' }))).toBeUndefined());
});

describe('lastExam (research R8)', () => {
  const enc = (
    id: string,
    code: string,
    start: string,
    status: Encounter['status'] = 'finished',
  ): Encounter => ({
    resourceType: 'Encounter',
    id,
    status,
    class: { code: 'AMB' },
    type: [{ coding: [{ system: EVALUATION_TYPE_SYSTEM, code }] }],
    period: { start },
  });
  it('takes the newest occupational exam and ignores acclimatization and surveillance', () =>
    expect(
      lastExam([
        enc('e1', 'periodic', '2025-03-01'),
        enc('e2', 'acclimatization-24h', '2026-05-01'),
        enc('e3', 'surveillance', '2026-06-01'),
        enc('e4', 'sporadic', '2025-09-01'),
        enc('e5', 'periodic', '2026-07-01', 'entered-in-error'),
      ]),
    ).toEqual({ type: 'sporadic', date: '2025-09-01', ref: 'Encounter/e4' }));
});

describe('toSnapshot', () => {
  it('maps sex other to unknown and keeps the birth date', () => {
    const s = toSnapshot(
      resources({
        patient: { resourceType: 'Patient', gender: 'other', birthDate: '1980-02-02' } as Patient,
      }),
    );
    expect(s).toMatchObject({ sex: 'unknown', birthDate: '1980-02-02' });
  });

  it('takes the Synthea patient sex and birth date', () =>
    expect(toSnapshot(resources({ patient: synthea as Patient }))).toMatchObject({
      sex: 'male',
      birthDate: '1977-09-04',
    }));

  it('uses the newest blood pressure (panel) and computes the BMI when none is recorded', () => {
    const panel: Observation = {
      ...obs('bp1', '85354-9', 0, 'mm[Hg]'),
      valueQuantity: undefined,
      component: [
        {
          code: { coding: [{ system: LOINC, code: '8480-6' }] },
          valueQuantity: { value: 145, code: 'mm[Hg]' },
        },
        {
          code: { coding: [{ system: LOINC, code: '8462-4' }] },
          valueQuantity: { value: 92, code: 'mm[Hg]' },
        },
      ],
    };
    const s = toSnapshot(
      resources({
        latest: {
          'blood-pressure': panel,
          'body-weight': obs('w', '29463-7', 80, 'kg'),
          'body-height': obs('h', '8302-2', 160, 'cm'),
        },
      }),
    );
    expect(s.bloodPressure).toMatchObject({ systolic: 145, diastolic: 92, ref: 'Observation/bp1' });
    expect(s.bmi).toMatchObject({ value: 31.2, unit: 'kg/m2', ref: 'Observation/w' });
  });

  it('marks an extreme-altitude current assignment', () => {
    const assignment: Observation = {
      ...buildAssignment('p1', {
        worksite: {
          resourceType: 'Location',
          id: 'l1',
          name: 'Cumbre Andina',
          position: { latitude: -24, longitude: -68, altitude: 5520 },
        },
        employer: { resourceType: 'Organization', id: 'o1', name: 'Servicios Andinos' },
        shift: '7x7',
        exposureType: 'chronic',
        jobTitle: '',
        start: '2026-11-01',
      }),
      id: 'a1',
    } as Observation;
    expect(toSnapshot(resources({ assignments: [assignment] })).exposure).toEqual({
      worksite: 'Cumbre Andina',
      altitude: 5520,
      extreme: true,
    });
  });

  it('feeds the engine end to end: Synthea hypertension with hydrochlorothiazide is treated', () => {
    const s = toSnapshot(
      resources({
        conditions: entries<Condition>(conditionsBundle),
        medicationRequests: entries<MedicationRequest>(medicationsBundle),
      }),
    );
    const rules = evaluateFitness(s, '2026-12-01').reasons.map((r) => r.rule);
    expect(rules).not.toContain('hypertension-untreated');
    expect(rules).toContain('missing-data');
  });
});
