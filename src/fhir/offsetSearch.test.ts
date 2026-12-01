import type { Patient } from 'fhir/r4';
import { describe, expect, it, vi } from 'vitest';
import type { SearchPage } from './client';
import { positionsFor, searchByOffset } from './offsetSearch';

type Call = { type: string; params: Record<string, string>; opts: unknown };

function fakeClient(total: number, missing: number[] = []) {
  const calls: Call[] = [];
  const search = vi.fn(async (type: string, params?: Record<string, string | string[]>, opts?: unknown) => {
    const p = params as Record<string, string>;
    calls.push({ type, params: p, opts });
    if (p._summary === 'count') return { resources: [], included: [], total } as SearchPage<Patient>;
    const k = Number(p._offset);
    const resources = missing.includes(k) ? [] : [{ resourceType: 'Patient', id: `p${k}` } as Patient];
    return { resources, included: [] } as SearchPage<Patient>;
  });
  return { client: { search } as never, calls };
}

describe('positionsFor', () => {
  it.each([
    [0, { max: 50 }, []],
    [3, { max: 50 }, [0, 1, 2]],
    [80, { max: 50 }, Array.from({ length: 50 }, (_, i) => i)],
    [25, { offsets: [20, 21, 22, 23, 24, 25, 26] }, [20, 21, 22, 23, 24]],
    [5, { offsets: [-1, 0, 1.5, 4] }, [0, 4]],
  ])('total %i with %j', (total, opts, expected) => {
    expect(positionsFor(total, opts)).toEqual(expected);
  });
});

describe('searchByOffset', () => {
  it('counts with the filter, then asks one sorted row per position in parallel', async () => {
    const { client, calls } = fakeClient(3);
    const res = await searchByOffset<Patient>(client, 'Patient', { 'active:not': 'false' }, { sort: 'family', max: 50 });
    expect(calls[0]).toMatchObject({ type: 'Patient', params: { 'active:not': 'false', _summary: 'count' } });
    expect(calls.slice(1).map((c) => c.params)).toEqual([0, 1, 2].map((k) => ({
      'active:not': 'false',
      _sort: 'family',
      _count: '1',
      _offset: String(k),
    })));
    expect(res).toEqual({ total: 3, resources: ['p0', 'p1', 'p2'].map((id) => ({ resourceType: 'Patient', id })) });
  });

  it('makes no row searches when nothing matches', async () => {
    const { client, calls } = fakeClient(0);
    expect(await searchByOffset<Patient>(client, 'Patient', {}, { sort: '_id', max: 50 })).toEqual({ resources: [], total: 0 });
    expect(calls).toHaveLength(1);
  });

  it('respects the max cap and reports the full total', async () => {
    const { client, calls } = fakeClient(120);
    const res = await searchByOffset<Patient>(client, 'Patient', {}, { sort: '_id', max: 50 });
    expect(res.total).toBe(120);
    expect(res.resources).toHaveLength(50);
    expect(calls).toHaveLength(51);
  });

  it('fetches only the requested offsets, bounded by the total', async () => {
    const { client } = fakeClient(12);
    const res = await searchByOffset<Patient>(client, 'Patient', {}, { sort: '-date', offsets: [10, 11, 12, 13] });
    expect(res.resources.map((r) => r.id)).toEqual(['p10', 'p11']);
  });

  it('skips rows that vanished between the count and the fetch', async () => {
    const { client } = fakeClient(3, [1]);
    const res = await searchByOffset<Patient>(client, 'Patient', {}, { sort: '_id', max: 50 });
    expect(res.resources.map((r) => r.id)).toEqual(['p0', 'p2']);
  });

  it('passes signal and hedgeAfterMs to every request', async () => {
    const { client, calls } = fakeClient(2);
    const signal = new AbortController().signal;
    await searchByOffset<Patient>(client, 'Patient', {}, { sort: '_id', max: 5, signal, hedgeAfterMs: 2000 });
    expect(calls.every((c) => (c.opts as { signal: AbortSignal; hedgeAfterMs: number }).signal === signal)).toBe(true);
    expect(calls.every((c) => (c.opts as { hedgeAfterMs: number }).hedgeAfterMs === 2000)).toBe(true);
  });
});
