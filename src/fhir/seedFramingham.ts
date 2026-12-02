import dayjs from 'dayjs';
import type { Observation, Patient } from 'fhir/r4';
import {
  ALTITUDE_SCORES,
  ALTITUDE_SCORES_SYSTEM,
  SEED_FRAMINGHAM_IDENTIFIER_SYSTEM,
} from './profiles';
import { projectTag } from './tags';

/**
 * Sample Framingham for active patients that have none (spec 010 FR-017, data-model §4). The engine
 * needs it at any age (FR-015); patients under 18 cannot be enrolled and keep none. Low values by
 * age, under the 6 % and 10 % thresholds, so no other rule changes the light. Nothing is modified:
 * a new Observation, tagged `seed`, with one identifier per patient.
 */

export const SAMPLE_FRAMINGHAM_METHOD = 'Sample value added by the seed';
const OBS_CATEGORY = 'http://terminology.hl7.org/CodeSystem/observation-category';
const UCUM = 'http://unitsofmeasure.org';

/** 1 % under 35, 4 % from 35 to 74, 5 % from 75; undefined under 18 or without a birth date. */
export function sampleFraminghamRisk(
  birthDate: string | undefined,
  today: string,
): number | undefined {
  if (!birthDate) return undefined;
  const age = dayjs(today).diff(dayjs(birthDate), 'year');
  if (age < 18) return undefined;
  return age < 35 ? 1 : age <= 74 ? 4 : 5;
}

export const seedFraminghamCondition = (patientId: string) =>
  `identifier=${SEED_FRAMINGHAM_IDENTIFIER_SYSTEM}|${patientId}`;

export function seedFraminghamFor(
  patient: Patient & { id: string },
  today: string,
): Observation | undefined {
  const risk = sampleFraminghamRisk(patient.birthDate, today);
  if (risk === undefined) return undefined;
  return {
    resourceType: 'Observation',
    meta: { tag: [projectTag('seed')] },
    identifier: [{ system: SEED_FRAMINGHAM_IDENTIFIER_SYSTEM, value: patient.id }],
    status: 'final',
    category: [{ coding: [{ system: OBS_CATEGORY, code: 'survey' }] }],
    code: {
      coding: [
        {
          system: ALTITUDE_SCORES_SYSTEM,
          code: 'framingham-cl',
          display: ALTITUDE_SCORES['framingham-cl'],
        },
      ],
    },
    subject: { reference: `Patient/${patient.id}` },
    effectiveDateTime: dayjs(today).subtract(30, 'day').format('YYYY-MM-DD'),
    method: { text: SAMPLE_FRAMINGHAM_METHOD },
    valueQuantity: { value: risk, unit: '%', system: UCUM, code: '%' },
  };
}
