import type { Bundle, DiagnosticReport, Encounter, Observation } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { buildEvaluationTransaction, readEvaluationResponse } from '@/fhir/evaluationTransaction';
import { emptyEvaluationValues } from './evaluationValues';
import {
  evaluationIdOf,
  evaluationItems,
  evaluationSummary,
  measurementOrigin,
} from './evaluations';

/** A saved evaluation as the server returns it (ids and versionIds added). */
function saved() {
  const values = {
    ...emptyEvaluationValues({
      uuid: 'u1',
      dateTime: '2026-12-01T09:40',
      professional: 'Dr. Paula Vergara',
    }),
    type: 'periodic' as const,
    systolic: '128',
    diastolic: '82',
    heartRate: '72',
    spo2: '93',
    weight: '80',
    height: '175',
    hemoglobin: '17,2',
    lls: { headache: '1', gastrointestinal: '0', fatigue: '0', dizziness: '0', functional: '' },
    psqi: '6',
    framingham: '4.5',
    ecg: {
      date: '2026-12-01',
      result: 'normal' as const,
      conclusion: 'Sinus rhythm, no abnormalities.',
    },
    stressTest: { date: '2026-10-14', result: 'abnormal' as const, conclusion: '' },
  };
  let n = 0;
  const bundle = buildEvaluationTransaction({
    values,
    patientId: 'p1',
    now: new Date('2026-12-01T13:00:00Z'),
    newId: () => `x${++n}`,
  });
  const response: Bundle = {
    resourceType: 'Bundle',
    type: 'transaction-response',
    entry: (bundle.entry ?? []).map((e, i) => ({
      resource: {
        ...e.resource,
        id: i === 0 ? 'enc1' : `r${i}`,
        meta: { ...e.resource?.meta, versionId: '1' },
      } as Observation,
    })),
  };
  return readEvaluationResponse(response);
}

describe('evaluationSummary', () => {
  it('reads type, date and professional', () => {
    const { encounter } = saved();
    expect(evaluationSummary(encounter)).toEqual({
      id: 'enc1',
      typeLabel: 'Periodic occupational',
      date: encounter.period?.start,
      professional: 'Dr. Paula Vergara',
    });
  });
});

describe('evaluationItems', () => {
  it('lists vital signs in design order with readable units and the calculated BMI', () => {
    const items = evaluationItems('vital-signs', saved().groups['vital-signs']);
    expect(items.map((i) => [i.label, i.value, i.unit, i.calculated ?? false])).toEqual([
      ['Blood pressure', '128/82', 'mmHg', false],
      ['Heart rate', '72', '/min', false],
      ['SpO₂', '93', '%', false],
      ['Weight', '80', 'kg', false],
      ['Height', '175', 'cm', false],
      ['BMI', '26.1', 'kg/m²', true],
    ]);
  });

  it('describes a record for the annul dialog and keeps its version', () => {
    const [hb] = evaluationItems('laboratory', saved().groups.laboratory, () => '1 Dec 2026');
    expect(hb?.target).toMatchObject({
      type: 'Observation',
      id: expect.any(String),
      versionId: '1',
      description: 'Hemoglobin 17.2 g/dL · 1 Dec 2026',
    });
  });

  it('shows Lake Louise with the symptoms, PSQI and Framingham', () => {
    const items = evaluationItems('survey', saved().groups.survey);
    expect(items.map((i) => [i.label, i.value, i.unit])).toEqual([
      ['Lake Louise score (2018)', '1 / 12', undefined],
      ['PSQI global', '6 / 21', undefined],
      ['Framingham', '4.5', '%'],
    ]);
    expect(items[0]?.detail).toBe(
      'Headache 1 · Gastrointestinal 0 · Fatigue 0 · Dizziness 0 · Functional score not answered',
    );
  });

  it('shows studies with result and conclusion', () => {
    const items = evaluationItems('studies', saved().groups.studies as DiagnosticReport[]);
    expect(items.map((i) => [i.label, i.result, i.detail, i.date])).toEqual([
      ['ECG', 'Normal', 'Sinus rhythm, no abnormalities.', '2026-12-01'],
      ['Stress test', 'Abnormal', undefined, '2026-10-14'],
    ]);
  });

  it('skips records it cannot label', () => {
    expect(
      evaluationItems('vital-signs', [
        { resourceType: 'Observation', status: 'final', code: { coding: [{ code: '0000-0' }] } },
      ]),
    ).toEqual([]);
  });
});

describe('measurementOrigin', () => {
  it('names the evaluation of an app record', () => {
    const { encounter, groups } = saved();
    const hr = groups['vital-signs'][1] as Observation;
    expect(evaluationIdOf({ ...hr, encounter: { reference: 'Encounter/enc1' } })).toBe('enc1');
    expect(
      measurementOrigin({ ...hr, encounter: { reference: 'Encounter/enc1' } }, encounter),
    ).toBe('Periodic occupational · Dr. Paula Vergara');
    expect(
      measurementOrigin({ ...hr, encounter: { reference: 'Encounter/enc1' } }),
    ).toBeUndefined();
  });

  it('calls other records imported', () => {
    const synthea: Observation = {
      resourceType: 'Observation',
      status: 'final',
      code: {},
      encounter: { reference: 'Encounter/s1' },
    };
    expect(evaluationIdOf(synthea)).toBeUndefined();
    expect(
      measurementOrigin(synthea, {
        resourceType: 'Encounter',
        id: 's1',
        status: 'finished',
        class: {},
      } as Encounter & { id: string }),
    ).toBe('Imported record');
  });
});

describe('smoking and calculated Framingham in the detail', () => {
  it('shows smoking status and marks a calculated Framingham', () => {
    const smoking: Observation = {
      resourceType: 'Observation',
      id: 's1',
      status: 'final',
      category: [{ coding: [{ code: 'social-history' }] }],
      code: { coding: [{ system: 'http://loinc.org', code: '72166-2' }] },
      valueCodeableConcept: { coding: [{ system: 'http://snomed.info/sct', code: '8517006' }] },
    };
    const fr: Observation = {
      resourceType: 'Observation',
      id: 'f1',
      status: 'final',
      code: {
        coding: [
          {
            system:
              'https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir/CodeSystem/altitude-scores',
            code: 'framingham-cl',
          },
        ],
      },
      method: { text: 'Calculated by the app: Framingham adapted for Chile (Icaza 2009)' },
      valueQuantity: { value: 4.5 },
    };
    const items = evaluationItems('survey', [smoking, fr]);
    expect(items.map((i) => [i.label, i.value, i.calculated ?? false])).toEqual([
      ['Smoking status', 'Former smoker', false],
      ['Framingham', '4.5', true],
    ]);
  });
});
