import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import fixture from './__fixtures__/synthea-patient.json';
import { buildAuditEvent } from './auditEvent';
import { AUDIT_ACTION_SYSTEM, DCM_PATIENT_RECORD } from './profiles';
import { PROJECT_TAG_SYSTEM } from './tags';

const now = new Date('2026-03-01T12:00:00.000Z');
const synthea = fixture as unknown as Patient;

describe('buildAuditEvent', () => {
  it('builds an archive event with a reason', () => {
    expect(buildAuditEvent({ action: 'archive', patientId: 'p1', reason: ' moved ', now })).toEqual({
      resourceType: 'AuditEvent',
      meta: { tag: [{ system: PROJECT_TAG_SYSTEM, code: 'app' }] },
      type: DCM_PATIENT_RECORD,
      subtype: [{ system: AUDIT_ACTION_SYSTEM, code: 'archive' }],
      action: 'U',
      recorded: '2026-03-01T12:00:00.000Z',
      outcome: '0',
      agent: [{ requestor: true, who: { display: 'HAWS app user' } }],
      source: { observer: { display: 'HAWS web app' } },
      entity: [{ what: { reference: 'Patient/p1' }, detail: [{ type: 'reason', valueString: 'moved' }] }],
    });
  });
  it('omits detail when there is no reason', () => {
    for (const reason of [undefined, '', '   ']) {
      const e = buildAuditEvent({ action: 'restore', patientId: 'p1', reason, now });
      expect(e.entity?.[0]).toEqual({ what: { reference: 'Patient/p1' } });
      expect(e.subtype?.[0]?.code).toBe('restore');
      expect(e.action).toBe('U');
    }
  });
  it('uses action D for delete', () => {
    expect(buildAuditEvent({ action: 'delete', patientId: 'p1', now }).action).toBe('D');
  });
  it('has no display on entity.what', () => {
    const e = buildAuditEvent({ action: 'archive', patientId: 'p1', now });
    expect(e.entity?.[0]?.what).not.toHaveProperty('display');
  });
  it('contains neither the patient name nor any RUT', () => {
    const json = JSON.stringify(buildAuditEvent({ action: 'archive', patientId: synthea.id as string, reason: 'duplicate-record', now }));
    expect(json).not.toContain('Tremblay');
    expect(json).not.toContain('Paul');
    expect(json).not.toContain('Francisco');
    expect(json).not.toMatch(/\d{7,8}-[\dK]/);
    expect(json).not.toContain('regcivil');
  });
});
