import {
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type { DiagnosticReport, Encounter, Observation } from 'fhir/r4';
import { useRef } from 'react';
import type { EvaluationFormValues } from '@/domain/evaluationValues';
import { mergeLatestVitals, type LatestVitals } from '@/domain/vitals';
import { chartKeys, setConditions, setStatements, type HistoryPage } from '@/features/chart/api';
import { latestObservationParams } from '@/fhir/chartSearch';
import {
  buildAnnulEvaluationTransaction,
  buildAnnulTransaction,
  isEnteredInError,
  type AnnullableResource,
} from '@/fhir/enteredInError';
import type { EnteredInErrorReason } from '@/fhir/profiles';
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
  return useQuery(evaluationsQuery(patientId));
}

/** Shared with the fitness light (spec 008): the app's evaluations of a patient. */
export function evaluationsQuery(patientId: string) {
  return {
    queryKey: evaluationKeys.list(patientId),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      (
        await searchByOffset<Encounter>(fhirClient, 'Encounter', evaluationListFilter(patientId), {
          sort: EVALUATIONS_SORT,
          max: EVALUATIONS_MAX,
          signal,
          ...FAST,
        })
      ).resources as SavedEncounter[],
  };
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

/**
 * Trends and acclimatization (spec 009) are derived from the same records: after a save or an
 * annulment they are read again the next time they are shown.
 */
export function invalidateLongitudinal(qc: QueryClient, patientId: string) {
  void qc.invalidateQueries({ queryKey: ['trends', patientId] });
  void qc.invalidateQueries({ queryKey: ['acclimatization', patientId] });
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
  invalidateLongitudinal(qc, patientId);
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

// ---- Mark as entered in error (spec 005 US4, research R5, R13) ----

type HistoryData = InfiniteData<HistoryPage>;

/** Removes annulled records from every cached view and fixes the newest values they held. */
async function forgetRecords(qc: QueryClient, patientId: string, ids: Set<string>) {
  invalidateLongitudinal(qc, patientId);
  // Evaluation detail groups
  for (const [key, list] of qc.getQueriesData<EvaluationRecord[]>({ queryKey: ['evaluation'] })) {
    if (key.length === 3 && Array.isArray(list) && list.some((r) => ids.has(r.id as string))) {
      qc.setQueryData(
        key,
        list.filter((r) => !ids.has(r.id as string)),
      );
    }
  }
  // Vital history pages
  for (const [key, data] of qc.getQueriesData<HistoryData>({
    queryKey: [...chartKeys.all(patientId), 'vital-history'],
  })) {
    if (!data) continue;
    qc.setQueryData<HistoryData>(key, {
      ...data,
      pages: data.pages.map((p) => ({
        ...p,
        readings: p.readings.filter((r) => !ids.has(r.sourceId)),
        observations: p.observations.filter((o) => !ids.has(o.id as string)),
        total: p.total - p.observations.filter((o) => ids.has(o.id as string)).length,
      })),
    });
  }
  // Conditions and reported medications
  setConditions(qc, patientId, (list) => list.filter((c) => !ids.has(c.id as string)));
  setStatements(qc, patientId, (list) => list.filter((s) => !ids.has(s.id as string)));

  // Newest values: take the previous one from the cached history; otherwise ask for that concept
  // only (the one read after a write, justified in plan.md Complexity Tracking).
  const latest = qc.getQueryData<LatestVitals>(chartKeys.vitalsLatest(patientId));
  if (!latest) return;
  const next: LatestVitals = { ...latest };
  const refetch: (keyof LatestVitals)[] = [];
  for (const [slot, obs] of Object.entries(latest) as [
    keyof LatestVitals,
    Observation | undefined,
  ][]) {
    if (!obs?.id || !ids.has(obs.id)) continue;
    const history = qc.getQueryData<HistoryData>(chartKeys.vitalHistory(patientId, slot));
    const previous = history?.pages
      .flatMap((p) => p.observations)
      .find((o) => !ids.has(o.id as string));
    if (history && (previous || history.pages[0]?.total === 0)) next[slot] = previous;
    else refetch.push(slot);
  }
  if (refetch.length) {
    const found = await Promise.all(
      refetch.map(async (slot) => {
        const page = await fhirClient.search<Observation>(
          'Observation',
          latestObservationParams(patientId, slot),
          FAST,
        );
        return [slot, page.resources[0]] as const;
      }),
    );
    for (const [slot, obs] of found) next[slot] = obs;
  }
  qc.setQueryData(chartKeys.vitalsLatest(patientId), next);
}

export type AnnulResult = { alreadyAnnulled: boolean };

/** Marks one record entered-in-error with its AuditEvent; a 409 tells "already annulled" from a real conflict. */
export function useMarkEnteredInError(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      resource,
      reason,
    }: {
      resource: AnnullableResource & { id: string };
      reason: EnteredInErrorReason;
    }): Promise<AnnulResult> => {
      try {
        await fhirClient.transaction(
          buildAnnulTransaction({ resource, reason, patientId, now: new Date() }),
          { prefer: 'representation' },
        );
        return { alreadyAnnulled: false };
      } catch (e) {
        if (e instanceof FhirError && e.kind === 'conflict') {
          const current = (
            await fhirClient.read<AnnullableResource>(resource.resourceType, resource.id)
          ).resource;
          if (isEnteredInError(current)) return { alreadyAnnulled: true };
        }
        throw e;
      }
    },
    onSuccess: (_result, { resource }) => forgetRecords(qc, patientId, new Set([resource.id])),
  });
}

/** Marks a whole evaluation and its records entered-in-error in one transaction (FR-026b). */
export function useMarkEvaluationEnteredInError(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (o: {
      encounter: SavedEncounter;
      items: (EvaluationRecord & { id: string })[];
      reason: EnteredInErrorReason;
    }) => {
      await fhirClient.transaction(
        buildAnnulEvaluationTransaction({ ...o, patientId, now: new Date() }),
        { prefer: 'representation' },
      );
    },
    onSuccess: async (_r, { encounter, items }) => {
      qc.setQueryData<SavedEncounter[]>(evaluationKeys.list(patientId), (list) =>
        list?.filter((e) => e.id !== encounter.id),
      );
      await forgetRecords(qc, patientId, new Set(items.map((i) => i.id)));
      qc.removeQueries({ queryKey: evaluationKeys.detail(encounter.id) });
    },
  });
}
