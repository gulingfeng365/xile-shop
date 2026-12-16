import test from 'node:test';
import assert from 'node:assert/strict';
import { candidateDistrictBenchmarkBaseline, formatBenchmark, formatMacroRecoveryBenchmark, monthEndWorldMs, runMacroBenchmark, runMacroRecoveryBenchmark, shiftMonth } from './benchmark.mjs';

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

test('compares continuous and checkpoint-recovered 296-district summaries', () => {
  const result = runMacroRecoveryBenchmark({ months: [2], inputAssemblyBatchSize: 64, seed: 'recovery-test' });
  assert.equal(result.schema, 'xile-macro-recovery-benchmark/1');
  assert.equal(result.options.districtCount, 296);
  assert.equal(result.runs.length, 1);
  const [run] = result.runs;
  assert.equal(run.continuous.periodsApplied, 2);
  assert.equal(run.recovered.periodsApplied, 2);
  assert.equal(run.continuous.inputAssemblyBatchCount, 5);
  assert.equal(run.recovered.inputAssemblyBatchCount, 5);
  assert.equal(run.summaryEqual, true);
  assert.equal(run.urbanRuralClosed, true);
  assert.equal(run.continuous.urbanRuralClosed, true);
  assert.equal(run.recovered.urbanRuralClosed, true);
  assert.equal(result.deterministic, true);
  assert.equal(result.idempotent, true);
  assert.ok(run.continuous.peakRssBytes > 0);
  assert.ok(run.recovered.peakRssBytes > 0);
  assert.ok(run.recovered.checkpointBytes > 0);
  assert.equal(result.options.baselineSource, 'isolated-synthetic');
  assert.match(formatMacroRecoveryBenchmark(result), /summaryEqual=true, urbanRuralClosed=true/);
});

test('exposes the 25-million candidate baseline only as isolated benchmark input', () => {
  const rows = candidateDistrictBenchmarkBaseline();
  assert.equal(rows.length, 296);
  assert.equal(rows.reduce((total, row) => total + row.population, 0), 25_000_000);
  assert.equal(rows.reduce((total, row) => total + row.urban, 0), 19_289_129);
  assert.equal(rows.reduce((total, row) => total + row.rural, 0), 5_710_871);
});

test('advances the isolated 25-million candidate through all 296 district subsystems', () => {
  const result = runMacroRecoveryBenchmark({ months: [2], baselineSource: 'candidate', seed: 'candidate-end-to-end' });
  const [run] = result.runs;
  assert.equal(result.options.baselinePopulation, 25_000_000);
  assert.equal(result.options.baselineSource, 'isolated-candidate');
  assert.equal(run.continuous.periodsApplied, 2);
  assert.equal(run.recovered.periodsApplied, 2);
  for (const path of [run.continuous, run.recovered]) {
    assert.equal(path.districts, 296);
    assert.equal(path.territoryDistrictCount, 296);
    assert.equal(path.populationDistrictCount, 296);
    assert.equal(path.householdDistrictCount, 296);
    assert.equal(path.householdReportDistrictCount, 296);
    assert.equal(path.housingDistrictCount, 296);
    assert.equal(path.parentTerritoryCount, 76);
    assert.equal(path.urbanRuralClosed, true);
    assert.equal(Object.values(path.crossModuleChecks).every(Boolean), true);
    assert.equal(path.crossModuleTotals.householdReportAbsoluteError <= 0.01, true);
    assert.equal(path.crossModuleTotals.householdStateAbsoluteError <= 0.01, true);
    assert.equal(path.crossModuleClosed, true);
  }
  assert.equal(run.summaryEqual, true);
  assert.equal(run.urbanRuralClosed, true);
  assert.equal(run.crossModuleClosed, true);
  assert.equal(result.deterministic, true);
});
