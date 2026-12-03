import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DiagnosticReport, Encounter, Observation, Patient } from 'fhir/r4';
import { useMemo } from 'react';
import type { ExamExtras } from '@/domain/examRows';
import { evaluateFitness } from '@/domain/fitness/evaluate';
import type { FitnessResult, FitnessSnapshot } from '@/domain/fitness/types';
import type { DecisionFormValues, DecisionRecord } from '@/domain/fitnessDecision';
import { latestObservationParams } from '@/fhir/chartSearch';
import { fhirClient } from '@/fhir/client';
import { buildDecision, decisionsParams, readDecision } from '@/fhir/fitnessDecision';
import {
  ecgParams,
  framinghamParams,
  latestStudyParams,
  psqiParams,
  type FitnessLatestKey,
} from '@/fhir/fitnessSearch';
import { studyFact, toSnapshot } from '@/fhir/fitnessSnapshot';
import { FAST_READ_HEDGE_MS } from '@/fhir/hedge';
import { localToday } from '@/fhir/occupationalSearch';
import {
  conditionsQuery,
  medicationsQuery,
  vitalsLatestQuery,
  type ConditionsData,
  type MedicationsData,
} from '@/features/chart/api';
import { evaluationsQuery } from '@/features/evaluations/api';
import { currentAssignmentsQuery, useCurrentAssignments } from '@/features/occupational/api';

/**
 * Data of the Surveillance tab (spec 008 research R2, R6). The fitness light reuses the chart's
 * caches (vitals, conditions, medications, evaluations, current assignment) and adds one-result
 * reads; it is computed only when every read is done (FR-004) and never stored (FR-005).
 */

const FAST = { hedgeAfterMs: FAST_READ_HEDGE_MS };

export const surveillanceKeys = {
  latest: (patientId: string, key: string) => ['chart', patientId, 'latest', key] as const,
  decisions: (patientId: string) => ['fitness-decisions', patientId] as const,
};

export function latestQuery<T extends Observation | DiagnosticReport>(
  patientId: string,
  key: string,
  type: T['resourceType'],
  params: Record<string, string>,
) {
  return {
    queryKey: surveillanceKeys.latest(patientId, key),
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<T | null> =>
      (await fhirClient.search<T>(type, params, { signal, ...FAST })).resources[0] ?? null,
  };
}

const LAB_KEYS = ['hemoglobin', 'creatinine', 'hba1c', 'triglycerides'] as const;

export type FitnessState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | {
      status: 'ready';
      result: FitnessResult;
      snapshot: FitnessSnapshot;
      computedAt: number;
      retry: () => void;
    };

export interface UseFitness {
  light: FitnessState;
  /** ECG and PSQI for the exams table; undefined while loading or on error. */
  extras?: ExamExtras;
  extrasError: boolean;
}

/** Fitness light of one patient. Disabled (not enrolled) → always loading and no requests. */
export function useFitness(patient: Patient, enabled: boolean): UseFitness {
  const pid = patient.id as string;
  const engine = useQueries({
    queries: [
      { ...vitalsLatestQuery(pid), enabled },
      { ...conditionsQuery(pid), enabled },
      { ...medicationsQuery(pid), enabled },
      { ...evaluationsQuery(pid), enabled },
      { ...currentAssignmentsQuery(pid), enabled },
      ...LAB_KEYS.map((k) => ({
        ...latestQuery<Observation>(pid, k, 'Observation', latestObservationParams(pid, k)),
        enabled,
      })),
      {
        ...latestQuery<Observation>(pid, 'framingham', 'Observation', framinghamParams(pid)),
        enabled,
      },
      {
        ...latestQuery<DiagnosticReport>(
          pid,
          'stress-test',
          'DiagnosticReport',
          latestStudyParams(pid, 'stress-test'),
        ),
        enabled,
      },
      {
        ...latestQuery<DiagnosticReport>(
          pid,
          'chest-xray',
          'DiagnosticReport',
          latestStudyParams(pid, 'chest-xray'),
        ),
        enabled,
      },
    ],
  });
  const extraQueries = useQueries({
    queries: [
      { ...latestQuery<DiagnosticReport>(pid, 'ecg', 'DiagnosticReport', ecgParams(pid)), enabled },
      { ...latestQuery<Observation>(pid, 'psqi', 'Observation', psqiParams(pid)), enabled },
    ],
  });

  const allDone = engine.every((q) => q.isSuccess);
  const anyError = engine.some((q) => q.isError);
  const updatedAt = Math.max(...engine.map((q) => q.dataUpdatedAt));
  const failed = engine.filter((q) => q.isError);
  const retry = () => failed.forEach((q) => void q.refetch());

  const light = useMemo<FitnessState>(() => {
    if (anyError) return { status: 'error', retry };
    if (!allDone) return { status: 'loading' };
    const d = engine.map((q) => q.data as unknown);
    const [vitals, conditions, medications, evaluations, assignments] = d as [
      Partial<Record<FitnessLatestKey, Observation>>,
      ConditionsData,
      MedicationsData,
      Encounter[],
      Observation[],
    ];
    const [hb, creatinine, hba1c, tg, framingham, stress, xray] = d.slice(5) as (
      Observation | DiagnosticReport | null
    )[];
    const v = vitals;
    const snapshot = toSnapshot({
      patient,
      latest: {
        'blood-pressure': v['blood-pressure'],
        'systolic-bp': v['systolic-bp'],
        'diastolic-bp': v['diastolic-bp'],
        'body-weight': v['body-weight'],
        'body-height': v['body-height'],
        bmi: v.bmi,
        hemoglobin: (hb as Observation | null) ?? undefined,
        creatinine: (creatinine as Observation | null) ?? undefined,
        hba1c: (hba1c as Observation | null) ?? undefined,
        triglycerides: (tg as Observation | null) ?? undefined,
      },
      framingham: (framingham as Observation | null) ?? undefined,
      conditions: conditions.resources,
      medicationRequests: medications.requests,
      medicationStatements: medications.statements,
      stressTest: (stress as DiagnosticReport | null) ?? undefined,
      chestXray: (xray as DiagnosticReport | null) ?? undefined,
      encounters: evaluations,
      assignments,
    });
    return {
      status: 'ready',
      result: evaluateFitness(snapshot, localToday()),
      snapshot,
      computedAt: updatedAt,
      retry,
    };
    // The query results change identity on every update; updatedAt and the flags capture it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDone, anyError, updatedAt, patient]);

  const [ecg, psqi] = extraQueries;
  const psqiObs = psqi?.data as Observation | null | undefined;
  const psqiValue = psqiObs?.valueQuantity?.value;
  const psqiDate = psqiObs?.effectiveDateTime ?? psqiObs?.issued;
  const extrasReady = extraQueries.every((q) => q.isSuccess);
  return {
    light,
    extras: extrasReady
      ? {
          ecg: studyFact((ecg?.data as DiagnosticReport | null) ?? undefined),
          psqi:
            typeof psqiValue === 'number' && psqiDate
              ? {
                  value: psqiValue,
                  date: psqiDate,
                  encounter: psqiObs?.encounter?.reference?.replace('Encounter/', ''),
                }
              : undefined,
        }
      : undefined,
    extrasError: extraQueries.some((q) => q.isError),
  };
}

// ---- fitness decisions (FR-008 to FR-012) ----

export type DecisionEntry = DecisionRecord & { resource: DiagnosticReport & { id: string } };

function entries(reports: DiagnosticReport[]): DecisionEntry[] {
  return reports.flatMap((r) => {
    const d = readDecision(r);
    return d ? [{ ...d, resource: r as DiagnosticReport & { id: string } }] : [];
  });
}

/** Newest first (date, then issued). */
const newestFirst = (a: DecisionEntry, b: DecisionEntry) =>
  b.date.localeCompare(a.date) || (b.resource.issued ?? '').localeCompare(a.resource.issued ?? '');

export function decisionsQuery(patientId: string) {
  return {
    queryKey: surveillanceKeys.decisions(patientId),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      entries(
        (
          await fhirClient.search<DiagnosticReport>(
            'DiagnosticReport',
            decisionsParams(patientId),
            { signal, ...FAST },
          )
        ).resources,
      ).sort(newestFirst),
  };
}

export function useDecisions(patientId: string, enabled = true) {
  return useQuery({ ...decisionsQuery(patientId), enabled });
}

export function useRecordDecision(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (o: {
      values: DecisionFormValues;
      validUntil?: string;
      lightColor?: FitnessResult['color'];
      encounterId?: string;
    }) => (await fhirClient.create(buildDecision({ patientId, ...o, now: new Date() }))).resource,
    // The server's response goes into the cache, no new search (R6, constitution VII).
    onSuccess: (saved) =>
      qc.setQueryData<DecisionEntry[]>(surveillanceKeys.decisions(patientId), (old = []) =>
        [...entries([saved]), ...old.filter((d) => d.id !== saved.id)].sort(newestFirst),
      ),
  });
}

/** After "Mark as entered in error" (spec 005 mutation), the decision leaves the cache. */
export function forgetDecision(
  qc: ReturnType<typeof useQueryClient>,
  patientId: string,
  id: string,
) {
  qc.setQueryData<DecisionEntry[]>(surveillanceKeys.decisions(patientId), (old = []) =>
    old.filter((d) => d.id !== id),
  );
}

/** Enrollment (spec 006) plus the fitness light, computed only for enrolled patients. */
export function useEnrolledFitness(patient: Patient) {
  const current = useCurrentAssignments(patient.id as string);
  const enrolled = !!current.data && current.data.length > 0;
  const fitness = useFitness(patient, enrolled);
  return { enrolled, enrollmentKnown: current.isSuccess, current, ...fitness };
}
