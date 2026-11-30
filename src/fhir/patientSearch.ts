/** Search parameters for the patient list (contracts/fhir-interactions.md, research R6). */

export function buildPatientSearchParams(o: {
  term?: string;
  showArchived?: boolean;
  useContains?: boolean;
}): Record<string, string> {
  const params: Record<string, string> = {
    _count: '20',
    _sort: 'family,given',
    _total: 'accurate',
  };
  if (!o.showArchived) params['active:not'] = 'false';
  const term = o.term?.trim();
  if (term) params[o.useContains === false ? 'name' : 'name:contains'] = term;
  return params;
}

/** Count of active patients, independent of term and archived toggle. */
export const ACTIVE_COUNT_PARAMS: Record<string, string> = {
  'active:not': 'false',
  _summary: 'count',
};
