import type { ExposureType, FitnessDecisionCode } from '@/fhir/profiles';
import { EXPOSURE_TYPES, FITNESS_DECISIONS } from '@/fhir/profiles';
import type { DecisionRecord } from './fitnessDecision';
import { decisionView } from './fitnessDecision';
import type { Observation } from 'fhir/r4';
import { assignmentView, type AssignmentContext, type AssignmentView } from './occupational';

/**
 * Search, filters and order of the patient list. Patient fields (name or RUT, gender, archived) are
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
  surveillance?: SurveillanceFilter;
  worksite?: string;
  employer?: string;
  jobTitle?: string;
  exposure?: ExposureType;
  extreme?: boolean;
  fitness?: FitnessFilter;
  /** Column order; undefined is name A–Z. Not a filter. */
  sort?: ListSort;
}

export type SortColumn = 'name' | 'age' | 'gender';
export type ListSort = { column: SortColumn; dir: 'asc' | 'desc' };

/**
 * Server sort of each column, with a tie-breaker: rows are read one by one with `_offset`, and a
 * sort with ties (e.g. `gender` alone) repeats and skips rows (measured 2026-12-02). Age ascending
 * is the youngest first, so the newest birth date first.
 */
export function sortParam(sort: ListSort | undefined): string {
  const s = sort ?? { column: 'name', dir: 'asc' };
  const desc = s.dir === 'desc';
  if (s.column === 'age') return desc ? 'birthdate,_id' : '-birthdate,_id';
  if (s.column === 'gender') return desc ? '-gender,family' : 'gender,family';
  return desc ? '-family,_id' : 'family,_id';
}

/** Next order after clicking a column header: ascending first, then toggles. */
export function nextSort(current: ListSort | undefined, column: SortColumn): ListSort {
  const c = current ?? { column: 'name', dir: 'asc' };
  if (c.column !== column) return { column, dir: 'asc' };
  return { column, dir: c.dir === 'asc' ? 'desc' : 'asc' };
}

export const FITNESS_FILTERS: Record<FitnessFilter, string> = {
  ...FITNESS_DECISIONS,
  expired: 'Fit, expired',
  none: 'No decision',
};

export const EMPTY_FILTERS: PatientListFilters = { term: '', showArchived: false };

/**
 * The typed start of a RUT, compacted (no dots, spaces or hyphen; uppercase K), when the term reads
 * as one: it starts with a digit and holds only digits, dots, spaces, a hyphen and a final K.
 * "17.92" → "1792"; "17.920.181-k" → "17920181K". Names never start with a digit.
 */
export function rutPrefix(term: string): string | undefined {
  const t = term.trim();
  if (!/^\d[\d.\s-]*[kK]?$/.test(t)) return undefined;
  return t.replace(/[.\s-]/g, '').toUpperCase();
}

/** Ids of the patients whose RUT starts with the prefix (the server has no prefix search on tokens). */
export function patientIdsByRutPrefix(
  patients: { id?: string; rut?: string }[],
  prefix: string,
): string[] {
  return patients
    .filter(
      (p) =>
        p.id &&
        p.rut &&
        p.rut
          .replace(/[.\s-]/g, '')
          .toUpperCase()
          .startsWith(prefix),
    )
    .map((p) => p.id as string);
}

export type IdConstraint = { mode: 'in' | 'not-in'; values: string[] };

/** Joins the RUT matches with the assignment constraint into one `_id` list. */
export function combineIds(rutIds: string[], constraint: IdConstraint | undefined): IdConstraint {
  if (!constraint) return { mode: 'in', values: rutIds };
  const set = new Set(constraint.values);
  return {
    mode: 'in',
    values: rutIds.filter((id) => (constraint.mode === 'in' ? set.has(id) : !set.has(id))),
  };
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

/** Lowercase without accents (NFD, then drop the diacritic marks). */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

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

const SORT_COLUMNS: readonly string[] = ['name', 'age', 'gender'];
function sortFrom(s: string | null): ListSort | undefined {
  if (!s) return undefined;
  const desc = s.startsWith('-');
  const column = desc ? s.slice(1) : s;
  if (!SORT_COLUMNS.includes(column)) return undefined;
  const sort: ListSort = { column: column as SortColumn, dir: desc ? 'desc' : 'asc' };
  return sort.column === 'name' && sort.dir === 'asc' ? undefined : sort;
}
const oneOf = <T extends string>(s: string | null, values: readonly string[]) =>
  s && values.includes(s) ? (s as T) : undefined;

export function filtersFromParams(p: URLSearchParams): PatientListFilters {
  return {
    term: p.get('q') ?? '',
    showArchived: p.get('archived') === '1',
    gender: oneOf<GenderFilter>(p.get('gender'), ['male', 'female']),
    surveillance: oneOf<SurveillanceFilter>(p.get('surveillance'), ['enrolled', 'not-enrolled']),
    worksite: p.get('worksite') || undefined,
    employer: p.get('employer') || undefined,
    jobTitle: p.get('job') || undefined,
    exposure: oneOf<ExposureType>(p.get('exposure'), Object.keys(EXPOSURE_TYPES)),
    extreme: p.get('extreme') === '1' || undefined,
    fitness: oneOf<FitnessFilter>(p.get('fitness'), Object.keys(FITNESS_FILTERS)),
    sort: sortFrom(p.get('sort')),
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
  put('surveillance', f.surveillance);
  put('worksite', f.worksite);
  put('employer', f.employer);
  put('job', f.jobTitle);
  put('exposure', f.exposure);
  put('extreme', f.extreme && '1');
  put('fitness', f.fitness);
  const sort = f.sort && sortFrom(`${f.sort.dir === 'desc' ? '-' : ''}${f.sort.column}`);
  put('sort', sort && `${sort.dir === 'desc' ? '-' : ''}${sort.column}`);
  return p;
}
