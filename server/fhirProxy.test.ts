import { describe, expect, it, vi } from 'vitest';
import { handleFhirProxy, type ProxyEnv } from './fhirProxy';

const BASE = 'https://fhir.example.org/fhir/tenant123';
const TOKEN = 'secret-token-abc';
const env: ProxyEnv = { FHIR_BASE_URL: BASE, FHIR_TOKEN: TOKEN, FHIR_TIMEOUT_MS: '1000' };

type Call = { url: string; init: RequestInit };

function fakeFetch(response: Response | (() => Response | Promise<Response>)) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return typeof response === 'function' ? response() : response.clone();
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/fhir+json', ...headers },
  });
}

const req = (path: string, init?: RequestInit) => new Request(`http://localhost${path}`, init);

async function outcome(res: Response) {
  const body = (await res.json()) as {
    resourceType: string;
    issue: { code: string; diagnostics: string }[];
  };
  expect(body.resourceType).toBe('OperationOutcome');
  return body.issue[0]!;
}

describe('handleFhirProxy — routing and forwarding', () => {
  it('forwards a local-style path (/api/fhir/...) with query unchanged and adds the token', async () => {
    const { fn, calls } = fakeFetch(json({ resourceType: 'Bundle' }));
    const res = await handleFhirProxy(req('/api/fhir/Patient?name=Tremblay&_count=20'), env, fn);
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(1);
    const target = new URL(calls[0]!.url);
    expect(`${target.origin}${target.pathname}`).toBe(`${BASE}/Patient`);
    expect(target.searchParams.get('name')).toBe('Tremblay');
    expect(target.searchParams.get('_count')).toBe('20');
    expect(new Headers(calls[0]!.init.headers).get('Authorization')).toBe(`Bearer ${TOKEN}`);
  });

  it('takes the path from the Vercel rewrite param and removes it before forwarding', async () => {
    const { fn, calls } = fakeFetch(json({ resourceType: 'Patient', id: '1' }));
    await handleFhirProxy(req('/api/fhir?path=Patient/1/$everything&_count=5'), env, fn);
    const target = new URL(calls[0]!.url);
    expect(target.pathname).toBe('/fhir/tenant123/Patient/1/$everything');
    expect(target.searchParams.has('path')).toBe(false);
    expect(target.searchParams.get('_count')).toBe('5');
  });

  it('handles the Vercel form: original pathname plus the internal path param', async () => {
    const { fn, calls } = fakeFetch(json({ resourceType: 'Bundle' }));
    await handleFhirProxy(req('/api/fhir/Patient?_summary=count&path=Patient'), env, fn);
    const target = new URL(calls[0]!.url);
    expect(target.pathname).toBe('/fhir/tenant123/Patient');
    expect(target.searchParams.has('path')).toBe(false);
    expect(target.searchParams.get('_summary')).toBe('count');
  });

  it('forwards root requests (transactions and paging links)', async () => {
    const { fn, calls } = fakeFetch(json({ resourceType: 'Bundle' }));
    await handleFhirProxy(req('/api/fhir?_getpages=abc&_getpagesoffset=20'), env, fn);
    const target = new URL(calls[0]!.url);
    expect(`${target.origin}${target.pathname}`).toBe(BASE);
    expect(target.searchParams.get('_getpages')).toBe('abc');
  });

  it.each(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])('allows %s', async (method) => {
    const { fn } = fakeFetch(new Response(null, { status: 204 }));
    const body = ['POST', 'PUT', 'PATCH'].includes(method) ? '{}' : undefined;
    const res = await handleFhirProxy(req('/api/fhir/Patient/1', { method, body }), env, fn);
    expect(res.status).toBe(204);
  });

  it('rejects other methods with 405', async () => {
    const { fn, calls } = fakeFetch(json({}));
    const res = await handleFhirProxy(req('/api/fhir/Patient', { method: 'OPTIONS' }), env, fn);
    expect(res.status).toBe(405);
    expect((await outcome(res)).code).toBe('not-supported');
    expect(calls).toHaveLength(0);
  });

  it.each([
    '/api/fhir?path=https://evil.example.com/x',
    '/api/fhir?path=../admin',
    '/api/fhir?path=Patient/../../x',
    '/api/fhir?path=/Patient',
    '/api/fhir?path=Patient%5C..%5Cx',
  ])('rejects invalid path %s with 400 and never calls upstream', async (path) => {
    const { fn, calls } = fakeFetch(json({}));
    const res = await handleFhirProxy(req(path), env, fn);
    expect(res.status).toBe(400);
    expect((await outcome(res)).code).toBe('invalid');
    expect(calls).toHaveLength(0);
  });

  it('forwards only allow-listed request headers', async () => {
    const { fn, calls } = fakeFetch(json({}));
    await handleFhirProxy(
      req('/api/fhir/Patient/1', {
        method: 'PUT',
        body: '{}',
        headers: {
          Accept: 'application/fhir+json',
          'Content-Type': 'application/fhir+json',
          'If-Match': 'W/"3"',
          'If-None-Exist': 'identifier=x|1',
          Prefer: 'return=representation',
          'Cache-Control': 'no-cache',
          Authorization: 'Bearer attacker',
          Cookie: 'a=b',
        },
      }),
      env,
      fn,
    );
    const h = new Headers(calls[0]!.init.headers);
    expect(h.get('If-Match')).toBe('W/"3"');
    expect(h.get('If-None-Exist')).toBe('identifier=x|1');
    expect(h.get('Prefer')).toBe('return=representation');
    expect(h.get('Cache-Control')).toBe('no-cache');
    expect(h.get('Content-Type')).toBe('application/fhir+json');
    expect(h.get('Authorization')).toBe(`Bearer ${TOKEN}`);
    expect(h.get('Cookie')).toBeNull();
  });

  it('sends a body only for POST, PUT and PATCH', async () => {
    const { fn, calls } = fakeFetch(json({}));
    await handleFhirProxy(req('/api/fhir/Patient', { method: 'POST', body: '{"a":1}' }), env, fn);
    await handleFhirProxy(req('/api/fhir/Patient/1', { method: 'DELETE' }), env, fn);
    expect(new TextDecoder().decode(calls[0]!.init.body as ArrayBuffer)).toBe('{"a":1}');
    expect(calls[1]!.init.body).toBeUndefined();
  });
});

describe('handleFhirProxy — responses', () => {
  it('rewrites the base URL (https and http) and the bare host origin in JSON bodies', async () => {
    const httpBase = BASE.replace('https://', 'http://');
    const { fn } = fakeFetch(
      json({
        resourceType: 'Bundle',
        link: [{ relation: 'next', url: `${BASE}?_getpages=abc` }],
        entry: [{ fullUrl: `${httpBase}/Patient/1` }],
        implementation: { url: 'http://fhir.example.org/fhir' },
      }),
    );
    const res = await handleFhirProxy(req('/api/fhir/Patient'), env, fn);
    const text = await res.text();
    expect(text).toContain('"/api/fhir?_getpages=abc"');
    expect(text).toContain('"/api/fhir/Patient/1"');
    expect(text).toContain('"/fhir"');
    expect(text).not.toContain('fhir.example.org');
    expect(text).not.toContain('tenant123');
  });

  it('rewrites Location and Content-Location and passes ETag through, dropping other headers', async () => {
    const { fn } = fakeFetch(
      json({ resourceType: 'Patient', id: '9' }, 201, {
        Location: `${BASE}/Patient/9/_history/1`,
        'Content-Location': `${BASE}/Patient/9/_history/1`,
        ETag: 'W/"1"',
        'Last-Modified': 'Mon, 30 Nov 2026 10:00:00 GMT',
        'X-Powered-By': 'HAPI',
      }),
    );
    const res = await handleFhirProxy(
      req('/api/fhir/Patient', { method: 'POST', body: '{}' }),
      env,
      fn,
    );
    expect(res.status).toBe(201);
    expect(res.headers.get('Location')).toBe('/api/fhir/Patient/9/_history/1');
    expect(res.headers.get('Content-Location')).toBe('/api/fhir/Patient/9/_history/1');
    expect(res.headers.get('ETag')).toBe('W/"1"');
    expect(res.headers.get('Last-Modified')).toBeTruthy();
    expect(res.headers.get('X-Powered-By')).toBeNull();
  });

  it('masks a long tenant id echoed in server messages', async () => {
    const longBase = 'https://fhir.example.org/fhir/zlakTenantId0123456789';
    const { fn } = fakeFetch(
      json(
        {
          resourceType: 'OperationOutcome',
          issue: [
            {
              code: 'invalid',
              diagnostics: 'Unknown search parameter "x" in tenant "zlakTenantId0123456789"',
            },
          ],
        },
        400,
      ),
    );
    const res = await handleFhirProxy(
      req('/api/fhir/Patient?x=1'),
      { ...env, FHIR_BASE_URL: longBase },
      fn,
    );
    const text = await res.text();
    expect(text).toContain('in tenant \\"[tenant]\\"');
    expect(text).not.toContain('zlakTenantId0123456789');
  });

  it('passes through empty responses', async () => {
    const { fn } = fakeFetch(new Response(null, { status: 204 }));
    const res = await handleFhirProxy(req('/api/fhir/Patient/1', { method: 'DELETE' }), env, fn);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
  });

  it('passes upstream FHIR errors through unchanged (e.g. 412 conflict)', async () => {
    const { fn } = fakeFetch(
      json({ resourceType: 'OperationOutcome', issue: [{ code: 'conflict' }] }, 412),
    );
    const res = await handleFhirProxy(
      req('/api/fhir/Patient/1', { method: 'PUT', body: '{}' }),
      env,
      fn,
    );
    expect(res.status).toBe(412);
  });
});

describe('handleFhirProxy — own errors', () => {
  it.each([
    { label: 'missing token', partialEnv: { FHIR_BASE_URL: BASE } },
    { label: 'missing base URL', partialEnv: { FHIR_TOKEN: TOKEN } },
  ])('returns 502 security when misconfigured ($label)', async ({ partialEnv }) => {
    const { fn, calls } = fakeFetch(json({}));
    const res = await handleFhirProxy(req('/api/fhir/Patient'), partialEnv as ProxyEnv, fn);
    expect(res.status).toBe(502);
    expect((await outcome(res)).code).toBe('security');
    expect(calls).toHaveLength(0);
  });

  it.each([401, 403])('maps upstream %i to 502 security', async (status) => {
    const { fn } = fakeFetch(json({ error: 'nope' }, status));
    const res = await handleFhirProxy(req('/api/fhir/Patient'), env, fn);
    expect(res.status).toBe(502);
    expect((await outcome(res)).code).toBe('security');
  });

  it('returns 504 timeout when upstream exceeds FHIR_TIMEOUT_MS', async () => {
    const slow = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    ) as unknown as typeof fetch;
    const res = await handleFhirProxy(
      req('/api/fhir/Patient'),
      { ...env, FHIR_TIMEOUT_MS: '20' },
      slow,
    );
    expect(res.status).toBe(504);
    expect((await outcome(res)).code).toBe('timeout');
  });

  it('returns 503 transient on network errors', async () => {
    const failing = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    const res = await handleFhirProxy(req('/api/fhir/Patient'), env, failing);
    expect(res.status).toBe(503);
    expect((await outcome(res)).code).toBe('transient');
  });

  it('never leaks the token or base URL in own error messages', async () => {
    const cases: Response[] = [];
    const failing = vi.fn(async () => {
      throw new TypeError(`connect failed to ${BASE} with ${TOKEN}`);
    }) as unknown as typeof fetch;
    cases.push(await handleFhirProxy(req('/api/fhir/Patient'), env, failing));
    cases.push(await handleFhirProxy(req('/api/fhir?path=../x'), env, failing));
    cases.push(await handleFhirProxy(req('/api/fhir/Patient', { method: 'HEAD' }), env, failing));
    for (const res of cases) {
      const text = await res.text();
      expect(text).not.toContain(TOKEN);
      expect(text).not.toContain('fhir.example.org');
    }
  });
});

describe('handleFhirProxy client cancellation', () => {
  const hanging = () => {
    const upstream: { signal?: AbortSignal } = {};
    const fn = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          upstream.signal = init?.signal ?? undefined;
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    ) as unknown as typeof fetch;
    return { fn, upstream };
  };

  it('aborts the upstream GET when the browser cancels and answers 499', async () => {
    const { fn, upstream } = hanging();
    const client = new AbortController();
    const pending = handleFhirProxy(req('/api/fhir/Patient', { signal: client.signal }), { ...env, FHIR_TIMEOUT_MS: '60000' }, fn);
    await vi.waitFor(() => expect(upstream.signal).toBeDefined());
    client.abort();
    const res = await pending;
    expect(upstream.signal!.aborted).toBe(true);
    expect(res.status).toBe(499);
  });

  it('does not cut a write short when the browser cancels', async () => {
    const { fn, upstream } = hanging();
    const client = new AbortController();
    void handleFhirProxy(
      req('/api/fhir/Patient', { method: 'POST', body: '{}', signal: client.signal }),
      { ...env, FHIR_TIMEOUT_MS: '60000' },
      fn,
    );
    await vi.waitFor(() => expect(upstream.signal).toBeDefined());
    client.abort();
    await new Promise((r) => setTimeout(r, 10));
    expect(upstream.signal!.aborted).toBe(false);
  });
});
