import { useQuery } from '@tanstack/react-query';
import type { Observation } from 'fhir/r4';
import { fhirClient } from '@/fhir/client';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { latestObservationParams } from '@/fhir/chartSearch';
import { searchByOffset } from '@/fhir/offsetSearch';
import {
  TREND_SERIES_MAX,
  TREND_SORT,
  trendCountParams,
  trendSeriesFilter,
  type TrendTopic,
} from '@/fhir/trendSearch';
import { vitalsLatestQuery } from '@/features/chart/api';
import { latestQuery } from '@/features/surveillance/api';

/**
 * Reads of the Trends section (spec 009 research R2, R3). The newest value comes from the caches
 * the tab already filled for the fitness light; a series is read only while its row is open.
 */

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };

export const trendKeys = {
  all: (patientId: string) => ['trends', patientId] as const,
  count: (patientId: string, topic: TrendTopic) => ['trends', patientId, topic, 'count'] as const,
  series: (patientId: string, topic: TrendTopic) => ['trends', patientId, topic, 'series'] as const,
};

/** How many measurements of a topic the server has (no resources). */
export function useTrendCount(patientId: string, topic: TrendTopic) {
  return useQuery({
    queryKey: trendKeys.count(patientId, topic),
    queryFn: async ({ signal }) =>
      (
        await fhirClient.search<Observation>('Observation', trendCountParams(patientId, topic), {
          signal,
          ...FAST,
        })
      ).total ?? 0,
  });
}

/**
 * Newest record of a topic from the shared caches: hemoglobin from the fitness light reads, the
 * vital signs from the chart. Blood pressure only from its panel, the same records the series and
 * the count use (analysis U1).
 */
export function useTrendLatest(patientId: string, topic: TrendTopic) {
  const hb = useQuery({
    ...latestQuery<Observation>(
      patientId,
      'hemoglobin',
      'Observation',
      latestObservationParams(patientId, 'hemoglobin'),
    ),
    enabled: topic === 'hemoglobin',
  });
  const vitals = useQuery({ ...vitalsLatestQuery(patientId), enabled: topic !== 'hemoglobin' });
  const q = topic === 'hemoglobin' ? hb : vitals;
  const record =
    topic === 'hemoglobin'
      ? (hb.data ?? undefined)
      : (vitals.data?.[topic as 'blood-pressure' | 'bmi' | 'spo2'] ?? undefined);
  return { record, isPending: q.isPending, isError: q.isError };
}

/** The newest 20 measurements of a topic, by position (PLAN D23); only while `enabled`. */
export function useTrendSeries(patientId: string, topic: TrendTopic, enabled: boolean) {
  return useQuery({
    queryKey: trendKeys.series(patientId, topic),
    enabled,
    queryFn: async ({ signal }) =>
      searchByOffset<Observation>(fhirClient, 'Observation', trendSeriesFilter(patientId, topic), {
        sort: TREND_SORT,
        max: TREND_SERIES_MAX,
        signal,
        ...FAST,
      }),
  });
}
