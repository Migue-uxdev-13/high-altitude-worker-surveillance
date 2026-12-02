/**
 * Test workers of spec 008 (research R8): `npm run seed:surveillance`. Needs the worksites seed of
 * spec 006 (`npm run seed:worksites`). Idempotent: patients by RUT (conditional create), the
 * assignment only when none is current, each evaluation only when its identifier is not on the
 * server. Prints only names and statuses, never the token or the base URL.
 */
import type { Bundle, Location, Observation, Organization, Patient } from 'fhir/r4';
import { localToday, currentAssignmentParams } from '../src/fhir/occupationalSearch.ts';
import {
  COMPANY_RUT_SYSTEM,
  EVALUATION_IDENTIFIER_SYSTEM,
  WORKSITE_IDENTIFIER_SYSTEM,
} from '../src/fhir/profiles.ts';
import {
  rutCondition,
  SEED_WORKERS,
  seedAssignment,
  seedEvaluationBundle,
  seedPatient,
} from '../src/fhir/seedSurveillance.ts';
import { SEED_COMPANIES } from '../src/fhir/seedWorksites.ts';
import { createClient, readEnv, summarizeBody } from './spikes/lib.ts';

const client = createClient(readEnv());
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const base = localToday();

async function search<T>(type: string, params: Record<string, string>): Promise<T[]> {
  const res = await client.request('GET', `${type}?${new URLSearchParams(params)}`, {
    headers: NO_CACHE,
  });
  if (res.status >= 300) throw new Error(`${type} search HTTP ${res.status}`);
  return ((res.body as Bundle).entry ?? []).map((e) => e.resource as T);
}

async function post<T>(type: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await client.request('POST', type, {
    body,
    headers: { Prefer: 'return=representation', ...headers },
  });
  if (res.status >= 300) throw new Error(`${type} HTTP ${res.status} · ${summarizeBody(res.body)}`);
  return { resource: res.body as T, created: res.status === 201 };
}

let failed = false;
for (const w of SEED_WORKERS) {
  const name = `${w.given} ${w.family}`;
  try {
    const [worksite] = await search<Location>('Location', {
      identifier: `${WORKSITE_IDENTIFIER_SYSTEM}|${w.worksite}`,
    });
    const company = SEED_COMPANIES.find((c) => c.key === w.employer);
    const [employer] = await search<Organization>('Organization', {
      identifier: `${COMPANY_RUT_SYSTEM}|${company?.rut ?? ''}`,
    });
    if (!worksite?.id || !employer?.id)
      throw new Error('worksite or employer missing: run npm run seed:worksites first');

    const patient = await post<Patient>('Patient', seedPatient(w, base), {
      'If-None-Exist': rutCondition(w),
    });
    const pid = patient.resource.id as string;
    console.log(`${name} · patient ${patient.created ? 'created' : 'already existed'}`);

    const current = await search<Observation>('Observation', currentAssignmentParams(pid, base));
    if (current.length) console.log(`${name} · assignment already existed`);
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
      console.log(`${name} · assignment created (${worksite.name})`);
    }

    for (const e of w.evaluations) {
      const found = await search('Encounter', {
        identifier: `${EVALUATION_IDENTIFIER_SYSTEM}|${e.uuid}`,
      });
      if (found.length) {
        console.log(`${name} · ${e.type} evaluation already existed`);
        continue;
      }
      const res = await client.request('POST', '', { body: seedEvaluationBundle(e, pid, base) });
      if (res.status >= 300)
        throw new Error(`evaluation HTTP ${res.status} · ${summarizeBody(res.body)}`);
      console.log(`${name} · ${e.type} evaluation created`);
    }
  } catch (err) {
    failed = true;
    console.error(client.safe(`${name} · failed: ${(err as Error).message}`));
  }
}
if (failed) process.exit(1);
