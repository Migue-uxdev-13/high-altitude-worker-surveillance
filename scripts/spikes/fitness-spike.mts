/**
 * Spike 007 (plan of specs/007-fitness-engine), read-only: for every active patient,
 *  (a) how long does it take to gather the traffic-light inputs with bounded searches in parallel
 *      (latest Observation per concept, active conditions, active medications, latest stress test
 *      and chest X-ray, evaluations, current assignment)?
 *  (b) which inputs exist in the data (labs, Framingham, studies, medication codes)?
 * Evaluations are only the app's (Encounter.type in the local CodeSystem), as in the chart.
 * Never writes and never prints the token or the base URL.
 */
import type {
  Bundle,
  CodeableConcept,
  DiagnosticReport,
  MedicationRequest,
  MedicationStatement,
  Observation,
  Patient,
} from 'fhir/r4';
import { CODE_CATALOG } from '../../src/fhir/codes.ts';
import { codeParam, OBSERVATION_STATUSES } from '../../src/fhir/chartSearch.ts';
import { evaluationListFilter } from '../../src/fhir/evaluationSearch.ts';
import { ALTITUDE_SCORES_SYSTEM } from '../../src/fhir/profiles.ts';
import { currentAssignmentParams, localToday } from '../../src/fhir/occupationalSearch.ts';
import { createClient, formatSeconds, median, max, readEnv } from './lib.ts';

const env = readEnv();
const client = createClient(env);
const NO_CACHE = { 'Cache-Control': 'no-cache' };

const LATEST_KEYS = [
  'hemoglobin',
  'blood-pressure',
  'systolic-bp',
  'diastolic-bp',
  'body-weight',
  'body-height',
  'bmi',
  'creatinine',
  'hba1c',
  'triglycerides',
] as const;

async function search<T>(type: string, params: Record<string, string>) {
  const q = new URLSearchParams(params).toString();
  const res = await client.request('GET', `${type}?${q}`, { headers: NO_CACHE });
  if (res.status >= 300) throw new Error(`${type} HTTP ${res.status}`);
  const bundle = res.body as Bundle;
  return { resources: (bundle.entry ?? []).map((e) => e.resource as T), seconds: res.seconds };
}

const latest = (pid: string, key: string) =>
  search<Observation>('Observation', {
    patient: pid,
    code: codeParam(key),
    status: OBSERVATION_STATUSES,
    _sort: '-date',
    _count: '1',
  });

const hasCode = (c: CodeableConcept | undefined, system: string) =>
  c?.coding?.some((x) => x.system === system) ?? false;

const patients = await search<Patient>('Patient', { 'active:not': 'false', _count: '100' });
console.log(`# Spike 007 · ${patients.resources.length} active patients · ${localToday()}\n`);

const totals: number[] = [];
const slowest: Record<string, number[]> = {};
const presence: Record<string, number> = {};
const medCodes = { rxnorm: 0, atc: 0, textOnly: 0, total: 0 };
const catalogCodes = new Set(CODE_CATALOG.flatMap((c) => c.equivalents.map((e) => e.code)));
const outside = new Map<string, string>();

for (const p of patients.resources) {
  const pid = p.id as string;
  const start = performance.now();
  const timed = async <T,>(label: string, f: Promise<{ resources: T[]; seconds: number }>) => {
    const r = await f;
    (slowest[label] ??= []).push(r.seconds);
    return r.resources;
  };
  const [lat, framingham, conditions, requests, statements, stress, xray, encounters, assignment] =
    await Promise.all([
      Promise.all(
        LATEST_KEYS.map((k) =>
          timed(`latest:${k}`, latest(pid, k)).then((r) => [k, r[0]] as const),
        ),
      ),
      timed(
        'latest:framingham',
        search<Observation>('Observation', {
          patient: pid,
          code: `${ALTITUDE_SCORES_SYSTEM}|framingham-cl`,
          _sort: '-date',
          _count: '1',
        }),
      ),
      timed(
        'conditions',
        search('Condition', {
          patient: pid,
          'clinical-status': 'active,recurrence,relapse',
          _count: '50',
        }),
      ),
      timed(
        'med-requests',
        search<MedicationRequest>('MedicationRequest', {
          patient: pid,
          status: 'active',
          _count: '50',
        }),
      ),
      timed(
        'med-statements',
        search<MedicationStatement>('MedicationStatement', {
          patient: pid,
          status: 'active',
          _count: '50',
        }),
      ),
      timed(
        'stress-test',
        search<DiagnosticReport>('DiagnosticReport', {
          patient: pid,
          code: codeParam('stress-test'),
          _sort: '-date',
          _count: '1',
        }),
      ),
      timed(
        'chest-xray',
        search<DiagnosticReport>('DiagnosticReport', {
          patient: pid,
          code: codeParam('chest-xray'),
          _sort: '-date',
          _count: '1',
        }),
      ),
      timed(
        'encounters',
        search('Encounter', { ...evaluationListFilter(pid), _sort: '-date', _count: '50' }),
      ),
      timed('assignment', search('Observation', currentAssignmentParams(pid, localToday()))),
    ]);
  const seconds = (performance.now() - start) / 1000;
  totals.push(seconds);
  const found = Object.fromEntries(lat.filter(([, o]) => o).map(([k]) => [k, true]));
  for (const k of Object.keys(found)) presence[k] = (presence[k] ?? 0) + 1;
  if (framingham.length) presence.framingham = (presence.framingham ?? 0) + 1;
  if (stress.length) presence['stress-test'] = (presence['stress-test'] ?? 0) + 1;
  if (xray.length) presence['chest-xray'] = (presence['chest-xray'] ?? 0) + 1;
  if (assignment.length) presence.enrolled = (presence.enrolled ?? 0) + 1;
  for (const m of [...requests, ...statements]) {
    const c = m.medicationCodeableConcept;
    medCodes.total++;
    if (hasCode(c, 'http://www.nlm.nih.gov/research/umls/rxnorm')) medCodes.rxnorm++;
    if (hasCode(c, 'http://www.whocc.no/atc')) medCodes.atc++;
    if (!c?.coding?.length) medCodes.textOnly++;
    for (const x of c?.coding ?? [])
      if (x.code && !catalogCodes.has(x.code)) outside.set(x.code, x.display ?? '');
  }
  const hb = found.hemoglobin ? 'Hb' : '--';
  console.log(
    `- ${pid.slice(0, 8)} · ${formatSeconds(seconds)} s · ${hb} · cond ${conditions.length} · meds ${requests.length + statements.length} · enc ${encounters.length}`,
  );
}

console.log(`\n## Gather time per patient (all searches in parallel)\n`);
console.log(`- median ${formatSeconds(median(totals))} s · max ${formatSeconds(max(totals))} s`);
console.log(`\n## Slowest searches (median / max, s)\n`);
for (const [label, xs] of Object.entries(slowest)
  .sort((a, b) => max(b[1]) - max(a[1]))
  .slice(0, 8)) {
  console.log(`- ${label}: ${formatSeconds(median(xs))} / ${formatSeconds(max(xs))}`);
}
console.log(`\n## Inputs present (patients out of ${patients.resources.length})\n`);
for (const [k, n] of Object.entries(presence).sort()) console.log(`- ${k}: ${n}`);
console.log(
  `\n## Active medication codes\n\n- total ${medCodes.total} · RxNorm ${medCodes.rxnorm} · ATC ${medCodes.atc} · text only ${medCodes.textOnly}`,
);
console.log(`
## Medication codes outside the catalog (${outside.size})
`);
for (const [code, name] of outside) console.log(`- ${code} · ${name}`);
