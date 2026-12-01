import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { Bundle, Patient } from 'fhir/r4';
import { isArchived } from '@/domain/patient';
import type { PatientFormValues } from '@/domain/patientForm';
import { fhirClient, type SearchPage } from '@/fhir/client';
import { FhirError } from '@/fhir/errors';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { isDefaultListKey, loadStoredList } from './listStorage';
import { chartKeys } from '@/features/chart/api';
import { forgetRecentPatient } from '@/features/home/recentPatients';
import { evaluationKeys } from '@/features/evaluations/api';
import { searchByOffset } from '@/fhir/offsetSearch';
import { ACTIVE_COUNT_PARAMS, buildPatientFilterParams, PATIENT_SORT, pageOffsets } from '@/fhir/patientSearch';
import {
  buildArchiveTransaction,
  buildDeleteTransaction,
  buildRestoreTransaction,
  MAX_DEPENDENTS,
  planDeletion,
  type DeleteReason,
} from '@/fhir/patientTransactions';
import { findPatientDependents, type DependentsProgress } from '@/fhir/patientDependents';
import { applyPatientForm, newPatientFromForm } from '@/fhir/patientWrite';
import { RUN_SYSTEM } from '@/fhir/profiles';
import { normalizeRut } from '@/domain/rut';

/** Data layer for patient management (research 002 R6, R10; contracts/fhir-interactions.md). */

export type PatientRecord = { resource: Patient & { id: string }; etag?: string };
/** `page` is 0-based; rows are fetched by offset, not through server paging links (PLAN D23). */
export type ListParams = { term: string; showArchived: boolean; page: number };

export const patientKeys = {
  all: ['patients'] as const,
  lists: () => ['patients', 'list'] as const,
  list: (p: ListParams) => ['patients', 'list', p] as const,
  activeCount: () => ['patients', 'active-count'] as const,
  detail: (id: string) => ['patient', id] as const,
};

// Patient reads answer in ~0.14 s unless the server stalls them: duplicate after 2 s (hedge.ts).
const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };

/**
 * One page of the list: the count, then one single-row search per position, in parallel. The
 * server charges ~1 s per returned resource, so 20 one-row searches (~0.2 s each, concurrent) beat
 * one 20-row search (~15 s). Rows that vanished between the count and the fetch are skipped.
 */
async function fetchList(p: ListParams, signal: AbortSignal): Promise<SearchPage<Patient>> {
  const filter = buildPatientFilterParams({ term: p.term, showArchived: p.showArchived });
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
  const key = patientKeys.list(p);
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchList(p, signal),
    placeholderData: keepPreviousData,
    // Default list: show the copy saved in the browser at once; updatedAt 0 makes it stale, so it
    // is refreshed in the background right away (listStorage.ts, D23).
    initialData: () => (isDefaultListKey(key) ? loadStoredList()?.list : undefined),
    initialDataUpdatedAt: 0,
  });
}

export function useActivePatientCount() {
  return useQuery({
    queryKey: patientKeys.activeCount(),
    queryFn: async ({ signal }) => (await fhirClient.search<Patient>('Patient', ACTIVE_COUNT_PARAMS, { signal, ...FAST })).total,
    initialData: () => loadStoredList()?.activeCount,
    initialDataUpdatedAt: 0,
  });
}

async function readPatient(id: string, signal?: AbortSignal): Promise<PatientRecord> {
  const { resource, etag } = await fhirClient.read<Patient>('Patient', id, { signal, ...FAST });
  return { resource: resource as Patient & { id: string }, etag };
}

/** Reads a patient with its ETag, reusing the cache when fresh (needed before archive/restore from the list). */
export function fetchPatientRecord(qc: QueryClient, id: string): Promise<PatientRecord> {
  return qc.fetchQuery({ queryKey: patientKeys.detail(id), queryFn: ({ signal }) => readPatient(id, signal), staleTime: 0 });
}

export function usePatient(id: string | undefined) {
  return useQuery({
    queryKey: patientKeys.detail(id ?? ''),
    queryFn: ({ signal }) => readPatient(id as string, signal),
    enabled: !!id,
    retry: (count, error) => !(error instanceof FhirError && error.kind === 'not-found') && count < 1,
  });
}

// ---- cache helpers (research R10) ----

/** Replaces, inserts or removes a patient in every cached list page, without waiting for a refetch. */
export function upsertPatientInLists(qc: QueryClient, patient: Patient & { id: string }, opts: { isNew?: boolean } = {}) {
  for (const [key, page] of qc.getQueriesData<SearchPage<Patient>>({ queryKey: patientKeys.lists() })) {
    if (!page) continue;
    const params = key[2] as ListParams | undefined;
    const hideArchived = !params?.showArchived;
    const exists = page.resources.some((r) => r.id === patient.id);
    let resources = page.resources;
    if (exists) {
      resources =
        hideArchived && isArchived(patient)
          ? resources.filter((r) => r.id !== patient.id)
          : resources.map((r) => (r.id === patient.id ? patient : r));
    } else if (opts.isNew && params && !params.term && params.page === 0) {
      resources = [patient, ...resources];
    } else {
      continue;
    }
    qc.setQueryData(key, { ...page, resources });
  }
  void qc.invalidateQueries({ queryKey: patientKeys.all, refetchType: 'none' });
}

export function removePatientFromLists(qc: QueryClient, id: string) {
  for (const [key, page] of qc.getQueriesData<SearchPage<Patient>>({ queryKey: patientKeys.lists() })) {
    if (page) qc.setQueryData(key, { ...page, resources: page.resources.filter((r) => r.id !== id) });
  }
  void qc.invalidateQueries({ queryKey: patientKeys.all, refetchType: 'none' });
}

function storeRecord(qc: QueryClient, record: PatientRecord, opts: { isNew?: boolean } = {}) {
  qc.setQueryData(patientKeys.detail(record.resource.id), record);
  upsertPatientInLists(qc, record.resource, opts);
}

// ---- mutations ----

export type CreateResult = { created: true; record: PatientRecord } | { created: false; existingId?: string };

export function useCreatePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: PatientFormValues): Promise<CreateResult> => {
      const rut = values.rut ? normalizeRut(values.rut) : null;
      const res = await fhirClient.create(newPatientFromForm(values), {
        ifNoneExist: rut ? `identifier=${RUN_SYSTEM}|${rut}` : undefined,
      });
      const resource = res.resource as Patient & { id: string };
      if (!res.created) return { created: false, existingId: resource.id };
      return { created: true, record: { resource, etag: res.etag } };
    },
    onSuccess: (result) => {
      if (result.created) {
        storeRecord(qc, result.record, { isNew: true });
        void qc.invalidateQueries({ queryKey: patientKeys.activeCount() });
      }
    },
  });
}

export function useUpdatePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ record, values }: { record: PatientRecord; values: PatientFormValues }) => {
      const updated = applyPatientForm(record.resource, values) as Patient & { id: string };
      const res = await fhirClient.update(updated, { ifMatch: record.etag });
      return { resource: res.resource as Patient & { id: string }, etag: res.etag } satisfies PatientRecord;
    },
    onSuccess: (record) => storeRecord(qc, record),
  });
}

async function runAndReread(id: string, bundle: Bundle): Promise<PatientRecord> {
  await fhirClient.transaction(bundle);
  return readPatient(id);
}

export function useArchivePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ record, reason }: { record: PatientRecord; reason?: string }) =>
      runAndReread(
        record.resource.id,
        buildArchiveTransaction({ patient: record.resource, etag: record.etag, reason: reason || undefined, now: new Date() }),
      ),
    onSuccess: (record) => {
      storeRecord(qc, record);
      void qc.invalidateQueries({ queryKey: patientKeys.activeCount() });
    },
  });
}

export function useRestorePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ record }: { record: PatientRecord }) =>
      runAndReread(record.resource.id, buildRestoreTransaction({ patient: record.resource, etag: record.etag, now: new Date() })),
    onSuccess: (record) => {
      storeRecord(qc, record);
      void qc.invalidateQueries({ queryKey: patientKeys.activeCount() });
    },
  });
}

export class TooManyLinkedRecordsError extends Error {
  constructor() {
    super('Too many linked records to delete safely.');
    this.name = 'TooManyLinkedRecordsError';
  }
}

export function useDeletePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      record,
      reason,
      onPhase,
    }: {
      record: PatientRecord;
      reason: DeleteReason;
      onPhase?: (phase: 'finding' | 'deleting', progress?: DependentsProgress) => void;
    }) => {
      onPhase?.('finding', { typesDone: 0, typesTotal: 0, found: 0 });
      const bundle = await findPatientDependents(fhirClient, record.resource.id, {
        limit: MAX_DEPENDENTS,
        onProgress: (p) => onPhase?.('finding', p),
      });
      const plan = planDeletion(record.resource, bundle);
      if (plan.tooMany) throw new TooManyLinkedRecordsError();
      onPhase?.('deleting');
      await fhirClient.transaction(buildDeleteTransaction({ plan, reason, now: new Date() }));
      return { id: record.resource.id, deleted: plan.dependents.length };
    },
    onSuccess: ({ id }) => {
      qc.removeQueries({ queryKey: patientKeys.detail(id) });
      qc.removeQueries({ queryKey: chartKeys.all(id) });
      qc.removeQueries({ queryKey: evaluationKeys.list(id) });
      qc.removeQueries({ queryKey: ['surveillance', id] });
      removePatientFromLists(qc, id);
      forgetRecentPatient(id);
      void qc.invalidateQueries({ queryKey: patientKeys.activeCount() });
    },
  });
}
