import type { EvaluationType, ExposureType } from '@/fhir/profiles';
import {
  CONTROL_KINDS,
  SYMPTOMS,
  type ControlKind,
  type ControlType,
  type ControlValues,
  type Symptom,
} from './acclimatization';
import {
  blockingIssues,
  defaultEvaluationValues,
  validateEvaluation,
  type Issues,
} from './evaluationForm';
import { lakeLouiseTotal, type EvaluationFormValues } from './evaluationValues';

/**
 * New acclimatization control form: a short form with only what a control records (brief §3.1:
 * blood pressure, SpO₂ and Lake Louise). It keeps the evaluation values and transaction, so a
 * control is still an Encounter of type `acclimatization-*` with its Observations.
 */

/** Fields the control form shows; any other issue of the evaluation rules does not apply. */
export const CONTROL_PATHS = [
  'type',
  'dateTime',
  'professional',
  'systolic',
  'diastolic',
  'spo2',
  ...SYMPTOMS.map((s) => `lls.${s}`),
  'lls.functional',
] as const;

export const isControlType = (t: string): t is ControlType =>
  CONTROL_KINDS.some((k) => t === `acclimatization-${k}`);

export const controlKindOf = (t: EvaluationType | ''): ControlKind | undefined =>
  t && isControlType(t) ? (t.slice('acclimatization-'.length) as ControlKind) : undefined;

/** Empty control values; the type is the suggested one when valid, otherwise arrival. */
export function defaultControlValues(
  now: Date,
  lastProfessional: string,
  type: string | null,
  uuid?: string,
): EvaluationFormValues {
  const v = defaultEvaluationValues(now, lastProfessional, uuid);
  return { ...v, type: type && isControlType(type) ? type : 'acclimatization-arrival' };
}

const filled = (s: string) => s.trim() !== '';

/** A control needs at least one of SpO₂, blood pressure or a Lake Louise symptom. */
export function controlHasData(v: EvaluationFormValues): boolean {
  return (
    filled(v.spo2) ||
    filled(v.systolic) ||
    filled(v.diastolic) ||
    SYMPTOMS.some((s) => filled(v.lls[s]))
  );
}

export function validateControl(v: EvaluationFormValues, now: Date = new Date()): Issues {
  const all = validateEvaluation(v, now);
  const issues: Issues = Object.fromEntries(
    Object.entries(all).filter(([path]) => (CONTROL_PATHS as readonly string[]).includes(path)),
  );
  if (!v.type || !isControlType(v.type))
    issues.type = { level: 'required', message: 'Choose arrival, 24 h or 48 h.' };
  return issues;
}

/** Why the control cannot be saved yet, or undefined. */
export function controlBlockedReason(v: EvaluationFormValues, issues: Issues): string | undefined {
  const n = Object.keys(blockingIssues(v, issues)).length;
  if (n) return `Fix ${n} field${n === 1 ? '' : 's'} before saving`;
  if (!controlHasData(v)) return 'Record SpO₂, blood pressure or Lake Louise';
  return undefined;
}

const num = (s: string) => {
  const t = s.trim().replace(',', '.');
  if (t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};

/**
 * The values the control will record, in the tab's shape: drives the live "Descend or treat"
 * preview and fills the tab's cache after saving, so the new control shows without a 10–40 s read.
 */
export function controlPreview(v: EvaluationFormValues): ControlValues {
  const symptoms: Partial<Record<Symptom, number>> = {};
  for (const s of SYMPTOMS) {
    const n = num(v.lls[s]);
    if (n !== undefined) symptoms[s] = n;
  }
  const hasLakeLouise = Object.keys(symptoms).length > 0;
  return {
    spo2: num(v.spo2),
    systolic: num(v.systolic),
    diastolic: num(v.diastolic),
    hasLakeLouise,
    symptoms,
    total: hasLakeLouise ? (lakeLouiseTotal(v.lls) ?? 'incomplete') : undefined,
    functional: num(v.lls.functional),
  };
}

/** Sporadic exposure has no Lake Louise in the 24 h and 48 h controls (brief §3.1). */
export function lakeLouiseNotRequired(
  kind: ControlKind | undefined,
  exposure: ExposureType | undefined,
): boolean {
  return exposure === 'sporadic' && (kind === '24h' || kind === '48h');
}
