import { useQuery } from '@tanstack/react-query';
import type { Location, Observation, Organization } from 'fhir/r4';
import { fhirClient } from '@/fhir/client';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import {
  ASSIGNMENT_SORT,
  assignmentHistoryFilter,
  currentAssignmentParams,
  enrolledAtWorksiteFilter,
  enrolledCountParams,
  homeSummaryParams,
  localToday,
  OCCUPATIONAL_MAX,
  organizationsFilter,
  worksitesFilter,
  WORKSITES_SORT,
} from '@/fhir/occupationalSearch';
import { searchByOffset } from '@/fhir/offsetSearch';

/**
 * Data layer of the occupational exposure (spec 006 contracts/fhir-interactions.md, research R5).
 * Queries return raw resources; views are derived in src/domain/occupational.ts. Reads are hedged
 * after 2 s; lists use searchByOffset (D23); no _include (10.6 s).
 */

export const occupationalKeys = {
  current: (patientId: string) => ['surveillance', patientId] as const,
  history: (patientId: string) => ['surveillance', patientId, 'history'] as const,
  organizations: () => ['organizations'] as const,
  worksites: () => ['worksites'] as const,
  worksite: (id: string) => ['worksite', id] as const,
  worksiteCount: (id: string) => ['worksite', id, 'enrolled-count'] as const,
  worksiteEnrolled: (id: string) => ['worksite', id, 'enrolled'] as const,
  homeSummary: () => ['home', 'worksites-summary'] as const,
};

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };
const STATIC = 10 * 60 * 1000; // seed data changes rarely

/** Up to two open assignments (current + detection of "Open period", DS65). */
export function useCurrentAssignments(patientId: string) {
  return useQuery({
    queryKey: occupationalKeys.current(patientId),
    queryFn: async ({ signal }) =>
      (
        await fhirClient.search<Observation>(
          'Observation',
          currentAssignmentParams(patientId, localToday()),
          { signal, ...FAST },
        )
      ).resources,
    enabled: !!patientId,
  });
}

export function useAssignmentHistory(patientId: string) {
  return useQuery({
    queryKey: occupationalKeys.history(patientId),
    queryFn: async ({ signal }) =>
      (
        await searchByOffset<Observation>(
          fhirClient,
          'Observation',
          assignmentHistoryFilter(patientId),
          {
            sort: ASSIGNMENT_SORT,
            max: OCCUPATIONAL_MAX,
            signal,
            ...FAST,
          },
        )
      ).resources,
  });
}

export function useOrganizations() {
  return useQuery({
    queryKey: occupationalKeys.organizations(),
    queryFn: async ({ signal }) =>
      (
        await searchByOffset<Organization>(fhirClient, 'Organization', organizationsFilter(), {
          sort: 'name',
          max: OCCUPATIONAL_MAX,
          signal,
          ...FAST,
        })
      ).resources,
    staleTime: STATIC,
  });
}

export function useWorksites() {
  return useQuery({
    queryKey: occupationalKeys.worksites(),
    queryFn: async ({ signal }) =>
      (
        await searchByOffset<Location>(fhirClient, 'Location', worksitesFilter(), {
          sort: WORKSITES_SORT,
          max: OCCUPATIONAL_MAX,
          signal,
          ...FAST,
        })
      ).resources,
    staleTime: STATIC,
  });
}

export function useWorksite(id: string | undefined) {
  return useQuery({
    queryKey: occupationalKeys.worksite(id ?? ''),
    queryFn: async ({ signal }) =>
      (await fhirClient.read<Location>('Location', id as string, { signal, ...FAST })).resource,
    enabled: !!id,
    staleTime: STATIC,
  });
}

/** Current assignments at a worksite (count only). */
export function useEnrolledCount(locationId: string) {
  return useQuery({
    queryKey: occupationalKeys.worksiteCount(locationId),
    queryFn: async ({ signal }) =>
      (
        await fhirClient.search<Observation>(
          'Observation',
          enrolledCountParams(locationId, localToday()),
          { signal, ...FAST },
        )
      ).total ?? 0,
  });
}

export function useWorksiteEnrolled(locationId: string) {
  return useQuery({
    queryKey: occupationalKeys.worksiteEnrolled(locationId),
    queryFn: async ({ signal }) =>
      (
        await searchByOffset<Observation>(
          fhirClient,
          'Observation',
          enrolledAtWorksiteFilter(locationId, localToday()),
          {
            sort: ASSIGNMENT_SORT,
            max: OCCUPATIONAL_MAX,
            signal,
            ...FAST,
          },
        )
      ).resources,
  });
}

/** Home card (DS57): number of worksites and of current enrollments. */
export function useHomeWorksitesSummary() {
  return useQuery({
    queryKey: occupationalKeys.homeSummary(),
    queryFn: async ({ signal }) => {
      const p = homeSummaryParams(localToday());
      const [w, e] = await Promise.all([
        fhirClient.search<Location>('Location', p.worksites, { signal, ...FAST }),
        fhirClient.search<Observation>('Observation', p.enrolled, { signal, ...FAST }),
      ]);
      return { worksites: w.total ?? 0, enrolled: e.total ?? 0 };
    },
  });
}
