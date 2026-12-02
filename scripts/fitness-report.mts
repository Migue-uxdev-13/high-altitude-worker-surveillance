/**
 * Read-only fitness report (spec 007 US4, contracts/fitness-report.md): `npm run fitness:report`
 * evaluates the traffic light of every active patient on the FHIR server with the same engine the
 * app will use. Only GET requests; never prints the token or the base URL (scripts/spikes/lib.ts).
 *
 *   npm run fitness:report                      # every active patient
 *   npm run fitness:report -- --patient <id>    # one patient
 */
import type { Bundle, Patient } from 'fhir/r4';
import { evaluateFitness } from '../src/domain/fitness/evaluate.ts';
import type { FitnessResult } from '../src/domain/fitness/types.ts';
import { displayName } from '../src/domain/patient.ts';
import { ageAt } from '../src/domain/validity.ts';
import { CODE_CATALOG } from '../src/fhir/codes.ts';
import { fitnessSearches, type FitnessSearchName } from '../src/fhir/fitnessSearch.ts';
import { toSnapshot, type FitnessResources } from '../src/fhir/fitnessSnapshot.ts';
import { localToday } from '../src/fhir/occupationalSearch.ts';
import { createClient, formatSeconds, readEnv } from './spikes/lib.ts';

const CONCURRENCY = 4;
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const client = createClient(readEnv());
const today = localToday();

async function search<T>(type: string, params: Record<string, string>): Promise<T[]> {
  const res = await client.request('GET', `${type}?${new URLSearchParams(params)}`, {
    headers: NO_CACHE,
  });
  if (res.status >= 300) throw new Error(`${type} HTTP ${res.status}`);
  return ((res.body as Bundle).entry ?? []).map((e) => e.resource as T);
}

async function gather(patient: Patient): Promise<FitnessResources> {
  const searches = fitnessSearches(patient.id as string, today);
  const results = await Promise.all(searches.map((s) => search(s.type, s.params)));
  const by = Object.fromEntries(searches.map((s, i) => [s.name, results[i]])) as Record<
    FitnessSearchName,
    never[]
  >;
  return {
    patient,
    latest: Object.fromEntries(
      searches
        .filter((s) => s.name.startsWith('latest:'))
        .map((s) => [s.name.slice(7), by[s.name][0]]),
    ),
    framingham: by.framingham[0],
    conditions: by.conditions,
    medicationRequests: by['medication-requests'],
    medicationStatements: by['medication-statements'],
    stressTest: by['study:stress-test'][0],
    chestXray: by['study:chest-xray'][0],
    encounters: by.evaluations,
    assignments: by.assignments,
  };
}

const ICON = { red: '🔴', yellow: '🟡', green: '🟢' } as const;
const catalogCodes = new Set(CODE_CATALOG.flatMap((c) => c.equivalents.map((e) => e.code)));

interface Row {
  patient: Patient;
  result?: FitnessResult;
  enrolled?: string;
  error?: string;
  outsideCatalog: string[];
}

async function evaluate(patient: Patient): Promise<Row> {
  try {
    const resources = await gather(patient);
    const snapshot = toSnapshot(resources);
    const outsideCatalog = [...resources.medicationRequests, ...resources.medicationStatements]
      .flatMap((m) => m.medicationCodeableConcept?.coding ?? [])
      .filter((c) => c.code && !catalogCodes.has(c.code))
      .map((c) => `${c.code} · ${c.display ?? ''}`);
    const e = snapshot.exposure;
    const enrolled = e
      ? `Enrolled · ${e.worksite}${e.altitude !== undefined ? ` · ${e.altitude.toLocaleString('en-US')} m` : ''}`
      : 'Not enrolled';
    return { patient, result: evaluateFitness(snapshot, today), enrolled, outsideCatalog };
  } catch (err) {
    return { patient, error: client.safe((err as Error).message), outsideCatalog: [] };
  }
}

/** Runs `f` over `items` with at most `n` at a time, keeping the order. */
async function pool<T, R>(items: T[], n: number, f: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await f(items[i] as T);
      }
    }),
  );
  return out;
}

function print(row: Row) {
  const name = displayName(row.patient);
  const age = ageAt(row.patient.birthDate, today);
  const head = `${name} · ${age !== undefined ? `${age} y` : 'age unknown'}`;
  if (!row.result) {
    console.log(`## ⚪ ${head} · not evaluated: ${row.error}\n`);
    return;
  }
  const r = row.result;
  console.log(`## ${ICON[r.color]} ${head} · ${row.enrolled}\n`);
  for (const x of r.reasons) {
    const cls = x.classification ? ` (${x.classification})` : '';
    const v = x.values.find((y) => y.ref || y.date);
    const where = v ? ` · ${[v.date, v.source, v.ref].filter(Boolean).join(' · ')}` : '';
    console.log(`- ${x.color.toUpperCase()}${cls} ${x.text}${where}`);
  }
  if (!r.reasons.length) console.log(`- ${r.message}: no reasons`);
  const v = r.validity;
  const exam = v.exam
    ? `${v.exam.type} ${v.exam.date.slice(0, 10)} · ${v.status}${v.expiresOn ? ` (until ${v.expiresOn})` : ''}`
    : 'none';
  console.log(`- Exam: ${exam} · Chest X-ray: ${v.chestXray}`);
  for (const n of r.notes) console.log(`- Note: ${n}`);
  console.log('');
}

const start = performance.now();
const args = process.argv.slice(2);
const only = args.includes('--patient') ? args[args.indexOf('--patient') + 1] : undefined;
let patients: Patient[];
try {
  patients = only
    ? await search<Patient>('Patient', { _id: only })
    : await search<Patient>('Patient', { 'active:not': 'false', _count: '200' });
} catch (err) {
  console.error(client.safe(`Could not read the patients: ${(err as Error).message}`));
  process.exit(1);
}

console.log(`# Fitness report · ${today} · ${patients.length} active patients\n`);
const rows = await pool(patients, CONCURRENCY, evaluate);
rows.forEach(print);

const count = (c: string) => rows.filter((r) => r.result?.color === c).length;
const outside = [...new Set(rows.flatMap((r) => r.outsideCatalog))];
console.log('---\n');
console.log(
  `Red ${count('red')} · Yellow ${count('yellow')} · Green ${count('green')} · Not evaluated ${rows.filter((r) => !r.result).length} · ${formatSeconds((performance.now() - start) / 1000, 0)} s\n`,
);
if (outside.length)
  console.log(`Medication codes outside the catalog (review their class): ${outside.join('; ')}\n`);
console.log('Decision support. Fitness for work is signed by a physician.');
