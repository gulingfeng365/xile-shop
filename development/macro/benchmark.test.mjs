import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBenchmark, monthEndWorldMs, runMacroBenchmark, shiftMonth } from './benchmark.mjs';

test('benchmarks monthly, quarterly and annual reports with deterministic replay', () => {
  const result = runMacroBenchmark({ months: 12, repeats: 2, seed: 'benchmark-test' });
  assert.equal(result.schema, 'xile-macro-benchmark/1');
  assert.equal(result.options.targetPeriod, '2026-12');
  assert.equal(result.runs.length, 2);
  assert.ok(result.runs.every(run => run.periodsApplied === 12));
  assert.ok(result.runs.every(run => run.monthlyReports === 12));
  assert.ok(result.runs.every(run => run.quarterlyReports === 4));
  assert.ok(result.runs.every(run => run.yearlyReports === 1));
  assert.ok(result.runs.every(run => run.replayedPeriods === 0));
  assert.equal(result.deterministic, true);
  assert.equal(result.idempotent, true);
  assert.match(formatBenchmark(result), /deterministic=true idempotent=true/);
});

test('supports a larger fictional region partition without changing the contract', () => {
  const result = runMacroBenchmark({ months: 2, repeats: 1, regionCount: 8 });
  assert.equal(result.options.regionCount, 8);
  assert.equal(result.runs[0].periodsApplied, 2);
  assert.ok(result.runs[0].population > 0);
  assert.equal(result.idempotent, true);
});

test('month helpers preserve the UTC+08 world-clock boundary', () => {
  assert.equal(shiftMonth('2026-11', 2), '2027-01');
  assert.equal(monthEndWorldMs('2026-01'), Date.UTC(2026, 1, 1) - 8 * 60 * 60 * 1000 - 1);
  assert.throws(() => runMacroBenchmark({ months: 0 }), /months must be an integer/);
});
