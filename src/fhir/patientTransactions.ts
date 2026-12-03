import type { Bundle, BundleEntry, Extension, Patient } from 'fhir/r4';
import { isArchived } from '../domain/patient';
import { buildAuditEvent } from './auditEvent';
import { PATIENT_ARCHIVE_DATE, PATIENT_ARCHIVE_EXT, PATIENT_ARCHIVE_REASON } from './profiles';

type PatientWithId = Patient & { id: string };

/** Maximum number of `include` entries handled safely (HAPI per-page include limit). */
export const MAX_DEPENDENTS = 1000;

function withoutArchiveExtension(p: Patient): Extension[] {
  return (p.extension ?? []).filter((e) => e.url !== PATIENT_ARCHIVE_EXT);
}

function setExtensions(p: Patient, ext: Extension[]): void {
  if (ext.length) p.extension = ext;
  else delete p.extension;
}

function transaction(entry: BundleEntry[]): Bundle {
  return { resourceType: 'Bundle', type: 'transaction', entry };
}

function putPatient(patient: Patient & { id: string }, etag?: string): BundleEntry {
  return {
    resource: patient,
    request: {
      method: 'PUT',
      url: `Patient/${patient.id}`,
      ...(etag ? { ifMatch: etag } : {}),
    },
  };
}

export function buildArchiveTransaction(o: {
  patient: PatientWithId;
  etag?: string;
  reason?: string;
  now: Date;
}): Bundle {
  const p = structuredClone(o.patient);
  const reason = o.reason?.trim();
  const archiveExt: Extension = {
    url: PATIENT_ARCHIVE_EXT,
    extension: [
      { url: PATIENT_ARCHIVE_DATE, valueDateTime: o.now.toISOString() },
      ...(reason ? [{ url: PATIENT_ARCHIVE_REASON, valueString: reason }] : []),
    ],
  };
  p.active = false;
  setExtensions(p, [...withoutArchiveExtension(p), archiveExt]);
  return transaction([
    putPatient(p, o.etag),
    {
      resource: buildAuditEvent({ action: 'archive', patientId: p.id, reason, now: o.now }),
      request: { method: 'POST', url: 'AuditEvent' },
    },
  ]);
}

export function buildRestoreTransaction(o: {
  patient: PatientWithId;
  etag?: string;
  now: Date;
}): Bundle {
  const p = structuredClone(o.patient);
  p.active = true;
  setExtensions(p, withoutArchiveExtension(p));
  return transaction([
    putPatient(p, o.etag),
    {
      resource: buildAuditEvent({ action: 'restore', patientId: p.id, now: o.now }),
      request: { method: 'POST', url: 'AuditEvent' },
    },
  ]);
}

export type DeleteReason = {
  code: 'duplicate-record' | 'created-in-error' | 'data-subject-request' | 'other';
  detail?: string;
};

export function deleteReasonText(r: DeleteReason): string {
  if (r.code !== 'other') return r.code;
  const detail = r.detail?.trim();
  if (!detail) throw new Error('A detail is required when the delete reason is "other"');
  return `other: ${detail}`;
}

export type DeletionPlan = {
  patientId: string;
  dependents: { type: string; id: string }[];
  tooMany: boolean;
  /**
   * Records that point to other records of the patient (Observation.derivedFrom / hasMember,
   * DiagnosticReport.result), deleted in earlier transactions, one per phase. HAPI fails with
   * HAPI-0389 (OptimisticLockException on HFJ_RES_LINK) when one transaction deletes both ends of
   * such a link. Absent when there are none.
   */
  phases?: { type: string; id: string }[][];
};

export type Dependent = { type: string; id: string; refs?: string[] };

const keyOf = (d: { type: string; id: string }) => `${d.type}/${d.id}`;

/** "Observation/123" from a relative or absolute reference. */
function relative(ref: string | undefined): string | undefined {
  const parts = ref?.split('/').filter(Boolean) ?? [];
  return parts.length >= 2 ? parts.slice(-2).join('/') : undefined;
}

/** References from a record to other records that matter for deletion order. */
export function linkRefs(r: {
  derivedFrom?: { reference?: string }[];
  hasMember?: { reference?: string }[];
  result?: { reference?: string }[];
}): string[] {
  return [...(r.derivedFrom ?? []), ...(r.hasMember ?? []), ...(r.result ?? [])]
    .map((x) => relative(x.reference))
    .filter((x): x is string => !!x);
}

/**
 * Deletion order: each phase holds the records that point to others still pending and that no
 * pending record points to; the rest go in the final transaction with the patient. A cycle (not
 * produced by this app) stops the phases and leaves its records for the final transaction.
 */
export function deletionPhases(deps: Dependent[]): { type: string; id: string }[][] {
  let remaining = deps;
  const phases: { type: string; id: string }[][] = [];
  for (;;) {
    const keys = new Set(remaining.map(keyOf));
    const linking = remaining.filter((d) => d.refs?.some((r) => r !== keyOf(d) && keys.has(r)));
    if (!linking.length) break;
    const targets = new Set(linking.flatMap((d) => d.refs ?? []).filter((r) => keys.has(r)));
    const phase = linking.filter((d) => !targets.has(keyOf(d)));
    if (!phase.length) break;
    phases.push(phase.map(({ type, id }) => ({ type, id })));
    const done = new Set(phase.map(keyOf));
    remaining = remaining.filter((d) => !done.has(keyOf(d)));
  }
  return phases;
}

export function planDeletion(patient: PatientWithId, revinclude: Bundle): DeletionPlan {
  if (!isArchived(patient)) throw new Error('Only archived patients can be deleted');
  const includes = (revinclude.entry ?? []).filter((e) => e.search?.mode === 'include');
  const dependents: { type: string; id: string }[] = [];
  const linked: Dependent[] = [];
  for (const e of includes) {
    const r = e.resource;
    if (!r?.id) continue;
    if (r.resourceType === 'AuditEvent') continue;
    if (r.resourceType === 'Patient' && r.id === patient.id) continue;
    dependents.push({ type: r.resourceType, id: r.id });
    linked.push({
      type: r.resourceType,
      id: r.id,
      refs: linkRefs(r as Parameters<typeof linkRefs>[0]),
    });
  }
  const hasNext = (revinclude.link ?? []).some((l) => l.relation === 'next');
  const phases = deletionPhases(linked);
  return {
    patientId: patient.id,
    dependents,
    tooMany: hasNext || includes.length >= MAX_DEPENDENTS,
    ...(phases.length ? { phases } : {}),
  };
}

/** Earlier transactions of a deletion: one per phase, only DELETEs (run before the final one). */
export function buildDeletePhaseTransactions(plan: DeletionPlan): Bundle[] {
  if (plan.tooMany) throw new Error('Too many linked records to delete safely');
  return (plan.phases ?? []).map((phase) =>
    transaction(phase.map((d) => ({ request: { method: 'DELETE', url: keyOf(d) } }))),
  );
}

/** Final transaction: the records left after the phases, the patient and the AuditEvent. */
export function buildDeleteTransaction(o: {
  plan: DeletionPlan;
  reason: DeleteReason;
  now: Date;
}): Bundle {
  if (o.plan.tooMany) throw new Error('Too many linked records to delete safely');
  const reason = deleteReasonText(o.reason);
  const earlier = new Set((o.plan.phases ?? []).flat().map(keyOf));
  return transaction([
    ...o.plan.dependents
      .filter((d) => !earlier.has(keyOf(d)))
      .map((d): BundleEntry => ({ request: { method: 'DELETE', url: `${d.type}/${d.id}` } })),
    { request: { method: 'DELETE', url: `Patient/${o.plan.patientId}` } },
    {
      resource: buildAuditEvent({
        action: 'delete',
        patientId: o.plan.patientId,
        reason,
        now: o.now,
      }),
      request: { method: 'POST', url: 'AuditEvent' },
    },
  ]);
}
