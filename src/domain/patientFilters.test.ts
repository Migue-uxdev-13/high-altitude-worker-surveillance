import type { Location, Observation, Organization } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { ALTITUDE_SURVEILLANCE_SYSTEM, ODH_EMPLOYER_EXT } from '@/fhir/profiles';
import type { DecisionRecord } from './fitnessDecision';
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filtersFromParams,
  filtersToParams,
  fitnessState,
  hasAnyFilter,
  idConstraint,
  matchingPatientIds,
  needsEnrolledSet,
  nextSort,
  rutFromTerm,
  sortParam,
  type PatientListFilters,
} from './patientFilters';

const f = (patch: Partial<PatientListFilters> = {}): PatientListFilters => ({
  ...EMPTY_FILTERS,
  ...patch,
});

describe('rutFromTerm', () => {
  it('reads RUTs with or without dots, hyphen and spaces', () => {
    expect(rutFromTerm('12.345.678-5')).toBe('12345678-5');
    expect(rutFromTerm(' 123456785 ')).toBe('12345678-5');
    expect(rutFromTerm('9.876.543-k')).toBe('9876543-K');
  });
  it('treats names and short numbers as a name search', () => {
    expect(rutFromTerm('Rojas')).toBeUndefined();
    expect(rutFromTerm('12345')).toBeUndefined();
    expect(rutFromTerm('ana-3')).toBeUndefined();
  });
});

describe('sort', () => {
  it('maps each column to a server sort with a tie-breaker', () => {
    expect(sortParam(undefined)).toBe('family,_id');
    expect(sortParam({ column: 'name', dir: 'desc' })).toBe('-family,_id');
    expect(sortParam({ column: 'age', dir: 'asc' })).toBe('-birthdate,_id');
    expect(sortParam({ column: 'age', dir: 'desc' })).toBe('birthdate,_id');
    expect(sortParam({ column: 'gender', dir: 'asc' })).toBe('gender,family');
    expect(sortParam({ column: 'gender', dir: 'desc' })).toBe('-gender,family');
  });
  it('sorts a new column ascending and toggles the active one', () => {
    expect(nextSort(undefined, 'name')).toEqual({ column: 'name', dir: 'desc' });
    expect(nextSort(undefined, 'age')).toEqual({ column: 'age', dir: 'asc' });
    expect(nextSort({ column: 'age', dir: 'asc' }, 'age')).toEqual({ column: 'age', dir: 'desc' });
    expect(nextSort({ column: 'age', dir: 'desc' }, 'age')).toEqual({ column: 'age', dir: 'asc' });
  });
  it('is not a filter', () => {
    expect(hasAnyFilter(f({ sort: { column: 'age', dir: 'desc' } }))).toBe(false);
  });
});

describe('idConstraint', () => {
  it('uses the enrolled set for assignment and fitness filters', () => {
    expect(needsEnrolledSet(f())).toBe(false);
    for (const patch of [
      { surveillance: 'enrolled' as const },
      { worksite: 'loc-1' },
      { employer: 'org-c' },
      { jobTitle: 'drill' },
      { exposure: 'sporadic' as const },
      { extreme: true },
      { fitness: 'fit' as const },
    ]) {
      expect(idConstraint(f(patch))).toBe('in');
    }
  });
  it('excludes the enrolled set for "Not enrolled" and ignores a blank job title', () => {
    expect(idConstraint(f({ surveillance: 'not-enrolled' }))).toBe('not-in');
    expect(idConstraint(f({ jobTitle: '  ' }))).toBeUndefined();
    expect(idConstraint(f({ gender: 'male', term: 'ana' }))).toBeUndefined();
  });
});

const andinos: Organization = { resourceType: 'Organization', id: 'org-c', name: 'Andinos' };
const norte: Location = {
  resourceType: 'Location',
  id: 'loc-1',
  name: 'Mina Norte',
  position: { longitude: 0, latitude: 0, altitude: 5520 },
};
const sur: Location = {
  resourceType: 'Location',
  id: 'loc-2',
  name: 'Mina Sur',
  position: { longitude: 0, latitude: 0, altitude: 3900 },
};
const ctx = { organizations: [andinos], locations: [norte, sur] };

function assignment(
  patient: string,
  o: { worksite: string; employer?: string; job?: string; exposure?: string },
): Observation {
  return {
    resourceType: 'Observation',
    status: 'final',
    code: { text: 'Usual work' },
    subject: { reference: `Patient/${patient}` },
    focus: [{ reference: `Location/${o.worksite}` }],
    extension: o.employer
      ? [{ url: ODH_EMPLOYER_EXT, valueReference: { reference: `Organization/${o.employer}` } }]
      : undefined,
    valueCodeableConcept: o.job ? { text: o.job } : undefined,
    component: o.exposure
      ? [
          {
            code: { coding: [{ system: ALTITUDE_SURVEILLANCE_SYSTEM, code: 'exposure-type' }] },
            valueCodeableConcept: { coding: [{ code: o.exposure }] },
          },
        ]
      : undefined,
  };
}

describe('matchingPatientIds', () => {
  const list = [
    assignment('p1', {
      worksite: 'loc-1',
      employer: 'org-c',
      job: 'Operador de Perforación',
      exposure: 'chronic',
    }),
    assignment('p2', { worksite: 'loc-2', job: 'Haul truck operator', exposure: 'sporadic' }),
    // Older open period of p1: the newest decides.
    assignment('p1', { worksite: 'loc-2' }),
  ];
  it('returns every enrolled patient once without filters', () => {
    expect(matchingPatientIds(list, ctx, f())).toEqual(['p1', 'p2']);
  });
  it('filters by worksite, employer, exposure and extreme altitude', () => {
    expect(matchingPatientIds(list, ctx, f({ worksite: 'loc-2' }))).toEqual(['p2']);
    expect(matchingPatientIds(list, ctx, f({ employer: 'org-c' }))).toEqual(['p1']);
    expect(matchingPatientIds(list, ctx, f({ exposure: 'sporadic' }))).toEqual(['p2']);
    expect(matchingPatientIds(list, ctx, f({ extreme: true }))).toEqual(['p1']);
  });
  it('matches any part of the job title, ignoring case and accents', () => {
    expect(matchingPatientIds(list, ctx, f({ jobTitle: 'perforacion' }))).toEqual(['p1']);
    expect(matchingPatientIds(list, ctx, f({ jobTitle: 'OPERA' }))).toEqual(['p1', 'p2']);
    expect(matchingPatientIds(list, ctx, f({ jobTitle: 'chef' }))).toEqual([]);
  });
});

describe('fitnessState', () => {
  const d = (patch: Partial<DecisionRecord>): DecisionRecord => ({
    id: 'd1',
    outcome: 'fit',
    restrictions: [],
    date: '2026-01-10',
    validUntil: '2027-01-10',
    ...patch,
  });
  it('reads the outcome of the newest decision', () => {
    expect(fitnessState(undefined, '2026-12-02')).toBe('none');
    expect(fitnessState(d({}), '2026-12-02')).toBe('fit');
    expect(
      fitnessState(d({ outcome: 'temporarily-unfit', validUntil: undefined }), '2026-12-02'),
    ).toBe('temporarily-unfit');
  });
  it('marks a fit decision past its validity as expired', () => {
    expect(fitnessState(d({ validUntil: '2026-11-30' }), '2026-12-02')).toBe('expired');
  });
});

describe('counts and URL', () => {
  it('counts filters besides the term', () => {
    expect(activeFilterCount(f({ term: 'ana' }))).toBe(0);
    expect(hasAnyFilter(f({ term: 'ana' }))).toBe(true);
    expect(activeFilterCount(f({ gender: 'male', exposure: 'chronic', extreme: true }))).toBe(3);
    expect(hasAnyFilter(f())).toBe(false);
  });
  it('round-trips through the URL and drops invalid values', () => {
    const all = f({
      term: 'rojas',
      showArchived: true,
      gender: 'female',
      surveillance: 'enrolled',
      worksite: 'loc-1',
      employer: 'org-c',
      jobTitle: 'driller',
      exposure: 'chronic',
      extreme: true,
      fitness: 'expired',
      sort: { column: 'age', dir: 'desc' },
    });
    expect(filtersFromParams(filtersToParams(all))).toEqual(all);
    expect(filtersToParams(f()).toString()).toBe('');
    const bad = filtersFromParams(
      new URLSearchParams('gender=x&sort=height&fitness=maybe&surveillance=sometimes'),
    );
    expect(bad).toEqual(f({}));
    // The default order is not written to the URL.
    expect(filtersToParams(f({ sort: { column: 'name', dir: 'asc' } })).toString()).toBe('');
  });
});
