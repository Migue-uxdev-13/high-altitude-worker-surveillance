import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(__dirname, 'check-secrets.mjs');
const HOST = 'fhir.medblocks.com';

function run(args: string[], env: Record<string, string> = {}) {
  const res = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', ...env },
  });
  return { code: res.status, out: `${res.stdout}${res.stderr}` };
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'check-secrets-'));
  writeFileSync(join(root, 'clean.md'), '# Clean\nUse https://<your-fhir-server>/fhir/<tenant>\n');
  writeFileSync(join(root, 'leak.md'), `Server: https://${HOST}/fhir/abc\n`);
  mkdirSync(join(root, 'dir'));
  writeFileSync(join(root, 'dir', 'a.txt'), 'nothing here');
  return root;
}

describe('check-secrets', () => {
  it('accepts a clean file', () => {
    const root = fixture();
    const res = run([join(root, 'clean.md')]);
    expect(res.code).toBe(0);
    expect(res.out).toContain('OK (1 files');
  });

  it('fails on a file with the server host, without printing secret values', () => {
    const root = fixture();
    const res = run([join(root, 'leak.md')], { FHIR_TOKEN: 'tok-123456789' });
    expect(res.code).toBe(1);
    expect(res.out).toContain('leak.md');
    expect(res.out).not.toContain('tok-123456789');
  });

  it('walks directories and accepts several paths', () => {
    const root = fixture();
    const res = run([join(root, 'dir'), join(root, 'clean.md')]);
    expect(res.code).toBe(0);
    expect(res.out).toContain('OK (2 files');
  });

  it('detects the real token value when it is defined', () => {
    const root = fixture();
    writeFileSync(join(root, 'token.md'), 'Bearer tok-123456789');
    const res = run([join(root, 'token.md')], { FHIR_TOKEN: 'tok-123456789' });
    expect(res.code).toBe(1);
    expect(res.out).toContain('FHIR_TOKEN value');
    expect(res.out).not.toContain('Bearer tok');
  });

  it('fails on a missing path', () => {
    const res = run([join(tmpdir(), 'does-not-exist-xyz')]);
    expect(res.code).toBe(1);
    expect(res.out).toContain('not found');
  });
});
