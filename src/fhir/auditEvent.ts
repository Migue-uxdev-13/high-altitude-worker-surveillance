import type { AuditEvent } from 'fhir/r4';
import { AUDIT_ACTION_SYSTEM, DCM_PATIENT_RECORD } from './profiles';
import { projectTag } from './tags';

export type AuditAction = 'archive' | 'restore' | 'delete';

/**
 * AuditEvent for a patient lifecycle action (data-model §AuditEvent).
 * Never contains the patient's name, RUT or clinical data.
 */
export function buildAuditEvent(o: {
  action: AuditAction;
  patientId: string;
  reason?: string;
  now: Date;
}): AuditEvent {
  const reason = o.reason?.trim();
  return {
    resourceType: 'AuditEvent',
    meta: { tag: [projectTag('app')] },
    type: { ...DCM_PATIENT_RECORD },
    subtype: [{ system: AUDIT_ACTION_SYSTEM, code: o.action }],
    action: o.action === 'delete' ? 'D' : 'U',
    recorded: o.now.toISOString(),
    outcome: '0',
    agent: [{ requestor: true, who: { display: 'HAWS app user' } }],
    source: { observer: { display: 'HAWS web app' } },
    entity: [
      {
        what: { reference: `Patient/${o.patientId}` },
        ...(reason ? { detail: [{ type: 'reason', valueString: reason }] } : {}),
      },
    ],
  };
}
