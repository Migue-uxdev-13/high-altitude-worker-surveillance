import type {
  CodeableConcept,
  Condition,
  DiagnosticReport,
  Encounter,
  MedicationRequest,
  MedicationStatement,
  Observation,
  Patient,
} from 'fhir/r4';
import { stripSemanticTag } from '@/domain/conditions';
import { conditionGroup, medicationClass } from '@/domain/fitness/catalog';
import type {
  ConditionFact,
  ExamFact,
  FitnessSnapshot,
  Measured,
  MedicationClass,
  OccupationalExamType,
  Source,
  StudyFact,
} from '@/domain/fitness/types';
import { medicationName } from '@/domain/medications';
import { assignmentView, currentAssignment } from '@/domain/occupational';
import { computeBmi, latestBloodPressure } from '@/domain/vitals';
import { SYSTEM_SNOMED } from './codes';
import type { FitnessLatestKey } from './fitnessSearch';
import { EVALUATION_TYPE_SYSTEM } from './profiles';
import { PROJECT_TAG_SYSTEM } from './tags';

/**
 * Maps the reads of contracts/fhir-reads.md to the engine's snapshot (spec 007 FR-015 to FR-017,
 * research R2 to R8). Pure, without I/O; the engine applies the dates.
 */

export interface FitnessResources {
  patient: Patient;
  latest: Partial<Record<FitnessLatestKey, Observation>>;
  framingham?: Observation;
  conditions: Condition[];
  medicationRequests: MedicationRequest[];
  medicationStatements: MedicationStatement[];
  stressTest?: DiagnosticReport;
  chestXray?: DiagnosticReport;
  encounters: Encounter[];
  assignments: Observation[];
}

type Res = { resourceType: string; id?: string; meta?: { tag?: { system?: string }[] } };

export const sourceOf = (r: Res): Source =>
  r.meta?.tag?.some((t) => t.system === PROJECT_TAG_SYSTEM) ? 'app' : 'sample';
const refOf = (r: Res) => `${r.resourceType}/${r.id ?? ''}`;
/** Id of the Encounter a record belongs to (app evaluations set it, spec 005). */
export const encounterOf = (r: { encounter?: { reference?: string } }) => {
  const ref = r.encounter?.reference;
  return ref?.startsWith('Encounter/') ? ref.slice('Encounter/'.length) : undefined;
};

const COUNTED = new Set(['final', 'amended', 'corrected']);

function observationDate(o: Observation): string | undefined {
  return o.effectiveDateTime ?? o.effectivePeriod?.start ?? o.effectiveInstant ?? o.issued;
}

/** Canonical unit, conversions from other units and plausible range (research R6). */
type UnitSpec = {
  unit: string;
  convert: Record<string, number>;
  range: [number, number];
  unitless?: boolean;
};
export type MeasuredKind =
  | 'hemoglobin'
  | 'creatinine'
  | 'body-weight'
  | 'body-height'
  | 'bmi'
  | 'hba1c'
  | 'triglycerides'
  | 'framingham';
const UNITS: Record<MeasuredKind, UnitSpec> = {
  hemoglobin: { unit: 'g/dL', convert: { 'g/dL': 1, 'g/L': 0.1 }, range: [3, 25] },
  creatinine: {
    unit: 'mg/dL',
    convert: { 'mg/dL': 1, 'umol/L': 1 / 88.4, 'µmol/L': 1 / 88.4 },
    range: [0.1, 20],
  },
  'body-weight': { unit: 'kg', convert: { kg: 1, '[lb_av]': 0.45359237 }, range: [20, 300] },
  'body-height': { unit: 'cm', convert: { cm: 1, m: 100 }, range: [100, 250] },
  bmi: { unit: 'kg/m2', convert: { 'kg/m2': 1 }, range: [10, 80] },
  hba1c: { unit: '%', convert: { '%': 1 }, range: [3, 20] },
  triglycerides: { unit: 'mg/dL', convert: { 'mg/dL': 1, 'mmol/L': 88.57 }, range: [10, 5000] },
  framingham: { unit: '%', convert: { '%': 1, '{score}': 1 }, range: [0, 100], unitless: true },
};

const round = (n: number) => Math.round(n * 100) / 100;

/** A measured value in its canonical unit, or undefined if missing, annulled or implausible. */
export function measuredFrom(o: Observation | undefined, kind: MeasuredKind): Measured | undefined {
  if (!o || !COUNTED.has(o.status)) return undefined;
  const q = o.valueQuantity;
  const date = observationDate(o);
  if (typeof q?.value !== 'number' || !date) return undefined;
  const spec = UNITS[kind];
  const unit = q.code ?? q.unit;
  const factor = unit === undefined ? (spec.unitless ? 1 : undefined) : spec.convert[unit];
  if (factor === undefined) return undefined;
  const value = round(q.value * factor);
  if (value < spec.range[0] || value > spec.range[1]) return undefined;
  return {
    value,
    unit: spec.unit,
    date,
    source: sourceOf(o),
    ref: refOf(o),
    encounter: encounterOf(o),
  };
}

function bloodPressure(r: FitnessResources): FitnessSnapshot['bloodPressure'] {
  const panel = r.latest['blood-pressure'];
  const sys = r.latest['systolic-bp'];
  const dia = r.latest['diastolic-bp'];
  const bp = latestBloodPressure(panel, sys, dia);
  if (!bp?.date || (bp.systolic === undefined && bp.diastolic === undefined)) return undefined;
  const origin = [panel, sys, dia].find((o) => o?.id === bp.sourceId) ?? panel ?? sys ?? dia;
  const ok = (v?: number, [lo, hi] = [20, 300]) =>
    v !== undefined && v >= lo && v <= hi ? v : undefined;
  const systolic = ok(bp.systolic, [50, 300]);
  const diastolic = ok(bp.diastolic, [20, 200]);
  if (systolic === undefined && diastolic === undefined) return undefined;
  return {
    systolic,
    diastolic,
    date: bp.date,
    source: origin ? sourceOf(origin) : 'sample',
    ref: origin ? refOf(origin) : '',
  };
}

const day = (iso: string) => iso.slice(0, 10);

/** Recorded BMI, or computed from weight and height when missing or older than both (R6). */
function bmiOf(r: FitnessResources, weight?: Measured, height?: Measured): Measured | undefined {
  const recorded = measuredFrom(r.latest.bmi, 'bmi');
  const older =
    weight && height ? (day(weight.date) < day(height.date) ? weight : height) : undefined;
  const computed = weight && height ? computeBmi(weight.value, height.value) : undefined;
  if (recorded && (!older || day(recorded.date) >= day(older.date))) return recorded;
  if (computed === undefined || !older || computed < 10 || computed > 80) return recorded;
  return {
    value: computed,
    unit: 'kg/m2',
    date: older.date,
    source: older.source,
    ref: weight?.ref ?? older.ref,
  };
}

const VERIFICATION_UNCONFIRMED = new Set(['unconfirmed', 'provisional', 'differential']);
const VERIFICATION_EXCLUDED = new Set(['refuted', 'entered-in-error']);

function conditionName(code: CodeableConcept | undefined): string {
  const text = code?.text ?? code?.coding?.find((c) => c.display)?.display ?? 'Unnamed condition';
  return stripSemanticTag(text);
}

export function conditionFacts(conditions: Condition[]): ConditionFact[] {
  const facts: ConditionFact[] = [];
  for (const c of conditions) {
    const vs = c.verificationStatus?.coding?.[0]?.code;
    if (vs && VERIFICATION_EXCLUDED.has(vs)) continue;
    const group = conditionGroup(c.code);
    if (!group) continue;
    facts.push({
      group,
      confirmed: !vs || !VERIFICATION_UNCONFIRMED.has(vs),
      name: conditionName(c.code),
      date: c.onsetDateTime ?? c.recordedDate,
      source: sourceOf(c as Res),
      ref: refOf(c as Res),
    });
  }
  return facts;
}

function medications(r: FitnessResources) {
  const classes = new Set<MedicationClass>();
  const unknown: { name: string; ref: string }[] = [];
  const items = [
    ...r.medicationRequests.filter((m) => m.status === 'active'),
    ...r.medicationStatements.filter((m) => m.status === 'active'),
  ];
  for (const m of items) {
    const concept = m.medicationCodeableConcept;
    const cls = m.medicationReference && !concept ? 'unknown' : medicationClass(concept);
    if (cls === 'unknown')
      unknown.push({ name: medicationName(concept, m.medicationReference), ref: refOf(m as Res) });
    else if (cls !== 'other') classes.add(cls);
  }
  return { medicationClasses: [...classes].sort(), unknownMedications: unknown };
}

const NORMAL = '17621005';
const ABNORMAL = '263654008';

export function studyFact(d: DiagnosticReport | undefined): StudyFact | undefined {
  if (!d || d.status === 'entered-in-error' || d.status === 'cancelled') return undefined;
  const date = d.effectiveDateTime ?? d.effectivePeriod?.start ?? d.issued;
  if (!date) return undefined;
  const codes = (d.conclusionCode ?? [])
    .flatMap((c) => c.coding ?? [])
    .filter((c) => c.system === SYSTEM_SNOMED);
  const result = codes.some((c) => c.code === ABNORMAL)
    ? 'abnormal'
    : codes.some((c) => c.code === NORMAL)
      ? 'normal'
      : 'unspecified';
  return {
    date,
    result,
    source: sourceOf(d as Res),
    ref: refOf(d as Res),
    encounter: encounterOf(d),
  };
}

const EXAM_TYPES: readonly OccupationalExamType[] = [
  'pre-employment',
  'periodic',
  'sporadic',
  'extreme-altitude',
];

/** Newest app evaluation of an occupational type (R8). */
export function lastExam(encounters: Encounter[]): ExamFact | undefined {
  let best: ExamFact | undefined;
  for (const e of encounters) {
    if (e.status === 'entered-in-error' || e.status === 'cancelled') continue;
    const code = e.type
      ?.flatMap((t) => t.coding ?? [])
      .find((c) => c.system === EVALUATION_TYPE_SYSTEM)?.code;
    const date = e.period?.start;
    if (!date || !code || !EXAM_TYPES.includes(code as OccupationalExamType)) continue;
    if (!best || day(date) > day(best.date))
      best = { type: code as OccupationalExamType, date, ref: refOf(e as Res) };
  }
  return best;
}

function exposure(assignments: Observation[]): FitnessSnapshot['exposure'] {
  const { current } = currentAssignment(assignments);
  if (!current) return undefined;
  const v = assignmentView(current, { organizations: [], locations: [] });
  return { worksite: v.worksiteName, altitude: v.altitude, extreme: v.extreme };
}

export function toSnapshot(r: FitnessResources): FitnessSnapshot {
  const g = r.patient.gender;
  const weight = measuredFrom(r.latest['body-weight'], 'body-weight');
  const height = measuredFrom(r.latest['body-height'], 'body-height');
  return {
    sex: g === 'male' || g === 'female' ? g : 'unknown',
    birthDate: r.patient.birthDate,
    hemoglobin: measuredFrom(r.latest.hemoglobin, 'hemoglobin'),
    bloodPressure: bloodPressure(r),
    weight,
    height,
    bmi: bmiOf(r, weight, height),
    creatinine: measuredFrom(r.latest.creatinine, 'creatinine'),
    hba1c: measuredFrom(r.latest.hba1c, 'hba1c'),
    triglycerides: measuredFrom(r.latest.triglycerides, 'triglycerides'),
    framingham: measuredFrom(r.framingham, 'framingham'),
    conditions: conditionFacts(r.conditions),
    ...medications(r),
    stressTest: studyFact(r.stressTest),
    chestXray: studyFact(r.chestXray),
    lastExam: lastExam(r.encounters),
    exposure: exposure(r.assignments),
  };
}
