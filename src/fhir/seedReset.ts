import type { Patient } from 'fhir/r4';
import {
  deletionPhases,
  MAX_DEPENDENTS,
  type DeletionPlan,
  type Dependent,
} from './patientTransactions';
import { PROJECT_TAG_SYSTEM } from './tags';

/**
 * Plan of `npm run seed -- --reset` for one seed worker (spec 010 FR-013, data-model §5). Pure: the
 * script reads the patient, its dependents and how many of them are not tagged `seed`, and this
 * decides. Companies and worksites never enter a plan; a patient with records created in the app is
 * skipped, so nothing of the app is deleted.
 */

export type SeedResetPlan =
  { kind: 'absent' } | { kind: 'skip'; reason: string } | { kind: 'delete'; plan: DeletionPlan };

const isSeed = (p: Patient) =>
  p.meta?.tag?.some((t) => t.system === PROJECT_TAG_SYSTEM && t.code === 'seed') ?? false;

export function planSeedReset(
  patient: (Patient & { id: string }) | undefined,
  dependents: Dependent[],
  foreignCount: number,
): SeedResetPlan {
  if (!patient) return { kind: 'absent' };
  if (!isSeed(patient)) return { kind: 'skip', reason: 'not created by the seed' };
  if (foreignCount > 0) return { kind: 'skip', reason: 'has records created in the app' };
  const own = dependents.filter(
    (d) => d.type !== 'AuditEvent' && !(d.type === 'Patient' && d.id === patient.id),
  );
  if (own.length >= MAX_DEPENDENTS) return { kind: 'skip', reason: 'too many linked records' };
  // Records that point to others go first (HAPI-0389), as in the app's deletion
  const phases = deletionPhases(own);
  return {
    kind: 'delete',
    plan: {
      patientId: patient.id,
      dependents: own.map(({ type, id }) => ({ type, id })),
      tooMany: false,
      ...(phases.length ? { phases } : {}),
    },
  };
}

/** Line printed for a worker: dry run ("would delete") or after deleting. */
export function resetLine(plan: SeedResetPlan, done: boolean): string {
  if (plan.kind === 'absent') return 'not found';
  if (plan.kind === 'skip') return `skipped: ${plan.reason}`;
  const n = plan.plan.dependents.length + 1;
  return `${done ? 'deleted' : 'would delete'} ${n} ${n === 1 ? 'record' : 'records'}`;
}
