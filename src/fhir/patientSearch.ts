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

export type PatientFilter = { term?: string; showArchived?: boolean };

/** Filters shared by the count and the row searches. */
export function buildPatientFilterParams(o: PatientFilter): Record<string, string> {
  const params: Record<string, string> = {};
  if (!o.showArchived) params['active:not'] = 'false';
  const term = o.term?.trim();
  if (term) params.name = term;
  return params;
}

/** How many patients match the filter (answers in ~0.13 s). */
export function buildPatientCountParams(o: PatientFilter): Record<string, string> {
  return { ...buildPatientFilterParams(o), _summary: 'count' };
}

/** The single patient at position `offset` of the filtered list, sorted by family name. */
export function buildPatientRowParams(o: PatientFilter, offset: number): Record<string, string> {
  return { ...buildPatientFilterParams(o), _sort: 'family', _count: '1', _offset: String(offset) };
}

/** Offsets of the rows on page `pageIndex` (0-based) when `total` patients match. */
export function pageOffsets(total: number, pageIndex: number, pageSize = PAGE_SIZE): number[] {
  const start = Math.max(0, pageIndex) * pageSize;
  const end = Math.min(total, start + pageSize);
  return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
}

/** Count of active patients, independent of term and archived toggle. */
export const ACTIVE_COUNT_PARAMS: Record<string, string> = buildPatientCountParams({});
