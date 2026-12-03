import { FhirError } from '@/fhir/errors';

/** Pieces shared by the new-evaluation wizard and the acclimatization control form. */

const LAST_PROFESSIONAL_KEY = 'haws:last-professional:v1';

export function readLastProfessional(): string {
  try {
    return localStorage.getItem(LAST_PROFESSIONAL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLastProfessional(name: string) {
  try {
    localStorage.setItem(LAST_PROFESSIONAL_KEY, name.trim());
  } catch {
    // Storage blocked: the next evaluation just starts empty.
  }
}

/** Message after a failed save, and whether retrying can help. */
export function saveErrorText(e: unknown): { message: string; retry: boolean } {
  if (e instanceof FhirError && e.kind === 'not-found')
    return { message: 'This patient no longer exists.', retry: false };
  if (e instanceof FhirError && e.kind === 'timeout')
    return {
      message:
        'The FHIR server did not respond after 40 s. Your data is still here. Retry, or check back in a few minutes.',
      retry: true,
    };
  if (e instanceof FhirError && (e.kind === 'invalid' || e.kind === 'conflict'))
    return { message: e.message, retry: false };
  return {
    message: `${e instanceof Error ? e.message : 'Unexpected error.'} Your data is still here.`,
    retry: true,
  };
}
