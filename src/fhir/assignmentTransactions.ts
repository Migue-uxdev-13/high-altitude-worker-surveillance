import type { Bundle, BundleEntry, Location, Observation, Organization, Patient } from 'fhir/r4';
import type { ExposureType, WorkShift } from './profiles';
import {
  ALTITUDE_SURVEILLANCE_CODES,
  ALTITUDE_SURVEILLANCE_SYSTEM,
  CL_CORE_DNI_TYPE,
  EXPOSURE_TYPE_SYSTEM,
  EXPOSURE_TYPES,
  ODH_EMPLOYER_EXT,
  RUN_SYSTEM,
  WORK_SHIFT_SYSTEM,
  WORK_SHIFTS,
  WORKSITE_EXT,
} from './profiles';
import { conceptByKey, SYSTEM_LOINC } from './codes';
import { versionEtag } from './enteredInError';
import { projectTag } from './tags';

/**
 * Work assignments as ODH-style Observations (spec 006 data-model §3, research R1–R3): enroll,
 * change worksite and end exposure, each as one all-or-nothing transaction. Closing an assignment
 * edits the original with If-Match and keeps every other element (constitution II).
 */

export interface AssignmentInput {
  worksite: Location & { id: string };
  employer: Organization & { id: string };
  shift: WorkShift;
  exposureType: ExposureType;
  jobTitle: string;
  /** 'YYYY-MM-DD' */
  start: string;
}

const OCC_CATEGORY = [
  {
    coding: [
      {
        system: 'http://terminology.hl7.org/CodeSystem/observation-category',
        code: 'social-history',
      },
    ],
  },
];

function loinc(key: string) {
  const c = conceptByKey(key);
  if (!c) throw new Error(`Unknown concept: ${key}`);
  return { coding: [{ system: SYSTEM_LOINC, code: c.code, display: c.display }] };
}

export function buildAssignment(patientId: string, a: AssignmentInput): Observation {
  const worksiteRef = { reference: `Location/${a.worksite.id}`, display: a.worksite.name };
  const altitude = a.worksite.position?.altitude;
  const title = a.jobTitle.trim();
  return {
    resourceType: 'Observation',
    meta: { tag: [projectTag('app')] },
    status: 'final',
    category: OCC_CATEGORY,
    code: loinc('occupation-history'),
    subject: { reference: `Patient/${patientId}` },
    // focus is indexed by the server: assignments can be searched by worksite (R1)
    focus: [worksiteRef],
    effectivePeriod: { start: a.start },
    valueCodeableConcept: { text: title || 'Not specified' },
    extension: [
      {
        url: ODH_EMPLOYER_EXT,
        valueReference: { reference: `Organization/${a.employer.id}`, display: a.employer.name },
      },
      { url: WORKSITE_EXT, valueReference: worksiteRef },
    ],
    component: [
      {
        code: {
          coding: [
            {
              system: ALTITUDE_SURVEILLANCE_SYSTEM,
              code: 'exposure-type',
              display: ALTITUDE_SURVEILLANCE_CODES['exposure-type'],
            },
          ],
        },
        valueCodeableConcept: {
          coding: [
            {
              system: EXPOSURE_TYPE_SYSTEM,
              code: a.exposureType,
              display: EXPOSURE_TYPES[a.exposureType],
            },
          ],
        },
      },
      {
        code: loinc('work-schedule'),
        valueCodeableConcept: {
          coding: [{ system: WORK_SHIFT_SYSTEM, code: a.shift, display: WORK_SHIFTS[a.shift] }],
        },
      },
      ...(altitude !== undefined
        ? [
            {
              code: {
                coding: [
                  {
                    system: ALTITUDE_SURVEILLANCE_SYSTEM,
                    code: 'worksite-altitude',
                    display: ALTITUDE_SURVEILLANCE_CODES['worksite-altitude'],
                  },
                ],
              },
              valueQuantity: {
                value: altitude,
                unit: 'm',
                system: 'http://unitsofmeasure.org',
                code: 'm',
              },
            },
          ]
        : []),
    ],
  };
}

/** The patient with the RUT added (CL Core identifier), every other element kept. */
export function withRut(patient: Patient, rut: string): Patient {
  const p = structuredClone(patient);
  const others = (p.identifier ?? []).filter((i) => i.system !== RUN_SYSTEM);
  p.identifier = [
    ...others,
    {
      use: 'official',
      type: { coding: [{ ...CL_CORE_DNI_TYPE }] },
      system: RUN_SYSTEM,
      value: rut,
    },
  ];
  return p;
}

const tx = (entry: BundleEntry[]): Bundle => ({
  resourceType: 'Bundle',
  type: 'transaction',
  entry,
});

function ifMatchOf(r: Patient | Observation, etag?: string): string {
  const v = etag ?? versionEtag(r);
  if (!v) throw new Error(`${r.resourceType}/${r.id} has no version; reload it first`);
  return v;
}

/** Enroll (FR-005, FR-007): PUT Patient only when a RUT is added, POST the assignment. */
export function buildEnrollTransaction(o: {
  patient: Patient & { id: string };
  patientEtag?: string;
  newRut?: string;
  assignment: AssignmentInput;
}): Bundle {
  const entries: BundleEntry[] = [];
  if (o.newRut) {
    entries.push({
      resource: withRut(o.patient, o.newRut),
      request: {
        method: 'PUT',
        url: `Patient/${o.patient.id}`,
        ifMatch: ifMatchOf(o.patient, o.patientEtag),
      },
    });
  }
  entries.push({
    resource: buildAssignment(o.patient.id, o.assignment),
    request: { method: 'POST', url: 'Observation' },
  });
  return tx(entries);
}

/** The assignment closed on `date` (effectivePeriod.end), everything else kept (FR-014). */
export function closeAssignment(observation: Observation, date: string): Observation {
  const o = structuredClone(observation);
  o.effectivePeriod = { ...o.effectivePeriod, end: date };
  return o;
}

function putClosed(current: Observation & { id: string }, date: string): BundleEntry {
  return {
    resource: closeAssignment(current, date),
    request: { method: 'PUT', url: `Observation/${current.id}`, ifMatch: ifMatchOf(current) },
  };
}

/** Change worksite (FR-012): close the current one on the date and start the new one that day. */
export function buildChangeTransaction(o: {
  patientId: string;
  current: Observation & { id: string };
  assignment: AssignmentInput;
}): Bundle {
  return tx([
    putClosed(o.current, o.assignment.start),
    {
      resource: buildAssignment(o.patientId, o.assignment),
      request: { method: 'POST', url: 'Observation' },
    },
  ]);
}

/** End exposure (FR-013): close the current assignment, no new one. */
export function buildEndTransaction(o: {
  current: Observation & { id: string };
  date: string;
}): Bundle {
  return tx([putClosed(o.current, o.date)]);
}

/** Saved resources from a transaction response sent with Prefer: return=representation. */
export function readAssignmentResponse(bundle: Bundle): {
  patient?: Patient & { id: string };
  observations: (Observation & { id: string })[];
} {
  const resources = (bundle.entry ?? []).map((e) => e.resource).filter(Boolean);
  return {
    patient: resources.find((r) => r?.resourceType === 'Patient') as
      (Patient & { id: string }) | undefined,
    observations: resources.filter((r) => r?.resourceType === 'Observation') as (Observation & {
      id: string;
    })[],
  };
}
