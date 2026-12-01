/**
 * Spike 003 (research R3–R5): survey of the clinical data the chart will show (read-only).
 * - Prints, for every Synthea patient, counts and shapes of active conditions and medications,
 *   and the distinct condition displays with their SNOMED semantic tag.
 * - With `--fixtures <patientIndex>`, saves that patient's chart bundles as test fixtures under
 *   src/fhir/__fixtures__/ (synthetic Synthea data only).
 * Usage: npm run spike:chart-survey [-- --fixtures 0]
 * Never prints the token or the base URL; server URLs inside saved bundles are made relative.
 */
import { writeFileSync } from 'node:fs';
import type { Bundle, Condition, MedicationRequest, MedicationStatement } from 'fhir/r4';
import { createClient, readEnv, summarizeBody } from './lib.ts';

const env = readEnv();
const client = createClient(env);
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const VITAL_CODES = [
  '2708-6',
  '59408-5',
  '85354-9',
  '8480-6',
  '8462-4',
  '8867-4',
  '9279-1',
  '8310-5',
  '29463-7',
  '8302-2',
  '39156-5',
]
  .map((c) => `http://loinc.org|${c}`)
  .join(',');

const fixIdx = process.argv.indexOf('--fixtures');
const fixturePatient = fixIdx > 0 ? Number(process.argv[fixIdx + 1]) : -1;

async function get(path: string): Promise<Bundle | undefined> {
  const res = await client.request('GET', path, { headers: NO_CACHE });
  if (res.status !== 200) {
    console.error(`${path.split('?')[0]} → ${res.status} ${client.safe(summarizeBody(res.body))}`);
    return undefined;
  }
  return res.body as Bundle;
}

const entries = <T,>(b?: Bundle) => (b?.entry ?? []).map((e) => e.resource as T);
const tagOf = (display = '') => /\(([^()]+)\)\s*$/.exec(display)?.[1] ?? '(none)';

function sanitize(bundle: Bundle | undefined): Bundle | undefined {
  if (!bundle) return bundle;
  const text = JSON.stringify(bundle).split(env.baseUrl).join('');
  return JSON.parse(text) as Bundle;
}

async function main() {
  const pick = await get('Patient?_count=20&_elements=id,meta&_sort=family');
  const ids = entries<{ id: string; meta?: { tag?: { system?: string }[] } }>(pick)
    .filter(
      (r) =>
        !(r.meta?.tag ?? []).some((t) => t.system?.includes('high-altitude-worker-surveillance')),
    )
    .map((r) => r.id);
  console.log(`Synthea patients: ${ids.length}\n`);

  const displays = new Map<string, number>();
  console.log('| # | conditions | MR active | MR med[x] | MR dose text | MS active | MS med[x] |');
  console.log('|---|---|---|---|---|---|---|');
  for (const [i, id] of ids.entries()) {
    const p = `patient=${encodeURIComponent(id)}`;
    const [cb, mrb, msb] = await Promise.all([
      get(`Condition?${p}&clinical-status=active,recurrence,relapse&_count=100`),
      get(`MedicationRequest?${p}&status=active&_count=100`),
      get(`MedicationStatement?${p}&status=active&_count=100`),
    ]);
    const conds = entries<Condition>(cb);
    for (const c of conds) {
      const d = c.code?.coding?.[0]?.display ?? c.code?.text ?? '(no display)';
      displays.set(d, (displays.get(d) ?? 0) + 1);
    }
    const mrs = entries<MedicationRequest>(mrb);
    const mss = entries<MedicationStatement>(msb);
    const medKind = (m: MedicationRequest | MedicationStatement) =>
      m.medicationCodeableConcept ? 'CC' : m.medicationReference ? 'Ref' : '?';
    const kinds = (xs: (MedicationRequest | MedicationStatement)[]) =>
      [...new Set(xs.map(medKind))].join('/') || '-';
    const doseText = mrs.filter((m) => m.dosageInstruction?.some((d) => d.text)).length;
    console.log(
      `| ${i} | ${conds.length} | ${mrs.length} | ${kinds(mrs)} | ${doseText} | ${mss.length} | ${kinds(mss)} |`,
    );

    if (i === fixturePatient) {
      const vit = await get(`Observation?${p}&code=${VITAL_CODES}&_sort=-date&_count=60`);
      const dir = 'src/fhir/__fixtures__';
      writeFileSync(`${dir}/synthea-vitals.json`, JSON.stringify(sanitize(vit), null, 2) + '\n');
      writeFileSync(`${dir}/synthea-conditions.json`, JSON.stringify(sanitize(cb), null, 2) + '\n');
      writeFileSync(
        `${dir}/synthea-medication-requests.json`,
        JSON.stringify(sanitize(mrb), null, 2) + '\n',
      );
      console.log(`  ↳ fixtures saved (vitals ${vit?.entry?.length ?? 0} entries)`);
    }
  }

  console.log('\n| semantic tag | display | patients |');
  console.log('|---|---|---|');
  for (const [d, n] of [...displays].sort(
    (a, b) => tagOf(a[0]).localeCompare(tagOf(b[0])) || b[1] - a[1],
  )) {
    console.log(`| ${tagOf(d)} | ${d} | ${n} |`);
  }
  return 0;
}

process.exit(await main());
