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
import { createNationalState, advanceNationalState, createNationalCheckpoint, restoreNationalCheckpoint, nationalSummary } from './national.mjs';
import { buildReports, stableHash } from './statistics.mjs';
import { APPROVED_TERRITORY_ROWS } from './territories/registry.mjs';
import { buildCandidateDistrictPopulationInput } from './district-input.mjs';

export const BENCHMARK_SCHEMA = 'xile-macro-benchmark/1';
export const RECOVERY_BENCHMARK_SCHEMA = 'xile-macro-recovery-benchmark/1';
const WORLD_OFFSET_MS = 8 * 60 * 60 * 1000;
const DEFAULT_SCALE_MONTHS = Object.freeze([12, 60, 120]);
const SCALE_DISTRICT_COUNT = 296;
const HOUSEHOLD_POPULATION_CLOSURE_TOLERANCE = 0.01;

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

function syntheticDistrictBaseline() {
  const rows = APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district');
  return Object.fromEntries(rows.map((row, index) => {
    const population = 3_000 + ((index * 37) % 1_500);
    return [row.id, {
      population,
      housingUnits: Math.round(population / 2.7),
      jobs: Math.round(population * 0.5),
      employed: Math.round(population * 0.46),
      medianRent: 420 + ((index * 19) % 500)
    }];
  }));
}

/** Return the reviewed candidate adapter's 296 district rows as benchmark-only input. */
export function candidateDistrictBenchmarkBaseline() {
  const candidate = buildCandidateDistrictPopulationInput();
  if (candidate.status !== 'candidate' || candidate.productionApproved !== false || candidate.summary?.districts !== SCALE_DISTRICT_COUNT) {
    throw new TypeError('candidate population input is not a 296-district isolated candidate');
  }
  return candidate.districts;
}

function normalizeDistrictBaseline(input) {
  if (input === undefined || input === null) return syntheticDistrictBaseline();
  const entries = input instanceof Map
    ? [...input.entries()]
    : Array.isArray(input)
      ? input.map(row => [row?.id ?? row?.districtId, row])
      : (typeof input === 'object' ? Object.entries(input) : null);
  if (!entries) throw new TypeError('districtBaseline must be a 296-row object, array or Map');
  const baseline = Object.fromEntries(entries.map(([id, row]) => [String(id ?? row?.districtId ?? row?.id ?? ''), row]));
  if (Object.keys(baseline).length !== SCALE_DISTRICT_COUNT) throw new RangeError(`districtBaseline must contain ${SCALE_DISTRICT_COUNT} districts`);
  return baseline;
}

function districtBaselinePopulation(baseline) {
  return Object.values(baseline).reduce((total, row) => total + (Number.isSafeInteger(row?.population) ? row.population : 0), 0);
}

function elapsedMs(start, end) {
  return Math.max(0, Number((end - start).toFixed(3)));
}

const sum = values => values.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0);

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

function sampledRss() {
  return typeof process?.memoryUsage === 'function' ? process.memoryUsage().rss : 0;
}

function scaleRun({ months, startPeriod, seed, inputAssemblyBatchSize, districtBaseline, checkpointAfterMonths, recover }) {
  globalThis.gc?.();
  const started = performance.now();
  const rssAtStartBytes = sampledRss();
  let peakRssBytes = rssAtStartBytes;
  const sampleMemory = () => { peakRssBytes = Math.max(peakRssBytes, sampledRss()); };
  let cursor = createNationalState({
    worldMs: monthStartWorldMs(startPeriod),
    startPeriod,
    seed,
    territoryMode: 'approved-district',
    districtBaseline
  });
  sampleMemory();
  const initialized = performance.now();
  const initialDistrictId = cursor.city.regions[0].id;
  let periodsApplied = 0;
  let checkpointBytes = 0;
  for (let index = 0; index < months; index += 1) {
    const periodKey = shiftMonth(startPeriod, index);
    const transactions = [{
      eventId: `macro-scale-sale-${index + 1}`,
      kind: 'sale',
      amount: 75 + (index % 200),
      industry: 'services',
      region: initialDistrictId
    }];
    const result = advanceNationalState(cursor, {
      worldMs: monthEndWorldMs(periodKey),
      periodKey,
      paused: false,
      revision: index + 1
    }, {
      maxPeriods: 1,
      inputAssemblyBatchSize,
      transactions
    });
    cursor = result.state;
    periodsApplied += result.periods.length;
    sampleMemory();
    if (recover && index + 1 === checkpointAfterMonths) {
      let checkpoint = createNationalCheckpoint(cursor);
      let serialized = JSON.stringify(checkpoint);
      checkpointBytes = Buffer.byteLength(serialized);
      cursor = null;
      checkpoint = null;
      const parsedCheckpoint = JSON.parse(serialized);
      serialized = null;
      cursor = restoreNationalCheckpoint(parsedCheckpoint);
      sampleMemory();
    }
  }
  const completed = performance.now();
  const summary = nationalSummary(cursor);
  const summaryHash = stableHash(summary);
  const population = cursor.latest.population;
  const parentTerritories = population.territories ?? [];
  const urbanRuralClosed = Number.isSafeInteger(population.urban)
    && Number.isSafeInteger(population.rural)
    && population.total === population.urban + population.rural
    && population.regions.every(row => Number.isSafeInteger(row.urban) && Number.isSafeInteger(row.rural)
      && row.population === row.urban + row.rural)
    && population.regions.reduce((total, row) => total + row.urban, 0) === population.urban
    && population.regions.reduce((total, row) => total + row.rural, 0) === population.rural;
  const householdDistricts = cursor.latest.households.districts ?? [];
  const housingDistricts = Object.values(cursor.housing.regions);
  const householdStateDistricts = Object.values(cursor.households.districts ?? {});
  const householdReportPopulation = householdDistricts.reduce((total, row) => total + row.population, 0);
  const householdStatePopulation = householdStateDistricts.reduce((total, row) => total + row.totals.population, 0);
  const householdReportPopulationError = Math.abs(householdReportPopulation - population.total);
  const householdStatePopulationError = Math.abs(householdStatePopulation - population.total);
  // Household cohorts can carry sub-person floating point fractions while
  // population and housing totals are integer counts. Permit only numerical
  // residue far below one person, never a rounded person of drift.
  const crossModuleChecks = {
    territoryDistrictCount: cursor.territory?.counts?.district === SCALE_DISTRICT_COUNT,
    populationDistrictCount: population.regions.length === SCALE_DISTRICT_COUNT,
    parentTerritoryCount: parentTerritories.length === 76,
    parentTerritoryPopulation: parentTerritories.every(row => row.population === row.urban + row.rural),
    householdReportDistrictCount: householdDistricts.length === SCALE_DISTRICT_COUNT,
    householdStateDistrictCount: householdStateDistricts.length === SCALE_DISTRICT_COUNT,
    housingDistrictCount: housingDistricts.length === SCALE_DISTRICT_COUNT,
    populationDistrictTotal: sum(population.regions.map(row => row.population)) === population.total,
    householdReportTotal: householdReportPopulationError <= HOUSEHOLD_POPULATION_CLOSURE_TOLERANCE,
    householdStateTotal: householdStatePopulationError <= HOUSEHOLD_POPULATION_CLOSURE_TOLERANCE,
    housingPopulationTotal: housingDistricts.reduce((total, row) => total + row.population, 0) === population.total,
    housingUrbanPopulation: cursor.housing.national.urbanPopulation === population.urban,
    housingRuralPopulation: cursor.housing.national.ruralPopulation === population.rural
  };
  const crossModuleClosed = Object.values(crossModuleChecks).every(Boolean);
  const replay = advanceNationalState(cursor, {
    worldMs: monthEndWorldMs(shiftMonth(startPeriod, months - 1)),
    periodKey: shiftMonth(startPeriod, months - 1),
    paused: false,
    revision: months
  }, { maxPeriods: 1, inputAssemblyBatchSize });
  sampleMemory();
  return {
    elapsedMs: elapsedMs(started, completed),
    advanceElapsedMs: elapsedMs(initialized, completed),
    initializationMs: elapsedMs(started, initialized),
    rssAtStartBytes,
    peakRssBytes,
    peakRssDeltaBytes: Math.max(0, peakRssBytes - rssAtStartBytes),
    checkpointBytes,
    periodsApplied,
    finalPeriodKey: cursor.lastPeriodKey,
    districts: cursor.city.regions.length,
    territoryDistrictCount: cursor.territory?.counts?.district ?? null,
    populationDistrictCount: population.regions.length,
    parentTerritoryCount: parentTerritories.length,
    householdDistrictCount: Object.keys(cursor.households.districts ?? {}).length,
    householdReportDistrictCount: householdDistricts.length,
    housingDistrictCount: housingDistricts.length,
    inputAssemblyBatchSize,
    inputAssemblyBatchCount: Math.ceil(cursor.city.regions.length / inputAssemblyBatchSize),
    monthlyReports: buildReports(cursor.history.map(row => row.state), { frequency: 'month' }).length,
    summaryHash,
    summary,
    urbanRuralClosed,
    crossModuleChecks,
    crossModuleTotals: {
      population: population.total,
      householdReport: householdReportPopulation,
      householdReportAbsoluteError: householdReportPopulationError,
      householdState: householdStatePopulation,
      householdStateAbsoluteError: householdStatePopulationError,
      housing: housingDistricts.reduce((total, row) => total + row.population, 0),
      urban: population.urban,
      housingUrban: cursor.housing.national.urbanPopulation,
      rural: population.rural,
      housingRural: cursor.housing.national.ruralPopulation
    },
    crossModuleClosed,
    urbanisation: cursor.latest.development.urbanisation,
    idempotentReplay: replay.replayed === true && replay.periods.length === 0 && stableHash(nationalSummary(replay.state)) === summaryHash
  };
}

/**
 * Benchmark continuous monthly scheduling against a JSON checkpoint/recovery
 * run on 296 districts. A synthetic baseline is the default; an isolated
 * candidate baseline can be injected with `districtBaseline`. RSS is sampled
 * after each month and during checkpoint serialization/restoration. Kernels
 * retain full-region state and history, so this reports their actual RSS.
 */
export function runMacroRecoveryBenchmark(options = {}) {
  const monthsList = options.months ?? DEFAULT_SCALE_MONTHS;
  if (!Array.isArray(monthsList) || monthsList.length < 1 || monthsList.length > 3) {
    throw new RangeError('months must be an array containing one to three durations');
  }
  const months = [...new Set(monthsList.map((value, index) => assertInteger(value, `months[${index}]`, { minimum: 2, maximum: 120 })))]
    .sort((a, b) => a - b);
  const startPeriod = String(options.startPeriod ?? '2026-01');
  parseMonth(startPeriod);
  const inputAssemblyBatchSize = assertInteger(options.inputAssemblyBatchSize ?? 32, 'inputAssemblyBatchSize', { minimum: 1, maximum: SCALE_DISTRICT_COUNT });
  const useCandidateBaseline = options.baselineSource === 'candidate' && options.districtBaseline == null;
  const districtBaseline = normalizeDistrictBaseline(options.districtBaseline ?? (useCandidateBaseline ? candidateDistrictBenchmarkBaseline() : undefined));
  const baselinePopulation = districtBaselinePopulation(districtBaseline);
  const baselineSource = useCandidateBaseline || options.districtBaseline != null
    ? 'isolated-candidate'
    : String(options.baselineSource ?? 'isolated-synthetic');
  const seed = String(options.seed ?? 'xile-macro-scale-benchmark-v1');
  const runs = [];
  for (const duration of months) {
    const checkpointAfterMonths = options.checkpointAfterMonths === undefined
      ? Math.floor(duration / 2)
      : assertInteger(options.checkpointAfterMonths, 'checkpointAfterMonths', { minimum: 1, maximum: duration - 1 });
    const continuous = scaleRun({ months: duration, startPeriod, seed, inputAssemblyBatchSize, districtBaseline, checkpointAfterMonths, recover: false });
    const recovered = scaleRun({ months: duration, startPeriod, seed, inputAssemblyBatchSize, districtBaseline, checkpointAfterMonths, recover: true });
    runs.push({
      months: duration,
      targetPeriod: shiftMonth(startPeriod, duration - 1),
      checkpointAfterMonths,
      continuous,
      recovered,
      summaryEqual: continuous.summaryHash === recovered.summaryHash,
      urbanRuralClosed: continuous.urbanRuralClosed && recovered.urbanRuralClosed,
      crossModuleClosed: continuous.crossModuleClosed && recovered.crossModuleClosed,
      deterministicReplay: continuous.idempotentReplay && recovered.idempotentReplay
    });
  }
  return {
    schema: RECOVERY_BENCHMARK_SCHEMA,
    options: { months, startPeriod, districtCount: SCALE_DISTRICT_COUNT, baselinePopulation, baselineSource, inputAssemblyBatchSize, seed },
    deterministic: runs.every(run => run.summaryEqual && run.urbanRuralClosed && run.crossModuleClosed),
    idempotent: runs.every(run => run.deterministicReplay),
    runs
  };
}

export function formatMacroRecoveryBenchmark(result) {
  if (!result || result.schema !== RECOVERY_BENCHMARK_SCHEMA) throw new TypeError('invalid recovery benchmark result');
  const lines = [
    `Xile macro recovery benchmark ${result.options.startPeriod}`,
    `districts=${result.options.districtCount} baselinePopulation=${result.options.baselinePopulation} source=${result.options.baselineSource} inputAssemblyBatch=${result.options.inputAssemblyBatchSize} seed=${result.options.seed}`,
    `deterministic=${result.deterministic} idempotent=${result.idempotent}`
  ];
  for (const run of result.runs) {
    const continuous = run.continuous;
    const recovered = run.recovered;
    lines.push(`${run.months} months through ${run.targetPeriod}: continuous=${continuous.elapsedMs}ms/${(continuous.peakRssBytes / 1_048_576).toFixed(1)}MiB RSS, recovered=${recovered.elapsedMs}ms/${(recovered.peakRssBytes / 1_048_576).toFixed(1)}MiB RSS, checkpoint=${recovered.checkpointBytes}B after=${run.checkpointAfterMonths}, summaryEqual=${run.summaryEqual}, urbanRuralClosed=${run.urbanRuralClosed}, crossModuleClosed=${run.crossModuleClosed}`);
  }
  return lines.join('\n');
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
    else if (arg === '--scale') options.scale = true;
    else if (arg === '--durations') options.months = String(argv[++index]).split(',').map(Number);
    else if (arg === '--input-assembly-batch') options.inputAssemblyBatchSize = Number(argv[++index]);
    else if (arg === '--candidate-baseline') options.baselineSource = 'candidate';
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
  const options = cliOptions(process.argv.slice(2));
  const scale = options.scale;
  delete options.scale;
  const result = scale ? runMacroRecoveryBenchmark(options) : runMacroBenchmark(options);
  process.stdout.write(process.argv.includes('--json')
    ? `${JSON.stringify(result)}\n`
    : `${scale ? formatMacroRecoveryBenchmark(result) : formatBenchmark(result)}\n`);
}
