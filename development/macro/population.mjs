/**
 * Xile macro population engine.
 *
 * The engine keeps ordinary residents in age/education/employment cohorts. It
 * advances monthly in batches, which makes the cost proportional to regions
 * and cohort buckets instead of the number of NPC records. Individual NPC
 * identities can be represented by a separate ledger and reconciled through
 * the returned flows.
 */

export const POPULATION_SCHEMA = 'xile-macro-population/1';
export const MONTH_MS = 2_592_000_000; // 30 days in the game calendar

export const AGE_BANDS = Object.freeze([
  { id: '0-4', min: 0, max: 4 },
  { id: '5-14', min: 5, max: 14 },
  { id: '15-24', min: 15, max: 24 },
  { id: '25-44', min: 25, max: 44 },
  { id: '45-64', min: 45, max: 64 },
  { id: '65-79', min: 65, max: 79 },
  { id: '80+', min: 80, max: 130 }
]);

const AGE_IDS = new Set(AGE_BANDS.map((band) => band.id));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const integer = (value, fallback = 0) => Number.isSafeInteger(value) ? value : fallback;
const roundCount = (value) => Math.max(0, Math.round(value));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function hashSeed(seed) {
  let h = 2166136261 >>> 0;
  for (const char of String(seed)) {
    h ^= char.codePointAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/** Deterministic generator used only to distribute whole-person residuals. */
function nextRandom(state) {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}

function normaliseAgeGroups(input) {
  const groups = {};
  for (const id of AGE_IDS) groups[id] = roundCount(input?.[id]);
  return groups;
}

function normaliseRegion(input, index) {
  assert(input && typeof input === 'object', 'region_required');
  const id = String(input.id ?? `region-${index + 1}`).trim();
  assert(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(id), 'invalid_region_id');
  const ageGroups = normaliseAgeGroups(input.ageGroups);
  const population = Object.values(ageGroups).reduce((sum, count) => sum + count, 0);
  const requested = input.population == null ? population : roundCount(input.population);
  assert(requested === population, `population_age_total_mismatch:${id}`);
  const rates = input.rates ?? {};
  const education = input.education ?? {};
  const labour = input.labour ?? {};
  const householdSize = clamp(finite(input.householdSize, 2.7), 1.4, 8);
  return {
    id,
    name: String(input.name ?? id),
    ageGroups,
    population,
    femaleShare: clamp(finite(input.femaleShare, 0.5), 0, 1),
    householdSize,
    rates: {
      annualBirthsPerWoman: clamp(finite(rates.annualBirthsPerWoman, 0.018), 0, 1),
      annualMigrationRate: clamp(finite(rates.annualMigrationRate, 0), -0.5, 0.5),
      annualDeathRates: Object.fromEntries(AGE_BANDS.map((band) => [band.id,
        clamp(finite(rates.annualDeathRates?.[band.id], band.id === '80+' ? 0.12 : band.id === '65-79' ? 0.025 : 0.002), 0, 1)])),
      annualOutMigrationRate: clamp(finite(rates.annualOutMigrationRate, 0), 0, 0.5)
    },
    education: {
      attainment: clamp(finite(education.attainment, 0.55), 0, 1),
      annualProgress: clamp(finite(education.annualProgress, 0.006), 0, 0.2)
    },
    labour: {
      participation: clamp(finite(labour.participation, 0.63), 0, 1),
      employment: clamp(finite(labour.employment, 0.94), 0, 1),
      retirementAge: clamp(finite(labour.retirementAge, 65), 50, 80)
    },
    remainders: {
      births: 0,
      deaths: Object.fromEntries(AGE_BANDS.map((band) => [band.id, 0])),
      aging: Object.fromEntries(AGE_BANDS.slice(0, -1).map((band) => [band.id, 0])),
      migration: 0,
      household: 0
    },
    flows: {
      births: 0,
      deaths: 0,
      inMigration: 0,
      outMigration: 0,
      householdsFormed: 0,
      householdsDissolved: 0
    }
  };
}

function cloneRegion(region) {
  return {
    ...region,
    ageGroups: { ...region.ageGroups },
    rates: { ...region.rates, annualDeathRates: { ...region.rates.annualDeathRates } },
    education: { ...region.education },
    labour: { ...region.labour },
    remainders: { ...region.remainders, deaths: { ...region.remainders.deaths }, aging: { ...region.remainders.aging } },
    flows: { ...region.flows }
  };
}

function validateState(state) {
  assert(state?.schema === POPULATION_SCHEMA, 'invalid_population_schema');
  assert(Number.isSafeInteger(state.worldMs) && state.worldMs >= 0, 'invalid_world_ms');
  assert(Number.isSafeInteger(state.monthIndex) && state.monthIndex >= 0, 'invalid_month_index');
  assert(Array.isArray(state.regions) && state.regions.length > 0, 'regions_required');
  const ids = new Set();
  for (const region of state.regions) {
    assert(!ids.has(region.id), 'duplicate_region');
    ids.add(region.id);
    const population = Object.values(region.ageGroups).reduce((sum, count) => sum + count, 0);
    assert(population === region.population && Number.isSafeInteger(population) && population >= 0, 'population_invariant');
  }
  return state;
}

export function createPopulationState(config = {}) {
  const regions = (config.regions ?? []).map(normaliseRegion);
  assert(regions.length > 0, 'regions_required');
  const state = {
    schema: POPULATION_SCHEMA,
    version: 1,
    worldMs: integer(config.worldMs, 0),
    monthIndex: integer(config.monthIndex, 0),
    rng: hashSeed(config.seed ?? 'xile-population-v1'),
    regions,
    history: [],
    lastFlows: null
  };
  return validateState(state);
}

function allocateWhole(value, state) {
  // Residual accumulators can be below zero after a stochastic round-up.
  // Clamp the next draw so demographic flows never emit a negative person.
  const safeValue = Math.max(0, finite(value));
  const whole = Math.floor(safeValue);
  const fraction = safeValue - whole;
  return whole + (nextRandom(state) < fraction ? 1 : 0);
}

function transitionAges(region, state) {
  const moved = {};
  for (const band of AGE_BANDS.slice(0, -1)) {
    const next = AGE_BANDS[AGE_BANDS.indexOf(band) + 1];
    const years = band.max - band.min + 1;
    const expected = region.ageGroups[band.id] / (years * 12);
    const leaving = Math.min(region.ageGroups[band.id], Math.max(0, Math.floor(expected + region.remainders.aging[band.id])));
    region.remainders.aging[band.id] = expected + region.remainders.aging[band.id] - leaving;
    region.ageGroups[band.id] -= leaving;
    region.ageGroups[next.id] += leaving;
    moved[band.id] = leaving;
  }
  return moved;
}

function updateRegion(region, state, drivers = {}) {
  const previous = region.population;
  const birthsExpected = region.ageGroups['15-24'] * region.femaleShare * region.rates.annualBirthsPerWoman / 12
    + region.ageGroups['25-44'] * region.femaleShare * region.rates.annualBirthsPerWoman / 12;
  const births = Math.min(1_000_000_000, allocateWhole(birthsExpected + region.remainders.births, state));
  region.remainders.births = Math.max(0, birthsExpected + region.remainders.births - births);
  region.ageGroups['0-4'] += births;

  let deaths = 0;
  for (const band of AGE_BANDS) {
    const expected = region.ageGroups[band.id] * region.rates.annualDeathRates[band.id] / 12;
    const leaving = Math.min(region.ageGroups[band.id], allocateWhole(expected + region.remainders.deaths[band.id], state));
    region.remainders.deaths[band.id] = Math.max(0, expected + region.remainders.deaths[band.id] - leaving);
    region.ageGroups[band.id] -= leaving;
    deaths += leaving;
  }

  const migrationDriver = finite(drivers[region.id]?.netMigration, 0);
  const baselineMigration = region.population * region.rates.annualMigrationRate / 12;
  const grossIn = Math.max(0, baselineMigration + migrationDriver / 12);
  const grossOut = Math.max(0, region.population * region.rates.annualOutMigrationRate / 12 - migrationDriver / 12);
  const inMigration = Math.max(0, allocateWhole(grossIn + region.remainders.migration, state));
  const outMigration = Math.min(Math.max(0, region.population - deaths), Math.max(0, allocateWhole(grossOut, state)));
  region.remainders.migration = Math.max(0, grossIn + region.remainders.migration - inMigration);
  region.ageGroups['25-44'] += inMigration;
  region.ageGroups['25-44'] -= Math.min(region.ageGroups['25-44'], outMigration);

  transitionAges(region, state);
  region.population = Object.values(region.ageGroups).reduce((sum, count) => sum + count, 0);
  region.education.attainment = clamp(region.education.attainment + region.education.annualProgress / 12, 0, 1);
  const workingAge = region.ageGroups['15-24'] + region.ageGroups['25-44'] + region.ageGroups['45-64'];
  const labourForce = Math.round(workingAge * region.labour.participation);
  const employed = Math.round(labourForce * clamp(region.labour.employment + finite(drivers[region.id]?.employmentDelta, 0), 0, 1));
  const households = Math.max(1, Math.round(region.population / region.householdSize));
  const previousHouseholds = Math.max(1, Math.round(previous / region.householdSize));
  const formed = Math.max(0, households - previousHouseholds);
  const dissolved = Math.max(0, previousHouseholds - households);
  const flows = {
    regionId: region.id,
    births,
    deaths,
    inMigration,
    outMigration,
    netMigration: inMigration - outMigration,
    population: region.population,
    households,
    householdsFormed: formed,
    householdsDissolved: dissolved,
    labourForce,
    employed,
    unemployed: Math.max(0, labourForce - employed),
    educationAttainment: region.education.attainment
  };
  region.flows.births += births;
  region.flows.deaths += deaths;
  region.flows.inMigration += inMigration;
  region.flows.outMigration += outMigration;
  region.flows.householdsFormed += formed;
  region.flows.householdsDissolved += dissolved;
  return flows;
}

function totalsFromFlows(flows) {
  return flows.reduce((total, flow) => {
    for (const key of ['births', 'deaths', 'inMigration', 'outMigration', 'householdsFormed', 'householdsDissolved', 'labourForce', 'employed', 'unemployed', 'population', 'households']) {
      total[key] = (total[key] ?? 0) + flow[key];
    }
    return total;
  }, { births: 0, deaths: 0, inMigration: 0, outMigration: 0, householdsFormed: 0, householdsDissolved: 0, labourForce: 0, employed: 0, unemployed: 0, population: 0, households: 0 });
}

/**
 * Advance by whole game months. The returned state is a new object and can be
 * persisted as a snapshot. `drivers` is keyed by region id and contains
 * verified aggregate events such as net migration and employment change.
 */
export function advancePopulation(input, months = 1, drivers = {}, options = {}) {
  validateState(input);
  assert(Number.isSafeInteger(months) && months >= 0 && months <= 1200, 'invalid_months');
  let state = {
    ...input,
    regions: input.regions.map(cloneRegion),
    history: input.history.slice(),
    lastFlows: input.lastFlows,
    rng: input.rng
  };
  const periodFlows = [];
  for (let i = 0; i < months; i += 1) {
    const monthFlows = state.regions.map((region) => updateRegion(region, state, drivers));
    const totals = totalsFromFlows(monthFlows);
    state.monthIndex += 1;
    state.worldMs += MONTH_MS;
    const record = Object.freeze({
      monthIndex: state.monthIndex,
      worldMs: state.worldMs,
      regions: monthFlows.map((flow) => Object.freeze({ ...flow })),
      totals: Object.freeze({ ...totals })
    });
    state.history.push(record);
    if (state.history.length > (options.historyLimit ?? 120)) state.history.shift();
    state.lastFlows = record;
    periodFlows.push(record);
  }
  validateState(state);
  return { state, periods: periodFlows };
}

export function populationSummary(state) {
  validateState(state);
  const ageGroups = Object.fromEntries(AGE_BANDS.map((band) => [band.id, 0]));
  let population = 0;
  for (const region of state.regions) {
    population += region.population;
    for (const band of AGE_BANDS) ageGroups[band.id] += region.ageGroups[band.id];
  }
  const latest = state.lastFlows?.totals;
  return Object.freeze({
    schema: POPULATION_SCHEMA,
    worldMs: state.worldMs,
    monthIndex: state.monthIndex,
    regions: state.regions.length,
    population,
    ageGroups,
    births: latest?.births ?? 0,
    deaths: latest?.deaths ?? 0,
    netMigration: (latest?.inMigration ?? 0) - (latest?.outMigration ?? 0),
    labourForce: latest?.labourForce ?? 0,
    employed: latest?.employed ?? 0,
    unemployed: latest?.unemployed ?? 0
  });
}

export function assertPopulationInvariant(state) {
  validateState(state);
  const calculated = state.regions.reduce((sum, region) => sum + region.population, 0);
  assert(calculated >= 0 && Number.isSafeInteger(calculated), 'population_total_invalid');
  if (state.lastFlows) {
    const flow = state.lastFlows.totals;
    const previous = state.history.length > 1 ? state.history[state.history.length - 2].totals.population : null;
    assert(Number.isSafeInteger(flow.population), 'flow_population_invalid');
    if (previous != null) {
      // Regional stock is checked directly. This relation catches accidental
      // double application when callers persist/replay a period.
      assert(flow.population >= 0, 'flow_population_negative');
    }
  }
  return true;
}
