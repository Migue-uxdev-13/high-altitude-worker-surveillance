import type { Condition, MedicationStatement, Patient } from 'fhir/r4';
import {
  CONDITION_OPTIONS,
  MEDICATION_GROUPS,
  SYSTEM_ATC,
  SYSTEM_RXNORM,
  SYSTEM_SNOMED,
  conceptByKey,
} from './codes';
import { projectTag } from './tags';

export type ConditionClinicalStatus = 'active' | 'recurrence' | 'remission' | 'resolved';
export type ConditionVerificationStatus = 'confirmed' | 'provisional' | 'unconfirmed';
export type ConditionOption = (typeof CONDITION_OPTIONS)[number];

const SYS_CLINICAL = 'http://terminology.hl7.org/CodeSystem/condition-clinical';
const SYS_VERIFICATION = 'http://terminology.hl7.org/CodeSystem/condition-ver-status';
const SYS_CATEGORY = 'http://terminology.hl7.org/CodeSystem/condition-category';

export function buildCondition(o: {
  key: string;
  clinicalStatus: ConditionClinicalStatus;
  verificationStatus: ConditionVerificationStatus;
  onset?: string;
  note?: string;
  patientId: string;
  now: Date;
}): Condition {
  const option = CONDITION_OPTIONS.find((c) => c.key === o.key);
  const concept = option && conceptByKey(option.key);
  if (!option || !concept) throw new Error(`Unknown condition key: ${o.key}`);
  const onset = o.onset?.trim();
  const note = o.note?.trim();
  return {
    resourceType: 'Condition',
    meta: { tag: [projectTag('app')] },
    clinicalStatus: { coding: [{ system: SYS_CLINICAL, code: o.clinicalStatus }] },
    verificationStatus: { coding: [{ system: SYS_VERIFICATION, code: o.verificationStatus }] },
    category: [{ coding: [{ system: SYS_CATEGORY, code: 'problem-list-item' }] }],
    code: {
      coding: [{ system: SYSTEM_SNOMED, code: concept.code, display: concept.display }],
      text: option.label,
    },
    subject: { reference: `Patient/${o.patientId}` },
    ...(onset ? { onsetDateTime: onset } : {}),
    recordedDate: o.now.toISOString(),
    ...(note ? { note: [{ text: note }] } : {}),
  };
}

export function buildMedicationStatement(o: {
  key: string;
  dose?: string;
  start: string;
  patientId: string;
  now: Date;
}): MedicationStatement {
  const item = MEDICATION_GROUPS.flatMap((g) => g.items).find((i) => i.key === o.key);
  const concept = item && conceptByKey(item.key);
  if (!item || !concept) throw new Error(`Unknown medication key: ${o.key}`);
  const atc = concept.equivalents.find((e) => e.system === SYSTEM_ATC);
  const dose = o.dose?.trim();
  return {
    resourceType: 'MedicationStatement',
    meta: { tag: [projectTag('app')] },
    status: 'active',
    medicationCodeableConcept: {
      coding: [
        { system: SYSTEM_RXNORM, code: concept.code, display: concept.display },
        ...(atc ? [{ system: SYSTEM_ATC, code: atc.code, display: item.label.toLowerCase() }] : []),
      ],
      text: item.label,
    },
    subject: { reference: `Patient/${o.patientId}` },
    effectivePeriod: { start: o.start },
    dateAsserted: o.now.toISOString(),
    ...(dose ? { dosage: [{ text: dose }] } : {}),
  };
}

/** The options of "Add condition"; Pregnancy is hidden when gender is 'male' (FR-019). */
export function conditionOptions(gender: Patient['gender']): ConditionOption[] {
  return CONDITION_OPTIONS.filter((c) => !(gender === 'male' && c.key === 'pregnancy'));
}

const ACTIVE_CLINICAL = ['active', 'recurrence', 'relapse'];
const INVALID_VERIFICATION = ['entered-in-error', 'refuted'];

/** An active condition of the patient equivalent to `key`, or undefined (FR-020). */
export function findActiveDuplicate(key: string, conditions: Condition[]): Condition | undefined {
  const option = CONDITION_OPTIONS.find((c) => c.key === key);
  if (!option) return undefined;
  const codes = new Set(
    option.matches.map((m) => conceptByKey(m)).flatMap((c) => (c ? [c.code] : [])),
  );
  return conditions.find((c) => {
    const clinical = c.clinicalStatus?.coding?.some(
      (x) => x.code && ACTIVE_CLINICAL.includes(x.code),
    );
    const invalid = c.verificationStatus?.coding?.some(
      (x) => x.code && INVALID_VERIFICATION.includes(x.code),
    );
    if (!clinical || invalid) return false;
    return (
      c.code?.coding?.some((x) => x.system === SYSTEM_SNOMED && x.code && codes.has(x.code)) ??
      false
    );
  });
}
