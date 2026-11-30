import type { Coding } from 'fhir/r4';

/** meta.tag system for every resource this project creates (research.md R10). */
export const PROJECT_TAG_SYSTEM =
  'https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance';

export const PROJECT_TAG_CODES = {
  app: 'app',
  seed: 'seed',
  spike001: 'spike-001',
} as const;

export type ProjectTagCode = (typeof PROJECT_TAG_CODES)[keyof typeof PROJECT_TAG_CODES];

export function projectTag(code: ProjectTagCode): Coding {
  return { system: PROJECT_TAG_SYSTEM, code };
}

/** Value for the `_tag` search parameter. */
export function projectTagParam(code: ProjectTagCode): string {
  return `${PROJECT_TAG_SYSTEM}|${code}`;
}
