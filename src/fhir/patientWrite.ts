import type { ContactPoint, HumanName, Identifier, Patient } from 'fhir/r4';
import type { PatientFormValues } from '../domain/patientForm';
import { normalizeRut } from '../domain/rut';
import { CL_CORE_DNI_TYPE, RUN_SYSTEM } from './profiles';
import { projectTag } from './tags';

function givenParts(given: string): string[] {
  return given.trim().split(/\s+/).filter(Boolean);
}

function cleanOptional(v: string | undefined): string | undefined {
  const t = v?.trim();
  return t ? t : undefined;
}

function rutIdentifierValue(rut: string): string {
  const n = normalizeRut(rut);
  if (!n) throw new Error('Invalid RUT');
  return n;
}

export function newPatientFromForm(v: PatientFormValues): Patient {
  const patient: Patient = {
    resourceType: 'Patient',
    active: true,
    meta: { tag: [projectTag('app')] },
    name: [{ use: 'official', family: v.family.trim(), given: givenParts(v.given) }],
    gender: v.gender,
    birthDate: v.birthDate,
  };
  const rut = cleanOptional(v.rut);
  if (rut) {
    patient.identifier = [
      {
        use: 'official',
        type: { coding: [{ ...CL_CORE_DNI_TYPE }] },
        system: RUN_SYSTEM,
        value: rutIdentifierValue(rut),
      },
    ];
  }
  const telecom: ContactPoint[] = [];
  const phone = cleanOptional(v.phone);
  const email = cleanOptional(v.email);
  if (phone) telecom.push({ system: 'phone', value: phone, use: 'mobile' });
  if (email) telecom.push({ system: 'email', value: email, use: 'home' });
  if (telecom.length) patient.telecom = telecom;
  return patient;
}

/**
 * Applies form values onto a copy of `original`, touching only the main name,
 * gender, birthDate, the RUN identifier and the first phone/email (research R7).
 */
export function applyPatientForm(original: Patient, v: PatientFormValues): Patient {
  const p = structuredClone(original);

  const family = v.family.trim();
  const given = givenParts(v.given);
  const names: HumanName[] = p.name ?? [];
  let idx = names.findIndex((n) => n.use === 'official');
  if (idx < 0 && names.length > 0) idx = 0;
  if (idx >= 0) {
    names[idx] = { ...names[idx], family, given };
  } else {
    names.push({ use: 'official', family, given });
  }
  p.name = names;

  p.gender = v.gender;
  p.birthDate = v.birthDate;

  // RUT identifier
  const rut = cleanOptional(v.rut);
  const identifiers: Identifier[] = p.identifier ?? [];
  const rutIdx = identifiers.findIndex((i) => i.system === RUN_SYSTEM);
  if (rut) {
    const value = rutIdentifierValue(rut);
    if (rutIdx >= 0) {
      identifiers[rutIdx] = { ...identifiers[rutIdx], value };
    } else {
      identifiers.push({
        use: 'official',
        type: { coding: [{ ...CL_CORE_DNI_TYPE }] },
        system: RUN_SYSTEM,
        value,
      });
    }
  } else if (rutIdx >= 0) {
    identifiers.splice(rutIdx, 1);
  }
  if (identifiers.length) p.identifier = identifiers;
  else delete p.identifier;

  // Telecom
  const telecom: ContactPoint[] = p.telecom ?? [];
  applyTelecom(telecom, 'phone', cleanOptional(v.phone), 'mobile');
  applyTelecom(telecom, 'email', cleanOptional(v.email), 'home');
  if (telecom.length) p.telecom = telecom;
  else delete p.telecom;

  return p;
}

function applyTelecom(
  telecom: ContactPoint[],
  system: 'phone' | 'email',
  value: string | undefined,
  use: ContactPoint['use'],
): void {
  const i = telecom.findIndex((t) => t.system === system);
  if (value) {
    if (i >= 0) telecom[i] = { ...telecom[i], value };
    else telecom.push({ system, value, use });
  } else if (i >= 0) {
    telecom.splice(i, 1);
  }
}
