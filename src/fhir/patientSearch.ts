import { rutFromTerm } from '@/domain/patientFilters';
import { RUN_SYSTEM } from './profiles';

/**
 * Search parameters for the patient list (contracts/fhir-interactions.md, research R6, PLAN D23).
 *
 * The challenge server charges ~1 s per resource a search returns (11 patients ≈ 12 s, even with
 * `_elements=id`), while a search that returns 0–1 resources answers in ~0.13 s. A page is
 * therefore loaded as one `_summary=count` plus one `_count=1&_offset=k` search per row, in
 * parallel (measured 0.3–0.9 s for 11 patients).
 *
 * `name` matches the start of any name part, case-insensitively. The server disables `:contains`
 * (HAPI-1258) and drops patients with `_sort=family,given`.
 */

export const PAGE_SIZE = 20;

/** Single-key sort: `family,given` drops patients on this server. */
export const PATIENT_SORT = 'family';

export type PatientFilter = {
  term?: string;
  showArchived?: boolean;
  gender?: 'male' | 'female';
  /** Birth date bounds such as `le1986-12-02` (see birthDateBounds). */
  birthDate?: string[];
  /** Only these patients (`_id`), or all but these (`_id:not`); comma-separated, one parameter. */
  ids?: { mode: 'in' | 'not-in'; values: readonly string[] };
};

export type PatientParams = Record<string, string | string[]>;

/**
 * Filters shared by the count and the row searches. A term that reads as a RUT searches the
 * identifier; any other term, the name.
 */
export function buildPatientFilterParams(o: PatientFilter): PatientParams {
  const params: PatientParams = {};
  if (!o.showArchived) params['active:not'] = 'false';
  const term = o.term?.trim();
  if (term) {
    const rut = rutFromTerm(term);
    if (rut) params.identifier = `${RUN_SYSTEM}|${rut}`;
    else params.name = term;
  }
  if (o.gender) params.gender = o.gender;
  if (o.birthDate?.length) params.birthdate = [...o.birthDate];
  // `_id:not=a,b` excludes all of them; repeating the parameter does not (measured).
  if (o.ids?.values.length)
    params[o.ids.mode === 'in' ? '_id' : '_id:not'] = o.ids.values.join(',');
  return params;
}

/** How many patients match the filter (answers in ~0.13 s). */
export function buildPatientCountParams(o: PatientFilter): PatientParams {
  return { ...buildPatientFilterParams(o), _summary: 'count' };
}

/** Offsets of the rows on page `pageIndex` (0-based) when `total` patients match. */
export function pageOffsets(total: number, pageIndex: number, pageSize = PAGE_SIZE): number[] {
  const start = Math.max(0, pageIndex) * pageSize;
  const end = Math.min(total, start + pageSize);
  return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
}

/** Count of active patients, independent of term and archived toggle. */
export const ACTIVE_COUNT_PARAMS: PatientParams = buildPatientCountParams({});
