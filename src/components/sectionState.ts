/** State helpers for SectionCard (docs/design/components/SectionCard.md). */

export type SectionState = 'loading' | 'ready' | 'empty' | 'error';

/** Delay before the "still loading" notice (SectionCard.md). */
export const SLOW_AFTER_MS = 5000;

/** Derives the card state from a TanStack Query result. Previous data stays visible while refetching. */
export function sectionState(
  query: { isPending: boolean; isError: boolean; isFetching: boolean; data?: unknown },
  isEmpty: (data: never) => boolean,
): { state: SectionState; refreshing: boolean } {
  if (query.data !== undefined) {
    return { state: isEmpty(query.data as never) ? 'empty' : 'ready', refreshing: query.isFetching };
  }
  if (query.isError) return { state: 'error', refreshing: false };
  return { state: 'loading', refreshing: false };
}
