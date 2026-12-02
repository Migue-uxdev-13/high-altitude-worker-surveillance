import type { DiagnosticReport } from 'fhir/r4';
import type { FitnessColor } from '@/domain/fitness/types';
import type { DecisionFormValues, DecisionRecord, Restriction } from '@/domain/fitnessDecision';
import {
  ALTITUDE_SURVEILLANCE_CODES,
  ALTITUDE_SURVEILLANCE_SYSTEM,
  FITNESS_DECISION_SYSTEM,
  FITNESS_DECISIONS,
  FITNESS_RESTRICTION_SYSTEM,
  FITNESS_RESTRICTIONS,
  LIGHT_AT_DECISION_EXT,
  type FitnessDecisionCode,
} from './profiles';
import { PROJECT_TAG_SYSTEM, projectTag } from './tags';

/** Fitness decision as a DiagnosticReport (spec 008 research R1, data-model.md §1). */

type Params = Record<string, string>;

export const DECISIONS_MAX = '10';

/** Newest decisions of a patient, without annulled ones (contracts/fhir-interactions.md #21). */
export function decisionsParams(patientId: string): Params {
  return {
    patient: patientId,
    code: `${ALTITUDE_SURVEILLANCE_SYSTEM}|fitness-decision`,
    'status:not': 'entered-in-error',
    _sort: '-date',
    _count: DECISIONS_MAX,
  };
}

export function buildDecision(o: {
  patientId: string;
  values: DecisionFormValues;
  validUntil?: string;
  lightColor?: FitnessColor;
  encounterId?: string;
  now: Date;
}): DiagnosticReport {
  const { values: v } = o;
  if (!v.outcome) throw new Error('A decision is required');
  const restrictions = v.outcome === 'fit-with-restrictions' ? v.restrictions : [];
  const notes = v.notes.trim();
  return {
    resourceType: 'DiagnosticReport',
    meta: { tag: [projectTag('app')] },
    status: 'final',
    category: [
      {
        coding: [
          {
            system: ALTITUDE_SURVEILLANCE_SYSTEM,
            code: 'fitness',
            display: ALTITUDE_SURVEILLANCE_CODES.fitness,
          },
        ],
      },
    ],
    code: {
      coding: [
        {
          system: ALTITUDE_SURVEILLANCE_SYSTEM,
          code: 'fitness-decision',
          display: ALTITUDE_SURVEILLANCE_CODES['fitness-decision'],
        },
      ],
    },
    subject: { reference: `Patient/${o.patientId}` },
    ...(o.encounterId ? { encounter: { reference: `Encounter/${o.encounterId}` } } : {}),
    effectivePeriod: { start: v.date, ...(o.validUntil ? { end: o.validUntil } : {}) },
    issued: o.now.toISOString(),
    performer: [{ display: v.recordedBy.trim() }],
    ...(notes ? { conclusion: notes } : {}),
    conclusionCode: [
      {
        coding: [
          {
            system: FITNESS_DECISION_SYSTEM,
            code: v.outcome,
            display: FITNESS_DECISIONS[v.outcome],
          },
        ],
      },
      ...restrictions.map((r) => ({
        coding: [{ system: FITNESS_RESTRICTION_SYSTEM, code: r, display: FITNESS_RESTRICTIONS[r] }],
      })),
    ],
    ...(o.lightColor
      ? { extension: [{ url: LIGHT_AT_DECISION_EXT, valueCode: o.lightColor }] }
      : {}),
  };
}

const codesOf = (r: DiagnosticReport, system: string) =>
  (r.conclusionCode ?? []).flatMap((c) => c.coding ?? []).filter((c) => c.system === system);

/**
 * A decision as the card shows it, or undefined for records that are not the app's decisions
 * (another source, annulled or without a known outcome).
 */
export function readDecision(r: DiagnosticReport): DecisionRecord | undefined {
  if (!r.id || r.status === 'entered-in-error') return undefined;
  if (!r.meta?.tag?.some((t) => t.system === PROJECT_TAG_SYSTEM)) return undefined;
  const isDecision = r.code?.coding?.some(
    (c) => c.system === ALTITUDE_SURVEILLANCE_SYSTEM && c.code === 'fitness-decision',
  );
  const outcome = codesOf(r, FITNESS_DECISION_SYSTEM)[0]?.code;
  if (!isDecision || !outcome || !(outcome in FITNESS_DECISIONS)) return undefined;
  const date = r.effectivePeriod?.start?.slice(0, 10) ?? r.issued?.slice(0, 10);
  if (!date) return undefined;
  const restrictions = codesOf(r, FITNESS_RESTRICTION_SYSTEM)
    .map((c) => c.code)
    .filter((c): c is Restriction => !!c && c in FITNESS_RESTRICTIONS);
  const color = r.extension?.find((e) => e.url === LIGHT_AT_DECISION_EXT)?.valueCode;
  const encounter = r.encounter?.reference;
  return {
    id: r.id,
    outcome: outcome as FitnessDecisionCode,
    restrictions,
    date,
    validUntil: r.effectivePeriod?.end?.slice(0, 10),
    notes: r.conclusion,
    recordedBy: r.performer?.[0]?.display,
    lightColor: color === 'green' || color === 'yellow' || color === 'red' ? color : undefined,
    encounterId: encounter?.startsWith('Encounter/') ? encounter.slice(10) : undefined,
  };
}
