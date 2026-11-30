import type { OperationOutcome } from 'fhir/r4';

export type FhirErrorKind =
  | 'not-found'
  | 'conflict'
  | 'invalid'
  | 'timeout'
  | 'configuration'
  | 'unavailable'
  | 'unknown';

const DEFAULT_MESSAGES: Record<FhirErrorKind, string> = {
  'not-found': 'The requested record was not found.',
  conflict: 'This record was changed by someone else. Reload and try again.',
  invalid: 'The server rejected the data as invalid.',
  timeout: 'The FHIR server did not respond in time.',
  configuration: 'The FHIR connection is not configured correctly.',
  unavailable: 'The FHIR server is unavailable.',
  unknown: 'Unexpected error from the FHIR server.',
};

export class FhirError extends Error {
  readonly kind: FhirErrorKind;
  readonly status?: number;
  readonly outcome?: OperationOutcome;

  constructor(kind: FhirErrorKind, options: { status?: number; message?: string; outcome?: OperationOutcome } = {}) {
    super(options.message || DEFAULT_MESSAGES[kind]);
    this.name = 'FhirError';
    this.kind = kind;
    this.status = options.status;
    this.outcome = options.outcome;
  }
}

async function readOutcome(response: Response): Promise<OperationOutcome | undefined> {
  try {
    const body: unknown = JSON.parse(await response.text());
    if (body && typeof body === 'object' && (body as { resourceType?: unknown }).resourceType === 'OperationOutcome') {
      return body as OperationOutcome;
    }
  } catch {
    // Non-JSON body: no outcome.
  }
  return undefined;
}

function kindFor(status: number, issueCode: string | undefined): FhirErrorKind {
  if (issueCode === 'timeout' || status === 504) return 'timeout';
  if (status === 502 && issueCode === 'security') return 'configuration';
  if (status === 404 || status === 410) return 'not-found';
  if (status === 409 || status === 412) return 'conflict';
  if (status === 400 || status === 422) return 'invalid';
  if (status === 503) return 'unavailable';
  return 'unknown';
}

/** Converts a non-2xx Response, or a network error (no response), into a FhirError. */
export async function toFhirError(input: Response | unknown): Promise<FhirError> {
  if (!(input instanceof Response)) {
    return new FhirError('unavailable');
  }
  const outcome = await readOutcome(input);
  const issue = outcome?.issue?.[0];
  const message = issue?.diagnostics || issue?.details?.text;
  return new FhirError(kindFor(input.status, issue?.code), { status: input.status, message, outcome });
}
