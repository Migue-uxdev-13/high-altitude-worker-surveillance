import type { Bundle, Resource } from 'fhir/r4';
import type { FhirClient, SearchPage } from './client';

/**
 * Finds every resource that references a patient (research 002 R5, revised after the e2e check):
 * `Patient?_id=X&_revinclude=*` takes ~3 min for a Synthea patient and drops includes when `_count`
 * is small, so we search each Patient-compartment type in parallel with small id-only pages.
 * Response time on this server grows with the number of returned resources (~0.8 s each), so
 * pages of 25 keep every request far below the proxy timeout.
 */

/** FHIR R4 resource types with a `patient` search parameter on this server, except AuditEvent. */
export const PATIENT_COMPARTMENT_TYPES = [
  'Observation',
  'Procedure',
  'DiagnosticReport',
  'Encounter',
  'Condition',
  'Claim',
  'ExplanationOfBenefit',
  'MedicationRequest',
  'Immunization',
  'DocumentReference',
  'SupplyDelivery',
  'CarePlan',
  'CareTeam',
  'Device',
  'ImagingStudy',
  'Provenance',
  'MedicationAdministration',
  'AllergyIntolerance',
  'Goal',
  'Media',
  'MedicationStatement',
  'MedicationDispense',
  'Account',
  'Appointment',
  'AppointmentResponse',
  'Basic',
  'BodyStructure',
  'ChargeItem',
  'ClaimResponse',
  'ClinicalImpression',
  'Communication',
  'CommunicationRequest',
  'Composition',
  'Consent',
  'Contract',
  'Coverage',
  'CoverageEligibilityRequest',
  'CoverageEligibilityResponse',
  'DetectedIssue',
  'DeviceRequest',
  'DeviceUseStatement',
  'DocumentManifest',
  'EnrollmentRequest',
  'EpisodeOfCare',
  'FamilyMemberHistory',
  'Flag',
  'GuidanceResponse',
  'ImmunizationEvaluation',
  'ImmunizationRecommendation',
  'Invoice',
  'List',
  'MeasureReport',
  'MolecularSequence',
  'NutritionOrder',
  'Person',
  'QuestionnaireResponse',
  'RelatedPerson',
  'RequestGroup',
  'ResearchSubject',
  'RiskAssessment',
  'ServiceRequest',
  'Specimen',
  'Task',
  'VisionPrescription',
] as const;

export const DEPENDENT_PAGE_SIZE = 25;

/**
 * Elements read per type: the id, plus the references between records of the patient that decide
 * the deletion order (planDeletion, HAPI-0389 with links deleted in one transaction).
 */
export function elementsFor(type: string): string {
  if (type === 'Observation') return 'id,derivedFrom,hasMember';
  if (type === 'DiagnosticReport') return 'id,result';
  return 'id';
}
const CONCURRENCY = 6;

export type DependentsProgress = { typesDone: number; typesTotal: number; found: number };

/**
 * Returns a searchset Bundle whose entries are the dependents marked `search.mode = include`,
 * the shape `planDeletion` expects. Stops early (adding a `next` link) once `limit` is reached,
 * so `planDeletion` flags the plan as too large.
 */
export async function findPatientDependents(
  client: Pick<FhirClient, 'search' | 'nextPage'>,
  patientId: string,
  opts: { limit: number; onProgress?: (p: DependentsProgress) => void; signal?: AbortSignal },
): Promise<Bundle> {
  const found: Resource[] = [];
  let typesDone = 0;
  let overLimit = false;
  const queue = [...PATIENT_COMPARTMENT_TYPES];
  const report = () =>
    opts.onProgress?.({
      typesDone,
      typesTotal: PATIENT_COMPARTMENT_TYPES.length,
      found: found.length,
    });

  const worker = async () => {
    for (let type = queue.shift(); type && !overLimit; type = queue.shift()) {
      let page: SearchPage<Resource> | null = await client.search<Resource>(
        type,
        { patient: patientId, _elements: elementsFor(type), _count: String(DEPENDENT_PAGE_SIZE) },
        { signal: opts.signal },
      );
      while (page) {
        found.push(...page.resources);
        report();
        if (found.length >= opts.limit) {
          overLimit = true;
          break;
        }
        page = page.nextUrl ? await client.nextPage(page, { signal: opts.signal }) : null;
      }
      typesDone += 1;
      report();
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  return {
    resourceType: 'Bundle',
    type: 'searchset',
    link: overLimit ? [{ relation: 'next', url: 'limit-reached' }] : [],
    entry: found.map((resource) => ({ resource, search: { mode: 'include' as const } })),
  };
}
