import type { EvaluationGroup } from '@/fhir/evaluationSearch';

/**
 * Data layer of the evaluations (spec 005 contracts/fhir-interactions.md). Queries and mutations
 * are added by the user stories; reads are hedged after 2 s and lists use searchByOffset (D23).
 */
export const evaluationKeys = {
  list: (patientId: string) => ['evaluations', patientId] as const,
  detail: (encounterId: string) => ['evaluation', encounterId] as const,
  group: (encounterId: string, group: EvaluationGroup) =>
    ['evaluation', encounterId, group] as const,
};
