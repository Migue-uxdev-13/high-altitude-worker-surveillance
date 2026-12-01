import type { Bundle, FhirResource, Resource } from 'fhir/r4';
import { toFhirError } from './errors';
import { hedge } from './hedge';

/** Thin typed FHIR R4 client over fetch (contracts/fhir-client.md). */

export interface SearchPage<T extends Resource> {
  resources: T[];
  included: Resource[];
  total?: number;
  nextUrl?: string;
  prevUrl?: string;
}

type Params = Record<string, string | string[]>;
type Opts = { signal?: AbortSignal };
/** Reads only: start a duplicate request when the first has not answered after this many ms (hedge.ts). */
type ReadOpts = Opts & { hedgeAfterMs?: number };

const FHIR_JSON = 'application/fhir+json';

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function toQuery(params?: Params): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const v of Array.isArray(value) ? value : [value]) search.append(key, v);
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export function createFhirClient(options: { baseUrl?: string; fetch?: typeof fetch } = {}) {
  const baseUrl = (options.baseUrl ?? '/api/fhir').replace(/\/+$/, '');
  const fetchImpl: typeof fetch = options.fetch ?? ((input, init) => fetch(input, init));

  async function send(
    url: string,
    init: Omit<RequestInit, 'headers'> & { headers?: Record<string, string>; hedgeAfterMs?: number } = {},
  ) {
    const { hedgeAfterMs, ...rest } = init;
    // HAPI reuses identical search results for up to 60 s; no-cache makes reads reflect recent writes.
    const headers: Record<string, string> = { Accept: FHIR_JSON, 'Cache-Control': 'no-cache', ...rest.headers };
    if (rest.body !== undefined) headers['Content-Type'] = FHIR_JSON;
    const attempt = (signal?: AbortSignal | null) => fetchImpl(url, { ...rest, headers, signal });
    // Never hedge writes: a duplicate POST/PUT/DELETE would be applied twice.
    const canHedge = hedgeAfterMs !== undefined && (rest.method ?? 'GET') === 'GET';
    let response: Response;
    try {
      response = canHedge ? await hedge(attempt, hedgeAfterMs, rest.signal) : await attempt(rest.signal);
    } catch (error) {
      if (isAbort(error)) throw error;
      throw await toFhirError(error);
    }
    if (!response.ok) throw await toFhirError(response);
    return response;
  }

  async function body<T>(response: Response): Promise<T | undefined> {
    const text = await response.text();
    return text ? (JSON.parse(text) as T) : undefined;
  }

  function toPage<T extends Resource>(bundle: Bundle | undefined): SearchPage<T> {
    const entries = bundle?.entry ?? [];
    return {
      resources: entries
        .filter((e) => e.resource && e.search?.mode !== 'include')
        .map((e) => e.resource as unknown as T),
      included: entries.filter((e) => e.resource && e.search?.mode === 'include').map((e) => e.resource as Resource),
      total: bundle?.total,
      nextUrl: bundle?.link?.find((l) => l.relation === 'next')?.url,
      prevUrl: bundle?.link?.find((l) => l.relation === 'previous' || l.relation === 'prev')?.url,
    };
  }

  return {
    async read<T extends Resource>(type: T['resourceType'], id: string, opts: ReadOpts = {}) {
      const res = await send(`${baseUrl}/${type}/${encodeURIComponent(id)}`, opts);
      return { resource: (await body<T>(res)) as T, etag: res.headers.get('ETag') ?? undefined };
    },

    async search<T extends Resource>(type: T['resourceType'], params?: Params, opts: ReadOpts = {}) {
      const res = await send(`${baseUrl}/${type}${toQuery(params)}`, opts);
      return toPage<T>(await body<Bundle>(res));
    },

    async nextPage<T extends Resource>(page: SearchPage<T>, opts: ReadOpts = {}): Promise<SearchPage<T> | null> {
      if (!page.nextUrl) return null;
      const res = await send(page.nextUrl, opts);
      return toPage<T>(await body<Bundle>(res));
    },

    async prevPage<T extends Resource>(page: SearchPage<T>, opts: ReadOpts = {}): Promise<SearchPage<T> | null> {
      if (!page.prevUrl) return null;
      const res = await send(page.prevUrl, opts);
      return toPage<T>(await body<Bundle>(res));
    },

    async create<T extends Resource>(resource: T, opts: Opts & { ifNoneExist?: string } = {}) {
      const headers: Record<string, string> = {};
      if (opts.ifNoneExist) headers['If-None-Exist'] = opts.ifNoneExist;
      const res = await send(`${baseUrl}/${resource.resourceType}`, {
        method: 'POST',
        body: JSON.stringify(resource),
        headers,
        signal: opts.signal,
      });
      return {
        resource: (await body<T>(res)) ?? resource,
        etag: res.headers.get('ETag') ?? undefined,
        created: res.status === 201,
      };
    },

    async update<T extends Resource>(resource: T & { id: string }, opts: Opts & { ifMatch?: string } = {}) {
      const headers: Record<string, string> = {};
      if (opts.ifMatch) headers['If-Match'] = opts.ifMatch;
      const res = await send(`${baseUrl}/${resource.resourceType}/${encodeURIComponent(resource.id)}`, {
        method: 'PUT',
        body: JSON.stringify(resource),
        headers,
        signal: opts.signal,
      });
      return { resource: (await body<T>(res)) ?? resource, etag: res.headers.get('ETag') ?? undefined };
    },

    /** `prefer: 'representation'` asks the server to return each resource with its ETag (spec 005 R2). */
    async transaction(bundle: Bundle, opts: Opts & { prefer?: 'representation' } = {}): Promise<Bundle> {
      const res = await send(baseUrl, {
        method: 'POST',
        body: JSON.stringify(bundle),
        signal: opts.signal,
        headers: opts.prefer ? { Prefer: 'return=representation' } : undefined,
      });
      return (await body<Bundle>(res)) as Bundle;
    },

    async remove(type: FhirResource['resourceType'] | string, id: string, opts: Opts & { params?: Record<string, string> } = {}) {
      await send(`${baseUrl}/${type}/${encodeURIComponent(id)}${toQuery(opts.params)}`, {
        method: 'DELETE',
        signal: opts.signal,
      });
    },
  };
}

export type FhirClient = ReturnType<typeof createFhirClient>;

/** Default client: all traffic goes through the same-origin proxy. */
export const fhirClient = createFhirClient();
