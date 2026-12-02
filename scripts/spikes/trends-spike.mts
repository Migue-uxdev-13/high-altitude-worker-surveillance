/**
 * Spike 009 (plan of specs/009-trends-acclimatization), read-only:
 *  (a) summary rows: `_summary=count` per trend concept (hemoglobin, blood pressure, BMI, SpO₂);
 *  (b) one series: the 20 newest measurements read by position (PLAN D23), wall time;
 *  (c) acclimatization: the app's evaluations of a patient, and per control one-result searches by
 *      encounter (SpO₂, blood pressure, Lake Louise).
 * Patients: the seed workers Rodrigo and Valentina (by RUT) and the active patient with the most
 * blood pressure readings. Never writes and never prints the token or the base URL.
 */
import type { Bundle, Encounter, Observation, Patient } from 'fhir/r4';
import { codeParam, OBSERVATION_STATUSES } from '../../src/fhir/chartSearch.ts';
import { evaluationListFilter } from '../../src/fhir/evaluationSearch.ts';
import { patientByRutParams } from '../../src/fhir/occupationalSearch.ts';
import { ALTITUDE_SCORES_SYSTEM, EVALUATION_TYPE_SYSTEM } from '../../src/fhir/profiles.ts';
import { createClient, formatSeconds, readEnv } from './lib.ts';

const client = createClient(readEnv());
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const TREND_KEYS = ['hemoglobin', 'blood-pressure', 'bmi', 'spo2'] as const;
const SERIES_MAX = 20;
const LLS = `${ALTITUDE_SCORES_SYSTEM}|lake-louise-total`;

async function search<T>(type: string, params: Record<string, string>) {
  const q = new URLSearchParams(params).toString();
  const res = await client.request('GET', `${type}?${q}`, { headers: NO_CACHE });
  if (res.status >= 300) throw new Error(`${type} HTTP ${res.status}`);
  const bundle = res.body as Bundle;
  return {
    resources: (bundle.entry ?? []).map((e) => e.resource as T),
    total: bundle.total,
    seconds: res.seconds,
  };
}

const filter = (pid: string, key: string) => ({
  patient: pid,
  code: codeParam(key),
  status: OBSERVATION_STATUSES,
});

async function counts(pid: string) {
  const start = performance.now();
  const rows = await Promise.all(
    TREND_KEYS.map(async (k) => {
      const r = await search<Observation>('Observation', { ...filter(pid, k), _summary: 'count' });
      return `${k} ${r.total ?? 0} (${formatSeconds(r.seconds)} s)`;
    }),
  );
  const wall = (performance.now() - start) / 1000;
  console.log(`  counts in parallel: ${formatSeconds(wall)} s · ${rows.join(' · ')}`);
}

async function series(pid: string, key: string) {
  const start = performance.now();
  const total =
    (await search<Observation>('Observation', { ...filter(pid, key), _summary: 'count' })).total ??
    0;
  const n = Math.min(total, SERIES_MAX);
  const rows = await Promise.all(
    Array.from({ length: n }, (_, k) =>
      search<Observation>('Observation', {
        ...filter(pid, key),
        _sort: '-date',
        _count: '1',
        _offset: String(k),
      }),
    ),
  );
  const wall = (performance.now() - start) / 1000;
  const slowest = Math.max(0, ...rows.map((r) => r.seconds));
  console.log(
    `  series ${key}: ${n} of ${total} in ${formatSeconds(wall)} s (slowest row ${formatSeconds(slowest)} s)`,
  );
}

async function acclimatization(pid: string) {
  const enc = await search<Encounter>('Encounter', {
    ...evaluationListFilter(pid),
    _sort: '-date',
    _count: '50',
  });
  const controls = enc.resources.filter((e) =>
    e.type?.some((t) =>
      t.coding?.some(
        (c) => c.system === EVALUATION_TYPE_SYSTEM && c.code?.startsWith('acclimatization-'),
      ),
    ),
  );
  console.log(
    `  evaluations: ${enc.resources.length} (${formatSeconds(enc.seconds)} s), acclimatization controls: ${controls.length}`,
  );
  if (!controls.length) return;
  const start = performance.now();
  const reads = await Promise.all(
    controls.flatMap((e) =>
      [codeParam('spo2'), codeParam('blood-pressure'), LLS].map((code) =>
        search<Observation>('Observation', {
          encounter: `Encounter/${e.id}`,
          code,
          status: OBSERVATION_STATUSES,
          _count: '1',
        }),
      ),
    ),
  );
  const wall = (performance.now() - start) / 1000;
  const found = reads.filter((r) => r.resources.length).length;
  const slowest = Math.max(...reads.map((r) => r.seconds));
  console.log(
    `  ${reads.length} one-result reads by encounter in ${formatSeconds(wall)} s (slowest ${formatSeconds(slowest)} s), ${found} with data`,
  );
}

async function byRut(rut: string) {
  const r = await search<Patient>('Patient', patientByRutParams(rut));
  return r.resources[0]?.id;
}

console.log('# Spike 009 · trends and acclimatization (read-only)\n');
const seed = { Rodrigo: await byRut('16345678-8'), Valentina: await byRut('18456789-K') };

// Active patient with the most blood pressure readings (Synthea), from a bounded sample
const patients = await search<Patient>('Patient', { 'active:not': 'false', _count: '30' });
let synthea: { id: string; bp: number } | undefined;
for (const p of patients.resources) {
  const bp =
    (
      await search<Observation>('Observation', {
        ...filter(p.id!, 'blood-pressure'),
        _summary: 'count',
      })
    ).total ?? 0;
  if (!synthea || bp > synthea.bp) synthea = { id: p.id!, bp };
}

for (const [label, pid] of [
  ['Rodrigo (seed)', seed.Rodrigo],
  ['Valentina (seed)', seed.Valentina],
  [`Synthea patient with ${synthea?.bp ?? 0} BP readings`, synthea?.id],
] as const) {
  console.log(`\n## ${label}`);
  if (!pid) {
    console.log('  not found');
    continue;
  }
  await counts(pid);
  for (const k of TREND_KEYS) await series(pid, k);
  await acclimatization(pid);
}
