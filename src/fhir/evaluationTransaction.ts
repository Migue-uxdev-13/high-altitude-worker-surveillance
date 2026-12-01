import dayjs from 'dayjs';
import type {
  Bundle,
  BundleEntry,
  CodeableConcept,
  DiagnosticReport,
  Encounter,
  Observation,
  ObservationComponent,
  Quantity,
  Reference,
} from 'fhir/r4';
import { computeBmi } from '@/domain/vitals';
import {
  LAB_FIELDS,
  LLS_SYMPTOMS,
  lakeLouiseTotal,
  type EvaluationFormValues,
  type LabField,
  type StudyKey,
} from '@/domain/evaluationValues';
import { conceptByKey, SYSTEM_LOINC, SYSTEM_SNOMED } from './codes';
import type { EvaluationGroup } from './evaluationSearch';
import {
  ALTITUDE_SCORES,
  ALTITUDE_SCORES_SYSTEM,
  EVALUATION_IDENTIFIER_SYSTEM,
  EVALUATION_TYPE_SYSTEM,
  EVALUATION_TYPES,
  type AltitudeScore,
} from './profiles';
import { projectTag } from './tags';

/**
 * The new-evaluation wizard as one FHIR transaction: an Encounter plus every Observation and
 * DiagnosticReport of the visit, linked by urn:uuid (spec 005 data-model §2–§4, research R2, R9, R10).
 * Fields left empty are not recorded. The caller validates the values first (evaluationForm.ts).
 */

const UCUM = 'http://unitsofmeasure.org';
const OBS_CATEGORY = 'http://terminology.hl7.org/CodeSystem/observation-category';
const V2_0074 = 'http://terminology.hl7.org/CodeSystem/v2-0074';

const LAB_KEYS: Record<LabField, string> = {
  hemoglobin: 'hemoglobin',
  hematocrit: 'hematocrit',
  glucose: 'glucose',
  creatinine: 'creatinine',
  hba1c: 'hba1c',
  totalCholesterol: 'total-cholesterol',
  hdl: 'hdl-cholesterol',
  ldl: 'ldl-cholesterol',
  triglycerides: 'triglycerides',
};

const STUDIES: Record<StudyKey, { key: string; category: 'EC' | 'RAD' }> = {
  ecg: { key: 'ecg', category: 'EC' },
  chestXray: { key: 'chest-xray', category: 'RAD' },
  stressTest: { key: 'stress-test', category: 'EC' },
};

/** '17,2' → 17.2; '' → undefined. Values are validated before building. */
export function toNumber(raw: string | undefined): number | undefined {
  const s = (raw ?? '').trim();
  if (s === '') return undefined;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

function concept(key: string) {
  const c = conceptByKey(key);
  if (!c) throw new Error(`Unknown concept: ${key}`);
  return c;
}

function loincCode(key: string, extra: string[] = []): CodeableConcept {
  const c = concept(key);
  return {
    coding: [
      { system: SYSTEM_LOINC, code: c.code, display: c.display },
      ...extra.map((code) => ({ system: SYSTEM_LOINC, code })),
    ],
  };
}

function quantity(value: number, ucum: string): Quantity {
  return { value, unit: ucum, system: UCUM, code: ucum };
}

const category = (code: 'vital-signs' | 'laboratory' | 'survey' | 'social-history') => [
  { coding: [{ system: OBS_CATEGORY, code }] },
];

function scoreCode(code: AltitudeScore): CodeableConcept {
  return { coding: [{ system: ALTITUDE_SCORES_SYSTEM, code, display: ALTITUDE_SCORES[code] }] };
}

export function buildEvaluationTransaction(o: {
  values: EvaluationFormValues;
  patientId: string;
  now: Date;
  /** urn:uuid generator for every entry but the Encounter (which uses values.uuid); injectable for tests. */
  newId?: () => string;
}): Bundle {
  const { values: v } = o;
  if (!v.type) throw new Error('Evaluation type is required');
  const newId = o.newId ?? (() => crypto.randomUUID());
  const meta = { tag: [projectTag('app')] };
  const subject: Reference = { reference: `Patient/${o.patientId}` };
  const encounterUrl = `urn:uuid:${v.uuid}`;
  const encounterRef: Reference = { reference: encounterUrl };
  const performer: Reference[] = [{ display: v.professional.trim() }];
  const when = dayjs(v.dateTime).format();
  const entries: BundleEntry[] = [];

  const encounter: Encounter = {
    resourceType: 'Encounter',
    meta,
    identifier: [{ system: EVALUATION_IDENTIFIER_SYSTEM, value: v.uuid }],
    status: 'finished',
    class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'AMB' },
    type: [
      {
        coding: [
          { system: EVALUATION_TYPE_SYSTEM, code: v.type, display: EVALUATION_TYPES[v.type] },
        ],
      },
    ],
    subject,
    participant: [{ individual: { display: v.professional.trim() } }],
    period: { start: when },
  };
  entries.push({
    fullUrl: encounterUrl,
    resource: encounter,
    request: { method: 'POST', url: 'Encounter' },
  });

  const addObservation = (
    obs: Omit<
      Observation,
      'resourceType' | 'meta' | 'status' | 'subject' | 'encounter' | 'performer'
    >,
  ) => {
    const fullUrl = `urn:uuid:${newId()}`;
    const resource: Observation = {
      resourceType: 'Observation',
      meta,
      status: 'final',
      ...obs,
      subject,
      encounter: encounterRef,
      performer,
    } as Observation;
    entries.push({ fullUrl, resource, request: { method: 'POST', url: 'Observation' } });
    return fullUrl;
  };

  const vital = (key: string, raw: string, extra: string[] = []) => {
    const value = toNumber(raw);
    if (value === undefined) return undefined;
    return addObservation({
      category: category('vital-signs'),
      code: loincCode(key, extra),
      effectiveDateTime: when,
      valueQuantity: quantity(value, concept(key).unit as string),
    });
  };

  // Vital signs (Vital Signs profile: BP as a panel, SpO₂ with 2708-6 + 59408-5)
  let bpUrl: string | undefined;
  const labUrls: Partial<Record<LabField, string>> = {};
  const sys = toNumber(v.systolic);
  const dia = toNumber(v.diastolic);
  if (sys !== undefined && dia !== undefined) {
    const component = (key: string, value: number): ObservationComponent => ({
      code: loincCode(key),
      valueQuantity: quantity(value, 'mm[Hg]'),
    });
    bpUrl = addObservation({
      category: category('vital-signs'),
      code: loincCode('blood-pressure'),
      effectiveDateTime: when,
      component: [component('systolic-bp', sys), component('diastolic-bp', dia)],
    });
  }
  vital('heart-rate', v.heartRate);
  vital('body-temperature', v.temperature);
  vital('respiratory-rate', v.respiratoryRate);
  vital('spo2', v.spo2, ['59408-5']);
  const weightUrl = vital('body-weight', v.weight);
  const heightUrl = vital('body-height', v.height);
  const calculated = !v.bmiOverridden
    ? computeBmi(toNumber(v.weight), toNumber(v.height))
    : undefined;
  const bmi = v.bmiOverridden ? toNumber(v.bmi) : calculated;
  if (bmi !== undefined) {
    addObservation({
      category: category('vital-signs'),
      code: loincCode('bmi'),
      effectiveDateTime: when,
      valueQuantity: quantity(bmi, 'kg/m2'),
      // derivedFrom marks a BMI calculated by the app (docs/fhir-profiles.md)
      ...(calculated !== undefined && weightUrl && heightUrl
        ? { derivedFrom: [{ reference: weightUrl }, { reference: heightUrl }] }
        : {}),
    });
  }

  // Laboratory
  const sampleDate = v.sampleDate || v.dateTime.slice(0, 10);
  for (const field of LAB_FIELDS) {
    const value = toNumber(v[field]);
    if (value === undefined) continue;
    const key = LAB_KEYS[field];
    labUrls[field] = addObservation({
      category: category('laboratory'),
      code: loincCode(key),
      effectiveDateTime: sampleDate,
      valueQuantity: quantity(value, concept(key).unit as string),
    });
  }

  // Scores entered by the clinician (D14); Lake Louise total is the sum (D25)
  const total = lakeLouiseTotal(v.lls);
  if (total !== undefined) {
    const symptom = (code: AltitudeScore, raw: string): ObservationComponent => ({
      code: scoreCode(code),
      valueQuantity: quantity(Number(raw), '{score}'),
    });
    const functional = toNumber(v.lls.functional);
    addObservation({
      category: category('survey'),
      code: scoreCode('lake-louise-total'),
      effectiveDateTime: when,
      method: { text: 'Lake Louise Score 2018' },
      valueQuantity: quantity(total, '{score}'),
      component: [
        ...LLS_SYMPTOMS.map((k) => symptom(`lls-${k}` as AltitudeScore, v.lls[k])),
        ...(functional !== undefined ? [symptom('lls-functional', v.lls.functional)] : []),
      ],
    });
  }
  const psqi = toNumber(v.psqi);
  if (psqi !== undefined) {
    addObservation({
      category: category('survey'),
      code: scoreCode('psqi-global'),
      effectiveDateTime: when,
      valueQuantity: quantity(psqi, '{score}'),
    });
  }
  // Smoking status (Framingham input, D27)
  let smokingUrl: string | undefined;
  if (v.smoking) {
    const answer = concept(`${v.smoking}-smoker`);
    smokingUrl = addObservation({
      category: category('social-history'),
      code: loincCode('smoking-status'),
      effectiveDateTime: when,
      valueCodeableConcept: {
        coding: [{ system: SYSTEM_SNOMED, code: answer.code, display: answer.display }],
      },
    });
  }
  const framingham = toNumber(v.framingham);
  if (framingham !== undefined) {
    const sources = [labUrls.totalCholesterol, labUrls.hdl, bpUrl, smokingUrl].filter(
      (u): u is string => !!u,
    );
    addObservation({
      category: category('survey'),
      code: scoreCode('framingham-cl'),
      effectiveDateTime: when,
      valueQuantity: quantity(framingham, '%'),
      // The app's suggestion (D27): method + derivedFrom mark it as calculated (docs/fhir-profiles.md)
      ...(v.framinghamCalculated
        ? {
            method: { text: 'Calculated by the app: Framingham adapted for Chile (Icaza 2009)' },
            ...(sources.length ? { derivedFrom: sources.map((reference) => ({ reference })) } : {}),
          }
        : {}),
    });
  }

  // Studies: date and result are required once any field is filled (validated before)
  for (const [studyKey, study] of Object.entries(STUDIES) as [
    StudyKey,
    (typeof STUDIES)[StudyKey],
  ][]) {
    const s = v[studyKey];
    if (!s.date || !s.result) continue;
    const c = concept(study.key);
    const result = s.result === 'unspecified' ? undefined : concept(s.result);
    const report: DiagnosticReport = {
      resourceType: 'DiagnosticReport',
      meta,
      status: 'final',
      category: [{ coding: [{ system: V2_0074, code: study.category }] }],
      code: { coding: [{ system: SYSTEM_LOINC, code: c.code, display: c.display }] },
      subject,
      encounter: encounterRef,
      effectiveDateTime: s.date,
      issued: o.now.toISOString(),
      performer,
      ...(s.conclusion.trim() ? { conclusion: s.conclusion.trim() } : {}),
      ...(result
        ? {
            conclusionCode: [
              { coding: [{ system: SYSTEM_SNOMED, code: result.code, display: result.display }] },
            ],
          }
        : {}),
    };
    entries.push({
      fullUrl: `urn:uuid:${newId()}`,
      resource: report,
      request: { method: 'POST', url: 'DiagnosticReport' },
    });
  }

  return { resourceType: 'Bundle', type: 'transaction', entry: entries };
}

export type EvaluationGroups = Record<EvaluationGroup, (Observation | DiagnosticReport)[]>;

/** Group of a saved record in the evaluation detail. */
export function groupOf(resource: Observation | DiagnosticReport): EvaluationGroup | undefined {
  if (resource.resourceType === 'DiagnosticReport') return 'studies';
  const codes = resource.category?.flatMap((c) => c.coding?.map((x) => x.code) ?? []) ?? [];
  if (codes.includes('vital-signs')) return 'vital-signs';
  if (codes.includes('laboratory')) return 'laboratory';
  // Smoking status is shown with the scores (it feeds Framingham)
  if (codes.includes('survey') || codes.includes('social-history')) return 'survey';
  return undefined;
}

/** The saved Encounter and records from a transaction response sent with Prefer: return=representation. */
export function readEvaluationResponse(bundle: Bundle): {
  encounter: Encounter & { id: string };
  groups: EvaluationGroups;
} {
  const groups: EvaluationGroups = { 'vital-signs': [], laboratory: [], survey: [], studies: [] };
  let encounter: (Encounter & { id: string }) | undefined;
  for (const entry of bundle.entry ?? []) {
    const r = entry.resource;
    if (!r) continue;
    if (r.resourceType === 'Encounter') encounter = r as Encounter & { id: string };
    else if (r.resourceType === 'Observation' || r.resourceType === 'DiagnosticReport') {
      const record = r as Observation | DiagnosticReport;
      const g = groupOf(record);
      if (g) groups[g].push(record);
    }
  }
  if (!encounter?.id) throw new Error('The server did not return the saved evaluation');
  return { encounter, groups };
}
