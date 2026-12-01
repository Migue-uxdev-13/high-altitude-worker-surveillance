/**
 * Core of the FHIR proxy (contracts/fhir-proxy.md). Pure Request -> Response so it can be
 * shared by the Vercel function (api/fhir.ts), the Vite dev plugin and the tests.
 * The FHIR token and base URL never leave this module: they are not included in any response.
 */

export interface ProxyEnv {
  FHIR_BASE_URL?: string;
  FHIR_TOKEN?: string;
  FHIR_TIMEOUT_MS?: string;
}

const MOUNT = '/api/fhir';
const DEFAULT_TIMEOUT_MS = 55_000;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);
const REQUEST_HEADERS = ['accept', 'cache-control', 'content-type', 'if-match', 'if-none-exist', 'if-none-match', 'prefer'];
const RESPONSE_HEADERS = ['content-type', 'etag', 'last-modified'];
const REWRITTEN_RESPONSE_HEADERS = ['location', 'content-location'];

type IssueCode = 'not-supported' | 'invalid' | 'security' | 'timeout' | 'transient';

function operationOutcome(status: number, code: IssueCode, diagnostics: string): Response {
  return new Response(
    JSON.stringify({
      resourceType: 'OperationOutcome',
      issue: [{ severity: 'error', code, diagnostics }],
    }),
    { status, headers: { 'Content-Type': 'application/fhir+json; charset=utf-8' } },
  );
}

/**
 * Resolves the FHIR path. Locally the request arrives as `/api/fhir/{path}`. On Vercel the function
 * receives the original URL *plus* the internal `path` param added by the rewrite
 * (`/api/fhir/Patient?path=Patient&...`), or only the rewritten form (`/api/fhir?path=...`).
 * The internal `path` param is always removed before forwarding.
 */
function resolveTarget(url: URL): { path: string; search: string } {
  const params = new URLSearchParams(url.search);
  const paramPath = params.get('path') ?? '';
  params.delete('path');
  const path = url.pathname.startsWith(`${MOUNT}/`)
    ? decodeURIComponent(url.pathname.slice(MOUNT.length + 1))
    : paramPath;
  const search = params.toString();
  return { path, search: search ? `?${search}` : '' };
}

function isValidPath(path: string): boolean {
  if (path === '') return true;
  if (path.startsWith('/') || path.includes('://') || path.includes('\\')) return false;
  return !path.split('/').some((segment) => segment === '..' || segment === '.');
}

/** Minimum length for the last base-path segment to be treated as a tenant id and masked. */
const MIN_TENANT_LENGTH = 12;

/**
 * Replaces every absolute server URL with the proxy mount, strips the bare host origin, and masks
 * the tenant id (last base-path segment), which HAPI also echoes in OperationOutcome messages.
 */
function makeRewriter(baseUrl: string): (text: string) => string {
  const base = new URL(baseUrl);
  const basePath = base.pathname.replace(/\/$/, '');
  const variants = [`https://${base.host}${basePath}`, `http://${base.host}${basePath}`];
  const origins = [`https://${base.host}`, `http://${base.host}`];
  const tenant = basePath.split('/').pop() ?? '';
  return (text) => {
    let out = text;
    for (const v of variants) out = out.split(v).join(MOUNT);
    for (const o of origins) out = out.split(o).join('');
    if (tenant.length >= MIN_TENANT_LENGTH) out = out.split(tenant).join('[tenant]');
    return out;
  };
}

function isJson(contentType: string | null): boolean {
  return !!contentType && /application\/(fhir\+)?json/i.test(contentType);
}

export async function handleFhirProxy(
  request: Request,
  env: ProxyEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return operationOutcome(405, 'not-supported', `Method ${method} not allowed`);
  }

  const { path, search } = resolveTarget(new URL(request.url));
  if (!isValidPath(path)) {
    return operationOutcome(400, 'invalid', 'Invalid FHIR path');
  }

  const baseUrl = env.FHIR_BASE_URL?.trim().replace(/\/+$/, '');
  const token = env.FHIR_TOKEN?.trim();
  if (!baseUrl || !token) {
    return operationOutcome(502, 'security', 'FHIR proxy is not configured');
  }

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  headers.set('Authorization', `Bearer ${token}`);

  const timeoutMs = Number(env.FHIR_TIMEOUT_MS) > 0 ? Number(env.FHIR_TIMEOUT_MS) : DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  // When the browser gives up on a read (e.g. the losing copy of a hedged read), stop waiting
  // upstream too. Writes are never cut short: once sent, the server should finish them.
  const onClientAbort = () => controller.abort();
  if (method === 'GET') {
    if (request.signal.aborted) onClientAbort();
    else request.signal.addEventListener('abort', onClientAbort, { once: true });
  }

  let upstream: Response;
  try {
    upstream = await fetchImpl(`${baseUrl}${path ? `/${path}` : ''}${search}`, {
      method,
      headers,
      body: METHODS_WITH_BODY.has(method) ? await request.arrayBuffer() : undefined,
      signal: controller.signal,
    });
  } catch {
    // Never echo the underlying error: it may contain the base URL.
    if (timedOut) return operationOutcome(504, 'timeout', 'FHIR server did not respond in time');
    if (controller.signal.aborted) return operationOutcome(499, 'transient', 'Client closed the request');
    return operationOutcome(503, 'transient', 'FHIR server unavailable');
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener('abort', onClientAbort);
  }

  if (upstream.status === 401 || upstream.status === 403) {
    return operationOutcome(502, 'security', 'FHIR server rejected the proxy credentials');
  }

  const rewrite = makeRewriter(baseUrl);
  const responseHeaders = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) responseHeaders.set(name, value);
  }
  for (const name of REWRITTEN_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) responseHeaders.set(name, rewrite(value));
  }

  const nullBody = upstream.status === 204 || upstream.status === 304 || method === 'HEAD';
  if (nullBody) {
    return new Response(null, { status: upstream.status, headers: responseHeaders });
  }

  const raw = await upstream.arrayBuffer();
  const body =
    raw.byteLength > 0 && isJson(upstream.headers.get('content-type'))
      ? rewrite(new TextDecoder().decode(raw))
      : raw.byteLength > 0
        ? raw
        : null;
  return new Response(body, { status: upstream.status, headers: responseHeaders });
}
