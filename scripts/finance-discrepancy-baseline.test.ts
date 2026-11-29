import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import path from 'node:path';

function runFixture() {
  const runner = path.join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const stdout = execFileSync(process.execPath, [runner, 'scripts/finance-discrepancy-baseline.ts', '--mode=fixture'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(stdout) as {
    measurementMode: string;
    realDataCounts: string;
    sourceFingerprint: string;
    schema: { schemaStatus: string };
    summary: Record<string, number>;
    findings: Array<{ ruleId: string; status: string; count: number; evidenceIds: string[] }>;
  };
}

test('finance baseline fixture reports known inconsistencies, a clean control and unmeasured real data', () => {
  const output = runFixture();
  const findings = new Map(output.findings.map((finding) => [finding.ruleId, finding]));

  assert.equal(output.measurementMode, 'synthetic_fixture');
  assert.equal(output.realDataCounts, 'not_measured');
  assert.match(output.sourceFingerprint, /^[a-f0-9]{64}$/);
  assert.equal(output.schema.schemaStatus, 'not_measured_fixture');
  assert.equal(findings.get('FIN-CHARGE-SOURCE-DUPLICATE')?.count, 1);
  assert.equal(findings.get('FIN-INVOICE-ARITHMETIC')?.status, 'findings');
  assert.equal(findings.get('FIN-REFUND-LINK-AND-CUMULATIVE-CAP')?.status, 'findings');
  assert.equal(findings.get('FIN-PAYMENT-ALLOCATION-CURRENCY-MISMATCH')?.count, 1);
  assert.equal(findings.get('FIN-CHARGE-ORPHANED-LEDGER-SOURCE')?.count, 1);
  assert.equal(findings.get('FIN-BANK-OBSERVATION-MULTIPLE-LEDGER-LINKS')?.count, 1);
  assert.equal(findings.get('FIN-ORPHANED-OPTIONAL-FOREIGN-KEYS')?.count, 1);
  assert.equal(findings.get('FIN-ORPHANED-REQUIRED-FOREIGN-KEYS')?.status, 'pass');
  assert.equal(findings.get('FIN-PAYMENT-OVERALLOCATED')?.status, 'pass');
  assert.equal(findings.get('FIN-PORTAL-ACCOUNT-BOUNDARY')?.status, 'needs_decision');
  assert.equal(findings.get('FIN-LEGACY-PAID-AMOUNT-BACKFILL')?.count, 2);
  assert.ok(output.findings.every((finding) => finding.evidenceIds.length <= 10));
  assert.ok(output.findings.every((finding) => finding.evidenceIds.every((id) => /^sha256:[a-f0-9]{16}$/.test(id))));
});

test('finance baseline fixture is deterministic for findings and bounded evidence', () => {
  const first = runFixture();
  const second = runFixture();
  assert.deepEqual(first.summary, second.summary);
  assert.deepEqual(first.findings, second.findings);
});

test('database mode refuses to run without explicit read-only authorization', () => {
  const runner = path.join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
  assert.throws(() => execFileSync(process.execPath, [runner, 'scripts/finance-discrepancy-baseline.ts', '--mode=database'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }));
});

test('authorized database mode requires a target without printing connection data', () => {
  const runner = path.join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
  try {
    execFileSync(process.execPath, [runner, 'scripts/finance-discrepancy-baseline.ts', '--mode=database', '--allow-read-only-database'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: { ...process.env, FINANCE_BASELINE_DATABASE_URL: '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    assert.fail('Database mode should require an explicitly configured target.');
  } catch (error) {
    const result = error as { stdout?: string | Buffer; stderr?: string | Buffer; status?: number };
    assert.notEqual(result.status, 0);
    const output = JSON.parse(String(result.stderr));
    assert.equal(output.measurementMode, 'runner_failure');
    assert.match(output.error, /FINANCE_BASELINE_DATABASE_URL/);
    assert.equal(output.realDataCounts, undefined);
  }
});
