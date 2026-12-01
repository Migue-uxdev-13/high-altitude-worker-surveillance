/**
 * Data layer of the patient chart (spec 003 contracts/fhir-interactions.md). One TanStack Query per
 * section, all bounded by patient; reads are hedged after 2 s (src/fhir/hedge.ts).
 */

export const chartKeys = {
  all: (patientId: string) => ['chart', patientId] as const,
  vitalsLatest: (patientId: string) => ['chart', patientId, 'vitals-latest'] as const,
  vitalHistory: (patientId: string, key: string) => ['chart', patientId, 'vital-history', key] as const,
  conditions: (patientId: string) => ['chart', patientId, 'conditions'] as const,
  medications: (patientId: string) => ['chart', patientId, 'medications'] as const,
};
