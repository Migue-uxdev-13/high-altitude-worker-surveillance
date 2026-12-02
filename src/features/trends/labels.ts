import type { TrendTopic } from '@/fhir/trendSearch';

/** UI texts of the Trends section (DS75–DS77). App texts prevail over the designs (research R9). */

export const TOPIC_LABEL: Record<TrendTopic, string> = {
  hemoglobin: 'Hemoglobin',
  'blood-pressure': 'Blood pressure',
  bmi: 'BMI',
  spo2: 'SpO₂',
};

export const TOPIC_EMPTY: Record<TrendTopic, string> = {
  hemoglobin: 'No hemoglobin recorded',
  'blood-pressure': 'No blood pressure recorded',
  bmi: 'No BMI recorded',
  spo2: 'No SpO₂ recorded',
};

export const TRENDS_NOTE =
  'Open a topic to load its chart. Trends do not change the fitness light.';
export const LOADING_SERIES = 'Loading this series only.';
export const STILL_LOADING = 'Still loading. This can take up to 40 s.';
export const SERIES_ERROR = 'Could not load this trend.';
export const OTHERS_UNAFFECTED = 'The other topics are not affected.';
export const SINGLE_POINT = 'One measurement: no trend yet';
export const CAPPED = 'Last 20 measurements';
export const SHOW_TABLE = 'Show data table';
export const HIDE_TABLE = 'Hide data table';
export const SKIPPED = (n: number) =>
  `${n} ${n === 1 ? 'record has' : 'records have'} no recognizable unit and ${n === 1 ? 'is' : 'are'} not drawn.`;
