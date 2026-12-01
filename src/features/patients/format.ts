import dayjs from 'dayjs';
import { ageInYears } from '@/domain/patient';

/** Dates as `3 Mar 1988` (DataTable.md). */
export function formatDate(iso: string | undefined): string {
  return iso ? dayjs(iso).format('D MMM YYYY') : '—';
}

export function formatDateTime(iso: string | undefined): string {
  return iso ? dayjs(iso).format('D MMM YYYY, HH:mm') : '—';
}

/** Date-time when the value has a time, otherwise just the date (lab samples, studies). */
export function formatWhen(iso: string | undefined): string {
  return iso && iso.length > 10 ? formatDateTime(iso) : formatDate(iso);
}

/** `3 Mar 1988 (38 y)` (PatientHeader.md). */
export function formatBirthDate(birthDate: string | undefined): string {
  if (!birthDate) return 'Birth date unknown';
  const age = ageInYears(birthDate);
  return age === undefined ? formatDate(birthDate) : `${formatDate(birthDate)} (${age} y)`;
}
