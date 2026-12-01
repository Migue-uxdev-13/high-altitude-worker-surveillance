import type {
  Condition,
  DiagnosticReport,
  Encounter,
  MedicationStatement,
  Observation,
} from 'fhir/r4';
import { conceptByKey } from '@/fhir/codes';
import type { EvaluationGroup } from '@/fhir/evaluationSearch';
import {
  ALTITUDE_SCORES_SYSTEM,
  EVALUATION_TYPE_SYSTEM,
  EVALUATION_TYPES,
  type EvaluationType,
} from '@/fhir/profiles';
import { PROJECT_TAG_SYSTEM } from '@/fhir/tags';
import { displayUnit } from './vitals';

/**
 * Derived views of saved evaluations (spec 005 data-model §8): list summary, detail items, the
 * target of "Mark as entered in error" and the origin of a measurement (research R6). Nothing here
 * is stored.
 */

export type AnnulType = 'Observation' | 'DiagnosticReport' | 'Condition' | 'MedicationStatement';
export type Annullable = Observation | DiagnosticReport | Condition | MedicationStatement;

export interface AnnulTarget {
  type: AnnulType;
  id: string;
  versionId?: string;
  /** "Hemoglobin 17.2 g/dL · 1 Dec 2026, 09:40" (DS54). */
  description: string;
  resource: Annullable;
}

export interface EvaluationSummary {
  id: string;
  typeLabel: string;
  date?: string;
  professional?: string;
}

export function evaluationSummary(e: Encounter & { id: string }): EvaluationSummary {
  const coding = e.type
    ?.flatMap((t) => t.coding ?? [])
    .find((c) => c.system === EVALUATION_TYPE_SYSTEM);
  const typeLabel =
    (coding?.code && EVALUATION_TYPES[coding.code as EvaluationType]) ||
    coding?.display ||
    'Evaluation';
  return {
    id: e.id,
    typeLabel,
    date: e.period?.start,
    professional: e.participant?.find((p) => p.individual?.display)?.individual?.display,
  };
}

const LABELS: Record<string, string> = {
  'blood-pressure': 'Blood pressure',
  'heart-rate': 'Heart rate',
  spo2: 'SpO₂',
  'body-temperature': 'Temperature',
  'respiratory-rate': 'Respiratory rate',
  'body-weight': 'Weight',
  'body-height': 'Height',
  bmi: 'BMI',
  hemoglobin: 'Hemoglobin',
  hematocrit: 'Hematocrit',
  glucose: 'Glucose',
  creatinine: 'Creatinine',
  hba1c: 'HbA1c',
  'total-cholesterol': 'Total cholesterol',
  'hdl-cholesterol': 'HDL',
  'ldl-cholesterol': 'LDL',
  triglycerides: 'Triglycerides',
  ecg: 'ECG',
  'chest-xray': 'Chest X-ray',
  'stress-test': 'Stress test',
  'smoking-status': 'Smoking status',
};
const SMOKING: Record<string, string> = {
  '77176002': 'Current smoker',
  '8517006': 'Former smoker',
  '266919005': 'Never smoked',
};
/** Display order inside each group (EvaluationDetail.dc.html). */
const ORDER = Object.keys(LABELS);
const SCORE_LABELS: Record<string, string> = {
  'lake-louise-total': 'Lake Louise score (2018)',
  'psqi-global': 'PSQI global',
  'framingham-cl': 'Framingham',
};
const SCORE_ORDER = Object.keys(SCORE_LABELS);
const SYMPTOMS: Record<string, string> = {
  'lls-headache': 'Headache',
  'lls-gastrointestinal': 'Gastrointestinal',
  'lls-fatigue': 'Fatigue',
  'lls-dizziness': 'Dizziness',
};

/** Catalog key of a LOINC-coded record (first match among the labelled concepts). */
function keyOf(codes: (string | undefined)[]): string | undefined {
  return ORDER.find((k) => conceptByKey(k)?.equivalents.some((e) => codes.includes(e.code)));
}

const num = (n: number | undefined) => (n === undefined ? '' : String(Math.round(n * 10) / 10));
export const readableUnit = (ucum?: string) =>
  ucum === 'kg/m2' ? 'kg/m²' : ucum === '{score}' ? '' : displayUnit(ucum);

export interface EvaluationItem {
  id: string;
  label: string;
  /** Formatted value ("128/82", "17.2", "1 / 12"); studies use `result`. */
  value: string;
  unit?: string;
  date?: string;
  calculated?: boolean;
  /** Lake Louise per symptom; study conclusion. */
  detail?: string;
  result?: string;
  target: AnnulTarget;
}

/** Short description of a record for the annul dialog. */
export function describeRecord(
  label: string,
  value: string,
  unit: string | undefined,
  date: string | undefined,
  fmt: (d: string) => string,
) {
  const v = [value, unit].filter(Boolean).join(' ');
  return [label + (v ? ` ${v}` : ''), date ? fmt(date) : ''].filter(Boolean).join(' · ');
}

function target(resource: Observation | DiagnosticReport, description: string): AnnulTarget {
  return {
    type: resource.resourceType,
    id: resource.id as string,
    versionId: resource.meta?.versionId,
    description,
    resource,
  };
}

const RESULTS: Record<string, string> = { '17621005': 'Normal', '263654008': 'Abnormal' };

function observationItem(o: Observation, fmt: (d: string) => string): EvaluationItem | undefined {
  const coding = o.code?.coding ?? [];
  const date = o.effectiveDateTime ?? o.effectivePeriod?.start;
  const score = coding.find((c) => c.system === ALTITUDE_SCORES_SYSTEM)?.code;
  if (score) {
    const label = SCORE_LABELS[score] ?? score;
    const v = o.valueQuantity?.value;
    if (score === 'lake-louise-total') {
      const parts = (o.component ?? [])
        .map((c) => {
          const code = c.code.coding?.find((x) => x.system === ALTITUDE_SCORES_SYSTEM)?.code ?? '';
          return SYMPTOMS[code] ? `${SYMPTOMS[code]} ${num(c.valueQuantity?.value)}` : undefined;
        })
        .filter(Boolean);
      const functional = o.component?.find((c) =>
        c.code.coding?.some((x) => x.code === 'lls-functional'),
      );
      const detail = [
        ...parts,
        functional
          ? `Functional ${num(functional.valueQuantity?.value)}`
          : 'Functional score not answered',
      ].join(' · ');
      const value = `${num(v)} / 12`;
      return {
        id: o.id as string,
        label,
        value,
        date,
        detail,
        target: target(o, describeRecord(label, value, undefined, date, fmt)),
      };
    }
    const value = score === 'psqi-global' ? `${num(v)} / 21` : num(v);
    const unit = score === 'framingham-cl' ? '%' : undefined;
    return {
      id: o.id as string,
      label,
      value,
      unit,
      date,
      // The app's Framingham suggestion (D27) is marked like a calculated BMI
      calculated:
        score === 'framingham-cl' && !!o.method?.text?.startsWith('Calculated by the app'),
      target: target(o, describeRecord(label, value, unit, date, fmt)),
    };
  }
  const key = keyOf(coding.map((c) => c.code));
  if (!key) return undefined;
  const label = LABELS[key] as string;
  if (key === 'smoking-status') {
    const answer = o.valueCodeableConcept?.coding?.find((c) => c.code && SMOKING[c.code]);
    const value =
      (answer?.code && SMOKING[answer.code]) ||
      o.valueCodeableConcept?.text ||
      answer?.display ||
      '—';
    return {
      id: o.id as string,
      label,
      value,
      date,
      target: target(o, describeRecord(label, value, undefined, date, fmt)),
    };
  }
  if (key === 'blood-pressure') {
    const part = (code: string) =>
      o.component?.find((c) => c.code.coding?.some((x) => x.code === code))?.valueQuantity?.value;
    const value = `${num(part('8480-6'))}/${num(part('8462-4'))}`;
    return {
      id: o.id as string,
      label,
      value,
      unit: 'mmHg',
      date,
      target: target(o, describeRecord(label, value, 'mmHg', date, fmt)),
    };
  }
  const value = num(o.valueQuantity?.value);
  const unit = readableUnit(o.valueQuantity?.code ?? o.valueQuantity?.unit);
  return {
    id: o.id as string,
    label,
    value,
    unit,
    date,
    calculated: key === 'bmi' && !!o.derivedFrom?.length,
    target: target(o, describeRecord(label, value, unit, date, fmt)),
  };
}

function reportItem(r: DiagnosticReport, fmt: (d: string) => string): EvaluationItem {
  const key = keyOf((r.code?.coding ?? []).map((c) => c.code));
  const label = key
    ? (LABELS[key] as string)
    : (r.code?.text ?? r.code?.coding?.[0]?.display ?? 'Study');
  const code = r.conclusionCode
    ?.flatMap((c) => c.coding ?? [])
    .find((c) => c.code && RESULTS[c.code])?.code;
  const result = code ? RESULTS[code] : 'Not specified';
  const date = r.effectiveDateTime ?? r.effectivePeriod?.start;
  return {
    id: r.id as string,
    label,
    value: '',
    date,
    result,
    detail: r.conclusion,
    target: target(r, describeRecord(label, result as string, undefined, date, fmt)),
  };
}

/** Items of one detail group in display order; records the app cannot label are skipped. */
export function evaluationItems(
  group: EvaluationGroup,
  resources: (Observation | DiagnosticReport)[],
  fmt: (date: string) => string = (d) => d,
): EvaluationItem[] {
  if (group === 'studies') {
    return resources
      .filter((r): r is DiagnosticReport => r.resourceType === 'DiagnosticReport')
      .map((r) => reportItem(r, fmt))
      .sort((a, b) => ORDER.indexOf(keyLabel(a.label)) - ORDER.indexOf(keyLabel(b.label)));
  }
  const items = resources
    .filter((r): r is Observation => r.resourceType === 'Observation')
    .map((o) => observationItem(o, fmt))
    .filter((i): i is EvaluationItem => !!i);
  const rank = (i: EvaluationItem) => {
    const s = SCORE_ORDER.indexOf(
      Object.keys(SCORE_LABELS).find((k) => SCORE_LABELS[k] === i.label) ?? '',
    );
    // Scores order: Lake Louise, PSQI, smoking status (Framingham input), Framingham
    if (i.label === 'Smoking status') return 101.5;
    return s >= 0 ? 100 + s : ORDER.indexOf(keyLabel(i.label));
  };
  return items.sort((a, b) => rank(a) - rank(b));
}

const keyLabel = (label: string) => ORDER.find((k) => LABELS[k] === label) ?? '';

export const isProjectRecord = (r: { meta?: { tag?: { system?: string }[] } }) =>
  !!r.meta?.tag?.some((t) => t.system === PROJECT_TAG_SYSTEM);

/** Encounter id an Observation belongs to, when the app created it (research R6). */
export function evaluationIdOf(o: Observation): string | undefined {
  if (!isProjectRecord(o)) return undefined;
  const ref = o.encounter?.reference;
  return ref?.startsWith('Encounter/') ? ref.slice('Encounter/'.length) : undefined;
}

/** "<type> · <professional>" for app records, "Imported record" otherwise; undefined while loading. */
export function measurementOrigin(
  o: Observation,
  encounter?: Encounter & { id: string },
): string | undefined {
  if (!evaluationIdOf(o)) return 'Imported record';
  if (!encounter) return undefined;
  const s = evaluationSummary(encounter);
  return [s.typeLabel, s.professional].filter(Boolean).join(' · ');
}
