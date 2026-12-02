import dayjs from 'dayjs';
import type { Observation } from 'fhir/r4';
import { encounterOf, measuredFrom, sourceOf } from '@/fhir/fitnessSnapshot';
import { TREND_SERIES_MAX, type TrendTopic } from '@/fhir/trendSearch';
import type { Sex, Source } from './fitness/types';
import {
  BMI_MAX,
  BMI_STRESS_MIN,
  DIASTOLIC_MAX,
  HB_HIGH,
  HB_LOW,
  SYSTOLIC_MAX,
} from './fitness/thresholds';
import { vitalReadingFrom } from './vitals';

/**
 * Trends of the Surveillance tab (spec 009 data-model §1–§4, research R4). Pure and derived when
 * shown: nothing is stored and the traffic light is never touched (FR-006).
 */

export const TOPIC_UNIT: Record<TrendTopic, string> = {
  hemoglobin: 'g/dL',
  'blood-pressure': 'mmHg',
  bmi: 'kg/m²',
  spo2: '%',
};

export interface Cutoff {
  value: number;
  /** Label at the end of the dashed line ("Polycythemia 18.5", "139"). */
  label: string;
  direction: 'above' | 'below';
  series: 'value' | 'systolic' | 'diastolic';
  /** Used in the text summary: "crossed the polycythemia cut-off". */
  name: string;
}

export interface CutoffSet {
  cutoffs: Cutoff[];
  /** "Cut-offs depend on sex" when hemoglobin has no evaluable sex. */
  note?: string;
}

export const fmtNumber = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 1, useGrouping: false });

export function cutoffsFor(topic: TrendTopic, sex: Sex): CutoffSet {
  switch (topic) {
    case 'hemoglobin':
      if (sex === 'unknown') return { cutoffs: [], note: 'Cut-offs depend on sex' };
      return {
        cutoffs: [
          {
            value: HB_HIGH[sex],
            label: `Polycythemia ${fmtNumber(HB_HIGH[sex])}`,
            direction: 'above',
            series: 'value',
            name: 'polycythemia',
          },
          {
            value: HB_LOW[sex],
            label: `Anemia ${fmtNumber(HB_LOW[sex])}`,
            direction: 'below',
            series: 'value',
            name: 'anemia',
          },
        ],
      };
    case 'blood-pressure':
      return {
        cutoffs: [
          {
            value: SYSTOLIC_MAX,
            label: String(SYSTOLIC_MAX),
            direction: 'above',
            series: 'systolic',
            name: '139/89',
          },
          {
            value: DIASTOLIC_MAX,
            label: String(DIASTOLIC_MAX),
            direction: 'above',
            series: 'diastolic',
            name: '139/89',
          },
        ],
      };
    case 'bmi':
      return {
        cutoffs: [
          {
            value: BMI_MAX,
            label: String(BMI_MAX),
            direction: 'above',
            series: 'value',
            name: 'BMI 35',
          },
          {
            value: BMI_STRESS_MIN,
            label: String(BMI_STRESS_MIN),
            direction: 'above',
            series: 'value',
            name: 'BMI 30',
          },
        ],
      };
    case 'spo2':
      return { cutoffs: [] };
  }
}

export interface TrendPoint {
  id: string;
  date: string;
  value?: number;
  systolic?: number;
  diastolic?: number;
  unit: string;
  source: Source;
  /** Type of the app evaluation the value belongs to ("Periodic occupational"). */
  evaluationType?: string;
  /** "Above 18.5", "Below 12", "Above 139/89", "Above 35"… */
  mark?: string;
  /** Name of the cut-off the mark refers to. */
  markName?: string;
}

const inRange = (v: number | undefined, lo: number, hi: number) =>
  v !== undefined && v >= lo && v <= hi ? v : undefined;

/** A point without mark, or undefined when the record cannot be drawn (no date, unit or value). */
export function pointFrom(o: Observation, topic: TrendTopic): Omit<TrendPoint, 'mark'> | undefined {
  const base = { id: o.id ?? '', unit: TOPIC_UNIT[topic], source: sourceOf(o) };
  if (topic === 'hemoglobin' || topic === 'bmi') {
    const m = measuredFrom(o, topic);
    return m ? { ...base, date: m.date, value: m.value } : undefined;
  }
  const r = vitalReadingFrom(o, topic);
  if (!r) return undefined;
  if (topic === 'spo2') {
    const unit = r.unit;
    if (unit !== undefined && unit !== '%') return undefined;
    const value = inRange(r.value, 50, 100);
    return value === undefined ? undefined : { ...base, date: r.date, value };
  }
  const systolic = inRange(r.systolic, 50, 300);
  const diastolic = inRange(r.diastolic, 20, 200);
  if (systolic === undefined && diastolic === undefined) return undefined;
  return { ...base, date: r.date, systolic, diastolic };
}

/** Mark of a point: the first cut-off it is outside of (higher "above" cut-offs first). */
export function markOf(
  p: Pick<TrendPoint, 'value' | 'systolic' | 'diastolic'>,
  topic: TrendTopic,
  set: CutoffSet,
): { mark: string; name: string } | undefined {
  if (!set.cutoffs.length) return undefined;
  if (topic === 'blood-pressure') {
    const high = set.cutoffs.some((c) => {
      const v = c.series === 'systolic' ? p.systolic : p.diastolic;
      return v !== undefined && v > c.value;
    });
    return high ? { mark: `Above ${SYSTOLIC_MAX}/${DIASTOLIC_MAX}`, name: '139/89' } : undefined;
  }
  if (p.value === undefined) return undefined;
  const above = set.cutoffs
    .filter((c) => c.direction === 'above')
    .sort((a, b) => b.value - a.value)
    .find((c) => p.value! > c.value);
  if (above) return { mark: `Above ${fmtNumber(above.value)}`, name: above.name };
  const below = set.cutoffs.filter((c) => c.direction === 'below').find((c) => p.value! < c.value);
  return below ? { mark: `Below ${fmtNumber(below.value)}`, name: below.name } : undefined;
}

const time = (iso: string) => dayjs(iso).valueOf();

/**
 * Drawable points of a series, oldest first (data-model §3). `evaluationTypes` maps the id of an
 * app evaluation to its type label; `skipped` counts records that cannot be drawn.
 */
export function trendPoints(
  observations: Observation[],
  topic: TrendTopic,
  sex: Sex,
  evaluationTypes: Record<string, string> = {},
): { points: TrendPoint[]; skipped: number } {
  const set = cutoffsFor(topic, sex);
  const points: TrendPoint[] = [];
  for (const o of observations) {
    const p = pointFrom(o, topic);
    if (!p) continue;
    const enc = encounterOf(o);
    const m = markOf(p, topic, set);
    points.push({
      ...p,
      evaluationType: enc ? evaluationTypes[enc] : undefined,
      mark: m?.mark,
      markName: m?.name,
    });
  }
  points.sort((a, b) => time(a.date) - time(b.date));
  return { points, skipped: observations.length - points.length };
}

/** "18.9", "128/82" (without unit). */
export function pointValue(p: Pick<TrendPoint, 'value' | 'systolic' | 'diastolic'>): string {
  if (p.value !== undefined) return fmtNumber(p.value);
  return `${p.systolic !== undefined ? fmtNumber(p.systolic) : '—'}/${p.diastolic !== undefined ? fmtNumber(p.diastolic) : '—'}`;
}

export interface TrendSummary {
  /** "18.9 g/dL". */
  last: string;
  date: string;
  count: number;
  mark?: string;
  /** More measurements than the ones drawn: "Last 20 measurements". */
  capped: boolean;
  /** Visible text summary, also read by screen readers (FR-004, SC-005). */
  text: string;
  /** Only one point: "One measurement: no trend yet". */
  single: boolean;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const DAY = 'D MMM YYYY';

/** Summary of a drawn series (data-model §4). Undefined without points. */
export function trendSummary(points: TrendPoint[], count: number): TrendSummary | undefined {
  const last = points.at(-1);
  if (!last) return undefined;
  const total = Math.max(count, points.length);
  const parts = [
    `Last ${pointValue(last)} ${last.unit} on ${dayjs(last.date).format(DAY)}`,
    plural(total, 'measurement'),
  ];
  const earlierOut = points.slice(0, -1).some((p) => p.mark);
  if (last.markName) {
    const earlierIn = points.slice(0, -1).some((p) => !p.mark);
    parts.push(
      earlierIn
        ? `crossed the ${last.markName} cut-off`
        : `${last.mark!.toLowerCase()} in every measurement shown`,
    );
  } else if (earlierOut) {
    parts.push('within the cut-offs now, earlier values outside');
  }
  return {
    last: `${pointValue(last)} ${last.unit}`,
    date: last.date,
    count: total,
    mark: last.mark,
    capped: total > TREND_SERIES_MAX,
    text: parts.join(' · '),
    single: points.length === 1,
  };
}
