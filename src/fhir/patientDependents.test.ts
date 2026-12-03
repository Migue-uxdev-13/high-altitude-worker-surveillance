import type { Resource } from 'fhir/r4';
import { describe, expect, it, vi } from 'vitest';
import type { SearchPage } from './client';
import { elementsFor, findPatientDependents, PATIENT_COMPARTMENT_TYPES } from './patientDependents';

function fakeClient(data: Record<string, number>, pageSize = 25) {
  const pages = (type: string, offset: number): SearchPage<Resource> => {
    const total = data[type] ?? 0;
    const ids = Array.from(
      { length: Math.max(0, Math.min(pageSize, total - offset)) },
      (_, i) => `${type}-${offset + i}`,
    );
    return {
      resources: ids.map((id) => ({ resourceType: type, id }) as Resource),
      included: [],
      nextUrl: offset + pageSize < total ? `${type}|${offset + pageSize}` : undefined,
    };
  };
  const search = vi.fn(async (type: string, params?: Record<string, string | string[]>) => {
    expect(params).toMatchObject({ patient: 'p1', _elements: elementsFor(type), _count: '25' });
    return pages(type, 0);
  });
  const nextPage = vi.fn(async (page: SearchPage<Resource>) => {
    const [type, offset] = (page.nextUrl as string).split('|');
    return pages(type as string, Number(offset));
  });
  return { client: { search, nextPage } as never, search, nextPage };
}

describe('findPatientDependents', () => {
  it('searches every compartment type (never AuditEvent) and follows paging', async () => {
    const { client, search } = fakeClient({ Observation: 60, Condition: 3 });
    const progress = vi.fn();
    const bundle = await findPatientDependents(client, 'p1', { limit: 1000, onProgress: progress });
    const searched = search.mock.calls.map((c) => c[0]);
    expect(new Set(searched)).toEqual(new Set(PATIENT_COMPARTMENT_TYPES));
    expect(searched).not.toContain('AuditEvent');
    expect(bundle.entry).toHaveLength(63);
    expect(bundle.entry?.every((e) => e.search?.mode === 'include')).toBe(true);
    expect(bundle.link).toEqual([]);
    expect(progress).toHaveBeenLastCalledWith({
      typesDone: PATIENT_COMPARTMENT_TYPES.length,
      typesTotal: PATIENT_COMPARTMENT_TYPES.length,
      found: 63,
    });
  });

  it('stops at the limit and marks the bundle so planDeletion reports tooMany', async () => {
    const { client } = fakeClient({ Observation: 200 });
    const bundle = await findPatientDependents(client, 'p1', { limit: 50 });
    expect(bundle.link?.[0]?.relation).toBe('next');
    expect((bundle.entry ?? []).length).toBeGreaterThanOrEqual(50);
  });
});
