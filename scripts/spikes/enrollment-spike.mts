/**
 * Spike 006 (plan of specs/006-occupational-enrollment): can the challenge server
 *  (a) create Organizations + a Location (altitude, managingOrganization) idempotently (ifNoneExist)
 *  (b) enroll: PUT Patient with If-Match (RUT) + POST an ODH-style Observation with focus → Location
 *  (c) count current assignments of a worksite: Observation?code=11341-5&focus=Location/x&date=gt<today>
 *  (d) change worksite: PUT old Observation (effectivePeriod.end) with If-Match + POST new one
 *  (e) find a patient's current assignment: subject + code + date=gt<today>, _count=1, _sort=-date
 *  (f) ended periods (end ≤ today) are excluded by date=gt<today>; open ones are included
 *  (g) worksite detail: focus search with _include=Observation:subject
 *  (h) find a patient by RUT (duplicate check)
 * Everything carries the spike tag and is deleted in `finally`. Never prints the token or base URL.
 */
import type { Bundle, BundleEntry, Location, Observation, Organization, Patient } from 'fhir/r4';
import { projectTag, projectTagParam } from '../../src/fhir/tags.ts';
import { createClient, formatSeconds, readEnv, summarizeBody } from './lib.ts';

const env = readEnv();
const client = createClient(env);
const meta = { tag: [projectTag('spike-001')] };
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const REPR = { Prefer: 'return=representation' };
const log = (label: string, text: string) => console.log(client.safe(`- **${label}:** ${text}`));
const created: { type: string; id: string }[] = [];
const today = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
const RUN = 'http://regcivil.cl/Validacion/RUN';
const ORG_SYS = 'urn:spike:org-rut';
const LOINC = 'http://loinc.org';

function track(bundle: unknown) {
  for (const e of (bundle as Bundle).entry ?? []) {
    const loc = e.response?.location;
    if (loc) {
      const [type, id] = client.relative(loc).split('/');
      if (type && id && !created.some((c) => c.type === type && c.id === id)) created.push({ type, id });
    }
  }
}

function seedBundle(suffix: string): Bundle {
  const org = (key: string, name: string): BundleEntry => ({
    fullUrl: `urn:uuid:00000000-0000-4000-8000-${key.padStart(12, '0')}`,
    resource: { resourceType: 'Organization', meta, name, identifier: [{ system: ORG_SYS, value: `${key}-${suffix}` }] } as Organization,
    request: { method: 'POST', url: 'Organization', ifNoneExist: `identifier=${ORG_SYS}|${key}-${suffix}` },
  });
  const loc = (key: string, name: string, altitude: number, orgKey: string): BundleEntry => ({
    fullUrl: `urn:uuid:00000000-0000-4000-9000-${key.padStart(12, '0')}`,
    resource: {
      resourceType: 'Location', meta, status: 'active', name, mode: 'instance',
      identifier: [{ system: 'urn:spike:worksite', value: `${key}-${suffix}` }],
      position: { longitude: -68.2, latitude: -21.0, altitude },
      managingOrganization: { reference: `urn:uuid:00000000-0000-4000-8000-${orgKey.padStart(12, '0')}` },
    } as Location,
    request: { method: 'POST', url: 'Location', ifNoneExist: `identifier=urn:spike:worksite|${key}-${suffix}` },
  });
  return { resourceType: 'Bundle', type: 'transaction', entry: [org('1', 'Spike Principal'), loc('1', 'Spike High', 4200, '1'), loc('2', 'Spike Extreme', 5520, '1')] };
}

function assignment(patientId: string, locationId: string, start: string, end?: string): Observation {
  return {
    resourceType: 'Observation', meta, status: 'final',
    category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'social-history' }] }],
    code: { coding: [{ system: LOINC, code: '11341-5', display: 'History of Occupation' }] },
    subject: { reference: `Patient/${patientId}` },
    focus: [{ reference: `Location/${locationId}` }],
    effectivePeriod: { start, ...(end ? { end } : {}) },
    valueCodeableConcept: { text: 'Haul truck operator' },
  };
}

const count = async (q: string) => {
  const r = await client.request('GET', `Observation?${q}&_summary=count`, { headers: NO_CACHE });
  return { total: (r.body as Bundle).total, seconds: r.seconds, status: r.status };
};

async function main() {
  const suffix = String(Date.now());
  // (a) seed twice
  const s1 = await client.request('POST', '', { body: seedBundle(suffix), headers: REPR });
  track(s1.body);
  const s2 = await client.request('POST', '', { body: seedBundle(suffix), headers: REPR });
  const statuses = ((s2.body as Bundle).entry ?? []).map((e) => e.response?.status).join(', ');
  log('(a) seed', `first HTTP ${s1.status} in ${formatSeconds(s1.seconds)} s; second run statuses: ${statuses}`);
  const locs = created.filter((c) => c.type === 'Location').map((c) => c.id);
  const [high, extreme] = locs as [string, string];

  // patient without RUT
  const p = await client.request('POST', 'Patient', { body: { resourceType: 'Patient', meta, name: [{ family: 'Spike', given: ['Enroll'] }], gender: 'male', birthDate: '1985-01-01' } as Patient });
  const patient = p.body as Patient;
  created.push({ type: 'Patient', id: patient.id as string });

  // (b) enroll: PUT Patient (RUT) with If-Match + POST assignment
  const rut = `${Math.floor(Math.random() * 9_000_000) + 10_000_000}-K`;
  const enroll: Bundle = {
    resourceType: 'Bundle', type: 'transaction',
    entry: [
      { resource: { ...patient, identifier: [{ system: RUN, value: rut }] } as Patient, request: { method: 'PUT', url: `Patient/${patient.id}`, ifMatch: `W/"${patient.meta?.versionId}"` } },
      { resource: assignment(patient.id as string, high, '2025-01-01'), request: { method: 'POST', url: 'Observation' } },
    ],
  };
  const b = await client.request('POST', '', { body: enroll, headers: REPR });
  track(b.body);
  log('(b) enroll transaction', `HTTP ${b.status} in ${formatSeconds(b.seconds)} s · ${summarizeBody(b.body)}`);
  const first = ((b.body as Bundle).entry ?? []).map((e) => e.resource).find((r) => r?.resourceType === 'Observation') as Observation;

  // (c) count current at worksite
  const c1 = await count(`code=${LOINC}|11341-5&focus=Location/${high}&date=gt${today}`);
  log('(c) current at worksite (expect 1)', `total ${c1.total} in ${formatSeconds(c1.seconds)} s (HTTP ${c1.status})`);

  // (d) change worksite
  const change: Bundle = {
    resourceType: 'Bundle', type: 'transaction',
    entry: [
      { resource: { ...first, effectivePeriod: { start: '2025-01-01', end: today } } as Observation, request: { method: 'PUT', url: `Observation/${first.id}`, ifMatch: `W/"${first.meta?.versionId}"` } },
      { resource: assignment(patient.id as string, extreme, today), request: { method: 'POST', url: 'Observation' } },
    ],
  };
  const d = await client.request('POST', '', { body: change, headers: REPR });
  track(d.body);
  log('(d) change worksite', `HTTP ${d.status} in ${formatSeconds(d.seconds)} s · ${summarizeBody(d.body)}`);
  const cOld = await count(`code=${LOINC}|11341-5&focus=Location/${high}&date=gt${today}`);
  const cNew = await count(`code=${LOINC}|11341-5&focus=Location/${extreme}&date=gt${today}`);
  log('(d) after change (expect old 0, new 1)', `old ${cOld.total}, new ${cNew.total}`);

  // (e) patient's current
  const e = await client.request('GET', `Observation?subject=Patient/${patient.id}&code=${LOINC}|11341-5&date=gt${today}&_sort=-date&_count=1`, { headers: NO_CACHE });
  const cur = (e.body as Bundle).entry?.[0]?.resource as Observation | undefined;
  log('(e) patient current', `HTTP ${e.status} in ${formatSeconds(e.seconds)} s · focus ${cur?.focus?.[0]?.reference === `Location/${extreme}` ? 'extreme (ok)' : String(cur?.focus?.[0]?.reference)}`);
  const all = await count(`subject=Patient/${patient.id}&code=${LOINC}|11341-5`);
  log('(e) patient history count (expect 2)', String(all.total));

  // (f) ended yesterday vs open
  const ended = await client.request('POST', 'Observation', { body: assignment(patient.id as string, high, '2024-01-01', yesterday) });
  created.push({ type: 'Observation', id: (ended.body as Observation).id as string });
  const cf = await count(`code=${LOINC}|11341-5&focus=Location/${high}&date=gt${today}`);
  log('(f) ended yesterday excluded (expect 0)', String(cf.total));

  // (g) include subject
  const g = await client.request('GET', `Observation?code=${LOINC}|11341-5&focus=Location/${extreme}&date=gt${today}&_count=1&_offset=0&_include=Observation:subject`, { headers: NO_CACHE });
  const types = ((g.body as Bundle).entry ?? []).map((x) => x.resource?.resourceType).join(', ');
  log('(g) focus search + _include subject', `HTTP ${g.status} in ${formatSeconds(g.seconds)} s · entries: ${types}`);

  // (h) patient by RUT
  const h = await client.request('GET', `Patient?identifier=${RUN}|${rut}&_count=1`, { headers: NO_CACHE });
  log('(h) patient by RUT', `HTTP ${h.status} in ${formatSeconds(h.seconds)} s · ${summarizeBody(h.body)}`);
}

async function cleanup() {
  const order = ['Observation', 'Patient', 'Location', 'Organization'];
  const entry: BundleEntry[] = order.flatMap((t) => created.filter((c) => c.type === t).map((c) => ({ request: { method: 'DELETE' as const, url: `${t}/${c.id}` } })));
  const r = await client.request('POST', '', { body: { resourceType: 'Bundle', type: 'transaction', entry } });
  log('cleanup', `HTTP ${r.status} · ${entry.length} deletes · ${summarizeBody(r.body)}`);
  const left = await client.request('GET', `Location?_tag=${encodeURIComponent(projectTagParam('spike-001'))}&_summary=count`, { headers: NO_CACHE });
  log('left with spike tag (Location)', String((left.body as Bundle).total));
}

try {
  await main();
} catch (err) {
  console.error(client.safe(err instanceof Error ? err.message : String(err)));
} finally {
  await cleanup();
}
