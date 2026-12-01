import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { Observation } from 'fhir/r4';
import { historyReadings, summarizeVitals, type LatestVitals, type VitalKey, type VitalReading } from '@/domain/vitals';
import {
  HISTORY_PAGE_SIZE,
  LATEST_VITAL_SEARCHES,
  latestObservationParams,
  NEWEST_FIRST,
  observationFilter,
} from '@/fhir/chartSearch';
import { fhirClient } from '@/fhir/client';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { searchByOffset } from '@/fhir/offsetSearch';

/**
 * Data layer of the patient chart (spec 003 contracts/fhir-interactions.md). One TanStack Query per
 * section, all bounded by patient; reads are hedged after 2 s (src/fhir/hedge.ts).
 */

export const chartKeys = {
  all: (patientId: string) => ['chart', patientId] as const,
  vitalsLatest: (patientId: string) => ['chart', patientId, 'vitals-latest'] as const,
  vitalHistory: (patientId: string, key: string) => ['chart', patientId, 'vital-history', key] as const,
  conditions: (patientId: string) => ['chart', patientId, 'conditions'] as const,
  medications: (patientId: string) => ['chart', patientId, 'medications'] as const,
};

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };

/** Newest value of each vital sign: 10 one-result searches in parallel (~0.4 s, research R1). */
async function fetchLatestVitals(patientId: string, signal: AbortSignal): Promise<LatestVitals> {
  const entries = await Promise.all(
    LATEST_VITAL_SEARCHES.map(async (key) => {
      const page = await fhirClient.search<Observation>('Observation', latestObservationParams(patientId, key), {
        signal,
        ...FAST,
      });
      return [key, page.resources[0]] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export function useVitalsLatest(patientId: string) {
  return useQuery({
    queryKey: chartKeys.vitalsLatest(patientId),
    queryFn: ({ signal }) => fetchLatestVitals(patientId, signal),
    select: (latest) => summarizeVitals(latest),
  });
}

export type HistoryPage = { readings: VitalReading[]; total: number; page: number };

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
      const { resources, total } = await searchByOffset<Observation>(fhirClient, 'Observation', observationFilter(patientId, key), {
        sort: NEWEST_FIRST,
        offsets: Array.from({ length: HISTORY_PAGE_SIZE }, (_, i) => start + i),
        signal,
        ...FAST,
      });
      return { readings: historyReadings(resources, key), total, page: pageParam };
    },
    getNextPageParam: (last) => ((last.page + 1) * HISTORY_PAGE_SIZE < last.total ? last.page + 1 : undefined),
  });
}
