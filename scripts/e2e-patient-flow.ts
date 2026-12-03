/**
 * End-to-end check of the spec 002 FHIR flow through the app proxy (no UI):
 * create (with RUT) → duplicate RUT → edit (If-Match) → stale edit (conflict) → archive → restore →
 * archive → delete (revinclude + transaction) → verify 410 and audit trail.
 * Usage: start `npm run dev`, then `npx tsx scripts/e2e-patient-flow.ts [proxyUrl]`.
 * Uses only a synthetic test patient tagged `app`; prints no secrets (the proxy holds the token).
 */
import type { AuditEvent, Observation, Patient } from 'fhir/r4';
import { createFhirClient } from '../src/fhir/client';
import { FhirError } from '../src/fhir/errors';
import { newPatientFromForm, applyPatientForm } from '../src/fhir/patientWrite';
import {
  buildArchiveTransaction,
  buildDeletePhaseTransactions, buildDeleteTransaction,
  buildRestoreTransaction,
  MAX_DEPENDENTS,
  planDeletion,
} from '../src/fhir/patientTransactions';
import { findPatientDependents } from '../src/fhir/patientDependents';
import { archiveInfo, isArchived } from '../src/domain/patient';
import { RUN_SYSTEM } from '../src/fhir/profiles';
import { projectTagParam } from '../src/fhir/tags';

const base = (process.argv[2] ?? 'http://localhost:5173/api/fhir').replace(/\/+$/, '');
const client = createFhirClient({ baseUrl: base, fetch: (u, i) => fetch(new URL(String(u), base), i) });
const results: [string, boolean, string?][] = [];
let step = 'start';
const check = (name: string, ok: boolean, detail?: string) => {
  results.push([name, ok, detail]);
  step = `after: ${name}`;
};
type P = Patient & { id: string };

// Valid RUT generated from a random body so reruns don't collide.
function randomRut(): string {
  const body = String(10_000_000 + Math.floor(Math.random() * 89_999_999));
  let sum = 0;
  let m = 2;
  for (const d of [...body].reverse()) {
    sum += Number(d) * m;
    m = m === 7 ? 2 : m + 1;
  }
  const v = 11 - (sum % 11);
  return `${body}-${v === 11 ? '0' : v === 10 ? 'K' : String(v)}`;
}

async function main() {
  const rut = randomRut();
  const form = { given: 'E2e', family: 'Testpatient', gender: 'female' as const, birthDate: '1990-05-17', rut, phone: '+56 9 1111 2222', email: '' };

  const created = await client.create(newPatientFromForm(form), { ifNoneExist: `identifier=${RUN_SYSTEM}|${rut}` });
  const id = (created.resource as P).id;
  check('create → 201', created.created);

  const dup = await client.create(newPatientFromForm(form), { ifNoneExist: `identifier=${RUN_SYSTEM}|${rut}` });
  check('duplicate RUT → existing record, not created', !dup.created && (dup.resource as P).id === id);

  const obs: Observation = {
    resourceType: 'Observation', status: 'final', subject: { reference: `Patient/${id}` },
    code: { coding: [{ system: 'http://loinc.org', code: '8867-4' }] },
    valueQuantity: { value: 72, unit: '/min', system: 'http://unitsofmeasure.org', code: '/min' },
  };
  const o = await client.create(obs);
  // 29 more Observations in one transaction, so finding dependents needs a second page (25 per page).
  await client.transaction({
    resourceType: 'Bundle', type: 'transaction',
    entry: Array.from({ length: 29 }, () => ({ resource: obs, request: { method: 'POST' as const, url: 'Observation' } })),
  });
  // A calculated value that points to another record of the patient (like the app's BMI and
  // Framingham): deleting both in one transaction fails with HAPI-0389 (fix 2026-12-03).
  const derived = await client.create<Observation>({
    ...obs,
    code: { coding: [{ system: 'http://loinc.org', code: '39156-5' }] },
    valueQuantity: { value: 24, unit: 'kg/m2', system: 'http://unitsofmeasure.org', code: 'kg/m2' },
    derivedFrom: [{ reference: `Observation/${(o.resource as Observation).id}` }],
  });

  const r1 = await client.read<P>('Patient', id);
  step = 'edit';
  const edited = await client.update(applyPatientForm(r1.resource, { ...form, phone: '+56 9 3333 4444' }) as P, { ifMatch: r1.etag });
  check('edit with If-Match → saved', (edited.resource as P).telecom?.some((t) => t.value === '+56 9 3333 4444') ?? false);

  const stale = await client.update(applyPatientForm(r1.resource, { ...form, phone: '+56 9 5555 6666' }) as P, { ifMatch: r1.etag }).catch((e: unknown) => e);
  check('stale edit → conflict', stale instanceof FhirError && stale.kind === 'conflict', stale instanceof FhirError ? `status ${stale.status}` : 'no error');

  let r = await client.read<P>('Patient', id);
  await client.transaction(buildArchiveTransaction({ patient: r.resource, etag: r.etag, reason: 'e2e test', now: new Date() }));
  r = await client.read<P>('Patient', id);
  check('archive → active=false + reason', isArchived(r.resource) && archiveInfo(r.resource)?.reason === 'e2e test');

  const hidden = await client.search<P>('Patient', { _id: id, 'active:not': 'false' });
  check('archived hidden from active search', hidden.resources.length === 0);

  await client.transaction(buildRestoreTransaction({ patient: r.resource, etag: r.etag, now: new Date() }));
  r = await client.read<P>('Patient', id);
  check('restore → active, no archive ext', !isArchived(r.resource) && !archiveInfo(r.resource));

  await client.transaction(buildArchiveTransaction({ patient: r.resource, etag: r.etag, now: new Date() }));
  r = await client.read<P>('Patient', id);
  const bundle = await findPatientDependents(client, id, { limit: MAX_DEPENDENTS });
  const plan = planDeletion(r.resource, bundle);
  check('deletion plan finds all 31 Observations, skips AuditEvents', plan.dependents.length === 31 && plan.dependents.some((d) => d.id === (o.resource as Observation).id) && !plan.dependents.some((d) => d.type === 'AuditEvent'), `${plan.dependents.length} dependents`);
  check('the calculated value is deleted first, in its own transaction', JSON.stringify(plan.phases) === JSON.stringify([[{ type: 'Observation', id: (derived.resource as Observation).id }]]));
  for (const phase of buildDeletePhaseTransactions(plan)) await client.transaction(phase);
  await client.transaction(buildDeleteTransaction({ plan, reason: { code: 'created-in-error' }, now: new Date() }));

  const gone = await Promise.all([client.read('Patient', id), client.read('Observation', (o.resource as Observation).id!)].map((p) => p.then(() => 'exists', (e: unknown) => (e instanceof FhirError ? e.kind : 'error'))));
  check('after delete: patient and observation not found', gone.every((g) => g === 'not-found'), gone.join(','));

  // HAPI's `entity` search index omits some events on this server; `_tag` returns all of them.
  const tagged = await client.search<AuditEvent>('AuditEvent', { _tag: projectTagParam('app'), _count: '200', _sort: '-_lastUpdated' });
  const audits = tagged.resources.filter((a) => a.entity?.[0]?.what?.reference === `Patient/${id}`);
  const subtypes = audits.map((a) => a.subtype?.[0]?.code).sort();
  const text = JSON.stringify(audits);
  check('audit trail: archive×2, restore, delete', JSON.stringify(subtypes) === JSON.stringify(['archive', 'archive', 'delete', 'restore']), subtypes.join(','));
  check('audit has no name or RUT', !text.includes('Testpatient') && !text.includes(rut.split('-')[0]!));

  for (const [name, ok, detail] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  console.log(`\n${results.filter((x) => x[1]).length}/${results.length} passed · test patient Patient/${id}`);
  process.exit(results.every((x) => x[1]) ? 0 : 1);
}

main().catch((e: unknown) => {
  console.error(`E2E aborted (${step}):`, e instanceof Error ? e.message : 'unknown error');
  for (const [name, ok, detail] of results) console.error(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  process.exit(1);
});
