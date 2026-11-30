/**
 * Canonical URLs and code systems used by the app (docs/fhir-profiles.md).
 * Base: GitHub Pages of the repository (research 002 R2).
 */

export const FHIR_CANONICAL_BASE =
  'https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir';

/** Patient extension holding archive date and reason while `active = false`. */
export const PATIENT_ARCHIVE_EXT = `${FHIR_CANONICAL_BASE}/StructureDefinition/patient-archive`;
export const PATIENT_ARCHIVE_DATE = 'date';
export const PATIENT_ARCHIVE_REASON = 'reason';

/** Local CodeSystem for AuditEvent.subtype: archive | restore | delete. */
export const AUDIT_ACTION_SYSTEM = `${FHIR_CANONICAL_BASE}/CodeSystem/audit-action`;

/** Chilean RUN/RUT identifier (CL Core example). */
export const RUN_SYSTEM = 'http://regcivil.cl/Validacion/RUN';
export const CL_CORE_DNI_TYPE = {
  system: 'https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSCodigoDNI',
  code: 'NNCHL',
} as const;

/** DICOM "Patient Record" audit event type. */
export const DCM_PATIENT_RECORD = {
  system: 'http://dicom.nema.org/resources/ontology/DCM',
  code: '110110',
  display: 'Patient Record',
} as const;
