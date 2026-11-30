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

export function buildRestoreTransaction(o: { patient: PatientWithId; etag?: string; now: Date }): Bundle {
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
};

export function planDeletion(patient: PatientWithId, revinclude: Bundle): DeletionPlan {
  if (!isArchived(patient)) throw new Error('Only archived patients can be deleted');
  const includes = (revinclude.entry ?? []).filter((e) => e.search?.mode === 'include');
  const dependents: { type: string; id: string }[] = [];
  for (const e of includes) {
    const r = e.resource;
    if (!r?.id) continue;
    if (r.resourceType === 'AuditEvent') continue;
    if (r.resourceType === 'Patient' && r.id === patient.id) continue;
    dependents.push({ type: r.resourceType, id: r.id });
  }
  const hasNext = (revinclude.link ?? []).some((l) => l.relation === 'next');
  return {
    patientId: patient.id,
    dependents,
    tooMany: hasNext || includes.length >= MAX_DEPENDENTS,
  };
}

export function buildDeleteTransaction(o: { plan: DeletionPlan; reason: DeleteReason; now: Date }): Bundle {
  if (o.plan.tooMany) throw new Error('Too many linked records to delete safely');
  const reason = deleteReasonText(o.reason);
  return transaction([
    ...o.plan.dependents.map(
      (d): BundleEntry => ({ request: { method: 'DELETE', url: `${d.type}/${d.id}` } }),
    ),
    { request: { method: 'DELETE', url: `Patient/${o.plan.patientId}` } },
    {
      resource: buildAuditEvent({ action: 'delete', patientId: o.plan.patientId, reason, now: o.now }),
      request: { method: 'POST', url: 'AuditEvent' },
    },
  ]);
}
