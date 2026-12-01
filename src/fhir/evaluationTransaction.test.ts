import dayjs from 'dayjs';
import type { Bundle, DiagnosticReport, Encounter, Observation } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { emptyEvaluationValues, type EvaluationFormValues } from '@/domain/evaluationValues';
import {
  buildEvaluationTransaction,
  groupOf,
  readEvaluationResponse,
  toNumber,
} from './evaluationTransaction';
import {
  ALTITUDE_SCORES_SYSTEM,
  EVALUATION_IDENTIFIER_SYSTEM,
  EVALUATION_TYPE_SYSTEM,
} from './profiles';
import { PROJECT_TAG_SYSTEM } from './tags';

const NOW = new Date('2026-12-01T13:00:00Z');

function values(patch: Partial<EvaluationFormValues> = {}): EvaluationFormValues {
  return {
    ...emptyEvaluationValues({
      uuid: 'enc-uuid',
      dateTime: '2026-12-01T09:40',
      professional: ' Dr. Paula Vergara ',
    }),
    type: 'periodic',
    ...patch,
  };
}

function full(): EvaluationFormValues {
  return values({
    systolic: '128',
    diastolic: '82',
    heartRate: '72',
    temperature: '36,6',
    respiratoryRate: '14',
    spo2: '93',
    weight: '80',
    height: '175',
    hemoglobin: '17,2',
    hematocrit: '51',
    glucose: '92',
    creatinine: '0.9',
    hba1c: '5.4',
    totalCholesterol: '190',
    hdl: '50',
    ldl: '110',
    triglycerides: '140',
    sampleDate: '2026-11-30',
    lls: { headache: '1', gastrointestinal: '0', fatigue: '0', dizziness: '0', functional: '' },
    psqi: '6',
    framingham: '4.5',
    ecg: { date: '2026-12-01', result: 'normal', conclusion: 'Sinus rhythm, no abnormalities.' },
    chestXray: { date: '2026-12-01', result: 'unspecified', conclusion: '' },
    stressTest: { date: '2026-10-14', result: 'abnormal', conclusion: '' },
  });
}

let n = 0;
const ids = () => `id-${++n}`;
const build = (v: EvaluationFormValues) =>
  buildEvaluationTransaction({ values: v, patientId: 'p1', now: NOW, newId: ids });
const resources = (b: Bundle) => (b.entry ?? []).map((e) => e.resource);
const observations = (b: Bundle) =>
  resources(b).filter((r): r is Observation => r?.resourceType === 'Observation');
const byLoinc = (b: Bundle, code: string) =>
  observations(b).find((o) => o.code.coding?.[0]?.code === code);
const byScore = (b: Bundle, code: string) =>
  observations(b).find(
    (o) =>
      o.code.coding?.[0]?.system === ALTITUDE_SCORES_SYSTEM && o.code.coding?.[0]?.code === code,
  );

describe('toNumber', () => {
  it.each([
    ['17,2', 17.2],
    ['17.2', 17.2],
    [' 80 ', 80],
    ['', undefined],
    ['abc', undefined],
  ])('%s → %s', (raw, expected) => expect(toNumber(raw)).toBe(expected));
});

describe('buildEvaluationTransaction', () => {
  it('builds a complete evaluation as one transaction of 24 entries', () => {
    const b = build(full());
    expect(b.type).toBe('transaction');
    // Encounter + BP panel + HR, T, RR, SpO₂, weight, height + BMI + 9 labs + 3 scores + 3 studies
    expect(b.entry).toHaveLength(1 + 1 + 6 + 1 + 9 + 3 + 3);
    for (const e of b.entry ?? []) {
      expect(e.request?.method).toBe('POST');
      expect(e.fullUrl).toMatch(/^urn:uuid:/);
      expect(e.resource?.meta?.tag?.[0]?.system).toBe(PROJECT_TAG_SYSTEM);
    }
  });

  it('creates the Encounter with identifier, type, professional and date', () => {
    const b = build(full());
    const enc = b.entry?.[0];
    expect(enc?.fullUrl).toBe('urn:uuid:enc-uuid');
    const e = enc?.resource as Encounter;
    expect(e.identifier).toEqual([{ system: EVALUATION_IDENTIFIER_SYSTEM, value: 'enc-uuid' }]);
    expect(e.type?.[0]?.coding?.[0]).toEqual({
      system: EVALUATION_TYPE_SYSTEM,
      code: 'periodic',
      display: 'Periodic occupational',
    });
    expect(e.participant?.[0]?.individual?.display).toBe('Dr. Paula Vergara');
    expect(e.status).toBe('finished');
    expect(e.subject?.reference).toBe('Patient/p1');
    expect(e.period?.start).toBe(dayjs('2026-12-01T09:40').format());
  });

  it('links every record to the Encounter and the patient', () => {
    const b = build(full());
    for (const r of resources(b).slice(1) as (Observation | DiagnosticReport)[]) {
      expect(r.encounter?.reference).toBe('urn:uuid:enc-uuid');
      expect(r.subject?.reference).toBe('Patient/p1');
      expect(r.performer?.[0]?.display).toBe('Dr. Paula Vergara');
    }
  });

  it('records blood pressure as a panel with systolic and diastolic components', () => {
    const bp = byLoinc(build(full()), '85354-9');
    expect(bp?.category?.[0]?.coding?.[0]?.code).toBe('vital-signs');
    expect(
      bp?.component?.map((c) => [
        c.code.coding?.[0]?.code,
        c.valueQuantity?.value,
        c.valueQuantity?.code,
      ]),
    ).toEqual([
      ['8480-6', 128, 'mm[Hg]'],
      ['8462-4', 82, 'mm[Hg]'],
    ]);
  });

  it('skips blood pressure when one side is missing', () => {
    expect(byLoinc(build(values({ systolic: '128' })), '85354-9')).toBeUndefined();
  });

  it('codes SpO₂ with 2708-6 and 59408-5 and converts the decimal comma', () => {
    const b = build(full());
    expect(byLoinc(b, '2708-6')?.code.coding?.map((c) => c.code)).toEqual(['2708-6', '59408-5']);
    expect(byLoinc(b, '8310-5')?.valueQuantity).toEqual({
      value: 36.6,
      unit: 'Cel',
      system: 'http://unitsofmeasure.org',
      code: 'Cel',
    });
  });

  it('marks a calculated BMI with derivedFrom weight and height', () => {
    const b = build(full());
    const bmi = byLoinc(b, '39156-5');
    expect(bmi?.valueQuantity?.value).toBe(26.1);
    const weight = b.entry?.find(
      (e) => (e.resource as Observation).code?.coding?.[0]?.code === '29463-7',
    );
    const height = b.entry?.find(
      (e) => (e.resource as Observation).code?.coding?.[0]?.code === '8302-2',
    );
    expect(bmi?.derivedFrom).toEqual([
      { reference: weight?.fullUrl },
      { reference: height?.fullUrl },
    ]);
  });

  it('records an overridden BMI without derivedFrom', () => {
    const bmi = byLoinc(
      build(values({ weight: '80', height: '175', bmi: '27', bmiOverridden: true })),
      '39156-5',
    );
    expect(bmi?.valueQuantity?.value).toBe(27);
    expect(bmi?.derivedFrom).toBeUndefined();
  });

  it('records laboratory results on the sample date with the catalog unit', () => {
    const hb = byLoinc(build(full()), '718-7');
    expect(hb?.category?.[0]?.coding?.[0]?.code).toBe('laboratory');
    expect(hb?.effectiveDateTime).toBe('2026-11-30');
    expect(hb?.valueQuantity?.value).toBe(17.2);
    expect(hb?.valueQuantity?.code).toBe('g/dL');
  });

  it('records Lake Louise as the total with one component per symptom (D25)', () => {
    const lls = byScore(build(full()), 'lake-louise-total');
    expect(lls?.category?.[0]?.coding?.[0]?.code).toBe('survey');
    expect(lls?.valueQuantity?.value).toBe(1);
    expect(lls?.method?.text).toBe('Lake Louise Score 2018');
    expect(lls?.component?.map((c) => [c.code.coding?.[0]?.code, c.valueQuantity?.value])).toEqual([
      ['lls-headache', 1],
      ['lls-gastrointestinal', 0],
      ['lls-fatigue', 0],
      ['lls-dizziness', 0],
    ]);
  });

  it('adds the functional score as a component that does not count in the total', () => {
    const lls = byScore(
      build(
        values({
          lls: {
            headache: '1',
            gastrointestinal: '1',
            fatigue: '0',
            dizziness: '0',
            functional: '2',
          },
        }),
      ),
      'lake-louise-total',
    );
    expect(lls?.valueQuantity?.value).toBe(2);
    expect(lls?.component?.at(-1)?.code.coding?.[0]?.code).toBe('lls-functional');
  });

  it('records PSQI and the local Framingham code (D26)', () => {
    const b = build(full());
    expect(byScore(b, 'psqi-global')?.valueQuantity?.value).toBe(6);
    expect(byScore(b, 'framingham-cl')?.valueQuantity).toMatchObject({ value: 4.5, code: '%' });
  });

  it('records studies with category and coded result; Not specified has no conclusionCode', () => {
    const reports = resources(build(full())).filter(
      (r): r is DiagnosticReport => r?.resourceType === 'DiagnosticReport',
    );
    expect(
      reports.map((r) => [
        r.code.coding?.[0]?.code,
        r.category?.[0]?.coding?.[0]?.code,
        r.conclusionCode?.[0]?.coding?.[0]?.code,
      ]),
    ).toEqual([
      ['11524-6', 'EC', '17621005'],
      ['30745-4', 'RAD', undefined],
      ['18752-6', 'EC', '263654008'],
    ]);
    expect(reports[0]?.conclusion).toBe('Sinus rhythm, no abnormalities.');
    expect(reports[2]?.conclusion).toBeUndefined();
    expect(reports[2]?.effectiveDateTime).toBe('2026-10-14');
    expect(reports[0]?.issued).toBe(NOW.toISOString());
  });

  it('omits empty fields', () => {
    const b = build(values({ heartRate: '70' }));
    expect(b.entry).toHaveLength(2);
  });

  it('requires an evaluation type', () => {
    expect(() => build(values({ type: '' }))).toThrow();
  });
});

describe('readEvaluationResponse', () => {
  it('returns the saved Encounter and the records by group', () => {
    const sent = build(full());
    const response: Bundle = {
      resourceType: 'Bundle',
      type: 'transaction-response',
      entry: (sent.entry ?? []).map((e, i) => ({
        resource: { ...e.resource, id: `r${i}`, meta: { versionId: '1' } } as Observation,
        response: { status: '201 Created', etag: 'W/"1"' },
      })),
    };
    const { encounter, groups } = readEvaluationResponse(response);
    expect(encounter.id).toBe('r0');
    expect(groups['vital-signs']).toHaveLength(8);
    expect(groups.laboratory).toHaveLength(9);
    expect(groups.survey).toHaveLength(3);
    expect(groups.studies).toHaveLength(3);
  });

  it('fails without an Encounter', () => {
    expect(() =>
      readEvaluationResponse({ resourceType: 'Bundle', type: 'transaction-response', entry: [] }),
    ).toThrow();
  });

  it('classifies a record by category', () => {
    expect(groupOf({ resourceType: 'Observation', status: 'final', code: {} })).toBeUndefined();
  });
});

describe('smoking status and calculated Framingham (D27)', () => {
  it('records smoking status as a social-history Observation with a SNOMED answer', () => {
    const b = build(values({ smoking: 'current' }));
    const smoking = observations(b).find((o) => o.code.coding?.[0]?.code === '72166-2');
    expect(smoking?.category?.[0]?.coding?.[0]?.code).toBe('social-history');
    expect(smoking?.valueCodeableConcept?.coding?.[0]).toMatchObject({
      system: 'http://snomed.info/sct',
      code: '77176002',
    });
    expect(groupOf(smoking as Observation)).toBe('survey');
  });

  it.each([
    ['former', '8517006'],
    ['never', '266919005'],
  ] as const)('%s → %s', (status, code) => {
    const smoking = observations(build(values({ smoking: status }))).find(
      (o) => o.code.coding?.[0]?.code === '72166-2',
    );
    expect(smoking?.valueCodeableConcept?.coding?.[0]?.code).toBe(code);
  });

  it('marks the app suggestion with method and derivedFrom its inputs', () => {
    const v = {
      ...full(),
      smoking: 'never' as const,
      framingham: '0.6',
      framinghamCalculated: true,
    };
    const b = build(v);
    const fr = byScore(b, 'framingham-cl');
    expect(fr?.method?.text).toBe(
      'Calculated by the app: Framingham adapted for Chile (Icaza 2009)',
    );
    const url = (code: string) =>
      b.entry?.find((e) => (e.resource as Observation).code?.coding?.[0]?.code === code)?.fullUrl;
    expect(fr?.derivedFrom).toEqual([
      { reference: url('2093-3') },
      { reference: url('2085-9') },
      { reference: url('85354-9') },
      { reference: url('72166-2') },
    ]);
  });

  it('keeps a typed Framingham without method or derivedFrom', () => {
    const fr = byScore(build(full()), 'framingham-cl');
    expect(fr?.method).toBeUndefined();
    expect(fr?.derivedFrom).toBeUndefined();
  });
});
