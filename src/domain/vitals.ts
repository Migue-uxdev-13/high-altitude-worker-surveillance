import dayjs from 'dayjs';
import type { Observation } from 'fhir/r4';
import { conceptByKey } from '@/fhir/codes';

/**
 * Vital signs of the patient chart (spec 003 data-model.md §VitalReading, §VitalSummary; research
 * R2, R3, R8). Pure functions over typed FHIR Observations: newest value per concept, blood pressure
 * from its components, calculated BMI, age flag and readable units. Nothing here is stored.
 */

export type VitalKey =
  | 'spo2'
  | 'blood-pressure'
  | 'heart-rate'
  | 'respiratory-rate'
  | 'body-temperature'
  | 'body-weight'
  | 'body-height'
  | 'bmi';

/** Display order (VitalTile.md): SpO₂ and blood pressure first, they matter most at altitude. */
export const VITAL_KEYS: readonly VitalKey[] = [
  'spo2',
  'blood-pressure',
  'heart-rate',
  'respiratory-rate',
  'body-temperature',
  'body-weight',
  'body-height',
  'bmi',
];

export const VITAL_LABELS: Record<VitalKey, string> = {
  spo2: 'SpO₂',
  'blood-pressure': 'Blood pressure',
  'heart-rate': 'Heart rate',
  'respiratory-rate': 'Respiratory rate',
  'body-temperature': 'Temperature',
  'body-weight': 'Weight',
  'body-height': 'Height',
  bmi: 'BMI',
};

/** Bare codes of a catalog concept and its equivalents (codesFor() returns `system|code`). */
const codes = (key: string) => conceptByKey(key)?.equivalents.map((e) => e.code) ?? [];
const SYSTOLIC = codes('systolic-bp');
const DIASTOLIC = codes('diastolic-bp');
const COUNTED_STATUSES = new Set(['final', 'amended', 'corrected']);

export interface VitalReading {
  key: VitalKey;
  /** Single-valued measures; blood pressure uses systolic/diastolic instead. */
  value?: number;
  systolic?: number;
  diastolic?: number;
  /** UCUM as recorded. */
  unit?: string;
  /** ISO date-time of the measurement. */
  date: string;
  /** Observation id (traceability, constitution IV). */
  sourceId: string;
}

export interface VitalSummary {
  key: VitalKey;
  /** null → "Not recorded" (FR-010). */
  reading: VitalReading | null;
  /** e.g. "97", "128/82", "Systolic 128". */
  display?: string;
  /** Readable unit (°C, mmHg). */
  unit?: string;
  /** BMI computed from weight and height (FR-013, D14). */
  calculated: boolean;
  /** Measured more than 12 months ago (FR-015). */
  stale: boolean;
}

function observationDate(o: Observation): string | undefined {
  return o.effectiveDateTime ?? o.effectivePeriod?.start ?? o.issued;
}

function hasCode(codes: readonly string[], coding: { code?: string }[] | undefined): boolean {
  return (coding ?? []).some((c) => !!c.code && codes.includes(c.code));
}

function componentValue(
  o: Observation,
  codes: readonly string[],
): { value?: number; unit?: string } {
  const c = o.component?.find((x) => hasCode(codes, x.code.coding));
  return { value: c?.valueQuantity?.value, unit: c?.valueQuantity?.code ?? c?.valueQuantity?.unit };
}

/** Normalizes one Observation; null when it does not count (status, no date, no numeric value). */
export function vitalReadingFrom(o: Observation | undefined, key: VitalKey): VitalReading | null {
  if (!o || !COUNTED_STATUSES.has(o.status)) return null;
  const date = observationDate(o);
  if (!date) return null;
  const sourceId = o.id ?? '';
  if (key === 'blood-pressure') {
    const sys = componentValue(o, SYSTOLIC);
    const dia = componentValue(o, DIASTOLIC);
    if (sys.value === undefined && dia.value === undefined) return null;
    return {
      key,
      systolic: sys.value,
      diastolic: dia.value,
      unit: sys.unit ?? dia.unit,
      date,
      sourceId,
    };
  }
  const value = o.valueQuantity?.value;
  if (typeof value !== 'number') return null;
  return { key, value, unit: o.valueQuantity?.code ?? o.valueQuantity?.unit, date, sourceId };
}

const time = (iso: string) => dayjs(iso).valueOf();

/**
 * Blood pressure from the newest panel (85354-9) or, when loose readings are newer, from loose
 * systolic and diastolic Observations with the same time; a lone component is shown alone (research R2).
 */
export function latestBloodPressure(
  panel: Observation | undefined,
  systolic: Observation | undefined,
  diastolic: Observation | undefined,
): VitalReading | null {
  const fromPanel = vitalReadingFrom(panel, 'blood-pressure');
  const loose = (o: Observation | undefined) => {
    if (!o || !COUNTED_STATUSES.has(o.status)) return null;
    const date = observationDate(o);
    const value = o.valueQuantity?.value;
    return date && typeof value === 'number'
      ? { value, date, unit: o.valueQuantity?.code ?? o.valueQuantity?.unit, id: o.id ?? '' }
      : null;
  };
  const sys = loose(systolic);
  const dia = loose(diastolic);
  const newestLoose = [sys, dia]
    .filter((x) => x !== null)
    .sort((a, b) => time(b.date) - time(a.date))[0];
  if (fromPanel && (!newestLoose || time(fromPanel.date) >= time(newestLoose.date)))
    return fromPanel;
  if (!newestLoose) return null;
  if (sys && dia && time(sys.date) === time(dia.date)) {
    return {
      key: 'blood-pressure',
      systolic: sys.value,
      diastolic: dia.value,
      unit: sys.unit,
      date: sys.date,
      sourceId: sys.id,
    };
  }
  const isSys = newestLoose === sys;
  return {
    key: 'blood-pressure',
    systolic: isSys ? newestLoose.value : undefined,
    diastolic: isSys ? undefined : newestLoose.value,
    unit: newestLoose.unit,
    date: newestLoose.date,
    sourceId: newestLoose.id,
  };
}

/** Calendar day as recorded (the measurement's own offset), e.g. "2026-04-19". */
const day = (iso: string) => iso.slice(0, 10);

function metres(height: VitalReading): number | undefined {
  if (height.value === undefined) return undefined;
  if (height.unit === 'cm') return height.value / 100;
  if (height.unit === 'm') return height.value;
  return undefined;
}

/** BMI = kg / m², one decimal; undefined unless both values are positive (D14, spec 005 R9). */
export function computeBmi(
  weightKg: number | undefined,
  heightCm: number | undefined,
): number | undefined {
  if (weightKg === undefined || heightCm === undefined || !(weightKg > 0) || !(heightCm > 0))
    return undefined;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/**
 * The recorded BMI when it is from the day of the newest weight and height or later; otherwise,
 * when weight (kg) and height (cm or m) were measured the same day, BMI = kg / m², one decimal (research R3).
 */
export function bmiSummary(
  bmi: VitalReading | null,
  weight: VitalReading | null,
  height: VitalReading | null,
): { reading: VitalReading | null; calculated: boolean } {
  if (!weight || !height || day(weight.date) !== day(height.date))
    return { reading: bmi, calculated: false };
  if (bmi && day(bmi.date) >= day(weight.date)) return { reading: bmi, calculated: false };
  const m = metres(height);
  if (weight.unit !== 'kg' || weight.value === undefined || !m)
    return { reading: bmi, calculated: false };
  const value = computeBmi(weight.value, m * 100) as number;
  const date = time(weight.date) >= time(height.date) ? weight.date : height.date;
  return {
    reading: { key: 'bmi', value, unit: 'kg/m2', date, sourceId: weight.sourceId },
    calculated: true,
  };
}

/** True when `date` is strictly more than `months` calendar months before `today`. */
export function isOlderThanMonths(date: string, months: number, today: Date = new Date()): boolean {
  return dayjs(date).add(months, 'month').isBefore(dayjs(today));
}

const UNIT_LABELS: Record<string, string> = { Cel: '°C', 'mm[Hg]': 'mmHg', '[degF]': '°F' };

/** Readable form of a UCUM unit (DS36); units that are already readable are kept. */
export function displayUnit(ucum: string | undefined): string | undefined {
  return ucum === undefined ? undefined : (UNIT_LABELS[ucum] ?? ucum);
}

const num = (n: number) => String(Math.round(n * 10) / 10);

export function formatVitalValue(r: VitalReading): string {
  if (r.key === 'blood-pressure') {
    if (r.systolic !== undefined && r.diastolic !== undefined)
      return `${num(r.systolic)}/${num(r.diastolic)}`;
    if (r.systolic !== undefined) return `Systolic ${num(r.systolic)}`;
    return `Diastolic ${num(r.diastolic as number)}`;
  }
  return num(r.value as number);
}

/** Newest Observation (or undefined) per search of src/fhir/chartSearch.ts LATEST_VITAL_SEARCHES. */
export type LatestVitals = Partial<
  Record<VitalKey | 'systolic-bp' | 'diastolic-bp', Observation | undefined>
>;

function summary(
  key: VitalKey,
  reading: VitalReading | null,
  today: Date,
  calculated = false,
): VitalSummary {
  if (!reading) return { key, reading: null, calculated: false, stale: false };
  return {
    key,
    reading,
    display: formatVitalValue(reading),
    unit: displayUnit(reading.unit),
    calculated,
    stale: isOlderThanMonths(reading.date, 12, today),
  };
}

/** The 8 tiles, in display order. */
export function summarizeVitals(latest: LatestVitals, today: Date = new Date()): VitalSummary[] {
  const weight = vitalReadingFrom(latest['body-weight'], 'body-weight');
  const height = vitalReadingFrom(latest['body-height'], 'body-height');
  const bmi = bmiSummary(vitalReadingFrom(latest.bmi, 'bmi'), weight, height);
  return VITAL_KEYS.map((key) => {
    switch (key) {
      case 'blood-pressure':
        return summary(
          key,
          latestBloodPressure(
            latest['blood-pressure'],
            latest['systolic-bp'],
            latest['diastolic-bp'],
          ),
          today,
        );
      case 'bmi':
        return summary(key, bmi.reading, today, bmi.calculated);
      default:
        return summary(key, vitalReadingFrom(latest[key], key), today);
    }
  });
}

/** History of one measure: counted readings, newest first (blood pressure from its panels). */
export function historyReadings(observations: Observation[], key: VitalKey): VitalReading[] {
  return observations
    .map((o) => vitalReadingFrom(o, key))
    .filter((r): r is VitalReading => r !== null)
    .sort((a, b) => time(b.date) - time(a.date));
}

const LATEST_KEYS = [...VITAL_KEYS, 'systolic-bp', 'diastolic-bp'] as const;
type LatestKey = (typeof LATEST_KEYS)[number];

/** Which newest-value slot an Observation fills, by its codes (catalog equivalents). */
export function latestKeyOf(o: Observation): LatestKey | undefined {
  const own = new Set(o.code?.coding?.map((c) => c.code) ?? []);
  return LATEST_KEYS.find((k) => codes(k).some((c) => own.has(c)));
}

const effective = (o: Observation | undefined) =>
  o ? time(o.effectiveDateTime ?? o.effectivePeriod?.start ?? '') : -Infinity;

/**
 * Newest values after saving an evaluation: each new Observation replaces its slot only when it is
 * at least as recent (spec 005 research R13). Returns the keys that changed.
 */
export function mergeLatestVitals(
  latest: LatestVitals,
  saved: Observation[],
): { latest: LatestVitals; changed: LatestKey[] } {
  const next: LatestVitals = { ...latest };
  const changed: LatestKey[] = [];
  for (const o of saved) {
    const key = latestKeyOf(o);
    if (!key || !COUNTED_STATUSES.has(o.status)) continue;
    if (effective(o) >= effective(next[key])) {
      next[key] = o;
      changed.push(key);
    }
  }
  return { latest: next, changed };
}
