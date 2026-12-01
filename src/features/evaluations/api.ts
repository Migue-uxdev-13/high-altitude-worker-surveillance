import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { DiagnosticReport, Encounter, Observation } from 'fhir/r4';
import { useRef } from 'react';
import type { EvaluationFormValues } from '@/domain/evaluationValues';
import { mergeLatestVitals, type LatestVitals } from '@/domain/vitals';
import { chartKeys } from '@/features/chart/api';
import { fhirClient } from '@/fhir/client';
import { FhirError } from '@/fhir/errors';
import {
  EVALUATION_GROUPS,
  EVALUATIONS_MAX,
  EVALUATIONS_SORT,
  GROUP_SORT,
  evaluationByIdentifier,
  evaluationGroupQuery,
  evaluationListFilter,
  type EvaluationGroup,
} from '@/fhir/evaluationSearch';
import {
  buildEvaluationTransaction,
  readEvaluationResponse,
  type EvaluationGroups,
} from '@/fhir/evaluationTransaction';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { searchByOffset } from '@/fhir/offsetSearch';

/**
 * Data layer of the evaluations (spec 005 contracts/fhir-interactions.md). Lists use searchByOffset
 * (D23); reads are hedged after 2 s; after a write the caches take the server's response (R13).
 */
export const evaluationKeys = {
  list: (patientId: string) => ['evaluations', patientId] as const,
  detail: (encounterId: string) => ['evaluation', encounterId] as const,
  group: (encounterId: string, group: EvaluationGroup) =>
    ['evaluation', encounterId, group] as const,
};

export type SavedEncounter = Encounter & { id: string };
export type EvaluationRecord = Observation | DiagnosticReport;

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };

async function fetchGroup(
  encounterId: string,
  group: EvaluationGroup,
  signal?: AbortSignal,
): Promise<EvaluationRecord[]> {
  const { type, filter } = evaluationGroupQuery(encounterId, group);
  const { resources } = await searchByOffset<EvaluationRecord>(fhirClient, type, filter, {
    sort: GROUP_SORT,
    max: EVALUATIONS_MAX,
    signal,
    ...FAST,
  });
  return resources;
}

export function useEvaluations(patientId: string) {
  return useQuery({
    queryKey: evaluationKeys.list(patientId),
    queryFn: async ({ signal }) =>
      (
        await searchByOffset<Encounter>(fhirClient, 'Encounter', evaluationListFilter(patientId), {
          sort: EVALUATIONS_SORT,
          max: EVALUATIONS_MAX,
          signal,
          ...FAST,
        })
      ).resources as SavedEncounter[],
  });
}

export function useEvaluation(encounterId: string) {
  return useQuery({
    queryKey: evaluationKeys.detail(encounterId),
    queryFn: async ({ signal }) =>
      (await fhirClient.read<Encounter>('Encounter', encounterId, { signal, ...FAST }))
        .resource as SavedEncounter,
    retry: (count, error) =>
      !(error instanceof FhirError && error.kind === 'not-found') && count < 1,
  });
}

export function useEvaluationGroup(encounterId: string, group: EvaluationGroup) {
  return useQuery({
    queryKey: evaluationKeys.group(encounterId, group),
    queryFn: ({ signal }) => fetchGroup(encounterId, group, signal),
  });
}

/** Encounter read by id, shared by every history row that points to it (research R6). */
export function useEncounterById(encounterId: string | undefined) {
  return useQuery({
    queryKey: evaluationKeys.detail(encounterId ?? ''),
    queryFn: async ({ signal }) =>
      (await fhirClient.read<Encounter>('Encounter', encounterId as string, { signal, ...FAST }))
        .resource as SavedEncounter,
    enabled: !!encounterId,
    staleTime: Infinity,
  });
}

/** Puts a saved evaluation in every cache that shows it, without searching again (R13). */
export function storeSavedEvaluation(
  qc: QueryClient,
  patientId: string,
  encounter: SavedEncounter,
  groups: EvaluationGroups,
) {
  qc.setQueryData(evaluationKeys.detail(encounter.id), encounter);
  for (const g of EVALUATION_GROUPS)
    qc.setQueryData(evaluationKeys.group(encounter.id, g), groups[g]);
  qc.setQueryData<SavedEncounter[]>(evaluationKeys.list(patientId), (list) =>
    list ? [encounter, ...list.filter((e) => e.id !== encounter.id)] : list,
  );
  const vitals = groups['vital-signs'] as Observation[];
  const current = qc.getQueryData<LatestVitals>(chartKeys.vitalsLatest(patientId));
  if (current) {
    const { latest, changed } = mergeLatestVitals(current, vitals);
    qc.setQueryData(chartKeys.vitalsLatest(patientId), latest);
    for (const key of changed) {
      void qc.invalidateQueries({
        queryKey: chartKeys.vitalHistory(patientId, key),
        refetchType: 'none',
      });
    }
  }
}

const retryable = (e: unknown) =>
  !(e instanceof FhirError) ||
  e.kind === 'timeout' ||
  e.kind === 'unavailable' ||
  e.kind === 'unknown';

/**
 * Saves an evaluation in one transaction (FR-011). After a network error, timeout or 5xx, the next
 * attempt first looks the evaluation up by its client id, so a retry never duplicates it (R3).
 */
export function useSaveEvaluation(patientId: string) {
  const qc = useQueryClient();
  const checkFirst = useRef(false);
  return useMutation({
    mutationFn: async (values: EvaluationFormValues) => {
      if (checkFirst.current) {
        const found = await fhirClient.search<Encounter>(
          'Encounter',
          evaluationByIdentifier(values.uuid),
          FAST,
        );
        const encounter = found.resources[0] as SavedEncounter | undefined;
        if (encounter) {
          const lists = await Promise.all(
            EVALUATION_GROUPS.map((g) => fetchGroup(encounter.id, g)),
          );
          const groups = Object.fromEntries(
            EVALUATION_GROUPS.map((g, i) => [g, lists[i]]),
          ) as EvaluationGroups;
          return { encounter, groups };
        }
      }
      try {
        const bundle = buildEvaluationTransaction({ values, patientId, now: new Date() });
        return readEvaluationResponse(
          await fhirClient.transaction(bundle, { prefer: 'representation' }),
        );
      } catch (e) {
        if (retryable(e)) checkFirst.current = true;
        throw e;
      }
    },
    onSuccess: ({ encounter, groups }) => {
      checkFirst.current = false;
      storeSavedEvaluation(qc, patientId, encounter, groups);
    },
  });
}
