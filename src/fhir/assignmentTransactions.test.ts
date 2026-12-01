import type { Location, Observation, Organization, Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { currentAssignment, historyViews } from '@/domain/occupational';
import {
  buildAssignment,
  buildChangeTransaction,
  buildEndTransaction,
  buildEnrollTransaction,
  closeAssignment,
  readAssignmentResponse,
  withRut,
  type AssignmentInput,
} from './assignmentTransactions';
import { ODH_EMPLOYER_EXT, RUN_SYSTEM, WORKSITE_EXT } from './profiles';
import { PROJECT_TAG_SYSTEM } from './tags';

const cerro: Location & { id: string } = {
  resourceType: 'Location',
  id: 'l1',
  name: 'Cerro Alto',
  position: { latitude: -21, longitude: -68, altitude: 4200 },
  managingOrganization: { reference: 'Organization/o1' },
};
const pampa: Location & { id: string } = {
  ...cerro,
  id: 'l2',
  name: 'Pampa Norte',
  position: { latitude: -21, longitude: -69, altitude: 3100 },
};
const andinos: Organization & { id: string } = {
  resourceType: 'Organization',
  id: 'o2',
  name: 'Servicios Andinos',
};
const input = (patch: Partial<AssignmentInput> = {}): AssignmentInput => ({
  worksite: cerro,
  employer: andinos,
  shift: '7x7',
  exposureType: 'chronic',
  jobTitle: ' Haul truck operator ',
  start: '2026-12-01',
  ...patch,
});
const patient: Patient & { id: string } = {
  resourceType: 'Patient',
  id: 'p1',
  meta: { versionId: '4' },
  name: [{ family: 'Muñoz' }],
  gender: 'male',
  birthDate: '1988-03-03',
  extension: [{ url: 'http://example.org/keep', valueString: 'x' }],
};

describe('buildAssignment', () => {
  const o = buildAssignment('p1', input());

  it('is an ODH-style social-history Observation with the worksite in focus and the extension', () => {
    expect(o.code.coding?.[0]?.code).toBe('11341-5');
    expect(o.category?.[0]?.coding?.[0]?.code).toBe('social-history');
    expect(o.focus).toEqual([{ reference: 'Location/l1', display: 'Cerro Alto' }]);
    expect(o.extension?.find((e) => e.url === WORKSITE_EXT)?.valueReference?.reference).toBe(
      'Location/l1',
    );
    expect(o.extension?.find((e) => e.url === ODH_EMPLOYER_EXT)?.valueReference).toEqual({
      reference: 'Organization/o2',
      display: 'Servicios Andinos',
    });
    expect(o.meta?.tag?.[0]).toEqual({ system: PROJECT_TAG_SYSTEM, code: 'app' });
  });

  it('starts an open period with job title, shift, exposure and a copy of the altitude', () => {
    expect(o.effectivePeriod).toEqual({ start: '2026-12-01' });
    expect(o.valueCodeableConcept?.text).toBe('Haul truck operator');
    expect(
      o.component?.map((c) => c.valueCodeableConcept?.coding?.[0]?.code ?? c.valueQuantity?.value),
    ).toEqual(['chronic', '7x7', 4200]);
    expect(o.component?.[1]?.code.coding?.[0]?.code).toBe('74159-5');
  });

  it('reads back through the domain views', () => {
    const [v] = historyViews([{ ...o, id: 'a1' }], {
      organizations: [andinos],
      locations: [cerro],
    });
    expect(v).toMatchObject({
      worksiteName: 'Cerro Alto',
      altitude: 4200,
      employerName: 'Servicios Andinos',
      shift: '7x7',
      exposureType: 'chronic',
      status: 'current',
    });
  });

  it('omits the altitude component when the worksite has none, and says Not specified without a title', () => {
    const b = buildAssignment(
      'p1',
      input({ worksite: { ...cerro, position: undefined }, jobTitle: '  ' }),
    );
    expect(b.component).toHaveLength(2);
    expect(b.valueCodeableConcept?.text).toBe('Not specified');
  });
});

describe('buildEnrollTransaction', () => {
  it('only POSTs the assignment when the patient already has a RUT', () => {
    const b = buildEnrollTransaction({ patient, assignment: input() });
    expect(b.entry?.map((e) => `${e.request?.method} ${e.request?.url}`)).toEqual([
      'POST Observation',
    ]);
  });

  it('PUTs the patient with the RUT and If-Match, keeping everything else', () => {
    const b = buildEnrollTransaction({ patient, newRut: '12345678-5', assignment: input() });
    expect(b.entry?.[0]?.request).toEqual({ method: 'PUT', url: 'Patient/p1', ifMatch: 'W/"4"' });
    const p = b.entry?.[0]?.resource as Patient;
    expect(p.identifier?.find((i) => i.system === RUN_SYSTEM)?.value).toBe('12345678-5');
    expect(p.extension).toEqual(patient.extension);
    expect(b.entry?.[1]?.request?.method).toBe('POST');
  });

  it('prefers the ETag read with the patient and fails without any version', () => {
    expect(
      buildEnrollTransaction({
        patient,
        patientEtag: 'W/"9"',
        newRut: '12345678-5',
        assignment: input(),
      }).entry?.[0]?.request?.ifMatch,
    ).toBe('W/"9"');
    expect(() =>
      buildEnrollTransaction({
        patient: { ...patient, meta: undefined },
        newRut: '12345678-5',
        assignment: input(),
      }),
    ).toThrow();
  });

  it('replaces an older RUN identifier', () => {
    const p = withRut(
      { ...patient, identifier: [{ system: RUN_SYSTEM, value: '1-9' }] },
      '12345678-5',
    );
    expect(p.identifier?.filter((i) => i.system === RUN_SYSTEM)).toHaveLength(1);
  });
});

describe('change and end', () => {
  const current = {
    ...buildAssignment('p1', input({ start: '2025-06-01' })),
    id: 'a1',
    meta: { versionId: '2' },
  } as Observation & { id: string };

  it('closes an assignment keeping every other element (FR-014)', () => {
    const c = closeAssignment(current, '2026-12-01');
    expect(c.effectivePeriod).toEqual({ start: '2025-06-01', end: '2026-12-01' });
    expect({ ...c, effectivePeriod: current.effectivePeriod }).toEqual(current);
  });

  it('changes worksite with contiguous periods in one transaction (SC-004)', () => {
    const b = buildChangeTransaction({
      patientId: 'p1',
      current,
      assignment: input({ worksite: pampa, start: '2026-12-01' }),
    });
    expect(b.entry?.[0]?.request).toEqual({
      method: 'PUT',
      url: 'Observation/a1',
      ifMatch: 'W/"2"',
    });
    const closed = b.entry?.[0]?.resource as Observation;
    const next = b.entry?.[1]?.resource as Observation;
    expect(closed.effectivePeriod?.end).toBe(next.effectivePeriod?.start);
    const after = [closed, { ...next, id: 'a2' }];
    expect(currentAssignment(after).current?.id).toBe('a2');
  });

  it('allows a zero-length period when changing on the start date', () => {
    const b = buildChangeTransaction({
      patientId: 'p1',
      current,
      assignment: input({ start: '2025-06-01' }),
    });
    expect((b.entry?.[0]?.resource as Observation).effectivePeriod).toEqual({
      start: '2025-06-01',
      end: '2025-06-01',
    });
  });

  it('ends exposure by closing the current assignment only', () => {
    const b = buildEndTransaction({ current, date: '2026-12-01' });
    expect(b.entry).toHaveLength(1);
    expect((b.entry?.[0]?.resource as Observation).effectivePeriod?.end).toBe('2026-12-01');
  });

  it('needs a version to close', () => {
    expect(() =>
      buildEndTransaction({ current: { ...current, meta: undefined }, date: '2026-12-01' }),
    ).toThrow();
  });
});

describe('readAssignmentResponse', () => {
  it('returns the saved patient and observations', () => {
    const r = readAssignmentResponse({
      resourceType: 'Bundle',
      type: 'transaction-response',
      entry: [
        { resource: { ...patient } },
        { resource: { ...buildAssignment('p1', input()), id: 'a9' } },
      ],
    });
    expect(r.patient?.id).toBe('p1');
    expect(r.observations.map((o) => o.id)).toEqual(['a9']);
  });
});
