import type { Patient } from 'fhir/r4';
import { displayName, patientRut } from '@/domain/patient';

/**
 * "Recently opened" on Home (DS40): the last patients whose chart was opened, kept in this
 * browser's localStorage. The FHIR server has no such list, so it is per device. Only the id,
 * name, RUT and the time are stored, never clinical data. Only synthetic data lives on the
 * challenge server (constitution VI), as with listStorage.ts.
 */

export const RECENT_KEY = 'haws:recent-patients:v1';
export const MAX_RECENT = 3;

export interface RecentPatient {
  id: string;
  name: string;
  rut?: string;
  /** ISO date-time of the last time the chart was opened. */
  openedAt: string;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): KeyValueStorage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function isRecent(v: unknown): v is RecentPatient {
  const r = v as RecentPatient | undefined;
  return (
    !!r &&
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    typeof r.openedAt === 'string' &&
    (r.rut === undefined || typeof r.rut === 'string')
  );
}

/** Parses a stored list; malformed entries are dropped and the result has at most MAX_RECENT items. */
export function parseRecent(text: string | null): RecentPatient[] {
  if (!text) return [];
  try {
    const data: unknown = JSON.parse(text);
    return Array.isArray(data) ? data.filter(isRecent).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

/** Puts the patient first, without duplicates, keeping MAX_RECENT entries. */
export function addRecent(list: RecentPatient[], entry: RecentPatient): RecentPatient[] {
  return [entry, ...list.filter((r) => r.id !== entry.id)].slice(0, MAX_RECENT);
}

export function loadRecent(storage = browserStorage()): RecentPatient[] {
  try {
    return parseRecent(storage?.getItem(RECENT_KEY) ?? null);
  } catch {
    return [];
  }
}

function save(list: RecentPatient[], storage: KeyValueStorage | undefined) {
  try {
    storage?.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked: Home just shows fewer recent patients.
  }
}

export function recordRecentPatient(
  patient: Patient & { id: string },
  now = new Date(),
  storage = browserStorage(),
): void {
  const entry: RecentPatient = {
    id: patient.id,
    name: displayName(patient),
    rut: patientRut(patient),
    openedAt: now.toISOString(),
  };
  save(addRecent(loadRecent(storage), entry), storage);
}

/** Called after a permanent delete, so Home never links to a patient that no longer exists. */
export function forgetRecentPatient(id: string, storage = browserStorage()): void {
  const list = loadRecent(storage);
  if (list.some((r) => r.id === id))
    save(
      list.filter((r) => r.id !== id),
      storage,
    );
}
