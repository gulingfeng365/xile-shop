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
export const ENVIRONMENT_EVENT_RECEIPT_WINDOW = 240;
export const GEO_RESOURCE_SCHEMA = 'xile-geo-resource/1';
export const LIFE_FREIGHT_SCHEMA = 'xile-life-freight/1';

/**
 * Isolated supply inputs are candidate data. GEO category tags are counted,
 * never converted into inferred reserves. Explicit GEO quantities use m3 for
 * water, tonnes for fuel/minerals, km2 for land and energy-units/month for
 * capacity. LIFE freight uses tonnes/month, km and a relative index. Its cost
 * output is abstract logistics-cost units (tonnes * km * index / 100), not money.
 */

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = value => Math.max(0, finite(value));
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = (value, places = 6) => {
  const multiplier = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * multiplier) / multiplier;
};
const clone = value => structuredClone(value);
const sum = values => values.reduce((total, value) => total + finite(value), 0);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function requireObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(`${name} must be an object`);
  return value;
}

function requireText(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new TypeError(`${name} must be non-empty text`);
  return value;
}

function requireNumber(value, name, { min = 0, max = Number.POSITIVE_INFINITY, integer: isInteger = false } = {}) {
  if (!Number.isFinite(value) || value < min || value > max || (isInteger && !Number.isSafeInteger(value))) {
    throw new TypeError(`${name} is outside its valid range`);
  }
  return value;
}

function requireCandidateEnvelope(value, schema, name, units) {
  const input = requireObject(value, name);
  if (input.schema !== schema || input.version !== 1) throw new TypeError(`invalid ${name} schema or version`);
  requireText(input.sourceRevision, `${name}.sourceRevision`);
  requireText(input.eventId, `${name}.eventId`);
  requireNumber(input.worldMs, `${name}.worldMs`, { integer: true });
  if (input.status !== 'candidate') throw new TypeError(`${name} must remain candidate data`);
  requireObject(input.units, `${name}.units`);
  for (const [key, expected] of Object.entries(units)) {
    if (input.units[key] !== expected) throw new TypeError(`${name}.units.${key} must be ${expected}`);
  }
  return input;
}

const GEO_QUANTITY_UNITS = Object.freeze({
  waterStockM3: 'm3', waterRenewalM3PerMonth: 'm3/month',
  fuelStockTonnes: 'tonne', fuelRenewalTonnesPerMonth: 'tonne/month',
  mineralStockTonnes: 'tonne', mineralRenewalTonnesPerMonth: 'tonne/month',
  landKm2: 'km2', protectedLandKm2: 'km2',
  renewableCapacityPerMonth: 'energy-unit/month', fossilCapacityPerMonth: 'energy-unit/month',
  nuclearCapacityPerMonth: 'energy-unit/month', storageCapacityPerMonth: 'energy-unit/month'
});

export function validateGeoResourceInput(value) {
  const input = requireCandidateEnvelope(value, GEO_RESOURCE_SCHEMA, 'GEO input', {
    area: 'km2', waterStock: 'm3', fuelStock: 'tonne', mineralStock: 'tonne', energyCapacity: 'energy-unit/month'
  });
  if (!/^XL-GEO-\d+\.\d+-(?:rc\d+|\d+)$/.test(input.geoVersion ?? '')) throw new TypeError('GEO input must name a candidate XL-GEO version');
  requireObject(input.districts, 'GEO districts');
  if (Object.keys(input.districts).length === 0) throw new TypeError('GEO districts cannot be empty');
  const counts = {};
  for (const [districtId, rowValue] of Object.entries(input.districts)) {
    if (typeof districtId !== 'string' || districtId.trim() === '') throw new TypeError('GEO district id must be non-empty');
    const row = requireObject(rowValue, `GEO district ${districtId}`);
    const resource = requireText(row.resource, `GEO district ${districtId}.resource`);
    counts[resource] = (counts[resource] ?? 0) + 1;
  }
  if (input.quantities !== undefined) {
    const quantities = requireObject(input.quantities, 'GEO quantities');
    for (const key of Object.keys(quantities)) if (!own(GEO_QUANTITY_UNITS, key)) throw new TypeError(`unknown GEO quantity ${key}`);
    for (const [key, value] of Object.entries(quantities)) requireNumber(value, `GEO quantities.${key}`);
    if ((quantities.protectedLandKm2 ?? 0) > (quantities.landKm2 ?? Number.POSITIVE_INFINITY)) throw new TypeError('GEO protected land exceeds total land');
  }
  return { input, resourceCounts: counts };
}

export function validateLifeFreightInput(value) {
  const input = requireCandidateEnvelope(value, LIFE_FREIGHT_SCHEMA, 'LIFE freight input', {
    capacity: 'tonne/month', distance: 'km', cost: 'index-points/100 per tonne-km'
  });
  requireObject(input.regions, 'LIFE freight regions');
  if (Object.keys(input.regions).length === 0) throw new TypeError('LIFE freight regions cannot be empty');
  for (const [regionId, rowValue] of Object.entries(input.regions)) {
    if (typeof regionId !== 'string' || regionId.trim() === '') throw new TypeError('LIFE region id must be non-empty');
    const row = requireObject(rowValue, `LIFE region ${regionId}`);
    requireNumber(row.capacityTonnesPerMonth, `${regionId}.capacityTonnesPerMonth`);
    requireNumber(row.routeKm, `${regionId}.routeKm`);
    requireNumber(row.logisticsCostIndex, `${regionId}.logisticsCostIndex`, { min: 1, max: 1000 });
  }
  return input;
}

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

function periodOrdinal(periodKey) {
  const [year, month] = periodKey.split('-').map(Number);
  return year * 12 + month - 1;
}

function emptyResourceFlows(resources) {
  return {
    periodKey: null,
    waterOpeningStock: resources.waterStock, waterInflow: 0, waterRenewal: 0, waterImports: 0, waterWithdrawal: 0, waterClosingStock: resources.waterStock,
    fuelOpeningStock: resources.fuelStock, fuelInflow: 0, fuelRenewal: 0, fuelImports: 0, fuelUse: 0, fuelClosingStock: resources.fuelStock,
    mineralOpeningStock: resources.mineralStock, mineralInflow: 0, mineralRenewal: 0, mineralImports: 0, mineralUse: 0, mineralClosingStock: resources.mineralStock,
    waterShortage: 0, fuelShortage: 0, mineralShortage: 0
  };
}

function requireWorldMs(worldMs) {
  if (!Number.isSafeInteger(worldMs) || worldMs < 0) throw new TypeError('worldMs must be a non-negative safe integer');
  return worldMs;
}

function normaliseEnergy(input = {}) {
  requireObject(input, 'energy input');
  for (const key of Object.keys(input)) if (!own(DEFAULT_ENERGY, key)) throw new TypeError(`unknown energy field ${key}`);
  const source = { ...DEFAULT_ENERGY, ...input };
  const energy = {};
  for (const key of Object.keys(DEFAULT_ENERGY)) energy[key] = requireNumber(source[key], `energy.${key}`);
  energy.renewableEfficiency = requireNumber(energy.renewableEfficiency, 'energy.renewableEfficiency', { min: 0.01, max: 1 });
  energy.fossilEfficiency = requireNumber(energy.fossilEfficiency, 'energy.fossilEfficiency', { min: 0.01, max: 1 });
  energy.nuclearEfficiency = requireNumber(energy.nuclearEfficiency, 'energy.nuclearEfficiency', { min: 0.01, max: 1 });
  return energy;
}

function normaliseResources(input = {}) {
  requireObject(input, 'resource input');
  for (const key of Object.keys(input)) if (!own(DEFAULT_RESOURCES, key) && !['lastWaterDemand', 'lastWaterWithdrawal', 'lastWaterShortage', 'lastFuelUse', 'lastMineralUse', 'lastWasteNet', 'lastFlows', 'freight'].includes(key)) throw new TypeError(`unknown resource field ${key}`);
  const resources = { ...DEFAULT_RESOURCES, ...input };
  for (const key of Object.keys(DEFAULT_RESOURCES)) resources[key] = requireNumber(resources[key], `resources.${key}`);
  if (resources.protectedLand > resources.landStock) throw new TypeError('protected land exceeds land stock');
  return resources;
}

function normaliseEnvironment(input = {}) {
  requireObject(input, 'environment input');
  for (const key of Object.keys(input)) if (!own(DEFAULT_ENVIRONMENT, key)) throw new TypeError(`unknown environment field ${key}`);
  const environment = { ...DEFAULT_ENVIRONMENT, ...input };
  environment.airQualityIndex = requireNumber(environment.airQualityIndex, 'environment.airQualityIndex', { max: 200 });
  environment.waterQualityIndex = requireNumber(environment.waterQualityIndex, 'environment.waterQualityIndex', { max: 100 });
  environment.carbonPpm = requireNumber(environment.carbonPpm, 'environment.carbonPpm', { min: 250, max: 2_000 });
  environment.temperatureAnomaly = requireNumber(environment.temperatureAnomaly, 'environment.temperatureAnomaly', { min: -5, max: 10 });
  environment.biodiversity = requireNumber(environment.biodiversity, 'environment.biodiversity', { max: 1 });
  environment.wasteStock = requireNumber(environment.wasteStock, 'environment.wasteStock');
  environment.emissions = requireNumber(environment.emissions, 'environment.emissions');
  environment.pollutionLoad = requireNumber(environment.pollutionLoad, 'environment.pollutionLoad');
  environment.climateRisk = requireNumber(environment.climateRisk, 'environment.climateRisk', { max: 1 });
  return environment;
}

function normalisePolicy(input = {}) {
  requireObject(input, 'environment policy');
  for (const key of Object.keys(input)) if (!own(DEFAULT_POLICY, key)) throw new TypeError(`unknown environment policy field ${key}`);
  const policy = { ...DEFAULT_POLICY, ...input };
  for (const key of Object.keys(DEFAULT_POLICY)) policy[key] = requireNumber(policy[key], `policy.${key}`, { max: ['waterEfficiency', 'recyclingRate', 'protectedLandTarget'].includes(key) ? 1 : Number.POSITIVE_INFINITY });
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

function energyMix(energy, demand, policy, shock = {}, availableFuel = Number.POSITIVE_INFINITY) {
  const renewableBoost = nonNegative(policy.renewableInvestment) * 0.015;
  const gridBoost = nonNegative(policy.gridInvestment) * 0.01;
  const renewableCapacity = energy.renewableCapacity + renewableBoost + gridBoost * 0.2;
  const fossilCapacity = Math.max(0, energy.fossilCapacity - nonNegative(shock.fossilOutage));
  const fossilAvailableCapacity = Math.min(fossilCapacity, availableFuel / 0.72);
  const nuclearCapacity = energy.nuclearCapacity;
  const available = renewableCapacity * energy.renewableEfficiency + fossilAvailableCapacity * energy.fossilEfficiency + nuclearCapacity * energy.nuclearEfficiency;
  const supplied = Math.min(Math.max(0, demand), available);
  let renewable = Math.min(supplied, renewableCapacity * energy.renewableEfficiency);
  let remaining = supplied - renewable;
  const nuclear = Math.min(remaining, nuclearCapacity * energy.nuclearEfficiency);
  remaining -= nuclear;
  const fossil = Math.min(remaining, fossilAvailableCapacity * energy.fossilEfficiency);
  const unmet = Math.max(0, demand - supplied);
  const emissions = renewable * energy.renewableEmissionRate + nuclear * energy.nuclearEmissionRate + fossil * energy.fossilEmissionRate;
  return { renewable, nuclear, fossil, supplied, unmet, emissions, renewableCapacity, fossilCapacity, fossilAvailableCapacity, nuclearCapacity };
}

function disasterSeed(periodKey, type) {
  return Number.parseInt(digest({ periodKey, type }).slice(0, 6), 16) / 0xffffff;
}

function selectDisasters(periodKey, environment, drivers = {}) {
  const explicit = Array.isArray(drivers.disasters) ? drivers.disasters : [];
  const selected = [];
  for (const item of explicit) {
    if (!item || !DISASTER_TYPES.includes(item.type)) continue;
    selected.push({ type: item.type, severity: item.severity, source: 'policy-input', ...(item.eventId ? { eventId: item.eventId } : {}) });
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

const DRIVER_NUMBER_RULES = Object.freeze({
  population: {}, economicOutput: {}, industrialOutput: {}, industrialEnergyIntensity: {}, transportEnergy: {},
  energyDemand: {}, waterDemand: {}, mineralIntensity: {}, recyclingBonus: { max: 1 }, fossilOutage: {},
  climateRisk: { max: 1 }
});

function validateEnvironmentInput(input, previous) {
  requireObject(input, 'environment period input');
  for (const key of Object.keys(input)) if (!['periodKey', 'worldMs', 'drivers', 'lifeTransport'].includes(key)) throw new TypeError(`unknown environment period field ${key}`);
  const drivers = requireObject(input.drivers ?? {}, 'environment drivers');
  const allowedDrivers = new Set([
    ...Object.keys(DRIVER_NUMBER_RULES), 'policy', 'disasters', 'environment', 'resourceImports'
  ]);
  for (const key of Object.keys(drivers)) if (!allowedDrivers.has(key)) throw new TypeError(`unknown environment driver ${key}`);
  for (const [key, rules] of Object.entries(DRIVER_NUMBER_RULES)) if (drivers[key] !== undefined) requireNumber(drivers[key], `drivers.${key}`, rules);
  if ((drivers.fossilOutage ?? 0) > previous.energy.fossilCapacity) throw new TypeError('drivers.fossilOutage exceeds installed fossil capacity');
  if (drivers.policy !== undefined) normalisePolicy({ ...previous.policy, ...requireObject(drivers.policy, 'drivers.policy') });
  if (drivers.environment !== undefined) {
    const environment = requireObject(drivers.environment, 'drivers.environment');
    for (const key of Object.keys(environment)) if (key !== 'climateRisk') throw new TypeError(`unknown drivers.environment field ${key}`);
    if (environment.climateRisk !== undefined) requireNumber(environment.climateRisk, 'drivers.environment.climateRisk', { max: 1 });
  }
  const disasters = drivers.disasters ?? [];
  if (!Array.isArray(disasters) || disasters.length > 4) throw new TypeError('drivers.disasters must contain at most four events');
  const seenDisasters = new Set();
  const normalizedDisasters = disasters.map((event, index) => {
    requireObject(event, `disaster ${index}`);
    for (const key of Object.keys(event)) if (!['type', 'severity', 'eventId'].includes(key)) throw new TypeError(`unknown disaster field ${key}`);
    if (!DISASTER_TYPES.includes(event.type)) throw new TypeError(`invalid disaster type ${event.type}`);
    requireNumber(event.severity, `disaster ${index}.severity`, { max: 1 });
    const eventId = event.eventId === undefined ? `${input.periodKey}:disaster:${index + 1}` : requireText(event.eventId, `disaster ${index}.eventId`);
    if (seenDisasters.has(eventId)) throw new TypeError(`duplicate disaster event ${eventId}`);
    seenDisasters.add(eventId);
    return { ...event, eventId };
  });
  let resourceImports = null;
  if (drivers.resourceImports !== undefined) {
    const imports = requireObject(drivers.resourceImports, 'drivers.resourceImports');
    for (const key of Object.keys(imports)) if (!['eventId', 'fuelTonnes', 'mineralTonnes'].includes(key)) throw new TypeError(`unknown resource import field ${key}`);
    requireText(imports.eventId, 'drivers.resourceImports.eventId');
    requireNumber(imports.fuelTonnes ?? 0, 'drivers.resourceImports.fuelTonnes');
    requireNumber(imports.mineralTonnes ?? 0, 'drivers.resourceImports.mineralTonnes');
    resourceImports = { eventId: imports.eventId, fuelTonnes: imports.fuelTonnes ?? 0, mineralTonnes: imports.mineralTonnes ?? 0 };
    if (seenDisasters.has(resourceImports.eventId)) throw new TypeError(`duplicate supply event ${resourceImports.eventId}`);
  }
  const life = input.lifeTransport === undefined ? null : validateLifeFreightInput(input.lifeTransport);
  if (life && life.worldMs !== input.worldMs) throw new TypeError('LIFE freight worldMs must match the environment period');
  return { drivers: { ...drivers, disasters: normalizedDisasters, resourceImports }, life };
}

function applyGeoQuantities(options, geoResult) {
  const energy = { ...(options.energy ?? {}) };
  const resources = { ...(options.resources ?? {}) };
  if (!geoResult) return { energy, resources };
  const quantities = geoResult.input.quantities ?? {};
  const resourceMap = {
    waterStockM3: 'waterStock', waterRenewalM3PerMonth: 'waterRenewal',
    fuelStockTonnes: 'fuelStock', fuelRenewalTonnesPerMonth: 'fuelRenewal',
    mineralStockTonnes: 'mineralStock', mineralRenewalTonnesPerMonth: 'mineralRenewal',
    landKm2: 'landStock', protectedLandKm2: 'protectedLand'
  };
  const energyMap = {
    renewableCapacityPerMonth: 'renewableCapacity', fossilCapacityPerMonth: 'fossilCapacity',
    nuclearCapacityPerMonth: 'nuclearCapacity', storageCapacityPerMonth: 'storageCapacity'
  };
  for (const [inputKey, stateKey] of Object.entries(resourceMap)) if (quantities[inputKey] !== undefined) resources[stateKey] = quantities[inputKey];
  for (const [inputKey, stateKey] of Object.entries(energyMap)) if (quantities[inputKey] !== undefined) energy[stateKey] = quantities[inputKey];
  return { energy, resources };
}

/** Add missing supply fields to an additive PR17 environment snapshot. */
export function upgradeEnvironmentState(input) {
  requireObject(input, 'environment state');
  if (input.schema !== ENVIRONMENT_SCHEMA || input.version !== ENVIRONMENT_VERSION) throw new TypeError('invalid environment state');
  if (!input.energy || !input.resources || !input.environment || !input.policy) throw new TypeError('environment state is incomplete');
  const state = clone(input);
  state.units ??= { waterStock: 'm3', waterFlow: 'm3/month', fuelStock: 'tonne', fuelFlow: 'tonne/month', mineralStock: 'tonne', mineralFlow: 'tonne/month', landStock: 'km2', energy: 'energy-unit/month', freight: 'tonne/month', routeCost: 'abstract-logistics-cost-unit' };
  state.inputSources ??= { geo: null };
  state.geoResourceCounts ??= {};
  state.eventReceipts ??= {};
  state.eventReceiptWindow ??= ENVIRONMENT_EVENT_RECEIPT_WINDOW;
  state.history ??= [];
  state.receipts ??= {};
  state.energy.routeCostUnits ??= 0;
  state.energy.fossilAvailableCapacity ??= state.energy.fossilCapacity;
  state.resources.lastWaterShortage ??= 0;
  state.resources.freight ??= { capacityTonnesPerMonth: 0, movedTonnes: 0, routeKmWeighted: 0, logisticsCostIndex: 0, routeCostUnits: 0 };
  state.resources.lastFlows ??= emptyResourceFlows(state.resources);
  return state;
}

function validateState(state) {
  if (!state || state.schema !== ENVIRONMENT_SCHEMA || state.version !== ENVIRONMENT_VERSION) throw new TypeError('invalid environment state');
  requirePeriod(state.lastPeriodKey);
  requireWorldMs(state.lastWorldMs);
  if (!state.energy || !state.resources || !state.environment || !state.policy) throw new TypeError('environment state is incomplete');
  const additiveFieldsMissing = state.units === undefined && state.inputSources === undefined && state.eventReceipts === undefined;
  if (additiveFieldsMissing) {
    const checkLegacy = (value, name) => { if (!Number.isFinite(value) || value < 0) throw new TypeError(`${name} must be non-negative`); };
    checkLegacy(state.energy.production, 'energy production');
    checkLegacy(state.energy.consumption, 'energy consumption');
    checkLegacy(state.energy.emissions, 'energy emissions');
    checkLegacy(state.resources.waterStock, 'water stock');
    checkLegacy(state.resources.fuelStock, 'fuel stock');
    checkLegacy(state.resources.mineralStock, 'mineral stock');
    return true;
  }
  if (!state.units || !state.inputSources || state.eventReceiptWindow !== ENVIRONMENT_EVENT_RECEIPT_WINDOW) throw new TypeError('environment additive supply fields are incomplete');
  if (state.units.waterStock !== 'm3' || state.units.fuelStock !== 'tonne' || state.units.mineralStock !== 'tonne' || state.units.landStock !== 'km2') throw new TypeError('environment stock units are invalid');
  if (!Array.isArray(state.history) || !state.receipts || typeof state.receipts !== 'object' || !state.eventReceipts || typeof state.eventReceipts !== 'object') throw new TypeError('environment history is invalid');
  const check = (value, name) => { if (!Number.isFinite(value) || value < 0) throw new TypeError(`${name} must be non-negative`); };
  check(state.energy.production, 'energy production');
  check(state.energy.consumption, 'energy consumption');
  check(state.energy.emissions, 'energy emissions');
  check(state.resources.waterStock, 'water stock');
  check(state.resources.fuelStock, 'fuel stock');
  check(state.resources.mineralStock, 'mineral stock');
  if (state.resources.lastFlows?.periodKey) {
    const flow = state.resources.lastFlows;
    const close = (opening, inflow, outflow, closing, label) => {
      for (const key of [opening, inflow, outflow, closing]) check(flow[key], `${label} ${key}`);
      if (Math.abs(flow[opening] + flow[inflow] - flow[outflow] - flow[closing]) > 1e-5) throw new Error(`${label} stock-flow balance failed`);
    };
    close('waterOpeningStock', 'waterInflow', 'waterWithdrawal', 'waterClosingStock', 'water');
    close('fuelOpeningStock', 'fuelInflow', 'fuelUse', 'fuelClosingStock', 'fuel');
    close('mineralOpeningStock', 'mineralInflow', 'mineralUse', 'mineralClosingStock', 'mineral');
  }
  if (Math.abs(state.energy.supplied + state.energy.unmetDemand - state.energy.consumption) > 1e-5) throw new Error('energy supply balance failed');
  if (state.environment.airQualityIndex < 0 || state.environment.waterQualityIndex < 0 || state.environment.biodiversity < 0) throw new TypeError('environment quality out of range');
  return true;
}

export function createEnvironmentState(options = {}) {
  requireObject(options, 'environment options');
  const worldMs = requireWorldMs(options.worldMs ?? 0);
  const lastPeriodKey = requirePeriod(options.startPeriod ?? '2026-01');
  const geo = options.geoInput === undefined ? null : validateGeoResourceInput(options.geoInput);
  const mergedInputs = applyGeoQuantities(options, geo);
  const energy = normaliseEnergy(mergedInputs.energy);
  const resources = normaliseResources(mergedInputs.resources);
  const environment = normaliseEnvironment(options.environment);
  const policy = normalisePolicy(options.policy);
  const state = {
    schema: ENVIRONMENT_SCHEMA,
    version: ENVIRONMENT_VERSION,
    units: { waterStock: 'm3', waterFlow: 'm3/month', fuelStock: 'tonne', fuelFlow: 'tonne/month', mineralStock: 'tonne', mineralFlow: 'tonne/month', landStock: 'km2', energy: 'energy-unit/month', freight: 'tonne/month', routeCost: 'abstract-logistics-cost-unit' },
    inputSources: { geo: geo ? { schema: geo.input.schema, version: geo.input.version, geoVersion: geo.input.geoVersion, sourceRevision: geo.input.sourceRevision, eventId: geo.input.eventId, worldMs: geo.input.worldMs, status: geo.input.status } : null },
    geoResourceCounts: geo?.resourceCounts ?? {},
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
      gridReliability: 0.98,
      routeCostUnits: 0
    },
    resources: {
      ...resources,
      lastWaterDemand: 0,
      lastWaterWithdrawal: 0,
      lastWaterShortage: 0,
      lastFuelUse: 0,
      lastMineralUse: 0,
      lastWasteNet: 0,
      freight: { capacityTonnesPerMonth: 0, movedTonnes: 0, routeCostUnits: 0 },
      lastFlows: {
        periodKey: null,
        waterOpeningStock: resources.waterStock, waterInflow: 0, waterRenewal: 0, waterImports: 0, waterWithdrawal: 0, waterClosingStock: resources.waterStock,
        fuelOpeningStock: resources.fuelStock, fuelInflow: 0, fuelRenewal: 0, fuelImports: 0, fuelUse: 0, fuelClosingStock: resources.fuelStock,
        mineralOpeningStock: resources.mineralStock, mineralInflow: 0, mineralRenewal: 0, mineralImports: 0, mineralUse: 0, mineralClosingStock: resources.mineralStock,
        waterShortage: 0, fuelShortage: 0, mineralShortage: 0
      }
    },
    environment,
    policy,
    disasters: { active: [], lastPeriod: null, totalDamage: 0 },
    history: [],
    receipts: {},
    eventReceipts: {},
    eventReceiptWindow: ENVIRONMENT_EVENT_RECEIPT_WINDOW,
    latest: null
  };
  state.latest = summaryEnvironment(state);
  validateState(state);
  return state;
}

export function advanceEnvironmentPeriod(previous, input = {}) {
  previous = upgradeEnvironmentState(previous);
  validateState(previous);
  const periodKey = requirePeriod(input.periodKey);
  const worldMs = requireWorldMs(input.worldMs);
  const { drivers: rawDrivers, life } = validateEnvironmentInput(input, previous);
  if (worldMs < previous.lastWorldMs) throw new RangeError('world time must be monotone');
  if (periodKey < previous.lastPeriodKey) throw new RangeError('environment period must move forward');
  const inputHash = digest({ periodKey, worldMs, drivers: input.drivers ?? {}, lifeTransport: input.lifeTransport ?? null });
  const prior = previous.receipts[periodKey];
  if (prior) {
    if (prior.inputHash !== inputHash) throw new Error('environment period input conflict');
    return { state: clone(previous), receipt: { ...prior, replayed: true }, replayed: true };
  }
  const state = clone(previous);
  const population = rawDrivers.population ?? 0;
  const economicOutput = rawDrivers.economicOutput ?? 0;
  const industrialOutput = rawDrivers.industrialOutput ?? economicOutput * 0.32;
  const drivers = { ...rawDrivers };

  const priorEvents = state.eventReceipts;
  const ignoredEventIds = [];
  const freshDisasters = [];
  const freshEventRecords = [];
  for (const event of rawDrivers.disasters) {
    const payloadHash = digest({ type: event.type, severity: event.severity });
    const seen = priorEvents[event.eventId];
    if (seen) {
      if (seen.payloadHash !== payloadHash) throw new Error(`environment event ${event.eventId} conflicts with its receipt`);
      ignoredEventIds.push(event.eventId);
      continue;
    }
    freshDisasters.push(event);
    freshEventRecords.push({ eventId: event.eventId, payloadHash });
  }
  drivers.disasters = freshDisasters;

  const importEvent = rawDrivers.resourceImports;
  let requestedFuelImports = importEvent?.fuelTonnes ?? 0;
  let requestedMineralImports = importEvent?.mineralTonnes ?? 0;
  if (importEvent) {
    const payloadHash = digest({ fuelTonnes: requestedFuelImports, mineralTonnes: requestedMineralImports });
    const seen = priorEvents[importEvent.eventId];
    if (seen) {
      if (seen.payloadHash !== payloadHash) throw new Error(`environment event ${importEvent.eventId} conflicts with its receipt`);
      ignoredEventIds.push(importEvent.eventId);
      requestedFuelImports = 0;
      requestedMineralImports = 0;
    } else {
      freshEventRecords.push({ eventId: importEvent.eventId, payloadHash });
    }
  }

  const householdEnergy = population * state.energy.energyIntensity;
  const industrialEnergy = industrialOutput * (rawDrivers.industrialEnergyIntensity ?? state.energy.energyIntensity * 0.7);
  const transportEnergy = rawDrivers.transportEnergy ?? population * 0.00025;
  const demand = householdEnergy + industrialEnergy + transportEnergy + (rawDrivers.energyDemand ?? 0);
  const policy = normalisePolicy({ ...state.policy, ...(drivers.policy ?? {}) });
  const freightCapacity = life ? sum(Object.values(life.regions).map(row => row.capacityTonnesPerMonth)) : Number.POSITIVE_INFINITY;
  const freightDistanceFactor = life && freightCapacity > 0
    ? Object.values(life.regions).reduce((total, row) => total + row.capacityTonnesPerMonth * row.routeKm * row.logisticsCostIndex / 100, 0) / freightCapacity
    : 0;
  const freightCostIndex = life && freightCapacity > 0
    ? Object.values(life.regions).reduce((total, row) => total + row.capacityTonnesPerMonth * row.logisticsCostIndex, 0) / freightCapacity
    : 0;
  const totalRequestedImports = requestedFuelImports + requestedMineralImports;
  const transportScale = totalRequestedImports > 0 ? Math.min(1, freightCapacity / totalRequestedImports) : 1;
  const fuelImports = requestedFuelImports * transportScale;
  const mineralImports = requestedMineralImports * transportScale;
  const transportedTonnes = fuelImports + mineralImports;
  const routeCostUnits = transportedTonnes * freightDistanceFactor;
  const requestedClimateRisk = drivers.climateRisk ?? drivers.environment?.climateRisk;
  const riskEnvironment = requestedClimateRisk === undefined
    ? state.environment
    : { ...state.environment, climateRisk: requestedClimateRisk };
  const disasters = selectDisasters(periodKey, riskEnvironment, drivers);
  const disasterSeverity = sum(disasters.map(item => item.severity));
  const waterDemand = population * 0.055 + industrialOutput * 0.0006 + (rawDrivers.waterDemand ?? 0);
  const requestedWaterWithdrawal = waterDemand * (1 - policy.waterEfficiency * 0.35);
  const waterRenewal = state.resources.waterRenewal * (1 - Math.min(1, disasterSeverity) * 0.35);
  const waterAvailable = state.resources.waterStock + waterRenewal;
  const waterWithdrawal = Math.min(waterAvailable, requestedWaterWithdrawal);
  const waterShortage = Math.max(0, requestedWaterWithdrawal - waterWithdrawal);
  const fuelRenewal = state.resources.fuelRenewal;
  const mineralRenewal = state.resources.mineralRenewal;
  const fuelAvailable = state.resources.fuelStock + fuelRenewal + fuelImports;
  const unrestrictedMix = energyMix(state.energy, demand, policy, drivers);
  const mix = energyMix(state.energy, demand, policy, drivers, fuelAvailable);
  const fuelUse = mix.fossil * 0.72;
  const requestedMineralUse = industrialOutput * (rawDrivers.mineralIntensity ?? 0.004);
  const mineralAvailable = state.resources.mineralStock + mineralRenewal + mineralImports;
  const mineralUse = Math.min(mineralAvailable, requestedMineralUse);
  const fuelShortage = Math.max(0, unrestrictedMix.fossil * 0.72 - fuelUse);
  const mineralShortage = Math.max(0, requestedMineralUse - mineralUse);
  const recycling = clamp(policy.recyclingRate + (rawDrivers.recyclingBonus ?? 0), 0, 0.95);
  const wasteGeneration = industrialOutput * 0.003 + population * 0.0004;
  const wasteNet = wasteGeneration * (1 - recycling);
  const conservation = policy.conservationInvestment * 0.000003;
  const waterClosingStock = waterAvailable - waterWithdrawal;
  const fuelClosingStock = fuelAvailable - fuelUse;
  const mineralClosingStock = mineralAvailable - mineralUse;
  const nextResources = {
    ...state.resources,
    waterStock: round(waterClosingStock),
    fuelStock: round(fuelClosingStock),
    mineralStock: round(mineralClosingStock),
    protectedLand: Math.min(state.resources.landStock, Math.max(state.resources.protectedLand, state.resources.landStock * policy.protectedLandTarget)),
    lastWaterDemand: waterDemand,
    lastWaterWithdrawal: waterWithdrawal,
    lastWaterShortage: waterShortage,
    lastFuelUse: fuelUse,
    lastMineralUse: mineralUse,
    lastWasteNet: wasteNet,
    freight: {
      capacityTonnesPerMonth: life ? freightCapacity : 0,
      movedTonnes: transportedTonnes,
      routeKmWeighted: life && freightCapacity > 0 ? Object.values(life.regions).reduce((total, row) => total + row.capacityTonnesPerMonth * row.routeKm, 0) / freightCapacity : 0,
      logisticsCostIndex: freightCostIndex,
      routeCostUnits
    },
    lastFlows: {
      periodKey,
      waterOpeningStock: state.resources.waterStock, waterInflow: waterRenewal, waterRenewal, waterImports: 0, waterWithdrawal, waterClosingStock: round(waterClosingStock),
      fuelOpeningStock: state.resources.fuelStock, fuelInflow: fuelRenewal + fuelImports, fuelRenewal, fuelImports, fuelUse, fuelClosingStock: round(fuelClosingStock),
      mineralOpeningStock: state.resources.mineralStock, mineralInflow: mineralRenewal + mineralImports, mineralRenewal, mineralImports, mineralUse, mineralClosingStock: round(mineralClosingStock),
      waterShortage, fuelShortage, mineralShortage
    }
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
    nuclearCapacity: mix.nuclearCapacity,
    routeCostUnits
  };
  state.resources = nextResources;
  state.environment = nextEnvironment;
  state.policy = policy;
  state.disasters = {
    active: disasters,
    lastPeriod: periodKey,
    totalDamage: state.disasters.totalDamage + disasterSeverity * (population * 0.01 + industrialOutput * 0.001)
  };
  for (const event of freshEventRecords) state.eventReceipts[event.eventId] = { payloadHash: event.payloadHash, periodKey };
  const oldestEventPeriod = periodOrdinal(periodKey) - ENVIRONMENT_EVENT_RECEIPT_WINDOW + 1;
  state.eventReceipts = Object.fromEntries(Object.entries(state.eventReceipts).filter(([, event]) => periodOrdinal(event.periodKey) >= oldestEventPeriod));
  state.lastWorldMs = worldMs;
  state.lastPeriodKey = periodKey;
  state.revision += 1;
  state.latest = summaryEnvironment(state);
  const receipt = Object.freeze({
    periodKey, worldMs, revision: state.revision, inputHash, outputHash: digest(state.latest), replayed: false,
    disasters: clone(disasters), ignoredEventIds,
    sourceEvents: life ? [{ schema: life.schema, version: life.version, sourceRevision: life.sourceRevision, eventId: life.eventId, worldMs: life.worldMs }] : []
  });
  state.receipts[periodKey] = receipt;
  state.history.push({ periodKey, worldMs, state: clone(state.latest), stateHash: receipt.outputHash });
  state.history = state.history.slice(-240);
  validateState(state);
  return { state, receipt, replayed: false };
}

export function summaryEnvironment(state) {
  state = upgradeEnvironmentState(state);
  validateState(state);
  validateStateShallow(state);
  return {
    schema: ENVIRONMENT_SCHEMA,
    version: ENVIRONMENT_VERSION,
    units: clone(state.units),
    inputSources: clone(state.inputSources),
    geoResourceCounts: clone(state.geoResourceCounts),
    eventReceiptWindow: state.eventReceiptWindow,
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
      gridReliability: clamp(state.energy.gridReliability, 0, 1),
      routeCostUnits: round(state.energy.routeCostUnits ?? 0)
    },
    resources: {
      waterStock: round(state.resources.waterStock),
      fuelStock: round(state.resources.fuelStock),
      mineralStock: round(state.resources.mineralStock),
      protectedLand: round(state.resources.protectedLand),
      landStock: round(state.resources.landStock),
      waterStress: clamp(state.resources.lastWaterWithdrawal / Math.max(1, state.resources.waterStock), 0, 100),
      waterShortage: round(state.resources.lastWaterShortage ?? 0),
      freight: clone(state.resources.freight),
      lastFlows: clone(state.resources.lastFlows)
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
  if (!state.energy || !state.resources || !state.environment || !state.disasters || !state.units || !state.inputSources) throw new TypeError('environment state is incomplete');
  return true;
}

export { validateState };
