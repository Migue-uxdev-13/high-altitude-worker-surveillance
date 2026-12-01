import dayjs from 'dayjs';
import type { Location, Observation, Organization, Patient } from 'fhir/r4';
import { SYSTEM_LOINC } from '@/fhir/codes';
import {
  ALTITUDE_SURVEILLANCE_SYSTEM,
  COMPANY_ROLES,
  COMPANY_ROLE_SYSTEM,
  EXPOSURE_TYPES,
  ODH_EMPLOYER_EXT,
  WORKSITE_EXT,
  WORK_SHIFTS,
  type CompanyRole,
  type ExposureType,
  type WorkShift,
} from '@/fhir/profiles';
import { ageInYears } from './patient';
import { isValidRut } from './rut';

export const EXTREME_ALTITUDE_M = 5500;

/** ≥ 5,500 m (D18); undefined → false. */
export function isExtremeAltitude(altitude: number | undefined): boolean {
  return altitude !== undefined && altitude >= EXTREME_ALTITUDE_M;
}

function isActive(o: Observation): boolean {
  return o.status !== 'entered-in-error' && o.status !== 'cancelled';
}

/** Among observations with effectivePeriod.start, no effectivePeriod.end and status not 'entered-in-error'/'cancelled': the newest start is current; openPeriods = how many such open ones. */
export function currentAssignment(observations: Observation[]): {
  current: Observation | undefined;
  openPeriods: number;
} {
  const open = observations.filter(
    (o) => isActive(o) && o.effectivePeriod?.start && !o.effectivePeriod.end,
  );
  let current: Observation | undefined;
  for (const o of open) {
    if (!current || (o.effectivePeriod?.start ?? '') > (current.effectivePeriod?.start ?? '')) {
      current = o;
    }
  }
  return { current, openPeriods: open.length };
}

export type AssignmentStatus = 'current' | 'ended' | 'open-period';

export interface AssignmentView {
  id: string;
  employerId?: string;
  employerName: string;
  employerRole?: CompanyRole;
  worksiteId?: string;
  worksiteName: string;
  altitude?: number;
  altitudeKnown: boolean;
  extreme: boolean;
  principalName?: string;
  shift?: WorkShift;
  shiftLabel: string;
  exposureType?: ExposureType;
  exposureLabel: string;
  jobTitle?: string;
  start?: string;
  end?: string;
  status: AssignmentStatus;
}

export interface AssignmentContext {
  organizations: Organization[];
  locations: Location[];
  currentId?: string;
}

function idOf(reference: string | undefined, type: string): string | undefined {
  const prefix = `${type}/`;
  return reference?.startsWith(prefix) ? reference.slice(prefix.length) : undefined;
}

function component(o: Observation, system: string, code: string) {
  return o.component?.find((c) =>
    c.code?.coding?.some((k) => k.system === system && k.code === code),
  );
}

export function assignmentView(o: Observation, ctx: AssignmentContext): AssignmentView {
  const employerRef = o.extension?.find((e) => e.url === ODH_EMPLOYER_EXT)?.valueReference;
  const employerId = idOf(employerRef?.reference, 'Organization');
  const employer = ctx.organizations.find((x) => x.id === employerId);
  const roleCode = employer?.type
    ?.flatMap((t) => t.coding ?? [])
    .find((c) => c.system === COMPANY_ROLE_SYSTEM)?.code;
  const employerRole =
    roleCode && roleCode in COMPANY_ROLES ? (roleCode as CompanyRole) : undefined;

  const focus = o.focus?.[0];
  const worksiteRef = focus?.reference
    ? focus
    : o.extension?.find((e) => e.url === WORKSITE_EXT)?.valueReference;
  const worksiteId = idOf(worksiteRef?.reference, 'Location');
  const location = ctx.locations.find((x) => x.id === worksiteId);

  const altitude =
    location?.position?.altitude ??
    component(o, ALTITUDE_SURVEILLANCE_SYSTEM, 'worksite-altitude')?.valueQuantity?.value;
  const principalId = idOf(location?.managingOrganization?.reference, 'Organization');
  const principalName = ctx.organizations.find((x) => x.id === principalId)?.name;

  const shiftCode = component(o, SYSTEM_LOINC, '74159-5')?.valueCodeableConcept?.coding?.[0]?.code;
  const shift = shiftCode && shiftCode in WORK_SHIFTS ? (shiftCode as WorkShift) : undefined;
  const exposureCode = component(o, ALTITUDE_SURVEILLANCE_SYSTEM, 'exposure-type')
    ?.valueCodeableConcept?.coding?.[0]?.code;
  const exposureType =
    exposureCode && exposureCode in EXPOSURE_TYPES ? (exposureCode as ExposureType) : undefined;
  const title = o.valueCodeableConcept?.text?.trim();
  const jobTitle = title && title !== 'Not specified' ? title : undefined;

  const start = o.effectivePeriod?.start;
  const end = o.effectivePeriod?.end;
  const id = o.id ?? '';
  const status: AssignmentStatus =
    id === ctx.currentId ? 'current' : !end ? 'open-period' : 'ended';

  return {
    id,
    employerId,
    employerName: employer?.name ?? employerRef?.display ?? 'Unknown employer',
    employerRole,
    worksiteId,
    worksiteName: location?.name ?? worksiteRef?.display ?? 'Unknown worksite',
    altitude,
    altitudeKnown: altitude !== undefined,
    extreme: isExtremeAltitude(altitude),
    principalName,
    shift,
    shiftLabel: shift ? WORK_SHIFTS[shift] : '—',
    exposureType,
    exposureLabel: exposureType ? EXPOSURE_TYPES[exposureType] : '—',
    jobTitle,
    start,
    end,
    status,
  };
}

/** Views newest start first; currentId computed with currentAssignment. Entered-in-error/cancelled excluded. */
export function historyViews(
  observations: Observation[],
  ctx: Omit<AssignmentContext, 'currentId'>,
): AssignmentView[] {
  const currentId = currentAssignment(observations).current?.id;
  return observations
    .filter(isActive)
    .map((o) => assignmentView(o, { ...ctx, currentId }))
    .sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''));
}

export type SurveillanceStatus =
  { enrolled: false } | { enrolled: true; view: AssignmentView; openPeriods: number };

export function surveillanceStatus(
  observations: Observation[],
  ctx: Omit<AssignmentContext, 'currentId'>,
): SurveillanceStatus {
  const { current, openPeriods } = currentAssignment(observations);
  if (!current) return { enrolled: false };
  return {
    enrolled: true,
    view: assignmentView(current, { ...ctx, currentId: current.id }),
    openPeriods,
  };
}

export type Eligibility = { ok: true } | { ok: false; reason: string };

export function enrollEligibility(patient: Patient, today: Date): Eligibility {
  if (patient.active === false) return { ok: false, reason: 'Archived patients are read-only.' };
  if (!patient.birthDate) return { ok: false, reason: 'Add the birth date to enroll.' };
  const age = ageInYears(patient.birthDate, today);
  if (age === undefined || age < 18) {
    return { ok: false, reason: 'Only adults (18 or older) can be enrolled.' };
  }
  return { ok: true };
}

export interface EnrollmentFormValues {
  rut: string;
  worksiteId: string;
  employerId: string;
  shift: WorkShift | '';
  exposureType: ExposureType | '';
  jobTitle: string;
  startDate: string;
}

export type EnrollmentIssues = Partial<Record<keyof EnrollmentFormValues, string>>;

function localDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

interface CommonValues {
  worksiteId: string;
  employerId: string;
  shift: WorkShift | '';
  exposureType: ExposureType | '';
  jobTitle: string;
}

function commonIssues(v: CommonValues): Partial<Record<keyof CommonValues, string>> {
  const issues: Partial<Record<keyof CommonValues, string>> = {};
  if (v.worksiteId === '') issues.worksiteId = 'Select a worksite.';
  if (v.employerId === '') issues.employerId = 'Select an employer.';
  if (v.shift === '') issues.shift = 'Select a shift.';
  if (v.exposureType === '') issues.exposureType = 'Select the exposure type.';
  if (v.jobTitle.trim().length > 100) issues.jobTitle = 'Use 100 characters or fewer.';
  return issues;
}

export function validateEnrollment(
  v: EnrollmentFormValues,
  o: { patient: Patient; needsRut: boolean; today: string },
): EnrollmentIssues {
  const issues: EnrollmentIssues = commonIssues(v);
  if (o.needsRut) {
    if (v.rut.trim() === '') issues.rut = 'Enter the RUT.';
    else if (!isValidRut(v.rut)) issues.rut = 'Not a valid RUT.';
  }
  if (v.startDate === '') issues.startDate = 'Enter the start date.';
  else if (v.startDate > o.today) issues.startDate = 'Cannot be in the future.';
  else {
    const age = ageInYears(o.patient.birthDate, localDate(v.startDate));
    if (age === undefined || age < 18) {
      issues.startDate = 'The patient must be 18 or older on the start date.';
    }
  }
  return issues;
}

export interface ChangeFormValues {
  worksiteId: string;
  employerId: string;
  shift: WorkShift | '';
  exposureType: ExposureType | '';
  jobTitle: string;
  changeDate: string;
}

export function validateChange(
  v: ChangeFormValues,
  o: { currentStart: string; today: string },
): Partial<Record<keyof ChangeFormValues, string>> {
  const issues: Partial<Record<keyof ChangeFormValues, string>> = commonIssues(v);
  if (v.changeDate === '') issues.changeDate = 'Enter the change date.';
  else if (v.changeDate > o.today) issues.changeDate = 'Cannot be in the future.';
  else if (v.changeDate < o.currentStart) {
    issues.changeDate = `Cannot be before the current assignment started (${dayjs(o.currentStart).format('D MMM YYYY')}).`;
  }
  return issues;
}

export function validateEndDate(
  date: string,
  o: { currentStart: string; today: string },
): string | undefined {
  if (date === '') return 'Enter the end date.';
  if (date > o.today) return 'Cannot be in the future.';
  if (date < o.currentStart) return 'Cannot be before the assignment started.';
  return undefined;
}
