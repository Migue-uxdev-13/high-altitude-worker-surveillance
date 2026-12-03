import type { Resource } from 'fhir/r4';
import type { FhirClient } from './client';

/**
 * Search by position (PLAN D23, spec 003 research R6b). The challenge server charges ~1 s per
 * resource a search returns, while a search with 0–1 results answers in ~0.13 s. So a list is read
 * as one `_summary=count` plus one `_count=1&_offset=k` search per position, all in parallel.
 */

type Params = Record<string, string | string[]>;

export type OffsetSearchOptions = {
  /** Stable sort, so positions do not overlap (e.g. `family`, `-date`, `_id`). */
  sort: string;
  signal?: AbortSignal;
  hedgeAfterMs?: number;
} & (
  | {
      /** Sections: positions 0 … min(total, max) − 1. */
      max: number;
      offsets?: never;
    }
  | {
      /** Paged lists: these positions, bounded by the total. */
      offsets: readonly number[];
      max?: never;
    }
);

export type OffsetSearchResult<T extends Resource> = { resources: T[]; total: number };

export function positionsFor(
  total: number,
  opts: { max?: number; offsets?: readonly number[] },
): number[] {
  if (opts.offsets) return opts.offsets.filter((k) => Number.isInteger(k) && k >= 0 && k < total);
  const n = Math.min(total, Math.max(0, opts.max ?? 0));
  return Array.from({ length: n }, (_, k) => k);
}

export async function searchByOffset<T extends Resource>(
  client: Pick<FhirClient, 'search'>,
  type: T['resourceType'],
  filter: Params,
  opts: OffsetSearchOptions,
): Promise<OffsetSearchResult<T>> {
  const read = { signal: opts.signal, hedgeAfterMs: opts.hedgeAfterMs };
  const total = (await client.search<T>(type, { ...filter, _summary: 'count' }, read)).total ?? 0;
  const rows = await Promise.all(
    positionsFor(total, opts).map((offset) =>
      client.search<T>(
        type,
        { ...filter, _sort: opts.sort, _count: '1', _offset: String(offset) },
        read,
      ),
    ),
  );
  // A row can vanish between the count and the fetch (deleted meanwhile): skip it.
  return { resources: rows.flatMap((r) => r.resources.slice(0, 1)), total };
}
