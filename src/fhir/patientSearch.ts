/**
 * Search parameters for the patient list (contracts/fhir-interactions.md, research R6).
 * `name` matches the start of any name part, case-insensitively. The challenge server disables
 * `:contains` (HAPI-1258) and drops patients with `_sort=family,given`.
 */
export function buildPatientSearchParams(o: { term?: string; showArchived?: boolean }): Record<string, string> {
  const params: Record<string, string> = {
    _count: '20',
    _sort: 'family',
    _total: 'accurate',
  };
  if (!o.showArchived) params['active:not'] = 'false';
  const term = o.term?.trim();
  if (term) params.name = term;
  return params;
}

/** Count of active patients, independent of term and archived toggle. */
export const ACTIVE_COUNT_PARAMS: Record<string, string> = {
  'active:not': 'false',
  _summary: 'count',
};
