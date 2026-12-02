import { codeParam, observationFilter, OBSERVATION_STATUSES } from './chartSearch';
import { ALTITUDE_SCORES_SYSTEM } from './profiles';

/**
 * Searches of the trends and the acclimatization tab (spec 009 contracts/fhir-interactions.md).
 * Counts and one-result reads only: a series is read by position with searchByOffset (PLAN D23).
 */

type Params = Record<string, string>;

export const TREND_TOPICS = ['hemoglobin', 'blood-pressure', 'bmi', 'spo2'] as const;
export type TrendTopic = (typeof TREND_TOPICS)[number];

/** Newest measurements drawn per topic (clarification 2). */
export const TREND_SERIES_MAX = 20;
export const TREND_SORT = '-date';

/** How many measurements of a topic the server has (summary row, research R2). */
export function trendCountParams(patientId: string, topic: TrendTopic): Params {
  return { ...observationFilter(patientId, topic), _summary: 'count' };
}

/** Filter of a topic's series (for searchByOffset); annulled records are excluded by status. */
export function trendSeriesFilter(patientId: string, topic: TrendTopic): Params {
  return observationFilter(patientId, topic);
}

export const CONTROL_READS = ['spo2', 'blood-pressure', 'lake-louise'] as const;
export type ControlRead = (typeof CONTROL_READS)[number];

/** One value of an acclimatization control, only from its own evaluation (research R5). */
export function controlReadParams(encounterId: string, read: ControlRead): Params {
  return {
    encounter: `Encounter/${encounterId}`,
    code: read === 'lake-louise' ? `${ALTITUDE_SCORES_SYSTEM}|lake-louise-total` : codeParam(read),
    status: OBSERVATION_STATUSES,
    _count: '1',
  };
}
