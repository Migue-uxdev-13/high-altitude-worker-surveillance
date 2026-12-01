import type {
  AuditEvent,
  Bundle,
  BundleEntry,
  Condition,
  DiagnosticReport,
  Encounter,
  MedicationStatement,
  Observation,
  Resource,
} from 'fhir/r4';
import { AUDIT_ACTION_SYSTEM, DCM_PATIENT_RECORD, type EnteredInErrorReason } from './profiles';
import { projectTag } from './tags';

/**
 * "Mark as entered in error" (D21, spec 005 FR-023–FR-026b, research R5). The original resource is
 * updated with If-Match, keeping every other element (constitution II), together with an AuditEvent
 * in one transaction. MedicationRequest is never annulled here (FR-023).
 */

export type AnnullableResource = Observation | DiagnosticReport | MedicationStatement | Condition;
type WithId<T> = T & { id: string };

const VER_STATUS = 'http://terminology.hl7.org/CodeSystem/condition-ver-status';

export function isEnteredInError(r: AnnullableResource | Encounter): boolean {
  if (r.resourceType === 'Condition')
    return !!r.verificationStatus?.coding?.some((c) => c.code === 'entered-in-error');
  return r.status === 'entered-in-error';
}

/** A copy marked entered-in-error. Conditions also lose clinicalStatus (invariant con-5). */
export function markEnteredInError<T extends AnnullableResource | Encounter>(resource: T): T {
  const r = structuredClone(resource) as AnnullableResource | Encounter;
  switch (r.resourceType) {
    case 'Condition':
      r.verificationStatus = {
        coding: [{ system: VER_STATUS, code: 'entered-in-error', display: 'Entered in Error' }],
      };
      delete r.clinicalStatus;
      break;
    case 'Observation':
    case 'DiagnosticReport':
    case 'MedicationStatement':
    case 'Encounter':
      r.status = 'entered-in-error';
      break;
    default:
      throw new Error(`Cannot mark ${(r as Resource).resourceType} as entered in error`);
  }
  return r as T;
}

/** `W/"<versionId>"` for If-Match; undefined when the server did not send a version. */
export function versionEtag(r: Resource): string | undefined {
  return r.meta?.versionId ? `W/"${r.meta.versionId}"` : undefined;
}

export function buildEnteredInErrorAudit(o: {
  target: { type: string; id: string };
  patientId: string;
  reason: EnteredInErrorReason;
  records?: number;
  now: Date;
}): AuditEvent {
  return {
    resourceType: 'AuditEvent',
    meta: { tag: [projectTag('app')] },
    type: { ...DCM_PATIENT_RECORD },
    subtype: [{ system: AUDIT_ACTION_SYSTEM, code: 'entered-in-error' }],
    action: 'U',
    recorded: o.now.toISOString(),
    outcome: '0',
    agent: [{ requestor: true, who: { display: 'HAWS app user' } }],
    source: { observer: { display: 'HAWS web app' } },
    entity: [
      {
        what: { reference: `${o.target.type}/${o.target.id}` },
        detail: [
          { type: 'reason', valueString: o.reason },
          ...(o.records !== undefined ? [{ type: 'records', valueString: String(o.records) }] : []),
        ],
      },
      { what: { reference: `Patient/${o.patientId}` } },
    ],
  };
}

function put(resource: WithId<AnnullableResource | Encounter>): BundleEntry {
  const ifMatch = versionEtag(resource);
  if (!ifMatch)
    throw new Error(`${resource.resourceType}/${resource.id} has no version; reload it first`);
  return {
    resource: markEnteredInError(resource),
    request: { method: 'PUT', url: `${resource.resourceType}/${resource.id}`, ifMatch },
  };
}

const assertAnnullable = (r: Resource) => {
  if (
    !['Observation', 'DiagnosticReport', 'MedicationStatement', 'Condition'].includes(
      r.resourceType,
    )
  ) {
    throw new Error(`Cannot mark ${r.resourceType} as entered in error`);
  }
};

/** One record + its AuditEvent (FR-025, FR-026). */
export function buildAnnulTransaction(o: {
  resource: WithId<AnnullableResource>;
  reason: EnteredInErrorReason;
  patientId: string;
  now: Date;
}): Bundle {
  assertAnnullable(o.resource);
  return {
    resourceType: 'Bundle',
    type: 'transaction',
    entry: [
      put(o.resource),
      {
        resource: buildEnteredInErrorAudit({
          target: { type: o.resource.resourceType, id: o.resource.id },
          patientId: o.patientId,
          reason: o.reason,
          now: o.now,
        }),
        request: { method: 'POST', url: 'AuditEvent' },
      },
    ],
  };
}

/** The evaluation and every record still in force, all with If-Match, plus one AuditEvent (FR-026b). */
export function buildAnnulEvaluationTransaction(o: {
  encounter: WithId<Encounter>;
  items: WithId<Observation | DiagnosticReport>[];
  reason: EnteredInErrorReason;
  patientId: string;
  now: Date;
}): Bundle {
  const live = o.items.filter((r) => !isEnteredInError(r));
  live.forEach(assertAnnullable);
  return {
    resourceType: 'Bundle',
    type: 'transaction',
    entry: [
      put(o.encounter),
      ...live.map(put),
      {
        resource: buildEnteredInErrorAudit({
          target: { type: 'Encounter', id: o.encounter.id },
          patientId: o.patientId,
          reason: o.reason,
          records: live.length,
          now: o.now,
        }),
        request: { method: 'POST', url: 'AuditEvent' },
      },
    ],
  };
}
