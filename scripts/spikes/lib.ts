/**
 * Shared helpers for the spike scripts (T031, T032).
 * Pure helpers are unit tested in lib.test.ts; the HTTP client is a thin fetch wrapper.
 * Secret safety: nothing here prints headers, the token or the base URL; every string that
 * reaches stdout goes through `redact` / `toRelative`.
 */

export const REQUEST_TIMEOUT_MS = 90_000;

export interface SpikeRecord {
  question: string;
  /** `METHOD relative-path`, never the base URL or any header. */
  request: string;
  observed: string;
  conclusion: string;
}

export interface CliOptions {
  runs: number;
  viaProxy?: string;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const hi = sorted[mid] as number;
  return sorted.length % 2 === 1 ? hi : ((sorted[mid - 1] as number) + hi) / 2;
}

export function max(values: readonly number[]): number {
  return values.length === 0 ? NaN : Math.max(...values);
}

/** Parses `--runs N` and `--via-proxy <url>`; throws on invalid input. */
export function parseArgs(argv: readonly string[]): CliOptions {
  const opts: CliOptions = { runs: 3 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--runs') {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n < 1) throw new Error('--runs expects a positive integer');
      opts.runs = n;
    } else if (arg === '--via-proxy') {
      const url = argv[++i];
      if (!url || url.startsWith('--')) throw new Error('--via-proxy expects a URL');
      opts.viaProxy = url.replace(/\/+$/, '');
    } else {
      throw new Error(`Unknown argument: ${String(arg)}`);
    }
  }
  return opts;
}

/** Replaces every occurrence of each secret (token, base URL) with a placeholder. */
export function redact(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length > 0) out = out.split(secret).join('[redacted]');
  }
  return out;
}

/** Strips the base URL from an absolute URL, leaving a relative path. */
export function toRelative(url: string, baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  if (url.startsWith(`${base}/`)) return url.slice(base.length + 1);
  if (url === base) return '';
  return url;
}

export function truncate(text: string, limit = 300): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > limit ? `${flat.slice(0, limit)}...` : flat;
}

/** Short human summary of a FHIR response body (OperationOutcome diagnostics, Bundle size...). */
export function summarizeBody(body: unknown): string {
  if (typeof body === 'string') return body ? truncate(body) : 'empty body';
  if (body === null || typeof body !== 'object') return 'empty body';
  const b = body as {
    resourceType?: string;
    type?: string;
    total?: number;
    entry?: unknown[];
    issue?: { severity?: string; code?: string; diagnostics?: string; details?: { text?: string } }[];
  };
  if (b.resourceType === 'OperationOutcome') {
    const issues = (b.issue ?? []).map(
      (i) => `${i.severity ?? '?'}/${i.code ?? '?'}: ${i.diagnostics ?? i.details?.text ?? 'no details'}`,
    );
    return truncate(`OperationOutcome ${issues.join(' | ')}`);
  }
  if (b.resourceType === 'Bundle') {
    return `Bundle ${b.type ?? '?'} with ${b.entry?.length ?? 0} entries${
      b.total !== undefined ? ` (total ${b.total})` : ''
    }`;
  }
  return b.resourceType ?? 'JSON body';
}

/** Renders one SpikeRecord as a Markdown section, redacting any secret that slipped in. */
export function formatRecord(record: SpikeRecord, secrets: readonly string[] = []): string {
  const text = [
    `### ${record.question}`,
    '',
    `- **Request:** \`${record.request}\``,
    `- **Observed:** ${record.observed}`,
    `- **Conclusion:** ${record.conclusion}`,
    '',
  ].join('\n');
  return redact(text, secrets);
}

export function formatSeconds(seconds: number, digits = 2): string {
  return Number.isFinite(seconds) ? seconds.toFixed(digits) : 'n/a';
}

export interface Env {
  baseUrl: string;
  token: string;
}

/** Reads FHIR_BASE_URL / FHIR_TOKEN; reports only the variable names when missing. */
export function readEnv(env: NodeJS.ProcessEnv = process.env): Env {
  const missing = ['FHIR_BASE_URL', 'FHIR_TOKEN'].filter((name) => !env[name]);
  if (missing.length > 0) {
    console.error(`Missing environment variable(s): ${missing.join(', ')}`);
    process.exit(1);
  }
  return {
    baseUrl: (env.FHIR_BASE_URL as string).replace(/\/+$/, ''),
    token: env.FHIR_TOKEN as string,
  };
}

export interface FhirResponse {
  status: number;
  body: unknown;
  /** Elapsed wall time in seconds. */
  seconds: number;
}

export interface RequestOptions {
  body?: unknown;
  /** Absolute URL to use instead of `<base>/<path>` (e.g. a Bundle `next` link or the proxy). */
  absoluteUrl?: string;
  /** Skip the Authorization header (used for the proxy, which injects the token itself). */
  noAuth?: boolean;
  /** Extra request headers (e.g. `Cache-Control: no-cache` to bypass HAPI's search cache). */
  headers?: Record<string, string>;
}

export interface FhirClient {
  request(method: string, path: string, options?: RequestOptions): Promise<FhirResponse>;
  /** Strips secrets from text before printing. */
  safe(text: string): string;
  /** Relative form of a URL (base URL removed). */
  relative(url: string): string;
}

export function createClient({ baseUrl, token }: Env): FhirClient {
  const secrets = [token, baseUrl];
  return {
    async request(method, path, options = {}) {
      const headers: Record<string, string> = { Accept: 'application/fhir+json', ...options.headers };
      if (!options.noAuth) headers.Authorization = `Bearer ${token}`;
      if (options.body !== undefined) headers['Content-Type'] = 'application/fhir+json';
      const url = options.absoluteUrl ?? `${baseUrl}/${path}`;
      const start = performance.now();
      const res = await fetch(url, {
        method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const text = await res.text();
      const seconds = (performance.now() - start) / 1000;
      let body: unknown = text;
      try {
        body = text ? JSON.parse(text) : '';
      } catch {
        /* keep raw text */
      }
      return { status: res.status, body, seconds };
    },
    safe: (text) => redact(text, secrets),
    relative: (url) => toRelative(url, baseUrl),
  };
}
