import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { hasAnyFilter, type PatientListFilters } from '@/domain/patientFilters';
import type { Patient } from 'fhir/r4';
import type { SearchPage } from '@/fhir/client';

/**
 * Keeps the default patient list (no search term, archived hidden, first page) and the active
 * count in localStorage, so the Patients screen renders at once on a reload and refreshes in the
 * background (docs/PLAN.md D23). Searches and clinical data are never stored. Only synthetic data
 * lives on the challenge server (constitution VI); real data would need a privacy review first.
 */

export const STORAGE_KEY = 'haws:patient-list:v1';
export const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface StoredPatientList {
  savedAt: number;
  list?: SearchPage<Patient>;
  activeCount?: number;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** localStorage, or undefined when it is unavailable (private mode, blocked site data, tests). */
function browserStorage(): KeyValueStorage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function isPage(value: unknown): value is SearchPage<Patient> {
  const page = value as SearchPage<Patient> | undefined;
  return (
    !!page &&
    Array.isArray(page.resources) &&
    page.resources.every((r) => r?.resourceType === 'Patient' && typeof r.id === 'string')
  );
}

/** Parses and validates a stored entry; anything malformed or older than MAX_AGE_MS is ignored. */
export function parseStoredList(text: string | null, now: number): StoredPatientList | undefined {
  if (!text) return undefined;
  try {
    const data = JSON.parse(text) as Partial<StoredPatientList>;
    if (typeof data.savedAt !== 'number' || now - data.savedAt > MAX_AGE_MS || data.savedAt > now)
      return undefined;
    const list = isPage(data.list) ? data.list : undefined;
    const activeCount =
      typeof data.activeCount === 'number' && data.activeCount >= 0 ? data.activeCount : undefined;
    if (!list && activeCount === undefined) return undefined;
    return { savedAt: data.savedAt, list, activeCount };
  } catch {
    return undefined;
  }
}

/** A stored page without server paging links (the list pages by offset; links would expire anyway). */
export function withoutLinks(page: SearchPage<Patient>): SearchPage<Patient> {
  return { resources: page.resources, included: [], total: page.total };
}

export function loadStoredList(
  storage = browserStorage(),
  now = Date.now(),
): StoredPatientList | undefined {
  try {
    return parseStoredList(storage?.getItem(STORAGE_KEY) ?? null, now);
  } catch {
    return undefined;
  }
}

export function saveStoredList(
  update: { list?: SearchPage<Patient>; activeCount?: number },
  storage = browserStorage(),
  now = Date.now(),
): void {
  if (!storage) return;
  try {
    const current = loadStoredList(storage, now);
    const next: StoredPatientList = {
      savedAt: now,
      list: update.list ? withoutLinks(update.list) : current?.list,
      activeCount: update.activeCount ?? current?.activeCount,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Quota exceeded or storage blocked: the list still works, only without the instant start.
  }
}

/** True for the query key of the default list: no term, no filter, default order, first page. */
export function isDefaultListKey(key: QueryKey): boolean {
  if (key[0] !== 'patients' || key[1] !== 'list') return false;
  const params = key[2] as (Partial<PatientListFilters> & { page?: number }) | undefined;
  return (
    !!params &&
    !hasAnyFilter({ term: '', showArchived: false, ...params }) &&
    !params.page &&
    !params.sort
  );
}

export const isActiveCountKey = (key: QueryKey) =>
  key[0] === 'patients' && key[1] === 'active-count';

/**
 * Saves the default list and the active count whenever their cached data changes, whether from a
 * fetch or from a local cache update after create/edit/archive/delete. Returns the unsubscribe.
 */
export function persistPatientList(qc: QueryClient, storage = browserStorage()): () => void {
  return qc.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    const { queryKey, state } = event.query;
    if (isDefaultListKey(queryKey) && isPage(state.data))
      saveStoredList({ list: state.data }, storage);
    else if (isActiveCountKey(queryKey) && typeof state.data === 'number')
      saveStoredList({ activeCount: state.data }, storage);
  });
}
