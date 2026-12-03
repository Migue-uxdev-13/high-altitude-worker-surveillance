import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { Location, Observation, Organization, Patient } from 'fhir/r4';
import { displayName } from '@/domain/patient';
import { patientKeys, upsertPatientInLists, type PatientRecord } from '@/features/patients/api';
import {
  buildChangeTransaction,
  buildEndTransaction,
  buildEnrollTransaction,
  readAssignmentResponse,
  type AssignmentInput,
} from '@/fhir/assignmentTransactions';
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
  patientByRutParams,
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
  return useQuery({ ...currentAssignmentsQuery(patientId), enabled: !!patientId });
}

export function useAssignmentHistory(patientId: string, enabled = true) {
  return useQuery({
    queryKey: occupationalKeys.history(patientId),
    enabled,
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

export function organizationsQuery() {
  return {
    queryKey: occupationalKeys.organizations(),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      (
        await searchByOffset<Organization>(fhirClient, 'Organization', organizationsFilter(), {
          sort: 'name',
          max: OCCUPATIONAL_MAX,
          signal,
          ...FAST,
        })
      ).resources,
    staleTime: STATIC,
  };
}

export function useOrganizations() {
  return useQuery(organizationsQuery());
}

export function worksitesQuery() {
  return {
    queryKey: occupationalKeys.worksites(),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      (
        await searchByOffset<Location>(fhirClient, 'Location', worksitesFilter(), {
          sort: WORKSITES_SORT,
          max: OCCUPATIONAL_MAX,
          signal,
          ...FAST,
        })
      ).resources,
    staleTime: STATIC,
  };
}

export function useWorksites() {
  return useQuery(worksitesQuery());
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

// ---- shared query options (the list column uses them with useQueries) ----

export function currentAssignmentsQuery(patientId: string) {
  return {
    queryKey: occupationalKeys.current(patientId),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      (
        await fhirClient.search<Observation>(
          'Observation',
          currentAssignmentParams(patientId, localToday()),
          { signal, ...FAST },
        )
      ).resources,
  };
}

/** Companies and worksites needed to describe assignments (both cached for 10 min). */
export function useAssignmentContext() {
  const organizations = useOrganizations();
  const worksites = useWorksites();
  return {
    ctx: { organizations: organizations.data ?? [], locations: worksites.data ?? [] },
    ready: !!organizations.data && !!worksites.data,
    isError: organizations.isError || worksites.isError,
    refetch: () => {
      void organizations.refetch();
      void worksites.refetch();
    },
  };
}

// ---- writes (spec 006 research R3, R6) ----

export class RutTakenError extends Error {
  constructor(
    readonly patientId: string,
    readonly patientName: string,
  ) {
    super(`This RUT belongs to another patient: ${patientName}.`);
    this.name = 'RutTakenError';
  }
}

type Saved = Observation & { id: string };

function setCount(qc: QueryClient, worksiteId: string | undefined, delta: number) {
  if (!worksiteId) return;
  qc.setQueryData<number>(occupationalKeys.worksiteCount(worksiteId), (n) =>
    n === undefined ? n : Math.max(0, n + delta),
  );
  void qc.invalidateQueries({
    queryKey: occupationalKeys.worksiteEnrolled(worksiteId),
    refetchType: 'none',
  });
}

function setHomeEnrolled(qc: QueryClient, delta: number) {
  qc.setQueryData<{ worksites: number; enrolled: number }>(occupationalKeys.homeSummary(), (s) =>
    s ? { ...s, enrolled: Math.max(0, s.enrolled + delta) } : s,
  );
}

const worksiteOf = (o: Observation | undefined) =>
  o?.focus?.[0]?.reference?.startsWith('Location/')
    ? o.focus[0].reference.slice('Location/'.length)
    : undefined;

function upsertHistory(qc: QueryClient, patientId: string, saved: Saved[]) {
  qc.setQueryData<Observation[]>(occupationalKeys.history(patientId), (list) => {
    if (!list) return list;
    const ids = new Set(saved.map((s) => s.id));
    return [
      ...saved.filter((s) => !list.some((l) => l.id === s.id)),
      ...list.map((l) =>
        ids.has(l.id as string) ? (saved.find((s) => s.id === l.id) as Saved) : l,
      ),
    ];
  });
}

export function useEnroll(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (o: {
      record: PatientRecord;
      newRut?: string;
      assignment: AssignmentInput;
    }) => {
      if (o.newRut) {
        const found = await fhirClient.search<Patient>(
          'Patient',
          patientByRutParams(o.newRut),
          FAST,
        );
        const other = found.resources.find((p) => p.id !== patientId);
        if (other) throw new RutTakenError(other.id as string, displayName(other));
      }
      const bundle = buildEnrollTransaction({
        patient: o.record.resource,
        patientEtag: o.record.etag,
        newRut: o.newRut,
        assignment: o.assignment,
      });
      return readAssignmentResponse(
        await fhirClient.transaction(bundle, { prefer: 'representation' }),
      );
    },
    onSuccess: ({ patient, observations }) => {
      const saved = observations[0];
      if (saved) {
        qc.setQueryData(occupationalKeys.current(patientId), [saved]);
        upsertHistory(qc, patientId, [saved]);
        setCount(qc, worksiteOf(saved), +1);
        setHomeEnrolled(qc, +1);
      }
      if (patient) {
        const record: PatientRecord = {
          resource: patient,
          etag: patient.meta?.versionId ? `W/"${patient.meta.versionId}"` : undefined,
        };
        qc.setQueryData(patientKeys.detail(patientId), record);
        upsertPatientInLists(qc, patient);
      }
    },
  });
}

export function useChangeWorksite(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (o: { current: Saved; assignment: AssignmentInput }) =>
      readAssignmentResponse(
        await fhirClient.transaction(
          buildChangeTransaction({ patientId, current: o.current, assignment: o.assignment }),
          { prefer: 'representation' },
        ),
      ),
    onSuccess: ({ observations }, { current }) => {
      const next = observations.find((x) => x.id !== current.id);
      if (next) qc.setQueryData(occupationalKeys.current(patientId), [next]);
      upsertHistory(qc, patientId, observations);
      setCount(qc, worksiteOf(current), -1);
      setCount(qc, worksiteOf(next), +1);
    },
  });
}

export function useEndExposure(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (o: { current: Saved; date: string }) =>
      readAssignmentResponse(
        await fhirClient.transaction(buildEndTransaction(o), { prefer: 'representation' }),
      ),
    onSuccess: ({ observations }, { current }) => {
      qc.setQueryData(occupationalKeys.current(patientId), []);
      upsertHistory(qc, patientId, observations);
      setCount(qc, worksiteOf(current), -1);
      setHomeEnrolled(qc, -1);
    },
  });
}
