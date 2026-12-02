import dayjs from 'dayjs';
import type { Encounter, Observation } from 'fhir/r4';
import { ALTITUDE_SCORES_SYSTEM, EVALUATION_TYPE_SYSTEM } from '@/fhir/profiles';
import { vitalReadingFrom } from './vitals';

/**
 * Acclimatization controls (spec 009 data-model §5–§7, research R5–R8). Pure and derived when
 * shown; the descend alert never changes the fitness light (D13, FR-012).
 */

export type ControlKind = 'arrival' | '24h' | '48h';
export const CONTROL_KINDS: readonly ControlKind[] = ['arrival', '24h', '48h'];
export const KIND_LABEL: Record<ControlKind, string> = {
  arrival: 'Arrival',
  '24h': '24 h',
  '48h': '48 h',
};
export type ControlType = `acclimatization-${ControlKind}`;

/** A control joins an ascent only within this many days of the ascent's first control (R6). */
export const ASCENT_WINDOW_DAYS = 7;

export const SYMPTOMS = ['headache', 'gastrointestinal', 'fatigue', 'dizziness'] as const;
export type Symptom = (typeof SYMPTOMS)[number];
export const SYMPTOM_LABEL: Record<Symptom, string> = {
  headache: 'Headache',
  gastrointestinal: 'Gastrointestinal',
  fatigue: 'Fatigue / weakness',
  dizziness: 'Dizziness',
};

export interface ControlInfo {
  encounterId: string;
  kind: ControlKind;
  dateTime: string;
  recordedBy?: string;
}

/** The control an app evaluation is, or undefined for other evaluation types. */
export function controlInfo(e: Encounter): ControlInfo | undefined {
  const code = e.type
    ?.flatMap((t) => t.coding ?? [])
    .find((c) => c.system === EVALUATION_TYPE_SYSTEM)?.code;
  const kind = code?.startsWith('acclimatization-')
    ? (code.slice('acclimatization-'.length) as ControlKind)
    : undefined;
  if (!kind || !CONTROL_KINDS.includes(kind) || !e.id || !e.period?.start) return undefined;
  return {
    encounterId: e.id,
    kind,
    dateTime: e.period.start,
    recordedBy: e.participant?.find((p) => p.individual?.display)?.individual?.display,
  };
}

export interface ControlValues {
  spo2?: number;
  systolic?: number;
  diastolic?: number;
  hasLakeLouise: boolean;
  symptoms: Partial<Record<Symptom, number>>;
  /** Sum of the four symptoms; 'incomplete' when one is missing (D25). */
  total?: number | 'incomplete';
  functional?: number;
}

const componentScore = (o: Observation, code: string) =>
  o.component?.find((c) =>
    c.code.coding?.some((x) => x.system === ALTITUDE_SCORES_SYSTEM && x.code === code),
  )?.valueQuantity?.value;

/** Values of one control, only from its own evaluation's records (research R5). */
export function controlValues(reads: {
  spo2?: Observation;
  bp?: Observation;
  lls?: Observation;
}): ControlValues {
  const spo2 = vitalReadingFrom(reads.spo2, 'spo2');
  const bp = vitalReadingFrom(reads.bp, 'blood-pressure');
  const symptoms: Partial<Record<Symptom, number>> = {};
  let total: ControlValues['total'];
  let functional: number | undefined;
  if (reads.lls) {
    for (const s of SYMPTOMS) {
      const v = componentScore(reads.lls, `lls-${s}`);
      if (typeof v === 'number') symptoms[s] = v;
    }
    const values = SYMPTOMS.map((s) => symptoms[s]);
    total = values.every((v) => v !== undefined)
      ? values.reduce<number>((a, v) => a + (v as number), 0)
      : 'incomplete';
    functional = componentScore(reads.lls, 'lls-functional');
  }
  return {
    spo2: spo2?.value,
    systolic: bp?.systolic,
    diastolic: bp?.diastolic,
    hasLakeLouise: !!reads.lls,
    symptoms,
    total,
    functional,
  };
}

/** "Descend or treat" reasons: any symptom at 3 or a total above 6 (FR-009). */
export function descendAlert(v: ControlValues | undefined): string[] | undefined {
  if (!v?.hasLakeLouise) return undefined;
  const reasons = SYMPTOMS.filter((s) => v.symptoms[s] === 3).map(
    (s) => `3 points in ${SYMPTOM_LABEL[s].toLowerCase()}`,
  );
  if (typeof v.total === 'number' && v.total > 6) reasons.push(`Total ${v.total} above 6`);
  return reasons.length ? reasons : undefined;
}

export interface AssignmentPeriod {
  start?: string;
  end?: string;
  worksiteName: string;
  altitude?: number;
}

export interface Ascent {
  /** Encounter id of its first control. */
  key: string;
  controls: Partial<Record<ControlKind, ControlInfo>>;
  startedOn: string;
  worksite?: { name: string; altitude?: number };
  current: boolean;
}

const time = (iso: string) => dayjs(iso).valueOf();
const DAY_MS = 24 * 3600 * 1000;

function worksiteOn(date: string, periods: AssignmentPeriod[]): Ascent['worksite'] {
  const day = date.slice(0, 10);
  const p = periods.find(
    (x) => (!x.start || x.start.slice(0, 10) <= day) && (!x.end || day <= x.end.slice(0, 10)),
  );
  return p ? { name: p.worksiteName, altitude: p.altitude } : undefined;
}

/** Controls grouped by ascent, most recent first (FR-010, research R6). */
export function groupAscents(controls: ControlInfo[], periods: AssignmentPeriod[] = []): Ascent[] {
  const sorted = [...controls].sort((a, b) => time(a.dateTime) - time(b.dateTime));
  const ascents: Ascent[] = [];
  for (const c of sorted) {
    const open = ascents.at(-1);
    const joins =
      c.kind !== 'arrival' &&
      open !== undefined &&
      !open.controls[c.kind] &&
      time(c.dateTime) - time(open.startedOn) <= ASCENT_WINDOW_DAYS * DAY_MS;
    if (joins) open.controls[c.kind] = c;
    else
      ascents.push({
        key: c.encounterId,
        controls: { [c.kind]: c },
        startedOn: c.dateTime,
        current: false,
      });
  }
  const result = ascents
    .reverse()
    .map((a) => ({ ...a, worksite: worksiteOn(a.startedOn, periods) }));
  if (result[0]) result[0].current = true;
  return result;
}

/** Controls of an ascent in column order: arrival → 24 h → 48 h. */
export const ascentControls = (a: Ascent): ControlInfo[] =>
  CONTROL_KINDS.map((k) => a.controls[k]).filter((c): c is ControlInfo => !!c);

/** The most recent control of an ascent. */
export const lastControl = (a: Ascent): ControlInfo | undefined =>
  ascentControls(a)
    .sort((x, y) => time(x.dateTime) - time(y.dateTime))
    .at(-1);

/** The one control of an ascent that shows the alert: the most recent that meets the rule (FR-010). */
export function ascentAlert(
  a: Ascent,
  values: Record<string, ControlValues | undefined>,
): ControlInfo | undefined {
  return ascentControls(a)
    .filter((c) => descendAlert(values[c.encounterId]))
    .sort((x, y) => time(x.dateTime) - time(y.dateTime))
    .at(-1);
}

/** Red indicator on the tab: the last control of the most recent ascent meets the rule (FR-014). */
export function tabIndicator(
  ascents: Ascent[],
  values: Record<string, ControlValues | undefined>,
): boolean {
  const last = ascents[0] && lastControl(ascents[0]);
  return !!last && !!descendAlert(values[last.encounterId]);
}

/**
 * Type preselected by "New acclimatization control" (FR-011, research R8): the next control of the
 * current ascent while it is within the window, otherwise a new arrival.
 */
export function suggestedControlType(ascents: Ascent[], now: string): ControlType {
  const a = ascents[0];
  if (!a || time(now) - time(a.startedOn) > ASCENT_WINDOW_DAYS * DAY_MS)
    return 'acclimatization-arrival';
  if (a.controls.arrival && !a.controls['24h'] && !a.controls['48h']) return 'acclimatization-24h';
  if (a.controls['24h'] && !a.controls['48h']) return 'acclimatization-48h';
  return 'acclimatization-arrival';
}
