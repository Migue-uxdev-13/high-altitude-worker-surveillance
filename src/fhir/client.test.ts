import type { Bundle, Patient } from 'fhir/r4';
import { describe, expect, it, vi } from 'vitest';
import { createFhirClient } from './client';
import { FhirError } from './errors';

type Call = { url: string; init: RequestInit };

function setup(responses: Array<Response | Error>) {
  const calls: Call[] = [];
  const queue = [...responses];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = queue.shift();
    if (!next) throw new Error('no more fake responses');
    if (next instanceof Error) throw next;
    return next;
  }) as unknown as typeof fetch;
  return { client: createFhirClient({ fetch: fetchImpl }), calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/fhir+json', ...headers },
  });
}

const header = (c: Call, name: string) => new Headers(c.init.headers).get(name);
const patient: Patient = { resourceType: 'Patient', id: '1', gender: 'female' };

describe('createFhirClient', () => {
  it('read: GETs Type/id with Accept and returns the ETag', async () => {
    const { client, calls } = setup([json(patient, 200, { ETag: 'W/"2"' })]);
    const res = await client.read<Patient>('Patient', '1');
    expect(calls[0]!.url).toBe('/api/fhir/Patient/1');
    expect(calls[0]!.init.method ?? 'GET').toBe('GET');
    expect(header(calls[0]!, 'Accept')).toBe('application/fhir+json');
    expect(header(calls[0]!, 'Cache-Control')).toBe('no-cache');
    expect(res.resource.id).toBe('1');
    expect(res.etag).toBe('W/"2"');
  });

  it('search: encodes params (incl. repeated) and splits matches from includes', async () => {
    const bundle: Bundle = {
      resourceType: 'Bundle',
      type: 'searchset',
      total: 12,
      link: [{ relation: 'next', url: '/api/fhir?_getpages=abc' }],
      entry: [
        { resource: patient, search: { mode: 'match' } },
        { resource: { resourceType: 'Organization', id: 'o1' }, search: { mode: 'include' } },
      ],
    };
    const { client, calls } = setup([json(bundle)]);
    const page = await client.search<Patient>('Patient', { name: 'Ana', _tag: ['a|1', 'b|2'] });
    const url = new URL(calls[0]!.url, 'http://x');
    expect(url.pathname).toBe('/api/fhir/Patient');
    expect(url.searchParams.get('name')).toBe('Ana');
    expect(url.searchParams.getAll('_tag')).toEqual(['a|1', 'b|2']);
    expect(page.resources.map((r) => r.id)).toEqual(['1']);
    expect(page.included.map((r) => r.id)).toEqual(['o1']);
    expect(page.total).toBe(12);
    expect(page.nextUrl).toBe('/api/fhir?_getpages=abc');
  });

  it('search: handles bundles without entries', async () => {
    const { client } = setup([json({ resourceType: 'Bundle', type: 'searchset', total: 10 })]);
    const page = await client.search<Patient>('Patient', { _summary: 'count' });
    expect(page.resources).toEqual([]);
    expect(page.total).toBe(10);
    expect(page.nextUrl).toBeUndefined();
  });

  it('nextPage: follows nextUrl, or returns null when there is none', async () => {
    const { client, calls } = setup([json({ resourceType: 'Bundle', type: 'searchset', entry: [] })]);
    const next = await client.nextPage<Patient>({ resources: [], included: [], nextUrl: '/api/fhir?_getpages=abc' });
    expect(calls[0]!.url).toBe('/api/fhir?_getpages=abc');
    expect(next?.resources).toEqual([]);
    expect(await client.nextPage<Patient>({ resources: [], included: [] })).toBeNull();
  });

  it('search exposes prevUrl and prevPage follows it', async () => {
    const { client, calls } = setup([
      json({ resourceType: 'Bundle', type: 'searchset', link: [{ relation: 'previous', url: '/api/fhir?_getpagesoffset=0' }] }),
      json({ resourceType: 'Bundle', type: 'searchset', entry: [] }),
    ]);
    const page = await client.search<Patient>('Patient');
    expect(page.prevUrl).toBe('/api/fhir?_getpagesoffset=0');
    await client.prevPage<Patient>(page);
    expect(calls[1]!.url).toBe('/api/fhir?_getpagesoffset=0');
    expect(await client.prevPage<Patient>({ resources: [], included: [] })).toBeNull();
  });

  it('create: POSTs with Content-Type and If-None-Exist; created reflects 201 vs 200', async () => {
    const { client, calls } = setup([
      json({ ...patient, id: '9' }, 201, { ETag: 'W/"1"' }),
      json({ ...patient, id: '7' }, 200),
    ]);
    const a = await client.create<Patient>({ resourceType: 'Patient' }, { ifNoneExist: 'identifier=s|1' });
    expect(calls[0]!.url).toBe('/api/fhir/Patient');
    expect(calls[0]!.init.method).toBe('POST');
    expect(header(calls[0]!, 'Content-Type')).toBe('application/fhir+json');
    expect(header(calls[0]!, 'If-None-Exist')).toBe('identifier=s|1');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ resourceType: 'Patient' });
    expect(a).toMatchObject({ created: true, etag: 'W/"1"' });
    expect(a.resource.id).toBe('9');
    const b = await client.create<Patient>({ resourceType: 'Patient' }, { ifNoneExist: 'identifier=s|1' });
    expect(b.created).toBe(false);
    expect(b.resource.id).toBe('7');
  });

  it('update: PUTs Type/id with If-Match', async () => {
    const { client, calls } = setup([json(patient, 200, { ETag: 'W/"3"' })]);
    const res = await client.update<Patient>({ ...patient, id: '1' }, { ifMatch: 'W/"2"' });
    expect(calls[0]!.url).toBe('/api/fhir/Patient/1');
    expect(calls[0]!.init.method).toBe('PUT');
    expect(header(calls[0]!, 'If-Match')).toBe('W/"2"');
    expect(res.etag).toBe('W/"3"');
  });

  it('transaction: sends Prefer return=representation only when asked', async () => {
    const response: Bundle = { resourceType: 'Bundle', type: 'transaction-response' };
    const { client, calls } = setup([json(response), json(response)]);
    await client.transaction({ resourceType: 'Bundle', type: 'transaction', entry: [] }, { prefer: 'representation' });
    await client.transaction({ resourceType: 'Bundle', type: 'transaction', entry: [] });
    expect(header(calls[0]!, 'Prefer')).toBe('return=representation');
    expect(header(calls[1]!, 'Prefer')).toBeNull();
  });

  it('transaction: POSTs the bundle to the base URL', async () => {
    const response: Bundle = { resourceType: 'Bundle', type: 'transaction-response' };
    const { client, calls } = setup([json(response)]);
    const res = await client.transaction({ resourceType: 'Bundle', type: 'transaction', entry: [] });
    expect(calls[0]!.url).toBe('/api/fhir');
    expect(calls[0]!.init.method).toBe('POST');
    expect(res.type).toBe('transaction-response');
  });

  it('remove: DELETEs Type/id with optional params', async () => {
    const { client, calls } = setup([new Response(null, { status: 204 })]);
    await client.remove('Patient', '1', { params: { _cascade: 'delete' } });
    expect(calls[0]!.url).toBe('/api/fhir/Patient/1?_cascade=delete');
    expect(calls[0]!.init.method).toBe('DELETE');
  });

  it('throws FhirError on non-2xx responses', async () => {
    const { client } = setup([
      json({ resourceType: 'OperationOutcome', issue: [{ code: 'conflict', diagnostics: 'Version mismatch' }] }, 412),
    ]);
    const err = await client.update<Patient>({ ...patient, id: '1' }, { ifMatch: 'W/"1"' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(FhirError);
    expect((err as FhirError).kind).toBe('conflict');
    expect((err as FhirError).message).toBe('Version mismatch');
  });

  it('throws FhirError(unavailable) on network errors', async () => {
    const { client } = setup([new TypeError('fetch failed')]);
    const err = await client.read('Patient', '1').catch((e: unknown) => e);
    expect((err as FhirError).kind).toBe('unavailable');
  });

  it('propagates AbortError untouched and forwards the signal', async () => {
    const abort = new DOMException('aborted', 'AbortError');
    const { client, calls } = setup([abort]);
    const controller = new AbortController();
    const err = await client.read('Patient', '1', { signal: controller.signal }).catch((e: unknown) => e);
    expect(err).toBe(abort);
    expect(err).not.toBeInstanceOf(FhirError);
    expect(calls[0]!.init.signal).toBe(controller.signal);
  });

  it('supports a custom baseUrl', async () => {
    const calls: string[] = [];
    const client = createFhirClient({
      baseUrl: 'http://test/api/fhir/',
      fetch: (async (url: string | URL | Request) => {
        calls.push(String(url));
        return json(patient);
      }) as typeof fetch,
    });
    await client.read('Patient', '1');
    expect(calls[0]).toBe('http://test/api/fhir/Patient/1');
  });
});

describe('createFhirClient hedging', () => {
  it('search with hedgeAfterMs sends a duplicate GET when the first stalls and uses the faster one', async () => {
    vi.useFakeTimers();
    try {
      const signals: AbortSignal[] = [];
      const fetchImpl = vi.fn((_url: string | URL | Request, init?: RequestInit) => {
        signals.push(init!.signal as AbortSignal);
        // First call stalls forever; the duplicate answers.
        return signals.length === 1
          ? new Promise<Response>(() => {})
          : Promise.resolve(json({ resourceType: 'Bundle', type: 'searchset', total: 1, entry: [{ resource: patient }] }));
      }) as unknown as typeof fetch;
      const client = createFhirClient({ fetch: fetchImpl });
      const p = client.search<Patient>('Patient', { _count: '20' }, { hedgeAfterMs: 2000 });
      await vi.advanceTimersByTimeAsync(2000);
      const page = await p;
      expect(fetchImpl).toHaveBeenCalledTimes(2);
      expect(page.resources.map((r) => r.id)).toEqual(['1']);
      expect(signals[0]!.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('without hedgeAfterMs a stalled read is never duplicated', async () => {
    vi.useFakeTimers();
    try {
      const fetchImpl = vi.fn(() => new Promise<Response>(() => {})) as unknown as typeof fetch;
      const client = createFhirClient({ fetch: fetchImpl });
      void client.read<Patient>('Patient', '1');
      await vi.advanceTimersByTimeAsync(10_000);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
