import { describe, expect, it } from 'vitest';
import { FhirError, toFhirError } from './errors';

function outcomeResponse(status: number, issue: Record<string, unknown>) {
  return new Response(JSON.stringify({ resourceType: 'OperationOutcome', issue: [issue] }), {
    status,
    headers: { 'Content-Type': 'application/fhir+json' },
  });
}

describe('toFhirError', () => {
  it.each([
    [404, 'not-found'],
    [410, 'not-found'],
    [409, 'conflict'],
    [412, 'conflict'],
    [400, 'invalid'],
    [422, 'invalid'],
    [504, 'timeout'],
    [503, 'unavailable'],
    [500, 'unknown'],
  ] as const)('maps HTTP %i to %s', async (status, kind) => {
    const err = await toFhirError(new Response(null, { status }));
    expect(err).toBeInstanceOf(FhirError);
    expect(err.kind).toBe(kind);
    expect(err.status).toBe(status);
    expect(err.message.length).toBeGreaterThan(0);
  });

  it('maps 502 with OperationOutcome code=security to configuration', async () => {
    const err = await toFhirError(outcomeResponse(502, { code: 'security', diagnostics: 'FHIR proxy is not configured' }));
    expect(err.kind).toBe('configuration');
    expect(err.message).toBe('FHIR proxy is not configured');
  });

  it('maps an OperationOutcome with code=timeout to timeout regardless of status', async () => {
    const err = await toFhirError(outcomeResponse(500, { code: 'timeout' }));
    expect(err.kind).toBe('timeout');
  });

  it('extracts the message from diagnostics, then details.text', async () => {
    const a = await toFhirError(outcomeResponse(400, { code: 'invalid', diagnostics: 'birthDate is in the future' }));
    expect(a.message).toBe('birthDate is in the future');
    expect(a.outcome?.resourceType).toBe('OperationOutcome');
    const b = await toFhirError(outcomeResponse(422, { code: 'invalid', details: { text: 'Bad gender' } }));
    expect(b.message).toBe('Bad gender');
  });

  it('tolerates non-JSON bodies', async () => {
    const err = await toFhirError(new Response('<html>oops</html>', { status: 500 }));
    expect(err.kind).toBe('unknown');
    expect(err.outcome).toBeUndefined();
  });

  it('maps a network error (no response) to unavailable', async () => {
    const err = await toFhirError(new TypeError('fetch failed'));
    expect(err.kind).toBe('unavailable');
    expect(err.status).toBeUndefined();
  });
});
