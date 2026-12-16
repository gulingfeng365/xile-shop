/**
 * Deterministic aggregate environment, energy and resource simulation.
 *
 * The module is independent from the national orchestrator. It consumes
 * verified monthly drivers such as population, output, infrastructure and
 * policy investment. No random source or per-person loop is used.
 */

export const ENVIRONMENT_SCHEMA = 'xile-environment/1';
export const ENVIRONMENT_VERSION = 1;
export const MONTHS_PER_YEAR = 12;

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = value => Math.max(0, finite(value));
const integer = (value, fallback = 0) => Number.isSafeInteger(value) ? value : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = (value, places = 6) => {
  const multiplier = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * multiplier) / multiplier;
};
const clone = value => structuredClone(value);
const sum = values => values.reduce((total, value) => total + finite(value), 0);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

const DEFAULT_ENERGY = Object.freeze({
  renewableCapacity: 120,
  fossilCapacity: 180,
  nuclearCapacity: 0,
  storageCapacity: 40,
  energyIntensity: 0.0012,
  renewableEfficiency: 0.86,
  fossilEfficiency: 0.78,
  nuclearEfficiency: 0.92,
  fossilEmissionRate: 0.42,
  renewableEmissionRate: 0.015,
  nuclearEmissionRate: 0.008
});

const DEFAULT_RESOURCES = Object.freeze({
  waterStock: 1_000_000,
  waterRenewal: 12_000,
  fuelStock: 500_000,
  fuelRenewal: 0,
  mineralStock: 2_000_000,
  mineralRenewal: 2_000,
  landStock: 100_000,
  protectedLand: 20_000
});

const DEFAULT_ENVIRONMENT = Object.freeze({
  airQualityIndex: 92,
  waterQualityIndex: 90,
  carbonPpm: 420,
  temperatureAnomaly: 1.1,
  biodiversity: 0.72,
  wasteStock: 20_000,
  emissions: 0,
  pollutionLoad: 0,
  climateRisk: 0.18
});

const DEFAULT_POLICY = Object.freeze({
  renewableInvestment: 0,
  gridInvestment: 0,
  conservationInvestment: 0,
  carbonPrice: 0,
  waterEfficiency: 0,
  recyclingRate: 0.18,
  protectedLandTarget: 0.2
});

const DISASTER_TYPES = Object.freeze(['drought', 'flood', 'heatwave', 'storm', 'industrial-accident']);

function requirePeriod(periodKey) {
  if (typeof periodKey !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey)) throw new TypeError('periodKey must be YYYY-MM');
  return periodKey;
}

function requireWorldMs(worldMs) {
  if (!Number.isSafeInteger(worldMs) || worldMs < 0) throw new TypeError('worldMs must be a non-negative safe integer');
  return worldMs;
}

function normaliseEnergy(input = {}) {
  const source = { ...DEFAULT_ENERGY, ...(input || {}) };
  const energy = {};
  for (const key of Object.keys(DEFAULT_ENERGY)) energy[key] = nonNegative(source[key]);
  energy.renewableEfficiency = clamp(energy.renewableEfficiency, 0.01, 1);
  energy.fossilEfficiency = clamp(energy.fossilEfficiency, 0.01, 1);
  energy.nuclearEfficiency = clamp(energy.nuclearEfficiency, 0.01, 1);
  energy.fossilEmissionRate = nonNegative(energy.fossilEmissionRate);
  energy.renewableEmissionRate = nonNegative(energy.renewableEmissionRate);
  energy.nuclearEmissionRate = nonNegative(energy.nuclearEmissionRate);
  return energy;
}

function normaliseResources(input = {}) {
  const resources = { ...DEFAULT_RESOURCES, ...(input || {}) };
  for (const key of Object.keys(DEFAULT_RESOURCES)) resources[key] = nonNegative(resources[key]);
  resources.protectedLand = Math.min(resources.landStock, resources.protectedLand);
  return resources;
}

function normaliseEnvironment(input = {}) {
  const environment = { ...DEFAULT_ENVIRONMENT, ...(input || {}) };
  environment.airQualityIndex = clamp(environment.airQualityIndex, 0, 200);
  environment.waterQualityIndex = clamp(environment.waterQualityIndex, 0, 100);
  environment.carbonPpm = clamp(environment.carbonPpm, 250, 2_000);
  environment.temperatureAnomaly = clamp(environment.temperatureAnomaly, -5, 10);
  environment.biodiversity = clamp(environment.biodiversity, 0, 1);
  environment.wasteStock = nonNegative(environment.wasteStock);
  environment.emissions = nonNegative(environment.emissions);
  environment.pollutionLoad = nonNegative(environment.pollutionLoad);
  environment.climateRisk = clamp(environment.climateRisk, 0, 1);
  return environment;
}

function normalisePolicy(input = {}) {
  const policy = { ...DEFAULT_POLICY, ...(input || {}) };
  for (const key of Object.keys(DEFAULT_POLICY)) policy[key] = nonNegative(policy[key]);
  policy.recyclingRate = clamp(policy.recyclingRate, 0, 1);
  policy.protectedLandTarget = clamp(policy.protectedLandTarget, 0, 1);
  return policy;
}

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
}

function digest(value) {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(canonical(value))) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function energyMix(energy, demand, policy, shock = {}) {
  const renewableBoost = nonNegative(policy.renewableInvestment) * 0.015;
  const gridBoost = nonNegative(policy.gridInvestment) * 0.01;
  const renewableCapacity = energy.renewableCapacity + renewableBoost + gridBoost * 0.2;
  const fossilCapacity = Math.max(0, energy.fossilCapacity - nonNegative(shock.fossilOutage));
  const nuclearCapacity = energy.nuclearCapacity;
  const available = renewableCapacity * energy.renewableEfficiency + fossilCapacity * energy.fossilEfficiency + nuclearCapacity * energy.nuclearEfficiency;
  const supplied = Math.min(Math.max(0, demand), available);
  let renewable = Math.min(supplied, renewableCapacity * energy.renewableEfficiency);
  let remaining = supplied - renewable;
  const nuclear = Math.min(remaining, nuclearCapacity * energy.nuclearEfficiency);
  remaining -= nuclear;
  const fossil = Math.min(remaining, fossilCapacity * energy.fossilEfficiency);
  const unmet = Math.max(0, demand - supplied);
  const emissions = renewable * energy.renewableEmissionRate + nuclear * energy.nuclearEmissionRate + fossil * energy.fossilEmissionRate;
  return { renewable, nuclear, fossil, supplied, unmet, emissions, renewableCapacity, fossilCapacity, nuclearCapacity };
}

function disasterSeed(periodKey, type) {
  return Number.parseInt(digest({ periodKey, type }).slice(0, 6), 16) / 0xffffff;
}

function selectDisasters(periodKey, environment, drivers = {}) {
  const explicit = Array.isArray(drivers.disasters) ? drivers.disasters : [];
  const selected = [];
  for (const item of explicit) {
    if (!item || !DISASTER_TYPES.includes(item.type)) continue;
    selected.push({ type: item.type, severity: clamp(item.severity, 0, 1), source: 'policy-input' });
  }
  const hazard = clamp(environment.climateRisk, 0, 1);
  if (!selected.length && hazard > 0.35) {
    const types = DISASTER_TYPES.slice(0, 4);
    const type = types[Math.floor(disasterSeed(periodKey, 'climate') * types.length) % types.length];
    const roll = disasterSeed(periodKey, type);
    if (roll < hazard * 0.22) selected.push({ type, severity: clamp(hazard * (0.6 + roll), 0.1, 1), source: 'modelled-risk' });
  }
  return selected.slice(0, 4);
}

function validateState(state) {
  if (!state || state.schema !== ENVIRONMENT_SCHEMA || state.version !== ENVIRONMENT_VERSION) throw new TypeError('invalid environment state');
  requirePeriod(state.lastPeriodKey);
  requireWorldMs(state.lastWorldMs);
  if (!state.energy || !state.resources || !state.environment || !state.policy) throw new TypeError('environment state is incomplete');
  if (!Array.isArray(state.history) || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('environment history is invalid');
  const check = (value, name) => { if (!Number.isFinite(value) || value < 0) throw new TypeError(`${name} must be non-negative`); };
  check(state.energy.production, 'energy production');
  check(state.energy.consumption, 'energy consumption');
  check(state.energy.emissions, 'energy emissions');
  check(state.resources.waterStock, 'water stock');
  check(state.resources.fuelStock, 'fuel stock');
  check(state.resources.mineralStock, 'mineral stock');
  if (state.environment.airQualityIndex < 0 || state.environment.waterQualityIndex < 0 || state.environment.biodiversity < 0) throw new TypeError('environment quality out of range');
  return true;
}

export function createEnvironmentState(options = {}) {
  const worldMs = requireWorldMs(integer(options.worldMs, 0));
  const lastPeriodKey = requirePeriod(options.startPeriod ?? '2026-01');
  const energy = normaliseEnergy(options.energy);
  const resources = normaliseResources(options.resources);
  const environment = normaliseEnvironment(options.environment);
  const policy = normalisePolicy(options.policy);
  const state = {
    schema: ENVIRONMENT_SCHEMA,
    version: ENVIRONMENT_VERSION,
    country: typeof options.country === 'string' && options.country ? options.country : 'xile',
    lastWorldMs: worldMs,
    lastPeriodKey,
    revision: 1,
    energy: {
      ...energy,
      production: 0,
      consumption: 0,
      supplied: 0,
      unmetDemand: 0,
      renewableProduction: 0,
      fossilProduction: 0,
      nuclearProduction: 0,
      emissions: 0,
      renewableShare: 0,
      priceIndex: 100,
      gridReliability: 0.98
    },
    resources,
    environment,
    policy,
    disasters: { active: [], lastPeriod: null, totalDamage: 0 },
    history: [],
    receipts: {},
    latest: null
  };
  state.latest = summaryEnvironment(state);
  validateState(state);
  return state;
}

export function advanceEnvironmentPeriod(previous, input = {}) {
  validateState(previous);
  const periodKey = requirePeriod(input.periodKey);
  const worldMs = requireWorldMs(input.worldMs);
  if (worldMs < previous.lastWorldMs) throw new RangeError('world time must be monotone');
  const inputHash = digest({ periodKey, worldMs, drivers: input.drivers ?? {} });
  const prior = previous.receipts[periodKey];
  if (prior) {
    if (prior.inputHash !== inputHash) throw new Error('environment period input conflict');
    return { state: clone(previous), receipt: { ...prior, replayed: true }, replayed: true };
  }
  const drivers = input.drivers && typeof input.drivers === 'object' ? input.drivers : {};
  const state = clone(previous);
  const population = Math.max(0, finite(drivers.population, 0));
  const economicOutput = Math.max(0, finite(drivers.economicOutput, 0));
  const industrialOutput = Math.max(0, finite(drivers.industrialOutput, economicOutput * 0.32));
  const householdEnergy = population * state.energy.energyIntensity;
  const industrialEnergy = industrialOutput * Math.max(0, finite(drivers.industrialEnergyIntensity, state.energy.energyIntensity * 0.7));
  const transportEnergy = Math.max(0, finite(drivers.transportEnergy, population * 0.00025));
  const demand = householdEnergy + industrialEnergy + transportEnergy + Math.max(0, finite(drivers.energyDemand, 0));
  const policy = normalisePolicy({ ...state.policy, ...(drivers.policy ?? {}) });
  const mix = energyMix(state.energy, demand, policy, drivers);
  const requestedClimateRisk = drivers.climateRisk ?? drivers.environment?.climateRisk;
  const riskEnvironment = requestedClimateRisk === undefined
    ? state.environment
    : { ...state.environment, climateRisk: clamp(requestedClimateRisk, 0, 1) };
  const disasters = selectDisasters(periodKey, riskEnvironment, drivers);
  const disasterSeverity = sum(disasters.map(item => item.severity));
  const waterDemand = population * 0.055 + industrialOutput * 0.0006 + Math.max(0, finite(drivers.waterDemand, 0));
  const waterWithdrawal = Math.min(state.resources.waterStock + state.resources.waterRenewal, waterDemand * (1 - policy.waterEfficiency * 0.35));
  const fuelUse = mix.fossil * 0.72;
  const mineralUse = industrialOutput * Math.max(0, finite(drivers.mineralIntensity, 0.004));
  const recycling = clamp(policy.recyclingRate + finite(drivers.recyclingBonus, 0), 0, 0.95);
  const wasteGeneration = industrialOutput * 0.003 + population * 0.0004;
  const wasteNet = wasteGeneration * (1 - recycling);
  const conservation = policy.conservationInvestment * 0.000003;
  const renewableWater = state.resources.waterRenewal * (1 - disasterSeverity * 0.35);
  const nextResources = {
    ...state.resources,
    waterStock: Math.max(0, state.resources.waterStock + renewableWater - waterWithdrawal),
    fuelStock: Math.max(0, state.resources.fuelStock - fuelUse + state.resources.fuelRenewal),
    mineralStock: Math.max(0, state.resources.mineralStock - mineralUse + state.resources.mineralRenewal),
    protectedLand: Math.min(state.resources.landStock, Math.max(state.resources.protectedLand, state.resources.landStock * policy.protectedLandTarget)),
    lastWaterDemand: waterDemand,
    lastWaterWithdrawal: waterWithdrawal,
    lastFuelUse: fuelUse,
    lastMineralUse: mineralUse,
    lastWasteNet: wasteNet
  };
  const pollution = mix.emissions * 0.018 + wasteNet * 0.002 + industrialOutput * 0.00001;
  const airQuality = clamp(state.environment.airQualityIndex - pollution * 0.12 + policy.conservationInvestment * 0.00001 - disasterSeverity * 4, 0, 200);
  const waterQuality = clamp(state.environment.waterQualityIndex - waterWithdrawal / Math.max(1, state.resources.waterStock) * 5 - wasteNet * 0.00004 + conservation * 0.05 - disasterSeverity * 3, 0, 100);
  const biodiversity = clamp(state.environment.biodiversity - pollution * 0.00015 - disasterSeverity * 0.015 + conservation * 0.03, 0, 1);
  const carbonPpm = clamp(state.environment.carbonPpm + mix.emissions * 0.0008 - policy.carbonPrice * 0.00002, 250, 2_000);
  const temperatureAnomaly = clamp(state.environment.temperatureAnomaly + (carbonPpm - 420) * 0.0000008 - policy.conservationInvestment * 0.00000001, -5, 10);
  const climateRisk = clamp(0.04 + Math.max(0, temperatureAnomaly - 0.8) * 0.08 + (1 - biodiversity) * 0.22 + disasterSeverity * 0.06, 0, 1);
  const nextEnvironment = {
    ...state.environment,
    airQualityIndex: airQuality,
    waterQualityIndex: waterQuality,
    carbonPpm,
    temperatureAnomaly,
    biodiversity,
    wasteStock: Math.max(0, state.environment.wasteStock + wasteNet - policy.conservationInvestment * 0.00002),
    emissions: mix.emissions,
    pollutionLoad: clamp(state.environment.pollutionLoad * 0.94 + pollution, 0, 1_000_000),
    climateRisk
  };
  const energyPrice = clamp(100 + mix.unmet * 0.12 + fuelUse / Math.max(1, state.resources.fuelStock) * 20 - policy.renewableInvestment * 0.00001, 20, 10_000);
  const gridReliability = clamp(0.98 - mix.unmet / Math.max(1, demand) * 0.4 - disasterSeverity * 0.04 + policy.gridInvestment * 0.00001, 0, 1);
  state.energy = {
    ...state.energy,
    ...mix,
    production: mix.supplied,
    consumption: demand,
    supplied: mix.supplied,
    unmetDemand: mix.unmet,
    renewableProduction: mix.renewable,
    fossilProduction: mix.fossil,
    nuclearProduction: mix.nuclear,
    emissions: mix.emissions,
    renewableShare: mix.supplied ? mix.renewable / mix.supplied : 0,
    priceIndex: energyPrice,
    gridReliability,
    renewableCapacity: mix.renewableCapacity,
    fossilCapacity: mix.fossilCapacity,
    nuclearCapacity: mix.nuclearCapacity
  };
  state.resources = nextResources;
  state.environment = nextEnvironment;
  state.policy = policy;
  state.disasters = {
    active: disasters,
    lastPeriod: periodKey,
    totalDamage: state.disasters.totalDamage + disasterSeverity * (population * 0.01 + industrialOutput * 0.001)
  };
  state.lastWorldMs = worldMs;
  state.lastPeriodKey = periodKey;
  state.revision += 1;
  state.latest = summaryEnvironment(state);
  const receipt = Object.freeze({ periodKey, worldMs, revision: state.revision, inputHash, outputHash: digest(state.latest), replayed: false, disasters: clone(disasters) });
  state.receipts[periodKey] = receipt;
  state.history.push({ periodKey, worldMs, state: clone(state.latest), stateHash: receipt.outputHash });
  state.history = state.history.slice(-240);
  validateState(state);
  return { state, receipt, replayed: false };
}

export function summaryEnvironment(state) {
  validateStateShallow(state);
  return {
    schema: ENVIRONMENT_SCHEMA,
    version: ENVIRONMENT_VERSION,
    worldMs: state.lastWorldMs,
    periodKey: state.lastPeriodKey,
    revision: state.revision,
    energy: {
      production: round(state.energy.production),
      consumption: round(state.energy.consumption),
      unmetDemand: round(state.energy.unmetDemand),
      renewableShare: clamp(state.energy.renewableShare, 0, 1),
      emissions: round(state.energy.emissions),
      priceIndex: round(state.energy.priceIndex),
      gridReliability: clamp(state.energy.gridReliability, 0, 1)
    },
    resources: {
      waterStock: round(state.resources.waterStock),
      fuelStock: round(state.resources.fuelStock),
      mineralStock: round(state.resources.mineralStock),
      protectedLand: round(state.resources.protectedLand),
      landStock: round(state.resources.landStock),
      waterStress: clamp(state.resources.lastWaterWithdrawal / Math.max(1, state.resources.waterStock), 0, 100)
    },
    environment: {
      airQualityIndex: round(state.environment.airQualityIndex),
      waterQualityIndex: round(state.environment.waterQualityIndex),
      carbonPpm: round(state.environment.carbonPpm),
      temperatureAnomaly: round(state.environment.temperatureAnomaly, 4),
      biodiversity: clamp(state.environment.biodiversity, 0, 1),
      wasteStock: round(state.environment.wasteStock),
      pollutionLoad: round(state.environment.pollutionLoad),
      climateRisk: clamp(state.environment.climateRisk, 0, 1)
    },
    disasters: {
      active: clone(state.disasters.active),
      totalDamage: round(state.disasters.totalDamage)
    }
  };
}

function validateStateShallow(state) {
  if (!state || state.schema !== ENVIRONMENT_SCHEMA || state.version !== ENVIRONMENT_VERSION) throw new TypeError('invalid environment state');
  if (!state.energy || !state.resources || !state.environment || !state.disasters) throw new TypeError('environment state is incomplete');
  return true;
}

export { validateState };
