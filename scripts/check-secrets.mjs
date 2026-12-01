#!/usr/bin/env node
/**
 * Fails the build if FHIR secrets leaked into the public bundle (FR-016, contracts/cli-scripts.md).
 * Usage: node scripts/check-secrets.mjs [path ...]   (default: dist; each path is a file or a directory)
 * Checks the values of FHIR_TOKEN and FHIR_BASE_URL (when defined) and the server host pattern.
 * Never prints the secret values, only the files that contain them.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const paths = process.argv.length > 2 ? process.argv.slice(2) : ['dist'];
const HOST_PATTERN = 'fhir.medblocks.com';

const needles = [
  { label: 'FHIR_TOKEN value', value: process.env.FHIR_TOKEN?.trim() },
  { label: 'FHIR_BASE_URL value', value: process.env.FHIR_BASE_URL?.trim().replace(/\/+$/, '') },
  { label: `host pattern "${HOST_PATTERN}"`, value: HOST_PATTERN },
].filter((n) => n.value);

function* walk(path) {
  if (!statSync(path).isDirectory()) {
    yield path;
    return;
  }
  for (const entry of readdirSync(path)) {
    const full = join(path, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

const files = [];
for (const path of paths) {
  try {
    files.push(...walk(path));
  } catch {
    console.error(`check-secrets: path "${path}" not found. Run the build first.`);
    process.exit(1);
  }
}

const findings = [];
for (const file of files) {
  const content = readFileSync(file).toString('latin1');
  for (const needle of needles) {
    if (content.includes(needle.value)) findings.push(`${relative(process.cwd(), file)}: ${needle.label}`);
  }
}

if (findings.length > 0) {
  console.error('check-secrets: secrets found in the public bundle:');
  for (const f of findings) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`check-secrets: OK (${files.length} files, ${needles.length} patterns).`);
