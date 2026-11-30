import { describe, expect, it } from 'vitest';
import {
  formatRecord,
  max,
  median,
  parseArgs,
  redact,
  summarizeBody,
  toRelative,
  type SpikeRecord,
} from './lib.ts';

const BASE = 'https://fhir.example.invalid/r4';
const TOKEN = 'tok_SECRET_123';

describe('median / max', () => {
  it('handles odd, even, unsorted and empty input', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([5])).toBe(5);
    expect(median([])).toBeNaN();
    expect(max([1, 9, 3])).toBe(9);
  });
});

describe('parseArgs', () => {
  it('defaults to 3 runs', () => {
    expect(parseArgs([])).toEqual({ runs: 3 });
  });
  it('parses --runs and --via-proxy', () => {
    expect(parseArgs(['--runs', '5', '--via-proxy', 'http://localhost:5173/api/fhir/'])).toEqual({
      runs: 5,
      viaProxy: 'http://localhost:5173/api/fhir',
    });
  });
  it('rejects invalid input', () => {
    expect(() => parseArgs(['--runs', '0'])).toThrow();
    expect(() => parseArgs(['--runs', 'x'])).toThrow();
    expect(() => parseArgs(['--via-proxy'])).toThrow();
    expect(() => parseArgs(['--nope'])).toThrow();
  });
});

describe('toRelative / redact', () => {
  it('strips the base URL', () => {
    expect(toRelative(`${BASE}/Patient/1?_count=2`, BASE)).toBe('Patient/1?_count=2');
    expect(toRelative(`${BASE}/`, `${BASE}/`)).toBe('');
  });
  it('replaces secrets everywhere', () => {
    const out = redact(`GET ${BASE}/x with ${TOKEN} and ${TOKEN}`, [TOKEN, BASE]);
    expect(out).not.toContain(TOKEN);
    expect(out).not.toContain(BASE);
  });
});

describe('summarizeBody / formatRecord', () => {
  it('summarizes an OperationOutcome', () => {
    const s = summarizeBody({
      resourceType: 'OperationOutcome',
      issue: [{ severity: 'error', code: 'conflict', diagnostics: 'Referential integrity' }],
    });
    expect(s).toContain('Referential integrity');
  });
  it('summarizes a Bundle', () => {
    expect(summarizeBody({ resourceType: 'Bundle', type: 'searchset', entry: [{}, {}] })).toBe(
      'Bundle searchset with 2 entries',
    );
  });
  it('never outputs the base URL or token, even if they leak into a record', () => {
    const record: SpikeRecord = {
      question: '(a) delete',
      request: 'DELETE Patient/1',
      observed: `409 error at ${BASE}/Patient/1 using ${TOKEN}`,
      conclusion: `see ${BASE}`,
    };
    const md = formatRecord(record, [TOKEN, BASE]);
    expect(md).not.toContain(TOKEN);
    expect(md).not.toContain(BASE);
    expect(md).toContain('### (a) delete');
    expect(md).toContain('`DELETE Patient/1`');
  });
});
