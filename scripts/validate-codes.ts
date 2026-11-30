/**
 * Validates every code of the catalog (src/fhir/codes.ts) against tx.fhir.org with `$lookup`.
 * Contract: specs/001-foundations/contracts/cli-scripts.md. Only network target: tx.fhir.org.
 */
import { pathToFileURL } from 'node:url';
import {
  CODE_CATALOG,
  CODE_GROUPS,
  type CodeConcept,
  type CodeGroup,
  type CodeRef,
} from '../src/fhir/codes.ts';

export const TX_BASE = 'https://tx.fhir.org/r4';
export const DELAY_MS = 200;
export const TIMEOUT_MS = 20_000;

export type ValidationStatus = 'valid' | 'invalid' | 'unverifiable';

export interface ValidationResult {
  concept: { key: string; system: string; code: string };
  status: ValidationStatus;
  officialDisplay?: string;
  detail: string;
}

export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<{ status: number; json(): Promise<unknown> }>;

interface ParametersLike {
  resourceType?: string;
  parameter?: { name?: string; valueString?: string }[];
  issue?: { code?: string; details?: { text?: string }; diagnostics?: string }[];
}

export function lookupUrl(ref: CodeRef): string {
  return `${TX_BASE}/CodeSystem/$lookup?system=${encodeURIComponent(ref.system)}&code=${encodeURIComponent(ref.code)}`;
}

function isNotFoundOutcome(body: ParametersLike): boolean {
  if (body.resourceType !== 'OperationOutcome') return false;
  return (body.issue ?? []).some((i) => {
    const text = `${i.details?.text ?? ''} ${i.diagnostics ?? ''}`.toLowerCase();
    return i.code === 'not-found' || text.includes('not found') || text.includes('unknown code');
  });
}

/** Pure classification of one HTTP outcome (status + parsed body) or a network error. */
export function classifyOutcome(
  concept: CodeConcept,
  ref: CodeRef,
  outcome: { status: number; body?: unknown } | { error: string },
): ValidationResult {
  const base = { key: concept.key, system: ref.system, code: ref.code };
  if ('error' in outcome) {
    return { concept: base, status: 'unverifiable', detail: `network error: ${outcome.error}` };
  }
  const { status } = outcome;
  const body = (outcome.body ?? {}) as ParametersLike;
  if (status === 200) {
    const official = body.parameter?.find((p) => p.name === 'display')?.valueString;
    const isPrimary = ref.system === concept.system && ref.code === concept.code;
    let detail = '';
    if (isPrimary && official !== undefined && official !== concept.display) {
      detail = `display differs: local "${concept.display}"`;
    }
    return { concept: base, status: 'valid', officialDisplay: official, detail };
  }
  if (status === 404 || isNotFoundOutcome(body)) {
    return { concept: base, status: 'invalid', detail: `HTTP ${status}: code not found` };
  }
  return { concept: base, status: 'unverifiable', detail: `HTTP ${status}` };
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** One lookup with 1 retry on unverifiable outcomes. */
export async function validateRef(
  concept: CodeConcept,
  ref: CodeRef,
  fetchFn: FetchLike,
  retryDelayMs = DELAY_MS,
): Promise<ValidationResult> {
  let result: ValidationResult | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await sleep(retryDelayMs);
    try {
      const res = await fetchFn(lookupUrl(ref), {
        headers: { Accept: 'application/fhir+json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        body = undefined;
      }
      result = classifyOutcome(concept, ref, { status: res.status, body });
    } catch (e) {
      result = classifyOutcome(concept, ref, {
        error: e instanceof Error ? e.message : String(e),
      });
    }
    if (result.status !== 'unverifiable') break;
  }
  return result as ValidationResult;
}

export function selectConcepts(group?: CodeGroup): readonly CodeConcept[] {
  return group ? CODE_CATALOG.filter((c) => c.group === group) : CODE_CATALOG;
}

export async function validateAll(
  concepts: readonly CodeConcept[],
  fetchFn: FetchLike,
  delayMs = DELAY_MS,
): Promise<ValidationResult[]> {
  const results: ValidationResult[] = [];
  let first = true;
  for (const concept of concepts) {
    for (const ref of concept.equivalents) {
      if (!first) await sleep(delayMs);
      first = false;
      results.push(await validateRef(concept, ref, fetchFn, delayMs));
    }
  }
  return results;
}

export function summarize(results: readonly ValidationResult[]) {
  const count = (s: ValidationStatus) => results.filter((r) => r.status === s).length;
  return { valid: count('valid'), invalid: count('invalid'), unverifiable: count('unverifiable') };
}

export function summaryLine(results: readonly ValidationResult[]): string {
  const s = summarize(results);
  return `valid: ${s.valid} · invalid: ${s.invalid} · unverifiable: ${s.unverifiable}`;
}

const cell = (v: string | undefined) => (v ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ');

export function formatTable(results: readonly ValidationResult[]): string {
  const lines = [
    '| key | system | code | status | official display | detail |',
    '|---|---|---|---|---|---|',
    ...results.map(
      (r) =>
        `| ${cell(r.concept.key)} | ${cell(r.concept.system)} | ${cell(r.concept.code)} | ${r.status} | ${cell(r.officialDisplay)} | ${cell(r.detail)} |`,
    ),
  ];
  return lines.join('\n');
}

export function exitCodeFor(results: readonly ValidationResult[]): number {
  return results.some((r) => r.status === 'invalid') ? 1 : 0;
}

export function parseArgs(argv: readonly string[]): { json: boolean; only?: CodeGroup } {
  const json = argv.includes('--json');
  const i = argv.indexOf('--only');
  if (i === -1) return { json };
  const value = argv[i + 1];
  if (!value || !(CODE_GROUPS as readonly string[]).includes(value)) {
    throw new Error(`--only expects one of: ${CODE_GROUPS.join(', ')}`);
  }
  return { json, only: value as CodeGroup };
}

async function main(): Promise<void> {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(2);
  }
  const results = await validateAll(selectConcepts(args.only), (url, init) => fetch(url, init));
  if (args.json) {
    console.log(JSON.stringify({ summary: summarize(results), results }, null, 2));
  } else {
    console.log(formatTable(results));
    console.log(`\n${summaryLine(results)}`);
  }
  process.exit(exitCodeFor(results));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
