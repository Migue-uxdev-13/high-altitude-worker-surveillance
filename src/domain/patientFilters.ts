import dayjs from 'dayjs';
import type { ExposureType, FitnessDecisionCode } from '@/fhir/profiles';
import { EXPOSURE_TYPES, FITNESS_DECISIONS } from '@/fhir/profiles';
import type { DecisionRecord } from './fitnessDecision';
import { decisionView } from './fitnessDecision';
import type { Observation } from 'fhir/r4';
import { assignmentView, type AssignmentContext, type AssignmentView } from './occupational';
import { normalizeRut } from './rut';

/**
 * Search and filters of the patient list. Patient fields (name or RUT, gender, age, archived) are
 * server search parameters; the rest (worksite, employer, job title, exposure, extreme altitude,
 * fitness decision) match the patient's current assignment and last decision, and become a list of
 * patient ids (`_id` or `_id:not`) so the list is still paged by the server (D23).
 */

export type SurveillanceFilter = 'enrolled' | 'not-enrolled';
export type FitnessFilter = FitnessDecisionCode | 'expired' | 'none';
export type GenderFilter = 'male' | 'female';

export interface PatientListFilters {
  term: string;
  showArchived: boolean;
  gender?: GenderFilter;
  ageMin?: number;
  ageMax?: number;
  surveillance?: SurveillanceFilter;
  worksite?: string;
  employer?: string;
  jobTitle?: string;
  exposure?: ExposureType;
  extreme?: boolean;
  fitness?: FitnessFilter;
}

export const FITNESS_FILTERS: Record<FitnessFilter, string> = {
  ...FITNESS_DECISIONS,
  expired: 'Fit, expired',
  none: 'No decision',
};

export const AGE_MAX = 120;

export const EMPTY_FILTERS: PatientListFilters = { term: '', showArchived: false };

/** A normalized RUT when the term reads as one (digits with a check digit), otherwise undefined. */
export function rutFromTerm(term: string): string | undefined {
  const t = term.trim();
  if (!/^[\d.\s]+-?\s*[\dkK]$/.test(t)) return undefined;
  const rut = normalizeRut(t);
  // Short numbers are more likely a partial RUT than a name: require 7+ body digits.
  return rut && rut.split('-')[0]!.length >= 7 ? rut : undefined;
}

/** Birth date bounds for an age range at `today` (completed years). */
export function birthDateBounds(
  ageMin: number | undefined,
  ageMax: number | undefined,
  today: Date,
): string[] {
  const t = dayjs(today);
  const bounds: string[] = [];
  // Age ≥ min ⇔ born on or before today − min years.
  if (ageMin !== undefined) bounds.push(`le${t.subtract(ageMin, 'year').format('YYYY-MM-DD')}`);
  // Age ≤ max ⇔ born after today − (max + 1) years.
  if (ageMax !== undefined) bounds.push(`gt${t.subtract(ageMax + 1, 'year').format('YYYY-MM-DD')}`);
  return bounds;
}

/** Filters that need the current assignments (and, for fitness, the decisions). */
export function needsEnrolledSet(f: PatientListFilters): boolean {
  return (
    f.surveillance === 'enrolled' ||
    !!f.worksite ||
    !!f.employer ||
    !!f.jobTitle?.trim() ||
    !!f.exposure ||
    !!f.extreme ||
    !!f.fitness
  );
}

/** How the enrolled set constrains the list: only those ids, all but those ids, or nothing. */
export function idConstraint(f: PatientListFilters): 'in' | 'not-in' | undefined {
  if (needsEnrolledSet(f)) return 'in';
  return f.surveillance === 'not-enrolled' ? 'not-in' : undefined;
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** The current assignment matches worksite, employer, job title (any part), exposure and altitude. */
export function matchesAssignment(v: AssignmentView, f: PatientListFilters): boolean {
  if (f.worksite && v.worksiteId !== f.worksite) return false;
  if (f.employer && v.employerId !== f.employer) return false;
  const job = f.jobTitle ? fold(f.jobTitle) : '';
  if (job && !fold(v.jobTitle ?? '').includes(job)) return false;
  if (f.exposure && v.exposureType !== f.exposure) return false;
  if (f.extreme && !v.extreme) return false;
  return true;
}

/** Fitness filter state of a patient from the newest decision, if any. */
export function fitnessState(last: DecisionRecord | undefined, today: string): FitnessFilter {
  if (!last) return 'none';
  const view = decisionView(last, { today });
  return view.validity.kind === 'expired' ? 'expired' : last.outcome;
}

/** Number of filters in use besides the search term (the "Filters (3)" count). */
export function activeFilterCount(f: PatientListFilters): number {
  return [
    f.gender,
    f.ageMin !== undefined || f.ageMax !== undefined ? 'age' : undefined,
    f.surveillance,
    f.worksite,
    f.employer,
    f.jobTitle?.trim(),
    f.exposure,
    f.extreme,
    f.fitness,
    f.showArchived,
  ].filter(Boolean).length;
}

export function hasAnyFilter(f: PatientListFilters): boolean {
  return !!f.term.trim() || activeFilterCount(f) > 0;
}

const subjectId = (o: Observation) => {
  const ref = o.subject?.reference;
  return ref?.startsWith('Patient/') ? ref.slice('Patient/'.length) : undefined;
};

/**
 * Patients whose current assignment matches the filters. `assignments` come newest first; a
 * patient with two open periods is judged by the newest, like the chart header (DS65).
 */
export function matchingPatientIds(
  assignments: Observation[],
  ctx: AssignmentContext,
  f: PatientListFilters,
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const o of assignments) {
    const id = subjectId(o);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (matchesAssignment(assignmentView(o, ctx), f)) ids.push(id);
  }
  return ids;
}

// ---- URL (filters survive opening a chart and coming back) ----

const int = (s: string | null) => {
  if (s === null || s.trim() === '') return undefined;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= AGE_MAX ? n : undefined;
};
const oneOf = <T extends string>(s: string | null, values: readonly string[]) =>
  s && values.includes(s) ? (s as T) : undefined;

export function filtersFromParams(p: URLSearchParams): PatientListFilters {
  return {
    term: p.get('q') ?? '',
    showArchived: p.get('archived') === '1',
    gender: oneOf<GenderFilter>(p.get('gender'), ['male', 'female']),
    ageMin: int(p.get('ageMin')),
    ageMax: int(p.get('ageMax')),
    surveillance: oneOf<SurveillanceFilter>(p.get('surveillance'), ['enrolled', 'not-enrolled']),
    worksite: p.get('worksite') || undefined,
    employer: p.get('employer') || undefined,
    jobTitle: p.get('job') || undefined,
    exposure: oneOf<ExposureType>(p.get('exposure'), Object.keys(EXPOSURE_TYPES)),
    extreme: p.get('extreme') === '1' || undefined,
    fitness: oneOf<FitnessFilter>(p.get('fitness'), Object.keys(FITNESS_FILTERS)),
  };
}

export function filtersToParams(f: PatientListFilters): URLSearchParams {
  const p = new URLSearchParams();
  const put = (k: string, v: string | number | undefined | false) => {
    if (v !== undefined && v !== false && v !== '') p.set(k, String(v));
  };
  put('q', f.term);
  put('archived', f.showArchived && '1');
  put('gender', f.gender);
  put('ageMin', f.ageMin);
  put('ageMax', f.ageMax);
  put('surveillance', f.surveillance);
  put('worksite', f.worksite);
  put('employer', f.employer);
  put('job', f.jobTitle);
  put('exposure', f.exposure);
  put('extreme', f.extreme && '1');
  put('fitness', f.fitness);
  return p;
}
