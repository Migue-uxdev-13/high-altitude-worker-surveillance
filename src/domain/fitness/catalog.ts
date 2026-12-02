import type { CodeableConcept } from 'fhir/r4';
import { CODE_CATALOG, conceptByKey, SYSTEM_ATC } from '@/fhir/codes';
import type { Classification, ConditionGroup, MedicationClass } from './types';

/**
 * Condition groups of the traffic light and their classification (spec 007 FR-005, research R3,
 * clarification 2026-12-01). Diagnoses (hypertension, diabetes) feed other rules and have none.
 */
const GROUP_KEYS: Record<ConditionGroup, readonly string[]> = {
  pregnancy: ['pregnancy'],
  'sleep-apnea': ['sleep-apnea', 'obstructive-sleep-apnea'],
  'altitude-edema': ['hape', 'hace'],
  polycythemia: ['polycythemia'],
  'heart-failure': ['heart-failure'],
  arrhythmia: ['arrhythmia'],
  epilepsy: ['epilepsy'],
  hypertension: ['hypertension', 'essential-hypertension'],
  diabetes: ['diabetes', 'diabetes-type-2'],
};

export interface ContraindicationInfo {
  classification: Classification;
  /** Short action shown after the condition name. */
  action: string;
}

export const CONTRAINDICATIONS: Partial<Record<ConditionGroup, ContraindicationInfo>> = {
  pregnancy: { classification: 'transitory', action: 're-evaluate after pregnancy' },
  'sleep-apnea': { classification: 'transitory', action: 'verify treatment' },
  'altitude-edema': { classification: 'transitory', action: 'requires study' },
  polycythemia: { classification: 'transitory', action: 'treatment and re-evaluation' },
  'heart-failure': { classification: 'absolute', action: 'relocation below 3,000 m' },
  arrhythmia: { classification: 'unclassified', action: 'requires specialist assessment' },
  epilepsy: { classification: 'unclassified', action: 'requires specialist assessment' },
};

const GROUP_BY_CODE = new Map<string, ConditionGroup>(
  (Object.entries(GROUP_KEYS) as [ConditionGroup, readonly string[]][]).flatMap(([group, keys]) =>
    keys.flatMap((k) => (conceptByKey(k)?.equivalents ?? []).map((e) => [e.code, group] as const)),
  ),
);

/** Group of a condition by any of its codings (SNOMED codes of the catalog keys). */
export function conditionGroup(code: CodeableConcept | undefined): ConditionGroup | undefined {
  for (const c of code?.coding ?? []) {
    const g = c.code ? GROUP_BY_CODE.get(c.code) : undefined;
    if (g) return g;
  }
  return undefined;
}

/** ATC prefixes of the classes the rules use (research R2). */
const ATC_CLASSES: [string, MedicationClass][] = [
  ['C02', 'antihypertensive'],
  ['C03', 'antihypertensive'],
  ['C07', 'antihypertensive'],
  ['C08', 'antihypertensive'],
  ['C09', 'antihypertensive'],
  ['C10', 'lipid-lowering'],
  ['A10', 'hypoglycemic'],
];

/** ATC code of each catalog medication code (RxNorm → its ATC equivalent). */
const ATC_BY_CODE = new Map<string, string>(
  CODE_CATALOG.filter((c) => c.group === 'medication').flatMap((c) => {
    const atc = c.equivalents.find((e) => e.system === SYSTEM_ATC)?.code;
    return atc ? c.equivalents.map((e) => [e.code, atc] as const) : [];
  }),
);

const classOfAtc = (atc: string) => ATC_CLASSES.find(([p]) => atc.startsWith(p))?.[1];

/**
 * Class of a medication by its code: ATC in the resource, or the ATC equivalent of a catalog code.
 * Any other code → 'other'; no code at all → 'unknown' (shown in yellow, FR-016).
 */
export function medicationClass(
  concept: CodeableConcept | undefined,
): MedicationClass | 'other' | 'unknown' {
  const codings = (concept?.coding ?? []).filter((c) => c.code);
  if (!codings.length) return 'unknown';
  for (const c of codings) {
    const atc = c.system === SYSTEM_ATC ? c.code : ATC_BY_CODE.get(c.code as string);
    const cls = atc ? classOfAtc(atc) : undefined;
    if (cls) return cls;
  }
  return 'other';
}
