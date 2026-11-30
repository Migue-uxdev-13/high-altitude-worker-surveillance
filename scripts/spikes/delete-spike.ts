/**
 * Spike 001 (T031): how does the FHIR server handle deletion?
 * Experiments (a)-(e), then ALWAYS clean up by tag in `finally`.
 * Exit code: 0 if cleanup succeeded (even if some experiments were "not supported"), 1 otherwise.
 */
import type { Bundle, Observation, Parameters as FhirParameters, Patient } from 'fhir/r4';
import { projectTag, projectTagParam } from '../../src/fhir/tags.ts';
import {
  createClient,
  formatRecord,
  readEnv,
  summarizeBody,
  truncate,
  type FhirClient,
  type SpikeRecord,
} from './lib.ts';

const env = readEnv();
const client: FhirClient = createClient(env);
const tagParam = projectTagParam('spike-001');

interface Fixture {
  patientId: string;
  observationId: string;
}

function print(record: SpikeRecord): void {
  console.log(formatRecord(record, [env.token, env.baseUrl]));
}

function errorText(err: unknown): string {
  return client.safe(err instanceof Error ? err.message : 'unknown error');
}

function idOf(body: unknown): string {
  const id = (body as { id?: string } | null)?.id;
  if (!id) throw new Error('Server did not return a resource id');
  return id;
}

async function createPatient(): Promise<string> {
  const patient: Patient = {
    resourceType: 'Patient',
    meta: { tag: [projectTag('spike-001')] },
    name: [{ family: 'Test', given: ['Spike'] }],
    gender: 'other',
    birthDate: '1990-01-01',
  };
  const res = await client.request('POST', 'Patient', { body: patient });
  if (res.status >= 300) throw new Error(`Create Patient failed: ${res.status}`);
  return idOf(res.body);
}

async function createObservation(patientId: string): Promise<string> {
  const observation: Observation = {
    resourceType: 'Observation',
    meta: { tag: [projectTag('spike-001')] },
    status: 'final',
    category: [
      {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/observation-category',
            code: 'vital-signs',
          },
        ],
      },
    ],
    code: { coding: [{ system: 'http://loinc.org', code: '8867-4', display: 'Heart rate' }] },
    subject: { reference: `Patient/${patientId}` },
    effectiveDateTime: '2025-01-01T00:00:00Z',
    valueQuantity: {
      value: 70,
      unit: 'beats/minute',
      system: 'http://unitsofmeasure.org',
      code: '/min',
    },
  };
  const res = await client.request('POST', 'Observation', { body: observation });
  if (res.status >= 300) throw new Error(`Create Observation failed: ${res.status}`);
  return idOf(res.body);
}

async function readable(path: string): Promise<boolean> {
  const res = await client.request('GET', path);
  return res.status === 200;
}

/** Makes sure a readable Patient and an Observation referencing it exist (recreates if needed). */
async function ensureFixture(current?: Fixture): Promise<Fixture> {
  if (
    current &&
    (await readable(`Patient/${current.patientId}`)) &&
    (await readable(`Observation/${current.observationId}`))
  ) {
    return current;
  }
  const patientId = await createPatient();
  const observationId = await createObservation(patientId);
  return { patientId, observationId };
}

async function state(fixture: Fixture): Promise<string> {
  const p = await client.request('GET', `Patient/${fixture.patientId}`);
  const o = await client.request('GET', `Observation/${fixture.observationId}`);
  return `afterwards GET Patient -> ${p.status}, GET Observation -> ${o.status}`;
}

async function runExperiment(
  question: string,
  request: string,
  fn: () => Promise<{ observed: string; conclusion: string }>,
): Promise<void> {
  try {
    const { observed, conclusion } = await fn();
    print({ question, request, observed, conclusion });
  } catch (err) {
    print({
      question,
      request,
      observed: `script error: ${errorText(err)}`,
      conclusion: 'Inconclusive (request failed or timed out).',
    });
  }
}

async function deleteBoth(fixture: Fixture): Promise<void> {
  await client.request('DELETE', `Observation/${fixture.observationId}`);
  await client.request('DELETE', `Patient/${fixture.patientId}`);
}

async function runExperiments(): Promise<void> {
  let fx = await ensureFixture();

  // (a) plain DELETE while an Observation references the Patient.
  await runExperiment('(a) DELETE Patient with a referencing Observation', 'DELETE Patient/{id}', async () => {
    fx = await ensureFixture(fx);
    const res = await client.request('DELETE', `Patient/${fx.patientId}`);
    const after = await state(fx);
    const blocked = res.status >= 400;
    return {
      observed: `${res.status}; ${summarizeBody(res.body)}; ${after}`,
      conclusion: blocked
        ? 'Referential integrity blocks deleting a referenced Patient; dependents must go first or cascade.'
        : 'Delete succeeded despite the reference (dangling Observation may remain).',
    };
  });

  // (b) cascade delete.
  await runExperiment('(b) DELETE with _cascade=delete', 'DELETE Patient/{id}?_cascade=delete', async () => {
    fx = await ensureFixture(fx);
    const res = await client.request('DELETE', `Patient/${fx.patientId}?_cascade=delete`);
    const after = await state(fx);
    const worked = res.status < 300 && after.includes('Observation -> 410');
    return {
      observed: `${res.status}; ${summarizeBody(res.body)}; ${after}`,
      conclusion: worked
        ? 'Cascade delete is supported and removes the referencing Observation.'
        : 'Cascade delete did not remove the dependents (not supported or restricted); see status above.',
    };
  });

  // (c) $everything + explicit transaction of DELETEs.
  await runExperiment(
    '(c) Transaction Bundle with explicit DELETEs from $everything',
    'GET Patient/{id}/$everything, then POST / (transaction)',
    async () => {
      fx = await ensureFixture(fx);
      const everything = await client.request('GET', `Patient/${fx.patientId}/$everything`);
      if (everything.status !== 200) {
        return {
          observed: `$everything -> ${everything.status}; ${summarizeBody(everything.body)}`,
          conclusion: '$everything is not available; the transaction approach needs another way to list dependents.',
        };
      }
      const entries = (everything.body as Bundle).entry ?? [];
      const urls = entries
        .map((e) => e.resource)
        .filter((r): r is NonNullable<typeof r> => !!r?.id)
        .map((r) => `${r.resourceType}/${r.id}`);
      const bundle: Bundle = {
        resourceType: 'Bundle',
        type: 'transaction',
        entry: urls.map((url) => ({ request: { method: 'DELETE', url } })),
      };
      const tx = await client.request('POST', '', { body: bundle });
      const after = await state(fx);
      return {
        observed: `$everything -> 200 with ${urls.length} resources; transaction -> ${tx.status}; ${summarizeBody(tx.body)}; ${after}`,
        conclusion:
          tx.status < 300
            ? 'A transaction of explicit DELETEs removes the patient and its dependents atomically.'
            : 'Transaction delete failed; see status above.',
      };
    },
  );

  // (d) $expunge on a deleted Patient.
  await runExperiment('(d) $expunge', 'POST Patient/{id}/$expunge', async () => {
    fx = await ensureFixture(fx);
    await deleteBoth(fx);
    const params: FhirParameters = {
      resourceType: 'Parameters',
      parameter: [
        { name: 'expungeDeletedResources', valueBoolean: true },
        { name: 'expungePreviousVersions', valueBoolean: true },
      ],
    };
    const res = await client.request('POST', `Patient/${fx.patientId}/$expunge`, { body: params });
    const get = await client.request('GET', `Patient/${fx.patientId}`);
    const verdict =
      res.status < 300
        ? '$expunge is supported.'
        : res.status === 401 || res.status === 403
          ? '$expunge is forbidden for this token.'
          : '$expunge is not supported or failed.';
    return {
      observed: `${res.status}; ${summarizeBody(res.body)}; afterwards GET Patient -> ${get.status}`,
      conclusion: verdict,
    };
  });

  // (e) history after deletion.
  await runExperiment('(e) _history after deletion', 'GET Patient/{id}/_history', async () => {
    fx = await ensureFixture(fx);
    await deleteBoth(fx);
    const res = await client.request('GET', `Patient/${fx.patientId}/_history`);
    const entries = res.status === 200 ? ((res.body as Bundle).entry ?? []) : [];
    const withResource = entries.filter((e) => e.resource).length;
    return {
      observed: `${res.status}; ${summarizeBody(res.body)}; ${withResource} entries carry a readable resource`,
      conclusion:
        res.status === 200 && withResource > 0
          ? 'Old versions remain readable after DELETE; a plain DELETE does not remove PHI-like data (expunge needed for hard removal).'
          : 'Old versions are not readable after deletion.',
    };
  });
}

/** Searches every resource of `type` with the spike tag (follows `next` links). */
async function findTagged(type: string): Promise<string[]> {
  const ids: string[] = [];
  let res = await client.request('GET', `${type}?_tag=${encodeURIComponent(tagParam)}&_count=100&_elements=id`);
  for (let page = 0; page < 50; page++) {
    if (res.status !== 200) throw new Error(`Search ${type} by tag failed: ${res.status}`);
    const bundle = res.body as Bundle;
    for (const e of bundle.entry ?? []) if (e.resource?.id) ids.push(e.resource.id);
    const next = bundle.link?.find((l) => l.relation === 'next')?.url;
    if (!next) break;
    res = await client.request('GET', '', { absoluteUrl: next });
  }
  return ids;
}

/** Deletes all spike resources (Observations first) and returns what is still left. */
async function cleanup(): Promise<string[]> {
  for (const attempt of [1, 2]) {
    try {
      for (const type of ['Observation', 'Patient']) {
        for (const id of await findTagged(type)) {
          const res = await client.request('DELETE', `${type}/${id}`);
          if (res.status >= 300 && res.status !== 404 && res.status !== 410) {
            console.error(`Cleanup: DELETE ${type}/${id} -> ${res.status} ${truncate(summarizeBody(res.body), 120)}`);
          }
        }
      }
    } catch (err) {
      console.error(`Cleanup attempt ${attempt} error: ${errorText(err)}`);
    }
  }
  const remaining: string[] = [];
  for (const type of ['Observation', 'Patient']) {
    try {
      for (const id of await findTagged(type)) remaining.push(`${type}/${id}`);
    } catch (err) {
      remaining.push(`${type}/? (verification search failed: ${errorText(err)})`);
    }
  }
  return remaining;
}

async function main(): Promise<number> {
  console.log('# Spike 001: delete behaviour\n');
  let remaining: string[];
  try {
    await runExperiments();
  } catch (err) {
    console.error(`Experiments aborted: ${errorText(err)}`);
  } finally {
    remaining = await cleanup();
  }
  if (remaining.length > 0) {
    console.error(`Cleanup incomplete; remaining resources: ${remaining.join(', ')}`);
    return 1;
  }
  console.log('Cleanup verified: no resources with tag spike-001 remain (total 0).');
  return 0;
}

process.exit(await main());
