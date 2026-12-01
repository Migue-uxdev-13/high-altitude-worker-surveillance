import type { AssignmentView } from '@/domain/occupational';

/** "<worksite> · <altitude> m" text of a current assignment. */
export function worksiteLabel(v: Pick<AssignmentView, 'worksiteName' | 'altitude'>): string {
  return v.altitude !== undefined
    ? `${v.worksiteName} · ${v.altitude.toLocaleString('en-US')} m`
    : `${v.worksiteName} · Altitude unknown`;
}
