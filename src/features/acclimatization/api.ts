import { useQueries, useQuery } from '@tanstack/react-query';
import type { Observation } from 'fhir/r4';
import { useMemo } from 'react';
import {
  controlInfo,
  controlValues,
  groupAscents,
  lastControl,
  tabIndicator,
  type Ascent,
  type AssignmentPeriod,
  type ControlValues,
} from '@/domain/acclimatization';
import { assignmentView } from '@/domain/occupational';
import { fhirClient } from '@/fhir/client';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { controlReadParams } from '@/fhir/trendSearch';
import { evaluationsQuery } from '@/features/evaluations/api';
import { useAssignmentContext, useAssignmentHistory } from '@/features/occupational/api';

/**
 * Reads of the Acclimatization tab (spec 009 research R5–R7). Ascents come from the cached
 * evaluations and assignment history; the values of a control are read only for open ascents,
 * three one-result searches of its own evaluation.
 */

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };

export const acclimatizationKeys = {
  all: (patientId: string) => ['acclimatization', patientId] as const,
  control: (patientId: string, encounterId: string) =>
    ['acclimatization', patientId, 'control', encounterId] as const,
};

/** Ascents of a patient, most recent first; no new reads (evaluations and history are cached). */
export function useAscents(patientId: string, enabled = true) {
  const evaluations = useQuery({ ...evaluationsQuery(patientId), enabled });
  const history = useAssignmentHistory(patientId, enabled);
  const { ctx, ready } = useAssignmentContext();
  const ascents = useMemo<Ascent[] | undefined>(() => {
    if (!evaluations.data) return undefined;
    const controls = evaluations.data.map(controlInfo).filter((c) => c !== undefined);
    const periods: AssignmentPeriod[] =
      history.data && ready
        ? history.data.map((o) => {
            const v = assignmentView(o, ctx);
            return {
              start: v.start,
              end: v.end,
              worksiteName: v.worksiteName,
              altitude: v.altitude,
            };
          })
        : [];
    return groupAscents(controls, periods);
  }, [evaluations.data, history.data, ready, ctx]);
  return {
    ascents,
    isPending: evaluations.isPending,
    isError: evaluations.isError,
    retry: () => void evaluations.refetch(),
  };
}

async function readControl(encounterId: string, signal: AbortSignal): Promise<ControlValues> {
  const one = async (read: 'spo2' | 'blood-pressure' | 'lake-louise') =>
    (
      await fhirClient.search<Observation>('Observation', controlReadParams(encounterId, read), {
        signal,
        ...FAST,
      })
    ).resources[0];
  const [spo2, bp, lls] = await Promise.all([
    one('spo2'),
    one('blood-pressure'),
    one('lake-louise'),
  ]);
  return controlValues({ spo2, bp, lls });
}

export function controlQuery(patientId: string, encounterId: string) {
  return {
    queryKey: acclimatizationKeys.control(patientId, encounterId),
    queryFn: ({ signal }: { signal: AbortSignal }) => readControl(encounterId, signal),
  };
}

/** Values of these controls, by encounter id; `enabled` only while their ascent is open. */
export function useControlValues(patientId: string, encounterIds: string[], enabled = true) {
  const queries = useQueries({
    queries: encounterIds.map((id) => ({ ...controlQuery(patientId, id), enabled })),
  });
  const values: Record<string, ControlValues | undefined> = {};
  encounterIds.forEach((id, i) => (values[id] = queries[i]?.data));
  return {
    values,
    isPending: queries.some((q) => q.isPending),
    isError: queries.some((q) => q.isError),
    retry: () => queries.filter((q) => q.isError).forEach((q) => void q.refetch()),
  };
}

/**
 * Red icon of the tab (FR-014): reads only the last control of the most recent ascent, with the
 * same cache as the tab. Disabled for patients who are not enrolled.
 */
export function useAcclimatizationIndicator(patientId: string, enabled: boolean): boolean {
  const { ascents } = useAscents(patientId, enabled);
  const last = ascents?.[0] && lastControl(ascents[0]);
  const values = useControlValues(patientId, last ? [last.encounterId] : [], enabled);
  return enabled && !!ascents && tabIndicator(ascents, values.values);
}
