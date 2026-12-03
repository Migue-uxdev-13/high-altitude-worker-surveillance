import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { Observation, Patient } from 'fhir/r4';
import {
  birthDateBounds,
  fitnessState,
  idConstraint,
  matchingPatientIds,
  type PatientListFilters,
} from '@/domain/patientFilters';
import { fhirClient } from '@/fhir/client';
import type { SearchPage } from '@/fhir/client';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { ASSIGNMENT_SORT, currentAssignmentsFilter, localToday } from '@/fhir/occupationalSearch';
import { searchByOffset } from '@/fhir/offsetSearch';
import { buildPatientFilterParams, pageOffsets, PATIENT_SORT } from '@/fhir/patientSearch';
import { organizationsQuery, worksitesQuery } from '@/features/occupational/api';
import { decisionsQuery } from '@/features/surveillance/api';
import { patientKeys, type ListParams } from './api';
import { isDefaultListKey, loadStoredList } from './listStorage';

/**
 * The patient list with its search and filters. Patient fields go to the server; filters on the
 * current assignment or the last fitness decision are resolved first into patient ids, sent as
 * `_id` (or `_id:not` for "Not enrolled"), so the list keeps its count + per-row reads (D23).
 */

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };
/** Upper bound of current assignments read for the filters (one parallel read each). */
const ENROLLED_MAX = 200;

export const enrolledIndexKey = () => [...patientKeys.all, 'enrolled-index'] as const;

function enrolledIndexQuery() {
  return {
    queryKey: enrolledIndexKey(),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      (
        await searchByOffset<Observation>(
          fhirClient,
          'Observation',
          currentAssignmentsFilter(localToday()),
          { sort: ASSIGNMENT_SORT, max: ENROLLED_MAX, signal, ...FAST },
        )
      ).resources,
    staleTime: 60 * 1000,
  };
}

/** Patient ids for the assignment and fitness filters, or undefined when none is in use. */
async function resolveIds(
  qc: QueryClient,
  f: PatientListFilters,
): Promise<{ mode: 'in' | 'not-in'; values: string[] } | undefined> {
  const mode = idConstraint(f);
  if (!mode) return undefined;
  const [assignments, organizations, locations] = await Promise.all([
    qc.fetchQuery(enrolledIndexQuery()),
    qc.fetchQuery(organizationsQuery()),
    qc.fetchQuery(worksitesQuery()),
  ]);
  const ctx = { organizations, locations };
  if (mode === 'not-in')
    return { mode, values: matchingPatientIds(assignments, ctx, { term: '', showArchived: true }) };
  let ids = matchingPatientIds(assignments, ctx, f);
  if (f.fitness) {
    const today = localToday();
    const decisions = await Promise.all(ids.map((id) => qc.fetchQuery(decisionsQuery(id))));
    ids = ids.filter((_, i) => fitnessState(decisions[i]?.[0], today) === f.fitness);
  }
  return { mode, values: ids };
}

async function fetchList(
  qc: QueryClient,
  p: ListParams,
  signal: AbortSignal,
): Promise<SearchPage<Patient>> {
  const ids = await resolveIds(qc, p);
  if (ids?.mode === 'in' && !ids.values.length) return { resources: [], included: [], total: 0 };
  const filter = buildPatientFilterParams({
    term: p.term,
    showArchived: p.showArchived,
    gender: p.gender,
    birthDate: birthDateBounds(p.ageMin, p.ageMax, new Date()),
    ids,
  });
  const { resources, total } = await searchByOffset<Patient>(fhirClient, 'Patient', filter, {
    sort: PATIENT_SORT,
    // Upper bound for the page; searchByOffset drops positions past the total.
    offsets: pageOffsets(Number.MAX_SAFE_INTEGER, p.page),
    signal,
    ...FAST,
  });
  return { resources, included: [], total };
}

export function usePatientsList(p: ListParams) {
  const qc = useQueryClient();
  const key = patientKeys.list(p);
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchList(qc, p, signal),
    placeholderData: keepPreviousData,
    // Default list: show the copy saved in the browser at once; updatedAt 0 makes it stale, so it
    // is refreshed in the background right away (listStorage.ts, D23).
    initialData: () => (isDefaultListKey(key) ? loadStoredList()?.list : undefined),
    initialDataUpdatedAt: 0,
  });
}
