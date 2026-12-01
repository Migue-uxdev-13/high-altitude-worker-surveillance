import { EVALUATION_IDENTIFIER_SYSTEM, EVALUATION_TYPE_SYSTEM } from './profiles';
import { OBSERVATION_STATUSES } from './chartSearch';

/**
 * Search parameters of the evaluations (spec 005 contracts/fhir-interactions.md §Lecturas, research
 * R3, R4). Lists are read with searchByOffset (PLAN D23), so these are filters without paging.
 */

type Params = Record<string, string>;

/** The four groups of an evaluation detail. */
export const EVALUATION_GROUPS = ['vital-signs', 'laboratory', 'survey', 'studies'] as const;
export type EvaluationGroup = (typeof EVALUATION_GROUPS)[number];

/** Upper bound of evaluations in the tab and of records per detail group. */
export const EVALUATIONS_MAX = 50;
export const EVALUATIONS_SORT = '-date';
export const GROUP_SORT = '_id';

/** Evaluations of a patient recorded with the project's evaluation types, not annulled. */
export function evaluationListFilter(patientId: string): Params {
  return {
    subject: `Patient/${patientId}`,
    type: `${EVALUATION_TYPE_SYSTEM}|`,
    'status:not': 'entered-in-error',
  };
}

/** Resource type and filter of one detail group (annulled and cancelled records excluded). */
export function evaluationGroupQuery(
  encounterId: string,
  group: EvaluationGroup,
): { type: 'Observation' | 'DiagnosticReport'; filter: Params } {
  const encounter = `Encounter/${encounterId}`;
  if (group === 'studies')
    return { type: 'DiagnosticReport', filter: { encounter, status: OBSERVATION_STATUSES } };
  // Scores include smoking status (social-history), the Framingham input (D27)
  const category = group === 'survey' ? 'survey,social-history' : group;
  return { type: 'Observation', filter: { encounter, category, status: OBSERVATION_STATUSES } };
}

/** Lookup of an evaluation by the id the wizard generated, before retrying a failed save (R3). */
export function evaluationByIdentifier(uuid: string): Params {
  return { identifier: `${EVALUATION_IDENTIFIER_SYSTEM}|${uuid}`, _count: '1' };
}
