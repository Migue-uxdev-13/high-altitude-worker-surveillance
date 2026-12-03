/**
 * Test data of the Hito B (spec 010, contracts/seed-cli.md): `npm run seed`.
 *  1. Companies and worksites (spec 006) in one conditional transaction; on failure, stop.
 *  2. The seven workers of the brief §8 (specs 008 and 010): patient by RUT, assignment when none is
 *     current, each evaluation when its fixed identifier is not on the server.
 *  3. A sample Framingham for active patients of 18 or more without one (FR-017).
 * Idempotent; writes only resources tagged `seed`. Prints names and statuses, never the token or
 * the base URL.
 *
 * `npm run seed -- --reset` lists what would be deleted for the seed workers (dry run).
 * `npm run seed -- --reset --yes` deletes them and loads the seed again. Companies, worksites and
 * records created in the app are never deleted. Not to be run during spec 010 (FR-014).
 */
import type { Bundle, Location, Observation, Organization, Patient } from 'fhir/r4';
import { framinghamParams } from '../src/fhir/fitnessSearch.ts';
import { elementsFor, PATIENT_COMPARTMENT_TYPES } from '../src/fhir/patientDependents.ts';
import {
  buildDeletePhaseTransactions,
  buildDeleteTransaction,
  linkRefs,
  type Dependent,
} from '../src/fhir/patientTransactions.ts';
import { localToday, currentAssignmentParams } from '../src/fhir/occupationalSearch.ts';
import {
  COMPANY_RUT_SYSTEM,
  EVALUATION_IDENTIFIER_SYSTEM,
  WORKSITE_IDENTIFIER_SYSTEM,
} from '../src/fhir/profiles.ts';
import { seedFraminghamCondition, seedFraminghamFor } from '../src/fhir/seedFramingham.ts';
import { planSeedReset, resetLine } from '../src/fhir/seedReset.ts';
import {
  rutCondition,
  SEED_WORKERS,
  seedAssignment,
  seedEvaluationBundle,
  seedPatient,
  type SeedWorker,
} from '../src/fhir/seedSurveillance.ts';
import { buildSeedTransaction, SEED_COMPANIES } from '../src/fhir/seedWorksites.ts';
import { projectTagParam } from '../src/fhir/tags.ts';
import { createClient, readEnv, summarizeBody } from './spikes/lib.ts';

const client = createClient(readEnv());
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const base = localToday();
const args = new Set(process.argv.slice(2));

async function search<T>(type: string, params: Record<string, string>) {
  const res = await client.request('GET', `${type}?${new URLSearchParams(params)}`, {
    headers: NO_CACHE,
  });
  if (res.status >= 300) throw new Error(`${type} search HTTP ${res.status}`);
  const bundle = res.body as Bundle;
  return { resources: (bundle.entry ?? []).map((e) => e.resource as T), total: bundle.total };
}

async function post<T>(type: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await client.request('POST', type, {
    body,
    headers: { Prefer: 'return=representation', ...headers },
  });
  if (res.status >= 300) throw new Error(`${type} HTTP ${res.status} · ${summarizeBody(res.body)}`);
  return { resource: res.body as T, created: res.status === 201 };
}

const nameOf = (w: SeedWorker) => `${w.given} ${w.family}`;

// ---- 1. Companies and worksites ----
async function seedWorksites(): Promise<boolean> {
  const res = await client.request('POST', '', {
    body: buildSeedTransaction(),
    headers: { Prefer: 'return=representation' },
  });
  if (res.status >= 300) {
    console.error(
      client.safe(
        `Worksites and companies failed: HTTP ${res.status} · ${summarizeBody(res.body)}`,
      ),
    );
    return false;
  }
  const entries = (res.body as Bundle).entry ?? [];
  const created = entries.filter((e) => e.response?.status?.startsWith('201')).length;
  console.log(
    `Worksites and companies: created ${created} · already existed ${entries.length - created}`,
  );
  return true;
}

// ---- 2. Workers ----
async function seedWorker(w: SeedWorker): Promise<void> {
  const parts: string[] = [];
  const worksite = (
    await search<Location>('Location', {
      identifier: `${WORKSITE_IDENTIFIER_SYSTEM}|${w.worksite}`,
    })
  ).resources[0];
  const company = SEED_COMPANIES.find((c) => c.key === w.employer);
  const employer = (
    await search<Organization>('Organization', {
      identifier: `${COMPANY_RUT_SYSTEM}|${company?.rut ?? ''}`,
    })
  ).resources[0];
  if (!worksite?.id || !employer?.id) throw new Error('worksite or employer missing');

  const patient = await post<Patient>('Patient', seedPatient(w, base), {
    'If-None-Exist': rutCondition(w),
  });
  const pid = patient.resource.id as string;
  parts.push(`patient ${patient.created ? 'created' : 'already existed'}`);

  const current = await search<Observation>('Observation', currentAssignmentParams(pid, base));
  if (current.resources.length) parts.push('assignment already existed');
  else {
    await post(
      'Observation',
      seedAssignment(
        w,
        pid,
        base,
        worksite as Location & { id: string },
        employer as Organization & { id: string },
      ),
    );
    parts.push(`assignment created (${worksite.name})`);
  }

  let created = 0;
  for (const e of w.evaluations) {
    const found = await search('Encounter', {
      identifier: `${EVALUATION_IDENTIFIER_SYSTEM}|${e.uuid}`,
    });
    if (found.resources.length) continue;
    const res = await client.request('POST', '', { body: seedEvaluationBundle(e, pid, base) });
    if (res.status >= 300)
      throw new Error(`evaluation HTTP ${res.status} · ${summarizeBody(res.body)}`);
    created++;
  }
  const n = w.evaluations.length;
  parts.push(
    created
      ? `${created} of ${n} evaluations created`
      : `${n} ${n === 1 ? 'evaluation' : 'evaluations'} already existed`,
  );
  console.log(`${nameOf(w)}: ${parts.join(' · ')}`);
}

// ---- 3. Framingham for other active patients ----
async function seedFraminghams(): Promise<void> {
  const patients = (
    await search<Patient & { id: string }>('Patient', { 'active:not': 'false', _count: '200' })
  ).resources;
  let created = 0;
  let had = 0;
  let minors = 0;
  for (const p of patients) {
    const sample = seedFraminghamFor(p, base);
    if (!sample) {
      minors++;
      continue;
    }
    const existing = await search<Observation>('Observation', framinghamParams(p.id));
    if (existing.resources.length) {
      had++;
      continue;
    }
    const r = await post('Observation', sample, { 'If-None-Exist': seedFraminghamCondition(p.id) });
    if (r.created) created++;
    else had++;
  }
  console.log(
    `Framingham for active patients: created ${created} · already had one ${had} · under 18 or no birth date ${minors}`,
  );
}

// ---- --reset ----
async function resetWorker(w: SeedWorker, confirmed: boolean): Promise<void> {
  const patient = (
    await search<Patient & { id: string }>('Patient', {
      identifier: rutCondition(w).slice('identifier='.length),
    })
  ).resources[0];
  const dependents: Dependent[] = [];
  let foreign = 0;
  if (patient) {
    const notSeed = projectTagParam('seed');
    for (const type of PATIENT_COMPARTMENT_TYPES) {
      const [ids, others] = await Promise.all([
        search<{ id: string } & Parameters<typeof linkRefs>[0]>(type, {
          patient: patient.id,
          _elements: elementsFor(type),
          _count: '200',
        }),
        search(type, { patient: patient.id, '_tag:not': notSeed, _summary: 'count' }),
      ]);
      dependents.push(...ids.resources.map((r) => ({ type, id: r.id, refs: linkRefs(r) })));
      foreign += others.total ?? 0;
    }
  }
  const plan = planSeedReset(patient, dependents, foreign);
  if (confirmed && plan.kind === 'delete') {
    for (const phase of buildDeletePhaseTransactions(plan.plan)) {
      const r = await client.request('POST', '', { body: phase });
      if (r.status >= 300) throw new Error(`delete HTTP ${r.status} · ${summarizeBody(r.body)}`);
    }
    const res = await client.request('POST', '', {
      body: buildDeleteTransaction({
        plan: plan.plan,
        reason: { code: 'other', detail: 'Test data reset' },
        now: new Date(),
      }),
    });
    if (res.status >= 300)
      throw new Error(`delete HTTP ${res.status} · ${summarizeBody(res.body)}`);
  }
  console.log(`${nameOf(w)}: ${resetLine(plan, confirmed)}`);
}

// ---- main ----
let failed = 0;
if (args.has('--reset')) {
  const confirmed = args.has('--yes');
  console.log(
    confirmed
      ? '# Seed reset · deleting the seed workers'
      : '# Seed reset (dry run) · nothing is deleted without --yes',
  );
  for (const w of SEED_WORKERS) {
    try {
      await resetWorker(w, confirmed);
    } catch (err) {
      failed++;
      console.error(client.safe(`${nameOf(w)}: failed: ${(err as Error).message}`));
    }
  }
  if (!confirmed || failed) process.exit(failed ? 1 : 0);
}

console.log(`# Seed · ${base}`);
if (!(await seedWorksites())) process.exit(1);
for (const w of SEED_WORKERS) {
  try {
    await seedWorker(w);
  } catch (err) {
    failed++;
    console.error(client.safe(`${nameOf(w)}: failed: ${(err as Error).message}`));
  }
}
try {
  await seedFraminghams();
} catch (err) {
  failed++;
  console.error(client.safe(`Framingham for active patients failed: ${(err as Error).message}`));
}
console.log(`Done: ${SEED_WORKERS.length} workers, ${failed} failed`);
if (failed) process.exit(1);
