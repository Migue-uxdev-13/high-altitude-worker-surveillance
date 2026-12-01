import type {
  AuditEvent,
  Condition,
  DiagnosticReport,
  Encounter,
  MedicationRequest,
  MedicationStatement,
  Observation,
} from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import {
  buildAnnulEvaluationTransaction,
  buildAnnulTransaction,
  buildEnteredInErrorAudit,
  isEnteredInError,
  markEnteredInError,
  versionEtag,
} from './enteredInError';
import { AUDIT_ACTION_SYSTEM } from './profiles';

const NOW = new Date('2026-12-01T13:00:00Z');
const meta = { versionId: '3' };

const synthea: Observation & { id: string } = {
  resourceType: 'Observation',
  id: 'o1',
  meta,
  status: 'final',
  identifier: [{ system: 'https://github.com/synthetichealth/synthea', value: 'x' }],
  extension: [{ url: 'http://example.org/ext', valueString: 'keep me' }],
  code: { coding: [{ system: 'http://loinc.org', code: '718-7' }] },
  subject: { reference: 'Patient/p1' },
  valueQuantity: { value: 17.2, unit: 'g/dL' },
};
const condition: Condition & { id: string } = {
  resourceType: 'Condition',
  id: 'c1',
  meta,
  clinicalStatus: { coding: [{ code: 'active' }] },
  verificationStatus: { coding: [{ code: 'confirmed' }] },
  code: { text: 'Sleep apnea' },
  subject: { reference: 'Patient/p1' },
  note: [{ text: 'keep' }],
};

describe('markEnteredInError', () => {
  it.each([
    ['Observation', synthea],
    [
      'DiagnosticReport',
      { resourceType: 'DiagnosticReport', id: 'd1', status: 'final', code: {} } as DiagnosticReport,
    ],
    [
      'MedicationStatement',
      {
        resourceType: 'MedicationStatement',
        id: 'm1',
        status: 'active',
        subject: {},
      } as MedicationStatement,
    ],
    [
      'Encounter',
      { resourceType: 'Encounter', id: 'e1', status: 'finished', class: {} } as Encounter,
    ],
  ] as const)('sets status on %s', (_, r) => {
    const marked = markEnteredInError(r);
    expect(isEnteredInError(marked)).toBe(true);
    expect(r.status).not.toBe('entered-in-error'); // original untouched
  });

  it('keeps every other element of a Synthea record', () => {
    const marked = markEnteredInError(synthea);
    expect({ ...marked, status: synthea.status }).toEqual(synthea);
  });

  it('marks a Condition and removes clinicalStatus (con-5), keeping the rest', () => {
    const marked = markEnteredInError(condition);
    expect(marked.verificationStatus?.coding?.[0]?.code).toBe('entered-in-error');
    expect(marked.clinicalStatus).toBeUndefined();
    expect(marked.note).toEqual([{ text: 'keep' }]);
    expect(isEnteredInError(marked)).toBe(true);
  });

  it('refuses a MedicationRequest', () => {
    const mr = {
      resourceType: 'MedicationRequest',
      id: 'r1',
      status: 'active',
      intent: 'order',
      subject: {},
    } as MedicationRequest;
    expect(() => markEnteredInError(mr as never)).toThrow();
    expect(() =>
      buildAnnulTransaction({
        resource: mr as never,
        reason: 'duplicate',
        patientId: 'p1',
        now: NOW,
      }),
    ).toThrow();
  });
});

describe('versionEtag', () => {
  it('builds a weak ETag from versionId', () => {
    expect(versionEtag(synthea)).toBe('W/"3"');
    expect(versionEtag({ resourceType: 'Observation' } as Observation)).toBeUndefined();
  });
});

describe('buildEnteredInErrorAudit', () => {
  it('has no name, values or free text', () => {
    const a = buildEnteredInErrorAudit({
      target: { type: 'Observation', id: 'o1' },
      patientId: 'p1',
      reason: 'wrong-value',
      now: NOW,
    });
    expect(a.subtype?.[0]).toEqual({ system: AUDIT_ACTION_SYSTEM, code: 'entered-in-error' });
    expect(a.action).toBe('U');
    expect(a.entity?.[0]).toEqual({
      what: { reference: 'Observation/o1' },
      detail: [{ type: 'reason', valueString: 'wrong-value' }],
    });
    expect(a.entity?.[1]).toEqual({ what: { reference: 'Patient/p1' } });
    expect(JSON.stringify(a)).not.toMatch(/17\.2|Sleep apnea/);
  });

  it('counts the records of an evaluation', () => {
    const a = buildEnteredInErrorAudit({
      target: { type: 'Encounter', id: 'e1' },
      patientId: 'p1',
      reason: 'wrong-patient',
      records: 14,
      now: NOW,
    });
    expect(a.entity?.[0]?.detail).toContainEqual({ type: 'records', valueString: '14' });
  });
});

describe('buildAnnulTransaction', () => {
  it('PUTs the original with If-Match and POSTs the audit, in one transaction', () => {
    const b = buildAnnulTransaction({
      resource: synthea,
      reason: 'wrong-value',
      patientId: 'p1',
      now: NOW,
    });
    expect(b.type).toBe('transaction');
    expect(b.entry?.[0]?.request).toEqual({
      method: 'PUT',
      url: 'Observation/o1',
      ifMatch: 'W/"3"',
    });
    expect((b.entry?.[0]?.resource as Observation).status).toBe('entered-in-error');
    expect(b.entry?.[1]?.request).toEqual({ method: 'POST', url: 'AuditEvent' });
    expect((b.entry?.[1]?.resource as AuditEvent).entity?.[0]?.what?.reference).toBe(
      'Observation/o1',
    );
  });

  it('needs a version to send If-Match', () => {
    const noVersion = { ...synthea, meta: undefined };
    expect(() =>
      buildAnnulTransaction({ resource: noVersion, reason: 'other', patientId: 'p1', now: NOW }),
    ).toThrow();
  });
});

describe('buildAnnulEvaluationTransaction', () => {
  it('annuls the Encounter and the records in force, skipping annulled ones, with one audit', () => {
    const enc = {
      resourceType: 'Encounter',
      id: 'e1',
      meta: { versionId: '1' },
      status: 'finished',
      class: {},
    } as Encounter & { id: string };
    const annulled = { ...synthea, id: 'o2', status: 'entered-in-error' } as Observation & {
      id: string;
    };
    const report = {
      resourceType: 'DiagnosticReport',
      id: 'd1',
      meta: { versionId: '2' },
      status: 'final',
      code: {},
    } as DiagnosticReport & { id: string };
    const b = buildAnnulEvaluationTransaction({
      encounter: enc,
      items: [synthea, annulled, report],
      reason: 'wrong-patient',
      patientId: 'p1',
      now: NOW,
    });
    expect(
      b.entry?.map((e) =>
        `${e.request?.method} ${e.request?.url} ${e.request?.ifMatch ?? ''}`.trim(),
      ),
    ).toEqual([
      'PUT Encounter/e1 W/"1"',
      'PUT Observation/o1 W/"3"',
      'PUT DiagnosticReport/d1 W/"2"',
      'POST AuditEvent',
    ]);
    const audit = b.entry?.at(-1)?.resource as AuditEvent;
    expect(audit.entity?.[0]?.detail).toContainEqual({ type: 'records', valueString: '2' });
  });
});
