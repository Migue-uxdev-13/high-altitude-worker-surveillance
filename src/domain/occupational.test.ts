import type { Location, Observation, Organization, Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { SYSTEM_LOINC } from '@/fhir/codes';
import {
  ALTITUDE_SURVEILLANCE_SYSTEM,
  COMPANY_ROLE_SYSTEM,
  ODH_EMPLOYER_EXT,
  WORKSITE_EXT,
} from '@/fhir/profiles';
import {
  assignmentView,
  currentAssignment,
  enrollEligibility,
  historyViews,
  isExtremeAltitude,
  surveillanceStatus,
  validateChange,
  validateEndDate,
  validateEnrollment,
  type ChangeFormValues,
  type EnrollmentFormValues,
} from './occupational';

const principal: Organization = { resourceType: 'Organization', id: 'org-p', name: 'Minera Alta' };
const contractor: Organization = {
  resourceType: 'Organization',
  id: 'org-c',
  name: 'Servicios Andes',
  type: [{ coding: [{ system: COMPANY_ROLE_SYSTEM, code: 'contractor' }] }],
};
const location: Location = {
  resourceType: 'Location',
  id: 'loc-1',
  name: 'Mina Norte',
  position: { longitude: 0, latitude: 0, altitude: 5520 },
  managingOrganization: { reference: 'Organization/org-p' },
};
const ctx = { organizations: [principal, contractor], locations: [location] };

function obs(
  id: string,
  start?: string,
  end?: string,
  patch: Partial<Observation> = {},
): Observation {
  return {
    resourceType: 'Observation',
    id,
    status: 'final',
    code: { text: 'Usual work' },
    effectivePeriod: { start, end },
    ...patch,
  };
}

function full(id: string, start: string, end?: string): Observation {
  return obs(id, start, end, {
    extension: [{ url: ODH_EMPLOYER_EXT, valueReference: { reference: 'Organization/org-c' } }],
    focus: [{ reference: 'Location/loc-1' }],
    valueCodeableConcept: { text: 'Driller' },
    component: [
      {
        code: { coding: [{ system: SYSTEM_LOINC, code: '74159-5' }] },
        valueCodeableConcept: { coding: [{ code: '7x7' }] },
      },
      {
        code: { coding: [{ system: ALTITUDE_SURVEILLANCE_SYSTEM, code: 'exposure-type' }] },
        valueCodeableConcept: { coding: [{ code: 'chronic' }] },
      },
    ],
  });
}

describe('isExtremeAltitude', () => {
  it.each([
    [5499, false],
    [5500, true],
    [5520, true],
    [undefined, false],
  ])('%s -> %s', (alt, expected) => {
    expect(isExtremeAltitude(alt)).toBe(expected);
  });
});

describe('currentAssignment', () => {
  it('none', () => {
    expect(currentAssignment([])).toEqual({ current: undefined, openPeriods: 0 });
  });
  it('one open', () => {
    const o = obs('a', '2025-01-01');
    expect(currentAssignment([o])).toEqual({ current: o, openPeriods: 1 });
  });
  it('two open: newest wins', () => {
    const r = currentAssignment([obs('a', '2025-01-01'), obs('b', '2026-01-01')]);
    expect(r.current?.id).toBe('b');
    expect(r.openPeriods).toBe(2);
  });
  it('ignores ended, entered-in-error, cancelled and no start', () => {
    const r = currentAssignment([
      obs('a', '2025-01-01', '2025-06-01'),
      obs('b', '2026-01-01', undefined, { status: 'entered-in-error' }),
      obs('c', '2026-02-01', undefined, { status: 'cancelled' }),
      obs('d', undefined),
    ]);
    expect(r).toEqual({ current: undefined, openPeriods: 0 });
  });
});

describe('assignmentView', () => {
  it('builds a full view', () => {
    const v = assignmentView(full('x', '2025-01-01'), { ...ctx, currentId: 'x' });
    expect(v).toMatchObject({
      id: 'x',
      employerId: 'org-c',
      employerName: 'Servicios Andes',
      employerRole: 'contractor',
      worksiteId: 'loc-1',
      worksiteName: 'Mina Norte',
      altitude: 5520,
      altitudeKnown: true,
      extreme: true,
      principalName: 'Minera Alta',
      shift: '7x7',
      shiftLabel: '7x7',
      exposureType: 'chronic',
      exposureLabel: 'Chronic intermittent',
      jobTitle: 'Driller',
      start: '2025-01-01',
      status: 'current',
    });
  });

  it('reads altitude from component and worksite from extension when location is missing', () => {
    const o = obs('y', '2025-01-01', undefined, {
      extension: [
        { url: WORKSITE_EXT, valueReference: { reference: 'Location/gone', display: 'Old camp' } },
      ],
      component: [
        {
          code: { coding: [{ system: ALTITUDE_SURVEILLANCE_SYSTEM, code: 'worksite-altitude' }] },
          valueQuantity: { value: 4800 },
        },
      ],
    });
    const v = assignmentView(o, { organizations: [], locations: [] });
    expect(v).toMatchObject({
      worksiteId: 'gone',
      worksiteName: 'Old camp',
      altitude: 4800,
      altitudeKnown: true,
      extreme: false,
      employerName: 'Unknown employer',
      shiftLabel: '—',
      exposureLabel: '—',
    });
  });

  it('unknown worksite with display only', () => {
    const o = obs('z', '2025-01-01', undefined, {
      focus: [{ display: 'Somewhere' }],
      valueCodeableConcept: { text: 'Not specified' },
    });
    const v = assignmentView(o, { organizations: [], locations: [] });
    expect(v.worksiteName).toBe('Unknown worksite');
    expect(v.altitudeKnown).toBe(false);
    expect(v.extreme).toBe(false);
    expect(v.jobTitle).toBeUndefined();
  });

  it.each([
    ['x', undefined, 'current'],
    ['a', undefined, 'open-period'],
    ['a', '2025-02-01', 'ended'],
  ] as const)('status for id %s end %s -> %s', (id, end, status) => {
    const v = assignmentView(obs(id, '2025-01-01', end), { ...ctx, currentId: 'x' });
    expect(v.status).toBe(status);
  });
});

describe('historyViews and surveillanceStatus', () => {
  const list = [
    full('old', '2024-01-01', '2024-12-31'),
    full('stale', '2024-06-01'),
    full('cur', '2026-01-01'),
    obs('bad', '2027-01-01', undefined, { status: 'entered-in-error' }),
  ];

  it('orders newest first with statuses', () => {
    const views = historyViews(list, ctx);
    expect(views.map((v) => [v.id, v.status])).toEqual([
      ['cur', 'current'],
      ['stale', 'open-period'],
      ['old', 'ended'],
    ]);
  });

  it('not enrolled', () => {
    expect(surveillanceStatus([full('old', '2024-01-01', '2024-12-31')], ctx)).toEqual({
      enrolled: false,
    });
  });

  it('enrolled', () => {
    const s = surveillanceStatus(list, ctx);
    expect(s.enrolled).toBe(true);
    if (s.enrolled) {
      expect(s.view.id).toBe('cur');
      expect(s.view.status).toBe('current');
      expect(s.openPeriods).toBe(2);
    }
  });
});

const adult: Patient = { resourceType: 'Patient', birthDate: '1990-05-10' };

describe('enrollEligibility', () => {
  const today = new Date(2026, 11, 1);
  it.each([
    ['archived', { ...adult, active: false }, 'Archived patients are read-only.'],
    ['no birthDate', { resourceType: 'Patient' } as Patient, 'Add the birth date to enroll.'],
    [
      '17y 364d',
      { resourceType: 'Patient', birthDate: '2008-12-02' } as Patient,
      'Only adults (18 or older) can be enrolled.',
    ],
  ])('%s', (_n, patient, reason) => {
    expect(enrollEligibility(patient, today)).toEqual({ ok: false, reason });
  });
  it('exactly 18 today', () => {
    expect(enrollEligibility({ resourceType: 'Patient', birthDate: '2008-12-01' }, today)).toEqual({
      ok: true,
    });
  });
});

describe('validateEnrollment', () => {
  const base: EnrollmentFormValues = {
    rut: '12.345.678-5',
    worksiteId: 'loc-1',
    employerId: 'org-p',
    shift: '7x7',
    exposureType: 'chronic',
    jobTitle: '',
    startDate: '2026-11-01',
  };
  const opts = { patient: adult, needsRut: false, today: '2026-12-01' };

  it('valid', () => {
    expect(validateEnrollment(base, opts)).toEqual({});
  });

  it.each([
    ['worksiteId', { worksiteId: '' }, 'Select a worksite.'],
    ['employerId', { employerId: '' }, 'Select an employer.'],
    ['shift', { shift: '' }, 'Select a shift.'],
    ['exposureType', { exposureType: '' }, 'Select the exposure type.'],
    ['jobTitle', { jobTitle: 'x'.repeat(101) }, 'Use 100 characters or fewer.'],
    ['startDate', { startDate: '' }, 'Enter the start date.'],
    ['startDate', { startDate: '2026-12-02' }, 'Cannot be in the future.'],
  ] as const)('%s: %s', (field, patch, msg) => {
    expect(validateEnrollment({ ...base, ...patch }, opts)[field]).toBe(msg);
  });

  it('RUT rules only when needed', () => {
    const n = { ...opts, needsRut: true };
    expect(validateEnrollment({ ...base, rut: ' ' }, n).rut).toBe('Enter the RUT.');
    expect(validateEnrollment({ ...base, rut: '12.345.678-9' }, n).rut).toBe('Not a valid RUT.');
    expect(validateEnrollment({ ...base, rut: '12.345.678-5' }, n).rut).toBeUndefined();
    expect(validateEnrollment({ ...base, rut: 'bad' }, opts).rut).toBeUndefined();
  });

  it('18th birthday on the start date', () => {
    const p: Patient = { resourceType: 'Patient', birthDate: '2008-11-01' };
    const o = { ...opts, patient: p };
    expect(validateEnrollment({ ...base, startDate: '2026-11-01' }, o).startDate).toBeUndefined();
    expect(validateEnrollment({ ...base, startDate: '2026-10-31' }, o).startDate).toBe(
      'The patient must be 18 or older on the start date.',
    );
  });

  it('requires birth date', () => {
    const o = { ...opts, patient: { resourceType: 'Patient' } as Patient };
    expect(validateEnrollment(base, o).startDate).toBe(
      'The patient must be 18 or older on the start date.',
    );
  });
});

describe('validateChange / validateEndDate', () => {
  const base: ChangeFormValues = {
    worksiteId: 'loc-1',
    employerId: 'org-p',
    shift: '7x7',
    exposureType: 'sporadic',
    jobTitle: '',
    changeDate: '2026-06-01',
  };
  const o = { currentStart: '2026-06-01', today: '2026-12-01' };

  it('equal date valid', () => {
    expect(validateChange(base, o)).toEqual({});
  });
  it('day before invalid', () => {
    expect(validateChange({ ...base, changeDate: '2026-05-31' }, o).changeDate).toBe(
      'Cannot be before the current assignment started (1 Jun 2026).',
    );
  });
  it('tomorrow and empty invalid', () => {
    expect(validateChange({ ...base, changeDate: '2026-12-02' }, o).changeDate).toBe(
      'Cannot be in the future.',
    );
    expect(validateChange({ ...base, changeDate: '' }, o).changeDate).toBe(
      'Enter the change date.',
    );
  });
  it('shared field messages', () => {
    const r = validateChange(
      { ...base, worksiteId: '', employerId: '', shift: '', exposureType: '' },
      o,
    );
    expect(Object.keys(r).sort()).toEqual(['employerId', 'exposureType', 'shift', 'worksiteId']);
  });

  it.each([
    ['2026-06-01', undefined],
    ['2026-12-01', undefined],
    ['2026-05-31', 'Cannot be before the assignment started.'],
    ['2026-12-02', 'Cannot be in the future.'],
    ['', 'Enter the end date.'],
  ])('end date %s', (d, msg) => {
    expect(validateEndDate(d, o)).toBe(msg);
  });
});
