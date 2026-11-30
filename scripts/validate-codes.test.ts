import { describe, expect, it } from 'vitest';
import type { CodeConcept } from '../src/fhir/codes';
import {
  classifyOutcome,
  exitCodeFor,
  formatTable,
  parseArgs,
  summaryLine,
  validateRef,
  type FetchLike,
} from './validate-codes';

const concept: CodeConcept = {
  key: 'spo2',
  group: 'vital-sign',
  system: 'http://loinc.org',
  code: '2708-6',
  display: 'Oxygen saturation in Arterial blood',
  equivalents: [{ system: 'http://loinc.org', code: '2708-6' }],
  unit: '%',
};
const ref = concept.equivalents[0]!;

const okBody = (display: string) => ({
  resourceType: 'Parameters',
  parameter: [{ name: 'display', valueString: display }],
});

describe('classifyOutcome', () => {
  it('200 is valid and extracts the official display', () => {
    const r = classifyOutcome(concept, ref, { status: 200, body: okBody(concept.display) });
    expect(r.status).toBe('valid');
    expect(r.officialDisplay).toBe(concept.display);
    expect(r.detail).toBe('');
  });

  it('200 with a different display notes it in detail', () => {
    const r = classifyOutcome(concept, ref, { status: 200, body: okBody('Other') });
    expect(r.status).toBe('valid');
    expect(r.detail).toContain('display differs');
  });

  it('404 is invalid', () => {
    expect(classifyOutcome(concept, ref, { status: 404 }).status).toBe('invalid');
  });

  it('OperationOutcome "not found" is invalid', () => {
    const body = {
      resourceType: 'OperationOutcome',
      issue: [{ code: 'not-found', details: { text: 'Unable to find code' } }],
    };
    expect(classifyOutcome(concept, ref, { status: 400, body }).status).toBe('invalid');
  });

  it('500, 429 and network errors are unverifiable', () => {
    expect(classifyOutcome(concept, ref, { status: 500 }).status).toBe('unverifiable');
    expect(classifyOutcome(concept, ref, { status: 429 }).status).toBe('unverifiable');
    expect(classifyOutcome(concept, ref, { error: 'fetch failed' }).status).toBe('unverifiable');
  });
});

describe('validateRef with a fake fetch', () => {
  it('retries once and recovers', async () => {
    let calls = 0;
    const fake: FetchLike = async () => {
      calls++;
      return calls === 1
        ? { status: 500, json: async () => ({}) }
        : { status: 200, json: async () => okBody(concept.display) };
    };
    const r = await validateRef(concept, ref, fake, 0);
    expect(r.status).toBe('valid');
    expect(calls).toBe(2);
  });

  it('gives up after one retry on network errors', async () => {
    let calls = 0;
    const fake: FetchLike = async () => {
      calls++;
      throw new Error('boom');
    };
    const r = await validateRef(concept, ref, fake, 0);
    expect(r.status).toBe('unverifiable');
    expect(calls).toBe(2);
  });

  it('does not retry on 404', async () => {
    let calls = 0;
    const fake: FetchLike = async () => {
      calls++;
      return { status: 404, json: async () => ({}) };
    };
    expect((await validateRef(concept, ref, fake, 0)).status).toBe('invalid');
    expect(calls).toBe(1);
  });
});

describe('output helpers', () => {
  const results = [
    classifyOutcome(concept, ref, { status: 200, body: okBody(concept.display) }),
    classifyOutcome(concept, ref, { status: 404 }),
    classifyOutcome(concept, ref, { status: 500 }),
  ];

  it('formats the summary line and exit code', () => {
    expect(summaryLine(results)).toBe('valid: 1 · invalid: 1 · unverifiable: 1');
    expect(exitCodeFor(results)).toBe(1);
    expect(exitCodeFor([results[0]!, results[2]!])).toBe(0);
  });

  it('formats a Markdown table', () => {
    const table = formatTable(results);
    expect(table.split('\n')).toHaveLength(5);
    expect(table).toContain('| key | system | code | status | official display | detail |');
  });

  it('parses arguments', () => {
    expect(parseArgs(['--json', '--only', 'medication'])).toEqual({
      json: true,
      only: 'medication',
    });
    expect(() => parseArgs(['--only', 'x'])).toThrow();
  });
});
