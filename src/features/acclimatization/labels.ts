import dayjs from 'dayjs';
import type { Ascent } from '@/domain/acclimatization';

/** UI texts of the Acclimatization tab (DS78–DS80). App texts prevail over the designs (R9). */

export const ACCL_NOTE = 'Acclimatization does not change the fitness light.';
export const NEW_CONTROL = 'New acclimatization control';
export const EMPTY = 'No acclimatization controls recorded.';
export const NOT_ENROLLED = 'Acclimatization applies to enrolled patients.';
export const NOT_ENROLLED_TEXT =
  'Enroll the patient to see the arrival, 24 h and 48 h controls with SpO₂, blood pressure and Lake Louise.';
export const ARCHIVED = 'The patient is archived. Controls are read-only.';
export const LOAD_ERROR = 'Could not load the acclimatization controls.';
export const VALUES_ERROR = 'Could not load the values of this ascent.';
export const PREVIOUS = 'Previous ascents';
export const NOT_RECORDED = 'Not recorded';
export const NO_WORKSITE = 'Worksite not recorded';
export const FUNCTIONAL_NOTE = 'Not added to the total';
export const INCOMPLETE = 'Incomplete';
export const INCOMPLETE_NOTE = 'Not every symptom was recorded.';
export const DESCEND = 'Descend or treat';
export const TAB_ALERT = ', latest control: Descend or treat';
export const noControl = (kind: string) => `No ${kind.toLowerCase()} control`;
export const controlsCount = (n: number) => `${n} ${n === 1 ? 'control' : 'controls'}`;

/** "Cumbre Andina · 5,520 m · from 22 Nov 2026" (DS78). */
export function ascentTitle(a: Ascent): string {
  const site = a.worksite
    ? [
        a.worksite.name,
        a.worksite.altitude !== undefined
          ? `${a.worksite.altitude.toLocaleString('en-US')} m`
          : undefined,
      ]
        .filter(Boolean)
        .join(' · ')
    : NO_WORKSITE;
  return `${site} · from ${dayjs(a.startedOn).format('D MMM YYYY')}`;
}
