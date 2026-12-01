import { useQuery } from '@tanstack/react-query';
import type { Observation } from 'fhir/r4';
import { summarizeVitals, type LatestVitals } from '@/domain/vitals';
import { LATEST_VITAL_SEARCHES, latestObservationParams } from '@/fhir/chartSearch';
import { fhirClient } from '@/fhir/client';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';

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
