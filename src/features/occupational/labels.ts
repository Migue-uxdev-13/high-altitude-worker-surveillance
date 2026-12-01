import type { Location } from 'fhir/r4';
import type { AssignmentView } from '@/domain/occupational';

/** "<worksite> · <altitude> m" text of a current assignment. */
export function worksiteLabel(v: Pick<AssignmentView, 'worksiteName' | 'altitude'>): string {
  return v.altitude !== undefined
    ? `${v.worksiteName} · ${v.altitude.toLocaleString('en-US')} m`
    : `${v.worksiteName} · Altitude unknown`;
}

/** Name of the principal company that manages a worksite. */
export function principalName(location: Location, orgs: { id?: string; name?: string }[]): string {
  return (
    orgs.find((o) => `Organization/${o.id}` === location.managingOrganization?.reference)?.name ??
    '—'
  );
}
