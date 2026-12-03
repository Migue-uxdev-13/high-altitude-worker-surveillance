import dayjs from 'dayjs';
import { SYSTEM_LOINC } from './codes';
import { COMPANY_RUT_SYSTEM, RUN_SYSTEM, WORKSITE_IDENTIFIER_SYSTEM } from './profiles';
import { projectTagParam } from './tags';

/**
 * Search parameters of the occupational exposure (spec 006 contracts/fhir-interactions.md, research
 * R1, R2, R5). Current assignment = period without end, found with date=gt{today}. No _include
 * (10.6 s on this server): patients and companies are read by id.
 */

type Params = Record<string, string>;

export const OCCUPATION_CODE = `${SYSTEM_LOINC}|11341-5`;
export const ASSIGNMENT_SORT = '-date';
export const WORKSITES_SORT = 'name';
export const OCCUPATIONAL_MAX = 50;

/** Today in the browser's time zone, 'YYYY-MM-DD'. */
export function localToday(now: Date = new Date()): string {
  return dayjs(now).format('YYYY-MM-DD');
}

/** Current assignment of a patient; 2 rows to detect more than one open period (DS65). */
export function currentAssignmentParams(patientId: string, today: string): Params {
  return {
    subject: `Patient/${patientId}`,
    code: OCCUPATION_CODE,
    date: `gt${today}`,
    _sort: ASSIGNMENT_SORT,
    _count: '2',
  };
}

/** Every assignment of a patient (history), for searchByOffset. */
export function assignmentHistoryFilter(patientId: string): Params {
  return { subject: `Patient/${patientId}`, code: OCCUPATION_CODE };
}

export function worksitesFilter(): Params {
  return { identifier: `${WORKSITE_IDENTIFIER_SYSTEM}|` };
}

export function organizationsFilter(): Params {
  return { identifier: `${COMPANY_RUT_SYSTEM}|` };
}

/** Current assignments at a worksite, for searchByOffset (focus is indexed, R1). */
export function enrolledAtWorksiteFilter(locationId: string, today: string): Params {
  return { code: OCCUPATION_CODE, focus: `Location/${locationId}`, date: `gt${today}` };
}

/** Every current assignment (all patients), for searchByOffset: the patient list's filters. */
export function currentAssignmentsFilter(today: string): Params {
  return { code: OCCUPATION_CODE, date: `gt${today}` };
}

export function enrolledCountParams(locationId: string, today: string): Params {
  return { ...enrolledAtWorksiteFilter(locationId, today), _summary: 'count' };
}

/** Home card (DS57): number of worksites and of current assignments created by the app. */
export function homeSummaryParams(today: string): { worksites: Params; enrolled: Params } {
  return {
    worksites: { ...worksitesFilter(), _summary: 'count' },
    enrolled: {
      code: OCCUPATION_CODE,
      date: `gt${today}`,
      _tag: projectTagParam('app'),
      _summary: 'count',
    },
  };
}

/** Patient with this RUT (duplicate check before enrolling with a new RUT). */
export function patientByRutParams(rut: string): Params {
  return { identifier: `${RUN_SYSTEM}|${rut}`, _count: '1' };
}
