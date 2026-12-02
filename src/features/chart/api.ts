import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { Condition, MedicationRequest, MedicationStatement, Observation } from 'fhir/r4';
import { groupConditions, type ConditionGroups } from '@/domain/conditions';
import { activeMedications, type MedicationItem } from '@/domain/medications';
import {
  historyReadings,
  summarizeVitals,
  type LatestVitals,
  type VitalKey,
  type VitalReading,
} from '@/domain/vitals';
import {
  activeConditionsFilter,
  activeMedicationFilter,
  BY_ID,
  HISTORY_PAGE_SIZE,
  LATEST_VITAL_SEARCHES,
  latestObservationParams,
  NEWEST_FIRST,
  observationFilter,
  SECTION_MAX,
} from '@/fhir/chartSearch';
import { fhirClient } from '@/fhir/client';
import { buildCondition, buildMedicationStatement } from '@/fhir/clinicalItems';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { searchByOffset } from '@/fhir/offsetSearch';

/**
 * Data layer of the patient chart (spec 003 contracts/fhir-interactions.md). One TanStack Query per
 * section, all bounded by patient; reads are hedged after 2 s (src/fhir/hedge.ts).
 */

export const chartKeys = {
  all: (patientId: string) => ['chart', patientId] as const,
  vitalsLatest: (patientId: string) => ['chart', patientId, 'vitals-latest'] as const,
  vitalHistory: (patientId: string, key: string) =>
    ['chart', patientId, 'vital-history', key] as const,
  conditions: (patientId: string) => ['chart', patientId, 'conditions'] as const,
  medications: (patientId: string) => ['chart', patientId, 'medications'] as const,
};

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };

/** Newest value of each vital sign: 10 one-result searches in parallel (~0.4 s, research R1). */
async function fetchLatestVitals(patientId: string, signal: AbortSignal): Promise<LatestVitals> {
  const entries = await Promise.all(
    LATEST_VITAL_SEARCHES.map(async (key) => {
      const page = await fhirClient.search<Observation>(
        'Observation',
        latestObservationParams(patientId, key),
        {
          signal,
          ...FAST,
        },
      );
      return [key, page.resources[0]] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/** Raw newest value of each vital sign; the fitness light reads it without the summary (spec 008). */
export function vitalsLatestQuery(patientId: string) {
  return {
    queryKey: chartKeys.vitalsLatest(patientId),
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchLatestVitals(patientId, signal),
  };
}

export function useVitalsLatest(patientId: string) {
  return useQuery({
    ...vitalsLatestQuery(patientId),
    select: (latest) => summarizeVitals(latest),
  });
}

/** `observations` keeps the raw records (origin and annulment need them, spec 005). */
export type HistoryPage = {
  readings: VitalReading[];
  observations: Observation[];
  total: number;
  page: number;
};

/**
 * History of one measure, 10 rows per page by position (research R4, R6b). Only runs while the
 * history is open (FR-008). Blood pressure reads its panels.
 */
export function useVitalHistory(patientId: string, key: VitalKey, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: chartKeys.vitalHistory(patientId, key),
    initialPageParam: 0,
    enabled,
    queryFn: async ({ pageParam, signal }): Promise<HistoryPage> => {
      const start = pageParam * HISTORY_PAGE_SIZE;
      const { resources, total } = await searchByOffset<Observation>(
        fhirClient,
        'Observation',
        observationFilter(patientId, key),
        {
          sort: NEWEST_FIRST,
          offsets: Array.from({ length: HISTORY_PAGE_SIZE }, (_, i) => start + i),
          signal,
          ...FAST,
        },
      );
      return {
        readings: historyReadings(resources, key),
        observations: resources,
        total,
        page: pageParam,
      };
    },
    getNextPageParam: (last) =>
      (last.page + 1) * HISTORY_PAGE_SIZE < last.total ? last.page + 1 : undefined,
  });
}

/** A section list with how many records the server has (the section shows at most SECTION_MAX). */
export type Capped<T> = { items: T; shown: number; total: number };
export type ConditionsData = Capped<ConditionGroups> & { resources: Condition[] };
export type MedicationsData = Capped<MedicationItem[]> & {
  requests: MedicationRequest[];
  statements: MedicationStatement[];
};

/** Active conditions, split into diseases and findings (research R5, R6). */
export function useConditions(patientId: string) {
  return useQuery(conditionsQuery(patientId));
}

/** Shared with the fitness light (spec 008): same key, same search. */
export function conditionsQuery(patientId: string) {
  return {
    queryKey: chartKeys.conditions(patientId),
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<ConditionsData> => {
      const { resources, total } = await searchByOffset<Condition>(
        fhirClient,
        'Condition',
        activeConditionsFilter(patientId),
        {
          sort: BY_ID,
          max: SECTION_MAX,
          signal,
          ...FAST,
        },
      );
      return { items: groupConditions(resources), shown: resources.length, total, resources };
    },
  };
}

/** Active prescriptions and reported medications in one list; if either search fails, the section fails (FR-029). */
export function useMedications(patientId: string) {
  return useQuery(medicationsQuery(patientId));
}

/** Shared with the fitness light (spec 008): keeps the raw requests and statements. */
export function medicationsQuery(patientId: string) {
  return {
    queryKey: chartKeys.medications(patientId),
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<MedicationsData> => {
      const opts = { sort: BY_ID, max: SECTION_MAX, signal, ...FAST };
      const filter = activeMedicationFilter(patientId);
      const [requests, statements] = await Promise.all([
        searchByOffset<MedicationRequest>(fhirClient, 'MedicationRequest', filter, opts),
        searchByOffset<MedicationStatement>(fhirClient, 'MedicationStatement', filter, opts),
      ]);
      return {
        items: activeMedications(requests.resources, statements.resources),
        shown: requests.resources.length + statements.resources.length,
        total: requests.total + statements.total,
        requests: requests.resources,
        statements: statements.resources,
      };
    },
  };
}

// ---- writes (spec 005 US3): the server's response goes into the cache, no new search (R13) ----

export function setConditions(
  qc: QueryClient,
  patientId: string,
  update: (list: Condition[]) => Condition[],
) {
  qc.setQueryData<ConditionsData>(chartKeys.conditions(patientId), (old) => {
    if (!old) return old;
    const resources = update(old.resources);
    const delta = resources.length - old.resources.length;
    return {
      ...old,
      resources,
      items: groupConditions(resources),
      shown: old.shown + delta,
      total: old.total + delta,
    };
  });
}

export function setStatements(
  qc: QueryClient,
  patientId: string,
  update: (list: MedicationStatement[]) => MedicationStatement[],
) {
  qc.setQueryData<MedicationsData>(chartKeys.medications(patientId), (old) => {
    if (!old) return old;
    const statements = update(old.statements);
    const delta = statements.length - old.statements.length;
    return {
      ...old,
      statements,
      items: activeMedications(old.requests, statements),
      shown: old.shown + delta,
      total: old.total + delta,
    };
  });
}

export function useAddCondition(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<Parameters<typeof buildCondition>[0], 'patientId' | 'now'>) =>
      (await fhirClient.create(buildCondition({ ...input, patientId, now: new Date() })))
        .resource as Condition,
    onSuccess: (condition) => setConditions(qc, patientId, (list) => [condition, ...list]),
  });
}

export function useAddMedication(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Omit<Parameters<typeof buildMedicationStatement>[0], 'patientId' | 'now'>,
    ) =>
      (await fhirClient.create(buildMedicationStatement({ ...input, patientId, now: new Date() })))
        .resource as MedicationStatement,
    onSuccess: (statement) => setStatements(qc, patientId, (list) => [statement, ...list]),
  });
}
