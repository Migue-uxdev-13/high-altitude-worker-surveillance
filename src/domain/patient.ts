import type { Patient } from 'fhir/r4';
import { PATIENT_ARCHIVE_DATE, PATIENT_ARCHIVE_EXT, PATIENT_ARCHIVE_REASON, RUN_SYSTEM } from '../fhir/profiles';

export function displayName(p: Patient): string {
  const name = p.name?.find((n) => n.use === 'official') ?? p.name?.[0];
  if (!name) return 'Unnamed patient';
  const text = [...(name.given ?? []), ...(name.family ? [name.family] : [])].join(' ').trim();
  return text || 'Unnamed patient';
}

/** Parses `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; returns undefined when invalid. */
function parseDate(s: string): { y: number; m: number; d: number } | undefined {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s);
  if (!match) return undefined;
  const y = Number(match[1]);
  const m = match[2] ? Number(match[2]) : 1;
  const d = match[3] ? Number(match[3]) : 1;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return undefined;
  }
  return { y, m, d };
}

/** Completed years at `today` (local calendar date). Undefined if missing, invalid or in the future. */
export function ageInYears(birthDate: string | undefined, today: Date = new Date()): number | undefined {
  if (!birthDate) return undefined;
  const b = parseDate(birthDate);
  if (!b) return undefined;
  const ty = today.getFullYear();
  const tm = today.getMonth() + 1;
  const td = today.getDate();
  let age = ty - b.y;
  if (tm < b.m || (tm === b.m && td < b.d)) age -= 1;
  return age < 0 ? undefined : age;
}

export function genderLabel(g: Patient['gender']): 'Male' | 'Female' | 'Other' | 'Unknown' {
  switch (g) {
    case 'male':
      return 'Male';
    case 'female':
      return 'Female';
    case 'other':
      return 'Other';
    default:
      return 'Unknown';
  }
}

export function patientRut(p: Patient): string | undefined {
  return p.identifier?.find((i) => i.system === RUN_SYSTEM)?.value;
}

export function isArchived(p: Patient): boolean {
  return p.active === false;
}

export function archiveInfo(p: Patient): { date?: string; reason?: string } | undefined {
  const ext = p.extension?.find((e) => e.url === PATIENT_ARCHIVE_EXT);
  if (!ext) return undefined;
  const date = ext.extension?.find((e) => e.url === PATIENT_ARCHIVE_DATE)?.valueDateTime;
  const reason = ext.extension?.find((e) => e.url === PATIENT_ARCHIVE_REASON)?.valueString;
  const info: { date?: string; reason?: string } = {};
  if (date !== undefined) info.date = date;
  if (reason !== undefined) info.reason = reason;
  return info;
}
