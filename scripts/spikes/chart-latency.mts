/**
 * Spike 003 (research R1): latency of the patient chart queries (read-only).
 * Usage: npm run spike:chart [-- --patients 2]
 * Prints only relative query shapes, counts and timings; never the token or the base URL.
 */
import type { Bundle, Observation } from 'fhir/r4';
import { createClient, readEnv, summarizeBody } from './lib.ts';

const client = createClient(readEnv());
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const L = 'http://loinc.org|';
const VITALS: Record<string, string[]> = {
  spo2: ['2708-6', '59408-5'],
  bp: ['85354-9'],
  hr: ['8867-4'],
  rr: ['9279-1'],
  temp: ['8310-5'],
  weight: ['29463-7'],
  height: ['8302-2'],
  bmi: ['39156-5'],
};
const ALL_CODES = Object.values(VITALS)
  .flat()
  .map((c) => L + c)
  .join(',');

const argIdx = process.argv.indexOf('--patients');
const patientCount = argIdx > 0 ? Number(process.argv[argIdx + 1]) : 2;

async function get(path: string) {
  try {
    const res = await client.request('GET', path, { headers: NO_CACHE });
    const bundle = res.body as Bundle;
    const n = Array.isArray(bundle?.entry) ? bundle.entry.length : 0;
    return { ...res, n, bundle };
  } catch (err) {
    console.error(client.safe(err instanceof Error ? err.message : 'error'));
    return {
      status: 0,
      seconds: NaN,
      n: 0,
      bundle: undefined as Bundle | undefined,
      body: undefined,
    };
  }
}

function row(label: string, r: { status: number; seconds: number; n: number }, extra = '') {
  console.log(`| ${label} | ${r.status} | ${r.seconds.toFixed(1)} | ${r.n} | ${extra} |`);
}

function codesIn(bundle?: Bundle): string {
  const seen = new Set<string>();
  for (const e of bundle?.entry ?? []) {
    const o = e.resource as Observation | undefined;
    for (const c of o?.code?.coding ?? []) if (c.code) seen.add(c.code);
  }
  return [...seen].join(' ');
}

async function main() {
  // Synthea patients: the ones without the app tag.
  const pick = await get('Patient?_count=20&_elements=id,meta&_sort=family');
  const ids = (pick.bundle?.entry ?? [])
    .map((e) => e.resource)
    .filter(
      (r) =>
        !(r?.meta?.tag ?? []).some((t) => t.system?.includes('high-altitude-worker-surveillance')),
    )
    .map((r) => r?.id as string)
    .slice(0, patientCount);
  if (!ids.length) {
    console.error(`No patients: ${pick.status} ${summarizeBody(pick.body)}`);
    return 1;
  }

  for (const [i, id] of ids.entries()) {
    const p = `patient=${encodeURIComponent(id)}`;
    console.log(`\n## Patient ${i + 1}\n`);
    console.log('| query | status | s | entries | notes |');
    console.log('|---|---|---|---|---|');

    // A. All vital codes, one query, newest first.
    for (const count of [20, 50]) {
      const a = await get(`Observation?${p}&code=${ALL_CODES}&_sort=-date&_count=${count}`);
      row(`A all vitals _sort=-date _count=${count}`, a, `codes: ${codesIn(a.bundle)}`);
    }
    const total = await get(`Observation?${p}&code=${ALL_CODES}&_summary=count`);
    row('A total (_summary=count)', total, `total=${total.bundle?.total ?? '?'}`);

    // B. One query per concept, _count=1, in parallel (wall time).
    const t0 = performance.now();
    const per = await Promise.all(
      Object.entries(VITALS).map(
        async ([k, cs]) =>
          [
            k,
            await get(
              `Observation?${p}&code=${cs.map((c) => L + c).join(',')}&_sort=-date&_count=1`,
            ),
          ] as const,
      ),
    );
    const wall = (performance.now() - t0) / 1000;
    for (const [k, r] of per) row(`B ${k} _count=1`, r);
    console.log(`| B wall time (8 in parallel) | | ${wall.toFixed(1)} | | |`);

    // C. $lastn
    const c = await get(`Observation/$lastn?${p}&category=vital-signs&max=1`);
    row('C $lastn max=1', c, c.status === 200 ? '' : summarizeBody(c.body).slice(0, 80));

    // D. History of one concept.
    const d = await get(`Observation?${p}&code=${L}29463-7&_sort=-date&_count=50`);
    row('D weight history _count=50', d);

    // E. Conditions and medications.
    const e = await get(`Condition?${p}&clinical-status=active,recurrence,relapse&_count=50`);
    row('E active conditions', e);
    const f = await get(`MedicationRequest?${p}&status=active&_count=50`);
    row('F active MedicationRequest', f);
    const g = await get(`MedicationStatement?${p}&status=active&_count=50`);
    row('G active MedicationStatement', g);
  }
  return 0;
}

process.exit(await main());
