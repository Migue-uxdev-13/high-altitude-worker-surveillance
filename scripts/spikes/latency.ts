/**
 * Spike 001 (T032): real search latency of the FHIR server (read-only).
 * Usage: npm run spike:latency [-- --runs 3] [-- --via-proxy http://localhost:5173/api/fhir]
 */
import type { Bundle } from 'fhir/r4';
import {
  createClient,
  type CliOptions,
  formatSeconds,
  max,
  median,
  parseArgs,
  readEnv,
  summarizeBody,
} from './lib.ts';

const env = readEnv();
const client = createClient(env);

let opts: CliOptions;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (err) {
  console.error(err instanceof Error ? err.message : 'Invalid arguments');
  process.exit(1);
}

interface Measurement {
  label: string;
  seconds: number[];
  statuses: number[];
}

async function measure(
  label: string,
  runs: number,
  call: () => Promise<{ status: number; seconds: number }>,
): Promise<Measurement> {
  const m: Measurement = { label, seconds: [], statuses: [] };
  for (let i = 0; i < runs; i++) {
    try {
      const res = await call();
      m.seconds.push(res.seconds);
      m.statuses.push(res.status);
    } catch (err) {
      m.seconds.push(NaN);
      m.statuses.push(0);
      console.error(`${label} run ${i + 1} failed: ${client.safe(err instanceof Error ? err.message : 'error')}`);
    }
  }
  return m;
}

function statusCell(statuses: number[]): string {
  const distinct = [...new Set(statuses)].map((s) => (s === 0 ? 'error' : String(s)));
  return distinct.join(',');
}

async function main(): Promise<number> {
  const { runs, viaProxy } = opts;

  const pick = await client.request('GET', 'Patient?_count=1&_elements=id');
  const id = (pick.body as Bundle).entry?.[0]?.resource?.id;
  if (pick.status !== 200 || !id) {
    console.error(`Could not pick a patient id: ${pick.status} ${summarizeBody(pick.body)}`);
    return 1;
  }

  const queries = [
    'Patient/{id}',
    'Patient?name=a&_count=20',
    'Observation?patient={id}&code=http://loinc.org|8867-4&_count=20',
    'Observation?patient={id}&category=vital-signs&_count=50',
    'Condition?patient={id}',
  ];

  const results: Measurement[] = [];
  for (const q of queries) {
    results.push(
      await measure(q, runs, () => client.request('GET', q.replace('{id}', encodeURIComponent(id)))),
    );
  }

  console.log('# Spike 001: search latency\n');
  console.log('| query | runs | median s | max s | status |');
  console.log('|---|---|---|---|---|');
  for (const r of results) {
    const ok = r.seconds.filter((s) => Number.isFinite(s));
    console.log(
      `| \`${r.label.replace(/\|/g, '\\|')}\` | ${runs} | ${formatSeconds(median(ok))} | ${formatSeconds(max(ok))} | ${statusCell(r.statuses)} |`,
    );
  }

  if (viaProxy) {
    const direct = results[0] as Measurement;
    const proxyUrl = `${viaProxy}/Patient/${encodeURIComponent(id)}`;
    const proxy = await measure('Patient/{id} via proxy', runs, () =>
      client.request('GET', '', { absoluteUrl: proxyUrl, noAuth: true }),
    );
    const deltas = proxy.seconds
      .map((s, i) => s - (direct.seconds[i] as number))
      .filter((d) => Number.isFinite(d));
    console.log('');
    console.log('| | runs | median Δ s | max Δ s |');
    console.log('|---|---|---|---|');
    console.log(
      `| proxy overhead | ${runs} | ${formatSeconds(median(deltas), 3)} | ${formatSeconds(max(deltas), 3)} |`,
    );
    console.log(`\nProxy status: ${statusCell(proxy.statuses)}`);
  }
  return 0;
}

process.exit(await main());
