import type { AuditEvent, Bundle, Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { archiveInfo, isArchived } from '../domain/patient';
import fixture from './__fixtures__/synthea-patient.json';
import {
  MAX_DEPENDENTS,
  buildArchiveTransaction,
  buildDeleteTransaction,
  buildRestoreTransaction,
  deleteReasonText,
  planDeletion,
} from './patientTransactions';
import { PATIENT_ARCHIVE_EXT } from './profiles';

const now = new Date('2026-03-01T12:00:00.000Z');
const synthea = fixture as unknown as Patient & { id: string };

function includeBundle(n: number, extra?: Partial<Bundle>): Bundle {
  return {
    resourceType: 'Bundle',
    type: 'searchset',
    entry: [
      { resource: synthea, search: { mode: 'match' } },
      ...Array.from({ length: n }, (_, i) => ({
        resource: { resourceType: 'Observation' as const, id: `o${i}`, status: 'final' as const, code: {} },
        search: { mode: 'include' as const },
      })),
    ],
    ...extra,
  };
}

describe('buildArchiveTransaction', () => {
  it('PUTs the archived patient with ifMatch, then POSTs the audit event', () => {
    const snapshot = structuredClone(synthea);
    const b = buildArchiveTransaction({ patient: synthea, etag: 'W/"3"', reason: ' moved ', now });
    expect(b.type).toBe('transaction');
    expect(b.entry).toHaveLength(2);
    expect(b.entry?.[0]?.request).toEqual({ method: 'PUT', url: `Patient/${synthea.id}`, ifMatch: 'W/"3"' });
    const p = b.entry?.[0]?.resource as Patient;
    expect(isArchived(p)).toBe(true);
    expect(archiveInfo(p)).toEqual({ date: '2026-03-01T12:00:00.000Z', reason: 'moved' });
    expect(p.extension).toHaveLength(8);
    expect(b.entry?.[1]?.request).toEqual({ method: 'POST', url: 'AuditEvent' });
    const a = b.entry?.[1]?.resource as AuditEvent;
    expect(a.subtype?.[0]?.code).toBe('archive');
    expect(a.entity?.[0]?.detail?.[0]?.valueString).toBe('moved');
    expect(synthea).toEqual(snapshot);
  });
  it('omits ifMatch without etag and reason without text; keeps the rest', () => {
    const b = buildArchiveTransaction({ patient: synthea, now });
    expect(b.entry?.[0]?.request).toEqual({ method: 'PUT', url: `Patient/${synthea.id}` });
    const p = b.entry?.[0]?.resource as Patient;
    expect(archiveInfo(p)).toEqual({ date: '2026-03-01T12:00:00.000Z' });
    expect({ ...p, active: undefined, extension: undefined }).toEqual({ ...synthea, active: undefined, extension: undefined });
    expect((b.entry?.[1]?.resource as AuditEvent).entity?.[0]).not.toHaveProperty('detail');
  });
  it('replaces an existing archive extension', () => {
    const first = buildArchiveTransaction({ patient: synthea, reason: 'a', now }).entry?.[0]?.resource as Patient & { id: string };
    const second = buildArchiveTransaction({ patient: first, reason: 'b', now }).entry?.[0]?.resource as Patient;
    expect(second.extension?.filter((e) => e.url === PATIENT_ARCHIVE_EXT)).toHaveLength(1);
    expect(archiveInfo(second)?.reason).toBe('b');
  });
});

describe('buildRestoreTransaction', () => {
  it('sets active true, removes the extension and posts a restore event', () => {
    const archived = buildArchiveTransaction({ patient: synthea, reason: 'x', now }).entry?.[0]?.resource as Patient & { id: string };
    const b = buildRestoreTransaction({ patient: archived, etag: 'W/"4"', now });
    expect(b.entry?.[0]?.request).toEqual({ method: 'PUT', url: `Patient/${synthea.id}`, ifMatch: 'W/"4"' });
    const p = b.entry?.[0]?.resource as Patient;
    expect(p.active).toBe(true);
    expect(archiveInfo(p)).toBeUndefined();
    expect(p.extension).toEqual(synthea.extension);
    expect((b.entry?.[1]?.resource as AuditEvent).subtype?.[0]?.code).toBe('restore');
    expect(b.entry?.[1]?.request?.method).toBe('POST');
  });
  it('drops an empty extension array', () => {
    const p: Patient & { id: string } = {
      resourceType: 'Patient',
      id: 'x',
      active: false,
      extension: [{ url: PATIENT_ARCHIVE_EXT, extension: [] }],
    };
    expect(buildRestoreTransaction({ patient: p, now }).entry?.[0]?.resource).toEqual({
      resourceType: 'Patient',
      id: 'x',
      active: true,
    });
  });
});

describe('deleteReasonText', () => {
  it('returns the code, or "other: detail"', () => {
    expect(deleteReasonText({ code: 'duplicate-record' })).toBe('duplicate-record');
    expect(deleteReasonText({ code: 'other', detail: ' why ' })).toBe('other: why');
  });
  it('throws for other without detail', () => {
    expect(() => deleteReasonText({ code: 'other' })).toThrow();
    expect(() => deleteReasonText({ code: 'other', detail: '  ' })).toThrow();
  });
});

describe('planDeletion', () => {
  const archived = { ...synthea, active: false };

  it('requires an archived patient', () => {
    expect(() => planDeletion(synthea, includeBundle(1))).toThrow();
    expect(() => planDeletion({ ...synthea, active: true }, includeBundle(1))).toThrow();
  });
  it('lists include entries, excluding AuditEvent, the patient and matches', () => {
    const bundle = includeBundle(2);
    bundle.entry?.push(
      { resource: { resourceType: 'AuditEvent', id: 'a1' } as AuditEvent, search: { mode: 'include' } },
      { resource: synthea, search: { mode: 'include' } },
    );
    const plan = planDeletion(archived, bundle);
    expect(plan).toEqual({
      patientId: synthea.id,
      dependents: [
        { type: 'Observation', id: 'o0' },
        { type: 'Observation', id: 'o1' },
      ],
      tooMany: false,
    });
  });
  it('flags tooMany with a next link', () => {
    const plan = planDeletion(archived, includeBundle(1, { link: [{ relation: 'next', url: 'x' }] }));
    expect(plan.tooMany).toBe(true);
  });
  it('flags tooMany at 1000 includes but not 999', () => {
    expect(MAX_DEPENDENTS).toBe(1000);
    expect(planDeletion(archived, includeBundle(999)).tooMany).toBe(false);
    expect(planDeletion(archived, includeBundle(1000)).tooMany).toBe(true);
  });
  it('handles a bundle without entries', () => {
    expect(planDeletion(archived, { resourceType: 'Bundle', type: 'searchset' })).toEqual({
      patientId: synthea.id,
      dependents: [],
      tooMany: false,
    });
  });
});

describe('buildDeleteTransaction', () => {
  it('deletes dependents, then the patient, then posts the audit event', () => {
    const plan = planDeletion({ ...synthea, active: false }, includeBundle(2));
    const b = buildDeleteTransaction({ plan, reason: { code: 'other', detail: 'test' }, now });
    expect(b.type).toBe('transaction');
    expect(b.entry?.map((e) => `${e.request?.method} ${e.request?.url}`)).toEqual([
      'DELETE Observation/o0',
      'DELETE Observation/o1',
      `DELETE Patient/${synthea.id}`,
      'POST AuditEvent',
    ]);
    const a = b.entry?.[3]?.resource as AuditEvent;
    expect(a.subtype?.[0]?.code).toBe('delete');
    expect(a.action).toBe('D');
    expect(a.entity?.[0]?.detail?.[0]?.valueString).toBe('other: test');
  });
  it('works without dependents', () => {
    const b = buildDeleteTransaction({
      plan: { patientId: 'p', dependents: [], tooMany: false },
      reason: { code: 'created-in-error' },
      now,
    });
    expect(b.entry).toHaveLength(2);
  });
  it('throws when tooMany or when reason is invalid', () => {
    expect(() =>
      buildDeleteTransaction({ plan: { patientId: 'p', dependents: [], tooMany: true }, reason: { code: 'created-in-error' }, now }),
    ).toThrow();
    expect(() =>
      buildDeleteTransaction({ plan: { patientId: 'p', dependents: [], tooMany: false }, reason: { code: 'other' }, now }),
    ).toThrow();
  });
});
