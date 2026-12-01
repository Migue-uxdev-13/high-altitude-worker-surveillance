/**
 * Spike 005 (plan of specs/005-clinical-data-entry, research R2–R5): how does the challenge server
 * handle the writes of the clinical data entry?
 *  (a) one transaction with an Encounter + 22 Observations + 3 DiagnosticReports (urn:uuid refs)
 *  (b) whether the transaction response carries resources and ETags (Prefer: return=representation)
 *  (c) count and offset reads of Observation?encounter=
 *  (d) annul one Observation: PUT status=entered-in-error with If-Match + AuditEvent, in a transaction
 *  (e) stale If-Match inside a transaction: is the whole transaction rejected?
 *  (f) Condition with verificationStatus=entered-in-error while clinicalStatus is present (con-5)
 *  (g) annul the whole evaluation in one transaction (Encounter + every item)
 * Everything carries the spike tag and is deleted in `finally`. Never prints the token or base URL.
 */
import type { Bundle, BundleEntry, Condition, DiagnosticReport, Encounter, Observation, Patient, Resource } from 'fhir/r4';
import { projectTag, projectTagParam } from '../../src/fhir/tags.ts';
import { createClient, formatSeconds, readEnv, summarizeBody } from './lib.ts';

const env = readEnv();
const client = createClient(env);
const TAG = projectTag('spike-001');
const meta = { tag: [TAG] };
const REPR = { Prefer: 'return=representation' };
const log = (label: string, text: string) => console.log(client.safe(`- **${label}:** ${text}`));

type Created = { type: string; id: string };
const created: Created[] = [];

function track(bundle: unknown) {
  for (const e of (bundle as Bundle).entry ?? []) {
    const loc = e.response?.location;
    if (loc) {
      const [type, id] = client.relative(loc).split('/');
      if (type && id) created.push({ type, id });
    }
  }
}

const loinc = (code: string, display: string) => ({ coding: [{ system: 'http://loinc.org', code, display }] });
const cat = (code: string) => [
  { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code }] },
];

async function main() {
  // Patient
  const p: Patient = { resourceType: 'Patient', meta, name: [{ family: 'Spike', given: ['Entry'] }], gender: 'male', birthDate: '1985-05-05' };
  const pr = await client.request('POST', 'Patient', { body: p });
  const patientId = (pr.body as Patient).id as string;
  created.push({ type: 'Patient', id: patientId });
  const subject = { reference: `Patient/${patientId}` };

  // (a)(b) evaluation transaction
  const enc = 'urn:uuid:7d1f0c8e-0000-4000-8000-000000000001';
  const when = new Date().toISOString();
  const obs = (i: number, category: string, code: string, value: number, unit: string): BundleEntry => ({
    fullUrl: `urn:uuid:7d1f0c8e-0000-4000-8000-${String(100 + i).padStart(12, '0')}`,
    resource: {
      resourceType: 'Observation', meta, status: 'final', category: cat(category), code: loinc(code, code),
      subject, encounter: { reference: enc }, effectiveDateTime: when,
      valueQuantity: { value, unit, system: 'http://unitsofmeasure.org', code: unit },
    } as Observation,
    request: { method: 'POST', url: 'Observation' },
  });
  const entries: BundleEntry[] = [
    {
      fullUrl: enc,
      resource: {
        resourceType: 'Encounter', meta, status: 'finished',
        class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'AMB' },
        identifier: [{ system: 'urn:spike:evaluation', value: 'spike-005-1' }],
        subject, period: { start: when },
      } as Encounter,
      request: { method: 'POST', url: 'Encounter' },
    },
  ];
  const codes: [string, string, number, string][] = [
    ['vital-signs', '8867-4', 72, '/min'], ['vital-signs', '8310-5', 36.6, 'Cel'], ['vital-signs', '9279-1', 14, '/min'],
    ['vital-signs', '2708-6', 93, '%'], ['vital-signs', '29463-7', 80, 'kg'], ['vital-signs', '8302-2', 175, 'cm'],
    ['vital-signs', '39156-5', 26.1, 'kg/m2'],
    ['laboratory', '718-7', 17.2, 'g/dL'], ['laboratory', '4544-3', 51, '%'], ['laboratory', '2345-7', 92, 'mg/dL'],
    ['laboratory', '2160-0', 0.9, 'mg/dL'], ['laboratory', '4548-4', 5.4, '%'], ['laboratory', '2093-3', 190, 'mg/dL'],
    ['laboratory', '2085-9', 50, 'mg/dL'], ['laboratory', '13457-7', 110, 'mg/dL'], ['laboratory', '2571-8', 140, 'mg/dL'],
    ['survey', '65851-8', 4.5, '%'], ['survey', '8867-4', 1, '{score}'], ['survey', '8867-4', 6, '{score}'],
    ['vital-signs', '8480-6', 128, 'mm[Hg]'], ['vital-signs', '8462-4', 82, 'mm[Hg]'], ['vital-signs', '8867-4', 70, '/min'],
  ];
  codes.forEach(([c, code, v, u], i) => entries.push(obs(i, c, code, v, u)));
  for (const [i, code] of ['11524-6', '30745-4', '18752-6'].entries()) {
    entries.push({
      fullUrl: `urn:uuid:7d1f0c8e-0000-4000-8000-${String(900 + i).padStart(12, '0')}`,
      resource: {
        resourceType: 'DiagnosticReport', meta, status: 'final', code: loinc(code, code), subject,
        encounter: { reference: enc }, effectiveDateTime: when, conclusion: 'Spike',
        conclusionCode: [{ coding: [{ system: 'http://snomed.info/sct', code: '17621005' }] }],
      } as DiagnosticReport,
      request: { method: 'POST', url: 'DiagnosticReport' },
    });
  }
  const tx: Bundle = { resourceType: 'Bundle', type: 'transaction', entry: entries };
  const a = await client.request('POST', '', { body: tx, headers: REPR });
  track(a.body);
  const resp = a.body as Bundle;
  const withResource = (resp.entry ?? []).filter((e) => e.resource).length;
  const withEtag = (resp.entry ?? []).filter((e) => e.response?.etag).length;
  log('(a) transaction 26 entries', `HTTP ${a.status} in ${formatSeconds(a.seconds)} s · ${summarizeBody(a.body)}`);
  log('(b) response content', `${withResource}/${resp.entry?.length ?? 0} entries with resource, ${withEtag} with etag; first status ${resp.entry?.[0]?.response?.status}`);
  const encId = created.find((c) => c.type === 'Encounter')?.id as string;
  const obsIds = created.filter((c) => c.type === 'Observation').map((c) => c.id);

  // (c) reads
  const cnt = await client.request('GET', `Observation?encounter=Encounter/${encId}&_summary=count`, { headers: { 'Cache-Control': 'no-cache' } });
  log('(c) count by encounter', `HTTP ${cnt.status} in ${formatSeconds(cnt.seconds)} s · total ${(cnt.body as Bundle).total}`);
  const one = await client.request('GET', `Observation?encounter=Encounter/${encId}&category=laboratory&_count=1&_offset=3`, { headers: { 'Cache-Control': 'no-cache' } });
  log('(c) one row by offset', `HTTP ${one.status} in ${formatSeconds(one.seconds)} s · ${summarizeBody(one.body)}`);
  const full = await client.request('GET', `Observation?encounter=Encounter/${encId}&_count=50`, { headers: { 'Cache-Control': 'no-cache' } });
  log('(c) full search', `HTTP ${full.status} in ${formatSeconds(full.seconds)} s · ${summarizeBody(full.body)}`);
  const enc1 = await client.request('GET', `Encounter/${encId}`);
  log('(c) read Encounter by id', `HTTP ${enc1.status} in ${formatSeconds(enc1.seconds)} s`);

  // (d) annul one observation
  const target = await client.request('GET', `Observation/${obsIds[7]}`);
  const tObs = target.body as Observation;
  const v = tObs.meta?.versionId;
  const annul: Bundle = {
    resourceType: 'Bundle', type: 'transaction',
    entry: [
      { resource: { ...tObs, status: 'entered-in-error' } as Observation, request: { method: 'PUT', url: `Observation/${tObs.id}`, ifMatch: `W/"${v}"` } },
      {
        resource: {
          resourceType: 'AuditEvent', meta, type: { system: 'http://dicom.nema.org/resources/ontology/DCM', code: '110110' },
          action: 'U', recorded: new Date().toISOString(), outcome: '0',
          agent: [{ requestor: true, who: { display: 'spike' } }], source: { observer: { display: 'spike' } },
          entity: [{ what: { reference: `Observation/${tObs.id}` } }],
        } as Resource,
        request: { method: 'POST', url: 'AuditEvent' },
      },
    ],
  };
  const d = await client.request('POST', '', { body: annul, headers: REPR });
  track(d.body);
  log('(d) annul + audit', `HTTP ${d.status} in ${formatSeconds(d.seconds)} s · ${summarizeBody(d.body)}`);

  // (e) stale If-Match in a transaction with a valid second entry
  const o2 = (await client.request('GET', `Observation/${obsIds[8]}`)).body as Observation;
  const stale: Bundle = {
    resourceType: 'Bundle', type: 'transaction',
    entry: [
      { resource: { ...o2, status: 'entered-in-error' } as Observation, request: { method: 'PUT', url: `Observation/${o2.id}`, ifMatch: `W/"${o2.meta?.versionId}"` } },
      { resource: { ...tObs, status: 'final' } as Observation, request: { method: 'PUT', url: `Observation/${tObs.id}`, ifMatch: `W/"${v}"` } },
    ],
  };
  const e = await client.request('POST', '', { body: stale });
  const o2after = (await client.request('GET', `Observation/${o2.id}`)).body as Observation;
  log('(e) stale If-Match', `HTTP ${e.status} · ${summarizeBody(e.body)} · first entry status afterwards: ${o2after.status}`);

  // (f) Condition con-5
  const cond: Condition = {
    resourceType: 'Condition', meta, subject,
    clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' }] },
    verificationStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'confirmed' }] },
    code: { coding: [{ system: 'http://snomed.info/sct', code: '73430006', display: 'Sleep apnea' }] },
  };
  const cr = await client.request('POST', 'Condition', { body: cond });
  const c = cr.body as Condition;
  created.push({ type: 'Condition', id: c.id as string });
  const bad = await client.request('PUT', `Condition/${c.id}`, {
    body: { ...c, verificationStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'entered-in-error' }] } },
  });
  log('(f) entered-in-error with clinicalStatus', `HTTP ${bad.status} · ${summarizeBody(bad.body)}`);

  // (g) annul whole evaluation
  const ids = created.filter((x) => x.type === 'Observation' || x.type === 'DiagnosticReport');
  const reads = await Promise.all(ids.map((x) => client.request('GET', `${x.type}/${x.id}`)));
  const live = reads.map((r) => r.body as Observation | DiagnosticReport).filter((r) => r.status !== 'entered-in-error');
  const encNow = (await client.request('GET', `Encounter/${encId}`)).body as Encounter;
  const whole: Bundle = {
    resourceType: 'Bundle', type: 'transaction',
    entry: [
      { resource: { ...encNow, status: 'entered-in-error' } as Encounter, request: { method: 'PUT', url: `Encounter/${encId}`, ifMatch: `W/"${encNow.meta?.versionId}"` } },
      ...live.map((r) => ({
        resource: { ...r, status: 'entered-in-error' } as unknown as Resource,
        request: { method: 'PUT' as const, url: `${r.resourceType}/${r.id}`, ifMatch: `W/"${r.meta?.versionId}"` },
      })),
    ],
  };
  const g = await client.request('POST', '', { body: whole });
  log('(g) annul evaluation', `HTTP ${g.status} in ${formatSeconds(g.seconds)} s · ${live.length + 1} entries · ${summarizeBody(g.body)}`);
}

async function cleanup() {
  const byType = new Map<string, Set<string>>();
  for (const c of created) (byType.get(c.type) ?? byType.set(c.type, new Set()).get(c.type))!.add(c.id);
  const order = ['AuditEvent', 'DiagnosticReport', 'Observation', 'Condition', 'Encounter', 'Patient'];
  const entry: BundleEntry[] = order.flatMap((t) => [...(byType.get(t) ?? [])].map((id) => ({ request: { method: 'DELETE' as const, url: `${t}/${id}` } })));
  const r = await client.request('POST', '', { body: { resourceType: 'Bundle', type: 'transaction', entry } });
  log('cleanup', `HTTP ${r.status} · ${entry.length} deletes · ${summarizeBody(r.body)}`);
  const left = await client.request('GET', `Observation?_tag=${encodeURIComponent(projectTagParam('spike-001'))}&_summary=count`, { headers: { 'Cache-Control': 'no-cache' } });
  log('left with spike tag (Observation)', String((left.body as Bundle).total));
}

try {
  await main();
} catch (err) {
  console.error(client.safe(err instanceof Error ? err.message : String(err)));
} finally {
  await cleanup();
}
