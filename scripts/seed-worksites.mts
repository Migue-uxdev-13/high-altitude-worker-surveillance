/**
 * Loads the fictitious companies and worksites of spec 006 (research R4): `npm run seed:worksites`.
 * Idempotent (conditional creates). Prints only resource types, names and statuses, never the
 * token or the base URL (scripts/spikes/lib.ts).
 */
import type { Bundle } from 'fhir/r4';
import { buildSeedTransaction } from '../src/fhir/seedWorksites.ts';
import { createClient, readEnv, summarizeBody } from './spikes/lib.ts';

const env = readEnv();
const client = createClient(env);
const res = await client.request('POST', '', {
  body: buildSeedTransaction(),
  headers: { Prefer: 'return=representation' },
});
if (res.status >= 300) {
  console.error(client.safe(`Seed failed: HTTP ${res.status} · ${summarizeBody(res.body)}`));
  process.exit(1);
}
const entries = (res.body as Bundle).entry ?? [];
let created = 0;
for (const e of entries) {
  const r = e.resource as { resourceType?: string; name?: string } | undefined;
  const status = e.response?.status ?? '';
  const isNew = status.startsWith('201');
  if (isNew) created++;
  console.log(
    `${r?.resourceType ?? '?'} · ${r?.name ?? '?'} · ${isNew ? 'created' : 'already existed'}`,
  );
}
console.log(`\n${created} created · ${entries.length - created} already existed`);
