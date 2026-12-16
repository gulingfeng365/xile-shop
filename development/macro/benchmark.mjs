/**
 * Isolated performance and determinism benchmark for the national simulator.
 *
 * This file intentionally has no D1, Worker, browser or player-data
 * dependency. It creates a fictional in-memory state, advances closed months,
 * retries the same cursor, and reports the elapsed time and report counts.
 */
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createNationalState, advanceNationalState, nationalSummary } from './national.mjs';
import { buildReports, stableHash } from './statistics.mjs';

export const BENCHMARK_SCHEMA = 'xile-macro-benchmark/1';
const WORLD_OFFSET_MS = 8 * 60 * 60 * 1000;

function assertInteger(value, name, { minimum = 0, maximum = Number.MAX_SAFE_INTEGER } = {}) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${name} must be an integer between ${minimum} and ${maximum}`);
  }
  return value;
}

function parseMonth(periodKey) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(periodKey));
  if (!match) throw new RangeError(`invalid month period: ${periodKey}`);
  return { year: Number(match[1]), month: Number(match[2]) };
}

function monthKey(year, month) {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(periodKey, offset = 0) {
  const { year, month } = parseMonth(periodKey);
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return monthKey(date.getUTCFullYear(), date.getUTCMonth() + 1);
}

export function monthEndWorldMs(periodKey) {
  const { year, month } = parseMonth(periodKey);
  return Date.UTC(year, month, 1) - WORLD_OFFSET_MS - 1;
}

function monthStartWorldMs(periodKey) {
  const { year, month } = parseMonth(periodKey);
  return Date.UTC(year, month - 1, 1) - WORLD_OFFSET_MS;
}

function syntheticRegions(count) {
  if (count === null) return undefined;
  return Array.from({ length: count }, (_, index) => {
    const id = `benchmark-${index + 1}`;
    const population = 50_000 + index * 1_000;
    return {
      id,
      name: `基准区${index + 1}`,
      population,
      housingUnits: Math.round(population / 2.7),
      jobs: Math.round(population * 0.5),
      employed: Math.round(population * 0.46),
      medianRent: 500 + index * 3
    };
  });
}

function elapsedMs(start, end) {
  return Math.max(0, Number((end - start).toFixed(3)));
}

function transactionInputs(startPeriod, months, regionId) {
  const periods = {};
  for (let index = 0; index < months; index += 1) {
    const periodKey = shiftMonth(startPeriod, index);
    periods[periodKey] = {
      transactions: [{
        eventId: `benchmark-sale-${index + 1}`,
        kind: 'sale',
        amount: 100 + index,
        industry: 'services',
        region: regionId
      }]
    };
  }
  return periods;
}

function summarizeTimings(values) {
  const total = values.reduce((sum, value) => sum + value, 0);
  return {
    minMs: Math.min(...values),
    maxMs: Math.max(...values),
    meanMs: Number((total / values.length).toFixed(3))
  };
}

/**
 * Run a deterministic, isolated macro simulation benchmark.
 *
 * `months` is the number of closed monthly periods, `repeats` controls fresh
 * runs with the same seed, and `regionCount` optionally exercises a larger
 * aggregate partition set. The returned object is JSON serialisable.
 */
export function runMacroBenchmark(options = {}) {
  const months = assertInteger(options.months ?? 12, 'months', { minimum: 1, maximum: 240 });
  const repeats = assertInteger(options.repeats ?? 1, 'repeats', { minimum: 1, maximum: 20 });
  const startPeriod = String(options.startPeriod ?? '2026-01');
  parseMonth(startPeriod);
  const regionCount = options.regionCount === undefined || options.regionCount === null
    ? null
    : assertInteger(options.regionCount, 'regionCount', { minimum: 1, maximum: 500 });
  const regions = syntheticRegions(regionCount);
  const seed = String(options.seed ?? 'xile-macro-benchmark-v1');
  const targetPeriod = shiftMonth(startPeriod, months - 1);
  const targetWorldMs = monthEndWorldMs(targetPeriod);
  const regionId = regions?.[0]?.id ?? 'central';
  const periodOptions = transactionInputs(startPeriod, months, regionId);
  const runs = [];

  for (let index = 0; index < repeats; index += 1) {
    const state = createNationalState({
      worldMs: monthStartWorldMs(startPeriod),
      startPeriod,
      seed,
      regions
    });
    const started = performance.now();
    const result = advanceNationalState(state, targetWorldMs, {
      includeCurrent: true,
      periods: periodOptions,
      maxPeriods: months
    });
    const finished = performance.now();
    const replay = advanceNationalState(result.state, targetWorldMs, { includeCurrent: true });
    const monthlyReports = buildReports(result.state.history.map(row => row.state), { frequency: 'month' });
    const quarterlyReports = buildReports(result.state.history.map(row => row.state), { frequency: 'quarter' });
    const yearlyReports = buildReports(result.state.history.map(row => row.state), { frequency: 'year' });
    const summary = nationalSummary(result.state);
    runs.push({
      run: index + 1,
      elapsedMs: elapsedMs(started, finished),
      periodsApplied: result.periods.length,
      monthlyReports: monthlyReports.length,
      quarterlyReports: quarterlyReports.length,
      yearlyReports: yearlyReports.length,
      replayedPeriods: replay.periods.length,
      idempotentReplay: replay.replayed === true && stableHash(nationalSummary(replay.state)) === stableHash(summary),
      finalStateHash: stableHash(summary),
      finalPeriodKey: result.state.lastPeriodKey,
      population: summary.population,
      gdp: summary.gdp
    });
  }

  const hashes = new Set(runs.map(run => run.finalStateHash));
  return {
    schema: BENCHMARK_SCHEMA,
    options: { months, repeats, startPeriod, targetPeriod, regionCount, seed },
    timings: summarizeTimings(runs.map(run => run.elapsedMs)),
    deterministic: hashes.size === 1,
    idempotent: runs.every(run => run.idempotentReplay),
    runs
  };
}

export function formatBenchmark(result) {
  if (!result || result.schema !== BENCHMARK_SCHEMA) throw new TypeError('invalid benchmark result');
  const lines = [
    `Xile macro benchmark ${result.options.startPeriod} to ${result.options.targetPeriod}`,
    `runs=${result.options.repeats} months=${result.options.months} regions=${result.options.regionCount ?? 'default'}`,
    `elapsed mean=${result.timings.meanMs}ms min=${result.timings.minMs}ms max=${result.timings.maxMs}ms`,
    `deterministic=${result.deterministic} idempotent=${result.idempotent}`
  ];
  for (const run of result.runs) {
    lines.push(`run ${run.run}: periods=${run.periodsApplied} quarterly=${run.quarterlyReports} yearly=${run.yearlyReports} replay=${run.replayedPeriods} final=${run.finalPeriodKey}`);
  }
  return lines.join('\n');
}

function cliOptions(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--json') options.json = true;
    else if (arg === '--months') options.months = Number(argv[++index]);
    else if (arg === '--repeats') options.repeats = Number(argv[++index]);
    else if (arg === '--regions') options.regionCount = Number(argv[++index]);
    else if (arg === '--start') options.startPeriod = argv[++index];
    else if (arg === '--seed') options.seed = argv[++index];
    else throw new Error(`unknown option: ${arg}`);
  }
  return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = runMacroBenchmark(cliOptions(process.argv.slice(2)));
  process.stdout.write(process.argv.includes('--json')
    ? `${JSON.stringify(result)}\n`
    : `${formatBenchmark(result)}\n`);
}
