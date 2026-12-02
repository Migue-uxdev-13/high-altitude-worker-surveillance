/**
 * Spike 008 (plan of specs/008-surveillance-tab): fitness decision as a DiagnosticReport.
 *  (a) POST a DiagnosticReport with a local code, local conclusionCodes (decision + restrictions),
 *      effectivePeriod (start + valid until), performer display and an extension
 *  (b) search it by patient + local code, newest first, excluding entered-in-error
 *  (c) mark it entered-in-error with If-Match and check the search excludes it
 *  (d) newest ECG report and PSQI score: one-result reads
 * Everything carries the spike tag and is deleted in `finally`. Never prints the token or base URL.
 */
import type { Bundle, DiagnosticReport, Patient } from 'fhir/r4';
import { projectTag } from '../../src/fhir/tags.ts';
import { createClient, formatSeconds, readEnv, summarizeBody } from './lib.ts';

const client = createClient(readEnv());
const meta = { tag: [projectTag('spike-001')] };
const NO_CACHE = { 'Cache-Control': 'no-cache' };
const BASE = 'https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir';
const SURV = `${BASE}/CodeSystem/altitude-surveillance`;
const log = (label: string, text: string) => console.log(client.safe(`- **${label}:** ${text}`));
const created: string[] = [];

async function get(path: string) {
  return client.request('GET', path, { headers: NO_CACHE });
}

try {
  const p = await client.request('POST', 'Patient', {
    body: {
      resourceType: 'Patient',
      meta,
      name: [{ family: 'Decision', given: ['Spike'] }],
      gender: 'male',
      birthDate: '1985-01-01',
    } satisfies Patient,
    headers: { Prefer: 'return=representation' },
  });
  const pid = (p.body as Patient).id as string;
  created.push(`Patient/${pid}`);
  log('Patient', `${p.status} · ${formatSeconds(p.seconds)} s`);

  const report: DiagnosticReport = {
    resourceType: 'DiagnosticReport',
    meta,
    status: 'final',
    category: [{ coding: [{ system: SURV, code: 'fitness' }] }],
    code: {
      coding: [
        { system: SURV, code: 'fitness-decision', display: 'Fitness for high-altitude work' },
      ],
    },
    subject: { reference: `Patient/${pid}` },
    effectivePeriod: { start: '2026-12-02', end: '2028-12-01' },
    issued: new Date().toISOString(),
    performer: [{ display: 'Dr. Spike' }],
    conclusion: 'Repeat hemoglobin in 3 months.',
    conclusionCode: [
      {
        coding: [
          {
            system: `${BASE}/CodeSystem/fitness-decision`,
            code: 'fit-with-restrictions',
            display: 'Fit with restrictions',
          },
        ],
      },
      {
        coding: [
          {
            system: `${BASE}/CodeSystem/fitness-restriction`,
            code: 'follow-up-3-months',
            display: 'Requires follow-up in 3 months',
          },
        ],
      },
    ],
    extension: [{ url: `${BASE}/StructureDefinition/fitness-light-at-decision`, valueCode: 'red' }],
  };
  const c = await client.request('POST', 'DiagnosticReport', {
    body: report,
    headers: { Prefer: 'return=representation' },
  });
  const saved = c.body as DiagnosticReport;
  created.push(`DiagnosticReport/${saved.id}`);
  log(
    '(a) create',
    `${c.status} · ${formatSeconds(c.seconds)} s · version ${saved.meta?.versionId} · keeps conclusionCode ${saved.conclusionCode?.length}, extension ${saved.extension?.length}, period end ${saved.effectivePeriod?.end}`,
  );

  const q = `DiagnosticReport?patient=${pid}&code=${encodeURIComponent(`${SURV}|fitness-decision`)}&status:not=entered-in-error&_sort=-date&_count=10`;
  const s1 = await get(q);
  log(
    '(b) search',
    `${s1.status} · ${formatSeconds(s1.seconds)} s · ${((s1.body as Bundle).entry ?? []).length} result(s)`,
  );

  const annulled = { ...saved, status: 'entered-in-error' as const };
  const u = await client.request('PUT', `DiagnosticReport/${saved.id}`, {
    body: annulled,
    headers: { 'If-Match': `W/"${saved.meta?.versionId}"` },
  });
  log('(c) annul', `${u.status} · ${formatSeconds(u.seconds)} s`);
  const s2 = await get(q);
  log('(c) search after', `${s2.status} · ${((s2.body as Bundle).entry ?? []).length} result(s)`);

  const ecg = await get(
    `DiagnosticReport?patient=${pid}&code=${encodeURIComponent('http://loinc.org|11524-6')}&status:not=entered-in-error&_sort=-date&_count=1`,
  );
  const psqi = await get(
    `Observation?patient=${pid}&code=${encodeURIComponent(`${BASE}/CodeSystem/altitude-scores|psqi-global`)}&_sort=-date&_count=1`,
  );
  log(
    '(d) ECG / PSQI reads',
    `${ecg.status} ${formatSeconds(ecg.seconds)} s · ${psqi.status} ${formatSeconds(psqi.seconds)} s`,
  );
} catch (err) {
  console.error(client.safe(`Spike failed: ${(err as Error).message}`));
  process.exitCode = 1;
} finally {
  for (const ref of created.reverse()) {
    const d = await client.request('DELETE', ref);
    if (d.status >= 300)
      console.error(client.safe(`Cleanup ${ref}: ${d.status} ${summarizeBody(d.body)}`));
  }
  log('cleanup', `${created.length} resources deleted`);
}
