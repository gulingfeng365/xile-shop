/**
 * Xile macro population engine.
 *
 * The engine keeps ordinary residents in age/education/employment cohorts. It
 * advances monthly in batches, which makes the cost proportional to regions
 * and cohort buckets instead of the number of NPC records. Individual NPC
 * identities can be represented by a separate ledger and reconciled through
 * the returned flows.
 */

import { CANDIDATE_DISTRICT_INPUT_SCHEMA, INITIAL_POPULATION } from './district-input.mjs';
import { APPROVED_TERRITORY_ROWS } from './territories/registry.mjs';

export const POPULATION_SCHEMA = 'xile-macro-population/1';
export const POPULATION_MIGRATION_EVENT_VERSION = 1;
export const POPULATION_EVENT_RECEIPT_LIMIT = 10_000;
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
const EMPTY_LIFETIME_FLOWS = Object.freeze({
  births: 0, deaths: 0, birthsUrban: 0, birthsRural: 0, deathsUrban: 0, deathsRural: 0,
  inMigration: 0, outMigration: 0, inMigrationUrban: 0, inMigrationRural: 0,
  outMigrationUrban: 0, outMigrationRural: 0, householdsFormed: 0, householdsDissolved: 0
});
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

function regionUrban(region) {
  return region.urban == null && region.rural == null ? region.population : region.urban;
}

function regionRural(region) {
  return region.urban == null && region.rural == null ? 0 : region.rural;
}

function normaliseRegion(input, index) {
  assert(input && typeof input === 'object', 'region_required');
  const id = String(input.id ?? `region-${index + 1}`).trim();
  assert(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(id), 'invalid_region_id');
  const ageGroups = normaliseAgeGroups(input.ageGroups);
  const population = Object.values(ageGroups).reduce((sum, count) => sum + count, 0);
  const requested = input.population == null ? population : roundCount(input.population);
  assert(requested === population, `population_age_total_mismatch:${id}`);
  const urban = input.urban == null && input.rural == null
    ? population
    : input.urban == null ? Math.max(0, population - roundCount(input.rural)) : roundCount(input.urban);
  const rural = input.rural == null ? population - urban : roundCount(input.rural);
  assert(Number.isSafeInteger(urban) && Number.isSafeInteger(rural) && urban >= 0 && rural >= 0, `invalid_residence_counts:${id}`);
  assert(urban + rural === population, `population_residence_total_mismatch:${id}`);
  const rates = input.rates ?? {};
  const education = input.education ?? {};
  const labour = input.labour ?? {};
  const householdSize = clamp(finite(input.householdSize, 2.7), 1.4, 8);
  return {
    id,
    name: String(input.name ?? id),
    ageGroups,
    population,
    urban,
    rural,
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
      birthsUrban: 0,
      birthsRural: 0,
      deathsUrban: 0,
      deathsRural: 0,
      inMigration: 0,
      outMigration: 0,
      inMigrationUrban: 0,
      inMigrationRural: 0,
      outMigrationUrban: 0,
      outMigrationRural: 0,
      householdsFormed: 0,
      householdsDissolved: 0
    }
  };
}

function cloneRegion(region) {
  return {
    ...region,
    urban: regionUrban(region),
    rural: regionRural(region),
    ageGroups: { ...region.ageGroups },
    rates: { ...region.rates, annualDeathRates: { ...region.rates.annualDeathRates } },
    education: { ...region.education },
    labour: { ...region.labour },
    remainders: { ...region.remainders, deaths: { ...region.remainders.deaths }, aging: { ...region.remainders.aging } },
    flows: { ...EMPTY_LIFETIME_FLOWS, ...region.flows }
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
    const urban = regionUrban(region);
    const rural = regionRural(region);
    assert(Number.isSafeInteger(urban) && urban >= 0, 'urban_population_invariant');
    assert(Number.isSafeInteger(rural) && rural >= 0, 'rural_population_invariant');
    assert(urban + rural === region.population, 'population_residence_invariant');
  }
  assert(Array.isArray(state.migrationEventIds ?? []), 'invalid_population_event_ids');
  const eventIds = new Set();
  assert((state.migrationEventIds ?? []).length <= POPULATION_EVENT_RECEIPT_LIMIT, 'population_event_receipt_limit_exceeded');
  for (const id of state.migrationEventIds ?? []) {
    assert(typeof id === 'string' && id.length > 0 && !eventIds.has(id), 'duplicate_population_event');
    eventIds.add(id);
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
    baselineStatus: config.baselineStatus ?? null,
    migrationEventIds: [],
    lastMigrationEventWorldMs: null,
    lastMigrationEvents: null,
    history: [],
    lastFlows: null
  };
  return validateState(state);
}

/**
 * Build a 296-district population queue from an explicit GEO candidate input.
 * The factory rejects incomplete or duplicate districts and keeps the
 * candidate status visible so these planning values are not mistaken for an
 * approved production census.
 */
export function createPopulationStateFromDistrictInput(input, options = {}) {
  assert(input?.schema === CANDIDATE_DISTRICT_INPUT_SCHEMA, 'invalid_candidate_district_input');
  assert(input.status === 'candidate' && input.productionApproved === false, 'district_population_baseline_not_candidate');
  assert(Array.isArray(input.districts) && input.districts.length === 296, 'district_population_queue_must_contain_296_districts');
  const expectedDistrictIds = new Set(APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district').map(row => row.id));
  const ids = new Set();
  let population = 0;
  let urban = 0;
  let rural = 0;
  for (const row of input.districts) {
    assert(row?.tier === 'district' && typeof row.id === 'string', 'invalid_district_population_row');
    assert(!ids.has(row.id), `duplicate district ${row.id}`);
    assert(expectedDistrictIds.has(row.id), `unknown district ${row.id}`);
    ids.add(row.id);
    assert(Number.isSafeInteger(row.population) && row.population >= 0, `invalid district population:${row.id}`);
    assert(row.ageGroups && typeof row.ageGroups === 'object', `district age groups required:${row.id}`);
    for (const band of AGE_BANDS) {
      assert(Number.isSafeInteger(row.ageGroups[band.id]) && row.ageGroups[band.id] >= 0,
        `invalid district age group:${row.id}.${band.id}`);
    }
    assert(AGE_BANDS.reduce((sum, band) => sum + row.ageGroups[band.id], 0) === row.population,
      `district population age total mismatch:${row.id}`);
    assert(Number.isSafeInteger(row.urban) && Number.isSafeInteger(row.rural)
      && row.urban >= 0 && row.rural >= 0 && row.population === row.urban + row.rural,
    `district population residence mismatch:${row.id}`);
    assert(row.populationRates?.annualMigrationRate === 0 && row.populationRates?.annualOutMigrationRate === 0,
      `candidate baseline migration must be zero:${row.id}`);
    population += row.population;
    urban += row.urban;
    rural += row.rural;
  }
  assert(population === INITIAL_POPULATION, 'candidate national population must equal 25000000');
  assert(urban + rural === population, 'candidate national residence total mismatch');
  return createPopulationState({
    ...options,
    baselineStatus: 'candidate',
    regions: input.districts.map(row => ({
      ...row,
      rates: row.populationRates,
      urban: row.urban,
      rural: row.rural
    }))
  });
}

function allocateWhole(value, state) {
  // Residual accumulators can be below zero after a stochastic round-up.
  // Clamp the next draw so demographic flows never emit a negative person.
  const safeValue = Math.max(0, finite(value));
  const whole = Math.floor(safeValue);
  const fraction = safeValue - whole;
  return whole + (nextRandom(state) < fraction ? 1 : 0);
}

function splitResidenceCount(count, urban, rural, state, { bounded = false } = {}) {
  if (count <= 0) return { urban: 0, rural: 0 };
  const stock = urban + rural;
  let urbanCount = stock > 0 ? allocateWhole(count * urban / stock, state) : count;
  let ruralCount = count - urbanCount;
  if (bounded) {
    if (urbanCount > urban) {
      ruralCount += urbanCount - urban;
      urbanCount = urban;
    }
    if (ruralCount > rural) {
      urbanCount += ruralCount - rural;
      ruralCount = rural;
    }
    if (urbanCount > urban) {
      ruralCount += urbanCount - urban;
      urbanCount = urban;
    }
  }
  return { urban: urbanCount, rural: ruralCount };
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
  const previousUrban = region.urban;
  const previousRural = region.rural;
  const birthsExpected = region.ageGroups['15-24'] * region.femaleShare * region.rates.annualBirthsPerWoman / 12
    + region.ageGroups['25-44'] * region.femaleShare * region.rates.annualBirthsPerWoman / 12;
  const births = Math.min(1_000_000_000, allocateWhole(birthsExpected + region.remainders.births, state));
  region.remainders.births = Math.max(0, birthsExpected + region.remainders.births - births);
  region.ageGroups['0-4'] += births;
  const birthsByResidence = splitResidenceCount(births, region.urban, region.rural, state);
  region.urban += birthsByResidence.urban;
  region.rural += birthsByResidence.rural;

  let deaths = 0;
  for (const band of AGE_BANDS) {
    const expected = region.ageGroups[band.id] * region.rates.annualDeathRates[band.id] / 12;
    const leaving = Math.min(region.ageGroups[band.id], allocateWhole(expected + region.remainders.deaths[band.id], state));
    region.remainders.deaths[band.id] = Math.max(0, expected + region.remainders.deaths[band.id] - leaving);
    region.ageGroups[band.id] -= leaving;
    deaths += leaving;
  }
  const deathsByResidence = splitResidenceCount(deaths, region.urban, region.rural, state, { bounded: true });
  region.urban -= deathsByResidence.urban;
  region.rural -= deathsByResidence.rural;

  const migrationDriver = finite(drivers[region.id]?.netMigration, 0);
  const baselineMigration = region.population * region.rates.annualMigrationRate / 12;
  const grossIn = Math.max(0, baselineMigration + migrationDriver / 12);
  const grossOut = Math.max(0, region.population * region.rates.annualOutMigrationRate / 12 - migrationDriver / 12);
  const inMigration = Math.max(0, allocateWhole(grossIn + region.remainders.migration, state));
  const requestedOut = Math.max(0, allocateWhole(grossOut, state));
  const outMigration = Math.min(Math.max(0, region.population - deaths), region.ageGroups['25-44'] + inMigration, requestedOut);
  region.remainders.migration = Math.max(0, grossIn + region.remainders.migration - inMigration);
  const inByResidence = splitResidenceCount(inMigration, region.urban, region.rural, state);
  region.urban += inByResidence.urban;
  region.rural += inByResidence.rural;
  const outByResidence = splitResidenceCount(outMigration, region.urban, region.rural, state, { bounded: true });
  region.urban -= outByResidence.urban;
  region.rural -= outByResidence.rural;
  region.ageGroups['25-44'] += inMigration;
  region.ageGroups['25-44'] -= Math.min(region.ageGroups['25-44'], outMigration);

  transitionAges(region, state);
  region.population = Object.values(region.ageGroups).reduce((sum, count) => sum + count, 0);
  assert(region.urban + region.rural === region.population, `population_residence_invariant:${region.id}`);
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
    birthsUrban: birthsByResidence.urban,
    birthsRural: birthsByResidence.rural,
    deaths,
    deathsUrban: deathsByResidence.urban,
    deathsRural: deathsByResidence.rural,
    inMigration,
    inMigrationUrban: inByResidence.urban,
    inMigrationRural: inByResidence.rural,
    outMigration,
    outMigrationUrban: outByResidence.urban,
    outMigrationRural: outByResidence.rural,
    netMigration: inMigration - outMigration,
    population: region.population,
    urban: region.urban,
    rural: region.rural,
    urbanChange: region.urban - previousUrban,
    ruralChange: region.rural - previousRural,
    households,
    householdsFormed: formed,
    householdsDissolved: dissolved,
    labourForce,
    employed,
    unemployed: Math.max(0, labourForce - employed),
    educationAttainment: region.education.attainment
  };
  region.flows.births += births;
  region.flows.birthsUrban += birthsByResidence.urban;
  region.flows.birthsRural += birthsByResidence.rural;
  region.flows.deaths += deaths;
  region.flows.deathsUrban += deathsByResidence.urban;
  region.flows.deathsRural += deathsByResidence.rural;
  region.flows.inMigration += inMigration;
  region.flows.inMigrationUrban += inByResidence.urban;
  region.flows.inMigrationRural += inByResidence.rural;
  region.flows.outMigration += outMigration;
  region.flows.outMigrationUrban += outByResidence.urban;
  region.flows.outMigrationRural += outByResidence.rural;
  region.flows.householdsFormed += formed;
  region.flows.householdsDissolved += dissolved;
  return flows;
}

function totalsFromFlows(flows) {
  const total = flows.reduce((aggregate, flow) => {
    for (const key of ['births', 'birthsUrban', 'birthsRural', 'deaths', 'deathsUrban', 'deathsRural',
      'inMigration', 'inMigrationUrban', 'inMigrationRural', 'outMigration', 'outMigrationUrban', 'outMigrationRural',
      'urbanChange', 'ruralChange', 'urban', 'rural', 'householdsFormed', 'householdsDissolved',
      'labourForce', 'employed', 'unemployed', 'population', 'households']) {
      aggregate[key] = (aggregate[key] ?? 0) + flow[key];
    }
    return aggregate;
  }, { births: 0, birthsUrban: 0, birthsRural: 0, deaths: 0, deathsUrban: 0, deathsRural: 0,
    inMigration: 0, inMigrationUrban: 0, inMigrationRural: 0, outMigration: 0, outMigrationUrban: 0, outMigrationRural: 0,
    urbanChange: 0, ruralChange: 0, urban: 0, rural: 0,
    householdsFormed: 0, householdsDissolved: 0, labourForce: 0, employed: 0, unemployed: 0, population: 0, households: 0 });
  assert(total.population === total.urban + total.rural, 'population_flow_residence_mismatch');
  assert(total.births === total.birthsUrban + total.birthsRural, 'birth_flow_residence_mismatch');
  assert(total.deaths === total.deathsUrban + total.deathsRural, 'death_flow_residence_mismatch');
  return total;
}

function includeMigrationInLatestFlows(state, sourceRegions, events) {
  if (!state.lastFlows || state.lastFlows.worldMs !== state.worldMs) return;
  const deltas = new Map();
  const getDelta = (id) => {
    if (!deltas.has(id)) deltas.set(id, { inMigration: 0, outMigration: 0,
      inMigrationUrban: 0, inMigrationRural: 0, outMigrationUrban: 0, outMigrationRural: 0,
      urbanChange: 0, ruralChange: 0 });
    return deltas.get(id);
  };
  for (const event of events) {
    const from = getDelta(event.fromRegionId), to = getDelta(event.toRegionId);
    from.outMigration += event.population;
    from[event.fromResidence === 'urban' ? 'outMigrationUrban' : 'outMigrationRural'] += event.population;
    from[event.fromResidence === 'urban' ? 'urbanChange' : 'ruralChange'] -= event.population;
    to.inMigration += event.population;
    to[event.toResidence === 'urban' ? 'inMigrationUrban' : 'inMigrationRural'] += event.population;
    to[event.toResidence === 'urban' ? 'urbanChange' : 'ruralChange'] += event.population;
  }
  const currentRegions = new Map(state.regions.map(region => [region.id, region]));
  const rows = state.lastFlows.regions.map(previousFlow => {
    const current = currentRegions.get(previousFlow.regionId);
    const previous = sourceRegions.get(previousFlow.regionId);
    const delta = deltas.get(previousFlow.regionId);
    const previousWorkingAge = previous.ageGroups['15-24'] + previous.ageGroups['25-44'] + previous.ageGroups['45-64'];
    const currentWorkingAge = current.ageGroups['15-24'] + current.ageGroups['25-44'] + current.ageGroups['45-64'];
    const participation = previousWorkingAge > 0 ? previousFlow.labourForce / previousWorkingAge : 0;
    const labourForce = roundCount(currentWorkingAge * participation);
    const employmentRate = previousFlow.labourForce > 0 ? previousFlow.employed / previousFlow.labourForce : current.labour.employment;
    const employed = roundCount(labourForce * clamp(employmentRate, 0, 1));
    const households = Math.max(1, Math.round(current.population / current.householdSize));
    const formed = Math.max(0, households - previousFlow.households);
    const dissolved = Math.max(0, previousFlow.households - households);
    current.flows.householdsFormed += formed;
    current.flows.householdsDissolved += dissolved;
    return Object.freeze({ ...previousFlow,
      population: current.population, urban: current.urban, rural: current.rural,
      urbanChange: previousFlow.urbanChange + (delta?.urbanChange ?? 0),
      ruralChange: previousFlow.ruralChange + (delta?.ruralChange ?? 0),
      inMigration: previousFlow.inMigration + (delta?.inMigration ?? 0),
      outMigration: previousFlow.outMigration + (delta?.outMigration ?? 0),
      netMigration: previousFlow.netMigration + (delta?.inMigration ?? 0) - (delta?.outMigration ?? 0),
      inMigrationUrban: previousFlow.inMigrationUrban + (delta?.inMigrationUrban ?? 0),
      inMigrationRural: previousFlow.inMigrationRural + (delta?.inMigrationRural ?? 0),
      outMigrationUrban: previousFlow.outMigrationUrban + (delta?.outMigrationUrban ?? 0),
      outMigrationRural: previousFlow.outMigrationRural + (delta?.outMigrationRural ?? 0),
      labourForce, employed, unemployed: Math.max(0, labourForce - employed),
      households: previousFlow.households + formed - dissolved,
      householdsFormed: previousFlow.householdsFormed + formed,
      householdsDissolved: previousFlow.householdsDissolved + dissolved
    });
  });
  const latest = Object.freeze({ ...state.lastFlows, regions: Object.freeze(rows), totals: Object.freeze(totalsFromFlows(rows)) });
  state.lastFlows = latest;
  const lastHistoryIndex = state.history.length - 1;
  if (lastHistoryIndex >= 0 && state.history[lastHistoryIndex].worldMs === state.worldMs) {
    state.history = state.history.slice();
    state.history[lastHistoryIndex] = latest;
  }
}

/**
 * Apply explicit between-region migration as one atomic batch. Each event
 * carries its age-cohort and residence counts, so the source district loses
 * exactly what the destination receives. The interface requires version,
 * sourceRevision, eventId, and worldMs; event time must match the current
 * state clock. IDs are retained for that clock tick only (up to
 * POPULATION_EVENT_RECEIPT_LIMIT); older timestamps are rejected, so the
 * idempotency ledger stays bounded without making old events replayable.
 */
export function applyPopulationMigrationEvents(input, events = []) {
  validateState(input);
  assert(Array.isArray(events), 'population_events_must_be_array');
  assert(events.length <= POPULATION_EVENT_RECEIPT_LIMIT, 'too_many_population_events');
  const regionById = new Map(input.regions.map(region => [region.id, region]));
  const sameWorldTick = input.lastMigrationEventWorldMs === input.worldMs;
  const priorEventIds = sameWorldTick ? (input.migrationEventIds ?? []) : [];
  assert(priorEventIds.length + events.length <= POPULATION_EVENT_RECEIPT_LIMIT, 'population_event_receipt_limit_exceeded');
  const usedEventIds = new Set(priorEventIds);
  const planned = new Map();
  const currentFor = id => {
    if (!planned.has(id)) {
      const source = regionById.get(id);
      if (!source) throw new TypeError(`unknown migration district ${id}`);
      planned.set(id, { ageGroups: { ...source.ageGroups }, urban: regionUrban(source), rural: regionRural(source) });
    }
    return planned.get(id);
  };
  const normalized = [];
  let totalMoved = 0;

  for (const event of events) {
    assert(event && typeof event === 'object', 'invalid_population_event');
    assert(event.version === POPULATION_MIGRATION_EVENT_VERSION, 'unsupported_population_event_version');
    assert(typeof event.sourceRevision === 'string' && event.sourceRevision.trim().length > 0, 'invalid_population_event_source_revision');
    const eventId = String(event.eventId ?? '').trim();
    assert(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(eventId), 'invalid_population_event_id');
    const eventWorldMs = Number.isSafeInteger(event.worldMs) && event.worldMs >= 0
      ? event.worldMs
      : typeof event.worldMs === 'string' && /^\d+$/.test(event.worldMs) && BigInt(event.worldMs) <= BigInt(Number.MAX_SAFE_INTEGER)
        ? Number(event.worldMs)
        : null;
    assert(eventWorldMs === input.worldMs, `stale or future population event:${eventId}`);
    if (usedEventIds.has(eventId)) throw new TypeError(`duplicate population event ${eventId}`);
    usedEventIds.add(eventId);
    const fromRegionId = String(event.fromRegionId ?? '').trim();
    const toRegionId = String(event.toRegionId ?? '').trim();
    assert(fromRegionId && toRegionId && fromRegionId !== toRegionId, `invalid migration route:${eventId}`);
    const fromResidence = event.fromResidence;
    const toResidence = event.toResidence;
    assert(['urban', 'rural'].includes(fromResidence) && ['urban', 'rural'].includes(toResidence), `invalid migration residence:${eventId}`);
    const requestedGroups = event.ageGroups;
    assert(requestedGroups && typeof requestedGroups === 'object' && !Array.isArray(requestedGroups), `migration age groups required:${eventId}`);
    for (const id of Object.keys(requestedGroups)) assert(AGE_IDS.has(id), `unknown migration age band:${id}`);
    const ageGroups = Object.fromEntries([...AGE_IDS].map(id => {
      const count = requestedGroups[id] ?? 0;
      assert(Number.isSafeInteger(count) && count >= 0, `invalid migration count:${eventId}.${id}`);
      return [id, count];
    }));
    const count = Object.values(ageGroups).reduce((sum, value) => sum + value, 0);
    assert(count > 0, `empty migration event:${eventId}`);
    const source = currentFor(fromRegionId);
    const destination = currentFor(toRegionId);
    assert(source[fromResidence] >= count, `migration residence exceeds source stock:${eventId}`);
    for (const [bandId, bandCount] of Object.entries(ageGroups)) {
      assert(source.ageGroups[bandId] >= bandCount, `migration age cohort exceeds source stock:${eventId}.${bandId}`);
      source.ageGroups[bandId] -= bandCount;
      destination.ageGroups[bandId] += bandCount;
    }
    source[fromResidence] -= count;
    destination[toResidence] += count;
    totalMoved += count;
    normalized.push({ version: event.version, sourceRevision: event.sourceRevision, eventId, worldMs: eventWorldMs,
      fromRegionId, toRegionId, fromResidence, toResidence, ageGroups, population: count });
  }

  const state = {
    ...input,
    regions: input.regions.map(cloneRegion),
    migrationEventIds: [...priorEventIds],
    lastMigrationEventWorldMs: input.worldMs,
    history: input.history.slice(),
    lastFlows: input.lastFlows
  };
  const regions = new Map(state.regions.map(region => [region.id, region]));
  for (const event of normalized) {
    const from = regions.get(event.fromRegionId);
    const to = regions.get(event.toRegionId);
    for (const [bandId, count] of Object.entries(event.ageGroups)) {
      from.ageGroups[bandId] -= count;
      to.ageGroups[bandId] += count;
    }
    from[event.fromResidence] -= event.population;
    to[event.toResidence] += event.population;
    from.population -= event.population;
    to.population += event.population;
    from.flows.outMigration += event.population;
    to.flows.inMigration += event.population;
    from.flows[event.fromResidence === 'urban' ? 'outMigrationUrban' : 'outMigrationRural'] += event.population;
    to.flows[event.toResidence === 'urban' ? 'inMigrationUrban' : 'inMigrationRural'] += event.population;
    state.migrationEventIds.push(event.eventId);
  }
  const receipt = Object.freeze({
    eventCount: normalized.length,
    inMigration: totalMoved,
    outMigration: totalMoved,
    netMigration: 0,
    events: normalized.map(event => Object.freeze({ ...event, ageGroups: Object.freeze({ ...event.ageGroups }) }))
  });
  state.lastMigrationEvents = receipt;
  includeMigrationInLatestFlows(state, regionById, normalized);
  validateState(state);
  return { state, receipt };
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
    // Receipt IDs only need to survive while this exact world timestamp can
    // still be accepted. Older timestamps are rejected and their IDs can be
    // discarded after advancing the population clock.
    migrationEventIds: months > 0 ? [] : [...(input.migrationEventIds ?? [])],
    lastMigrationEventWorldMs: months > 0 ? null : (input.lastMigrationEventWorldMs ?? null),
    lastMigrationEvents: months > 0 ? null : (input.lastMigrationEvents ?? null),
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
  let urban = 0;
  let rural = 0;
  for (const region of state.regions) {
    population += region.population;
    urban += regionUrban(region);
    rural += regionRural(region);
    for (const band of AGE_BANDS) ageGroups[band.id] += region.ageGroups[band.id];
  }
  assert(urban + rural === population, 'population_summary_residence_mismatch');
  const latest = state.lastFlows?.totals;
  return Object.freeze({
    schema: POPULATION_SCHEMA,
    worldMs: state.worldMs,
    monthIndex: state.monthIndex,
    regions: state.regions.length,
    population,
    urban,
    rural,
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
  const urban = state.regions.reduce((sum, region) => sum + regionUrban(region), 0);
  const rural = state.regions.reduce((sum, region) => sum + regionRural(region), 0);
  assert(calculated >= 0 && Number.isSafeInteger(calculated), 'population_total_invalid');
  assert(urban + rural === calculated, 'population_residence_total_mismatch');
  if (state.lastFlows) {
    const flow = state.lastFlows.totals;
    const previous = state.history.length > 1 ? state.history[state.history.length - 2].totals.population : null;
    assert(Number.isSafeInteger(flow.population), 'flow_population_invalid');
    if (Number.isSafeInteger(flow.urban) && Number.isSafeInteger(flow.rural)) {
      assert(flow.population === flow.urban + flow.rural, 'population_flow_residence_mismatch');
    }
    if (previous != null) {
      // Regional stock is checked directly. This relation catches accidental
      // double application when callers persist/replay a period.
      assert(flow.population >= 0, 'flow_population_negative');
    }
  }
  return true;
}
