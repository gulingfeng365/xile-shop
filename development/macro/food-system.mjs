/**
 * Aggregate food, agriculture and supply-chain simulation.
 *
 * The model operates on regional stocks and flows. It keeps enough accounting
 * detail to explain food prices, shortages, imports, storage loss and farm
 * investment without creating a per-resident or per-product simulation.
 */

export const FOOD_SCHEMA = 'xile-food/1';
export const FOOD_VERSION = 1;
export const GEO_RESOURCE_SCHEMA = 'xile-geo-resource/1';
export const LIFE_FREIGHT_SCHEMA = 'xile-life-freight/1';

/**
 * Optional, isolated input contracts (candidate data only):
 * GEO supplies district agricultural area in km2 and its resource/crop tags;
 * LIFE supplies monthly freight capacity in tonnes, route distance in km and
 * a relative logistics index. Food stocks and flows are metric tonnes. Route
 * cost is an abstract logistics-cost unit: tonnes * km * index / 100, never a
 * currency amount.
 */

const EPS = 1e-9;
const MONTHS_PER_YEAR = 12;
const DEFAULT_DEMAND_PER_CAPITA = 0.02;
const DEFAULT_POLICY = Object.freeze({
  autoImport: true,
  reserveMonths: 0.15,
  priceFloor: 60,
  priceCeiling: 300,
});

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = value => Math.max(0, finite(value));
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = (value, places = 6) => {
  const p = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * p) / p;
};
const deepClone = value => JSON.parse(JSON.stringify(value));
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function requireObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(`${name} must be an object`);
  return value;
}

function requireNumber(value, name, { min = 0, max = Number.POSITIVE_INFINITY, integer = false } = {}) {
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isSafeInteger(value))) {
    throw new TypeError(`${name} is outside its valid range`);
  }
  return value;
}

function requireText(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new TypeError(`${name} must be non-empty text`);
  return value;
}

function requireVersionedEnvelope(value, schema, name, units) {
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

export function validateGeoResourceInput(value) {
  const input = requireVersionedEnvelope(value, GEO_RESOURCE_SCHEMA, 'GEO input', {
    area: 'km2', stock: 'tonne', yield: 'tonne/ha/year'
  });
  if (!/^XL-GEO-\d+\.\d+-(?:rc\d+|\d+)$/.test(input.geoVersion ?? '')) throw new TypeError('GEO input must name a candidate XL-GEO version');
  requireObject(input.districts, 'GEO districts');
  if (Object.keys(input.districts).length === 0) throw new TypeError('GEO districts cannot be empty');
  for (const [districtId, rowValue] of Object.entries(input.districts)) {
    requireId(districtId, 'GEO district id');
    const row = requireObject(rowValue, `GEO district ${districtId}`);
    requireText(row.resource, `GEO district ${districtId}.resource`);
    requireText(row.crop, `GEO district ${districtId}.crop`);
    requireNumber(row.agricultureAreaKm2, `GEO district ${districtId}.agricultureAreaKm2`);
    if (row.yieldTonnesPerHaYear !== undefined) requireNumber(row.yieldTonnesPerHaYear, `GEO district ${districtId}.yieldTonnesPerHaYear`);
  }
  return input;
}

export function validateLifeFreightInput(value, regionIds) {
  const input = requireVersionedEnvelope(value, LIFE_FREIGHT_SCHEMA, 'LIFE freight input', {
    capacity: 'tonne/month', distance: 'km', cost: 'index-points/100 per tonne-km'
  });
  requireObject(input.regions, 'LIFE freight regions');
  const expected = new Set(regionIds);
  for (const regionId of Object.keys(input.regions)) {
    requireId(regionId, 'LIFE region id');
    if (!expected.has(regionId)) throw new TypeError(`LIFE freight input has unknown region ${regionId}`);
  }
  for (const regionId of expected) {
    if (!own(input.regions, regionId)) throw new TypeError(`LIFE freight input is missing region ${regionId}`);
    const row = requireObject(input.regions[regionId], `LIFE region ${regionId}`);
    requireNumber(row.capacityTonnesPerMonth, `LIFE region ${regionId}.capacityTonnesPerMonth`);
    requireNumber(row.routeKm, `LIFE region ${regionId}.routeKm`);
    requireNumber(row.logisticsCostIndex, `LIFE region ${regionId}.logisticsCostIndex`, { min: 1, max: 1000 });
  }
  return input;
}

function requireId(value, name) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value)) {
    throw new TypeError(`${name} must be a stable identifier`);
  }
  return value;
}

function requirePeriod(periodKey) {
  if (typeof periodKey !== 'string' || !/^\d{4,}-(0[1-9]|1[0-2])$/.test(periodKey)) {
    throw new TypeError('periodKey must be YYYY-MM');
  }
  return periodKey;
}

function stableCanonical(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(stableCanonical).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableCanonical(value[key])}`).join(',')}}`;
}

function stableHash(value) {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(stableCanonical(value))) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

function normaliseLast(last = {}) {
  return {
    periodKey: last.periodKey ?? null,
    inventoryBefore: nonNegative(last.inventoryBefore),
    production: nonNegative(last.production),
    imports: nonNegative(last.imports),
    exports: nonNegative(last.exports),
    demand: nonNegative(last.demand),
    servedDemand: nonNegative(last.servedDemand),
    shortage: nonNegative(last.shortage),
    spoilage: nonNegative(last.spoilage),
    waste: nonNegative(last.waste),
    endingInventory: nonNegative(last.endingInventory),
    transportedTonnes: nonNegative(last.transportedTonnes),
    routeCostUnits: nonNegative(last.routeCostUnits),
    priceIndex: clamp(last.priceIndex, 1, 100000),
    security: clamp(last.security, 0, 1),
  };
}

function normaliseRegion(input, index) {
  requireObject(input, 'food region');
  const id = requireId(input.id ?? `region-${index + 1}`, 'food region id');
  const population = requireNumber(input.population ?? 0, `food region ${id}.population`, { integer: true });
  const arableLand = requireNumber(input.arableLand ?? 0, `food region ${id}.arableLand`);
  const cultivatedLand = requireNumber(input.cultivatedLand ?? arableLand * 0.7, `food region ${id}.cultivatedLand`, { max: arableLand });
  const yieldPerHectare = requireNumber(input.yieldPerHectare ?? 4, `food region ${id}.yieldPerHectare`);
  const storageCapacity = requireNumber(input.storageCapacity ?? population * DEFAULT_DEMAND_PER_CAPITA * 2, `food region ${id}.storageCapacity`);
  const inventory = requireNumber(input.inventory ?? storageCapacity * 0.4, `food region ${id}.inventory`, { max: storageCapacity * 10 });
  const storageLossRate = requireNumber(input.storageLossRate ?? 0.015, `food region ${id}.storageLossRate`, { max: 0.2 });
  const importCapacity = requireNumber(input.importCapacity ?? population * DEFAULT_DEMAND_PER_CAPITA * 0.15, `food region ${id}.importCapacity`);
  const priceIndex = requireNumber(input.priceIndex ?? 100, `food region ${id}.priceIndex`, { min: 1, max: 100000 });
  return {
    id,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : id,
    population,
    arableLand,
    cultivatedLand,
    yieldPerHectare,
    crop: typeof input.crop === 'string' ? input.crop : null,
    resource: typeof input.resource === 'string' ? input.resource : null,
    storageCapacity,
    inventory,
    storageLossRate,
    importCapacity,
    priceIndex,
    pendingInvestment: requireNumber(input.pendingInvestment ?? 0, `food region ${id}.pendingInvestment`),
    last: normaliseLast(input.last),
  };
}

function assertRegion(region) {
  if (!region || typeof region !== 'object') throw new TypeError('food region is invalid');
  if (typeof region.id !== 'string' || region.population < 0 || region.arableLand < 0 || region.cultivatedLand < 0) {
    throw new TypeError(`food region ${region.id ?? 'unknown'} is invalid`);
  }
  if (region.cultivatedLand > region.arableLand + EPS || region.inventory < -EPS || region.storageCapacity < 0) {
    throw new Error(`food region ${region.id} violates land or inventory bounds`);
  }
  const last = region.last;
  const balance = last.inventoryBefore + last.production + last.imports - last.exports - last.spoilage - last.servedDemand - last.waste - last.endingInventory;
  if (Math.abs(balance) > 1e-5) throw new Error(`food region ${region.id} mass balance failed`);
  if (last.servedDemand - last.demand > 1e-5 || last.shortage - Math.max(0, last.demand - last.servedDemand) > 1e-5) {
    throw new Error(`food region ${region.id} demand balance failed`);
  }
}

export function validateFoodSystem(state) {
  if (!state || state.schema !== FOOD_SCHEMA || state.version !== FOOD_VERSION) throw new TypeError('invalid food state');
  if (state.units?.stock !== 'tonne' || state.units?.flow !== 'tonne/month' || state.units?.area !== 'ha') throw new TypeError('food stock or flow units are invalid');
  requirePeriod(state.periodKey);
  if (!state.regions || typeof state.regions !== 'object') throw new TypeError('food regions are required');
  if (!state.receipts || typeof state.receipts !== 'object') throw new TypeError('food receipts are required');
  const ids = new Set();
  for (const region of Object.values(state.regions)) {
    assertRegion(region);
    if (ids.has(region.id)) throw new Error(`duplicate food region ${region.id}`);
    ids.add(region.id);
  }
  if (!Number.isInteger(state.periodIndex) || state.periodIndex < 0) throw new TypeError('food period index is invalid');
  if (!state.national || state.national.demand < -EPS || state.national.servedDemand < -EPS || state.national.shortage < -EPS) {
    throw new TypeError('food national summary is invalid');
  }
  return true;
}

export function createFoodSystem({ regions = [], periodKey = '2026-01', demandPerCapita = DEFAULT_DEMAND_PER_CAPITA, policy = {}, currency = 'federal-credit', geoInput } = {}) {
  requirePeriod(periodKey);
  if (!Number.isFinite(demandPerCapita) || demandPerCapita <= 0) throw new TypeError('demandPerCapita must be positive');
  if (!Array.isArray(regions)) throw new TypeError('food regions must be an array');
  const sourceRegions = regions.length ? regions : [
    { id: 'central', name: '中央区农业带', population: 120000, arableLand: 6500, cultivatedLand: 4700, yieldPerHectare: 4.2, storageCapacity: 3600, importCapacity: 550 },
    { id: 'harbor', name: '南湾区农业带', population: 76000, arableLand: 3000, cultivatedLand: 2100, yieldPerHectare: 3.8, storageCapacity: 2400, importCapacity: 420 },
    { id: 'ridge', name: '北岭区农业带', population: 48000, arableLand: 4700, cultivatedLand: 3300, yieldPerHectare: 3.4, storageCapacity: 1800, importCapacity: 260 },
  ];
  validateFoodPolicy(policy, DEFAULT_POLICY);
  let geo;
  if (geoInput !== undefined) geo = validateGeoResourceInput(geoInput);
  const regionRows = sourceRegions.map((source, index) => {
    const row = normaliseRegion(source, index);
    if (!geo) return row;
    const attributes = geo.districts[row.id];
    if (!attributes) throw new TypeError(`GEO input is missing food region ${row.id}`);
    const arableLand = attributes.agricultureAreaKm2 * 100;
    const cultivatedLand = source.cultivatedLand === undefined
      ? arableLand * 0.7
      : Math.min(row.cultivatedLand, arableLand);
    return {
      ...row,
      arableLand: round(arableLand),
      cultivatedLand: round(cultivatedLand),
      yieldPerHectare: attributes.yieldTonnesPerHaYear ?? row.yieldPerHectare,
      crop: attributes.crop,
      resource: attributes.resource,
    };
  });
  const map = {};
  for (const region of regionRows) {
    if (own(map, region.id)) throw new Error(`duplicate food region ${region.id}`);
    map[region.id] = region;
  }
  const state = {
    schema: FOOD_SCHEMA,
    version: FOOD_VERSION,
    units: { stock: 'tonne', flow: 'tonne/month', area: 'ha', yield: 'tonne/ha/year', routeCost: 'abstract-logistics-cost-unit' },
    periodKey,
    periodIndex: 0,
    currency: typeof currency === 'string' && currency ? currency : 'federal-credit',
    demandPerCapita: finite(demandPerCapita, DEFAULT_DEMAND_PER_CAPITA),
    policy: { ...DEFAULT_POLICY, ...policy },
    inputSources: { geo: geo ? { schema: geo.schema, version: geo.version, geoVersion: geo.geoVersion, sourceRevision: geo.sourceRevision, eventId: geo.eventId, worldMs: geo.worldMs, status: geo.status } : null },
    regions: map,
    national: {
      demand: 0, production: 0, imports: 0, exports: 0, servedDemand: 0, shortage: 0,
      spoilage: 0, waste: 0, endingInventory: 0, priceIndex: 100, importDependency: 0,
      foodSecurity: 1, cultivatedLand: regionRows.reduce((sum, row) => sum + row.cultivatedLand, 0),
    },
    history: [],
    receipts: {},
  };
  return validateFoodSystem(state), state;
}

const REGION_INPUT_KEYS = new Set([
  'population', 'weatherIndex', 'irrigationIndex', 'fertilizerIndex', 'technologyIndex', 'farmInvestment', 'investment',
  'demandWeight', 'demandPerCapita', 'imports', 'import', 'exports', 'export', 'priceShock'
]);

function validateFoodPolicy(policy, base = DEFAULT_POLICY) {
  requireObject(policy, 'food policy');
  for (const key of Object.keys(policy)) if (!['autoImport', 'reserveMonths', 'priceFloor', 'priceCeiling'].includes(key)) throw new TypeError(`unknown food policy field ${key}`);
  if (policy.autoImport !== undefined && typeof policy.autoImport !== 'boolean') throw new TypeError('food policy autoImport must be boolean');
  if (policy.reserveMonths !== undefined) requireNumber(policy.reserveMonths, 'food policy reserveMonths', { max: 12 });
  if (policy.priceFloor !== undefined) requireNumber(policy.priceFloor, 'food policy priceFloor', { min: 1, max: 100000 });
  if (policy.priceCeiling !== undefined) requireNumber(policy.priceCeiling, 'food policy priceCeiling', { min: 1, max: 100000 });
  if ((policy.priceFloor ?? base.priceFloor) > (policy.priceCeiling ?? base.priceCeiling)) throw new TypeError('food priceFloor cannot exceed priceCeiling');
}

function validateFoodStepInput(input, state) {
  requireObject(input, 'food period input');
  if (input.regions !== undefined && input.byRegion !== undefined) throw new TypeError('food input cannot provide both regions and byRegion');
  const allowedTopLevel = new Set(['regions', 'byRegion', 'policy', 'lifeTransport', ...REGION_INPUT_KEYS]);
  for (const key of Object.keys(input)) if (!allowedTopLevel.has(key)) throw new TypeError(`unknown food period input field ${key}`);
  const global = {};
  for (const key of REGION_INPUT_KEYS) if (input[key] !== undefined) global[key] = input[key];
  if (global.population !== undefined) requireNumber(global.population, 'food population', { integer: true });
  for (const key of ['weatherIndex', 'irrigationIndex', 'fertilizerIndex']) if (global[key] !== undefined) requireNumber(global[key], key, { max: 2 });
  if (global.technologyIndex !== undefined) requireNumber(global.technologyIndex, 'technologyIndex', { min: 0.25, max: 2 });
  if (global.farmInvestment !== undefined) requireNumber(global.farmInvestment, 'farmInvestment');
  if (global.investment !== undefined) requireNumber(global.investment, 'investment');
  if (global.demandWeight !== undefined) requireNumber(global.demandWeight, 'demandWeight', { min: 0.25, max: 3 });
  if (global.demandPerCapita !== undefined) requireNumber(global.demandPerCapita, 'demandPerCapita', { min: Number.MIN_VALUE });
  for (const key of ['imports', 'import', 'exports', 'export']) if (global[key] !== undefined) requireNumber(global[key], key);
  if (global.priceShock !== undefined) requireNumber(global.priceShock, 'priceShock', { min: -1, max: 10 });
  const regions = requireObject(input.regions ?? input.byRegion ?? {}, 'food period regions');
  for (const [id, value] of Object.entries(regions)) {
    if (!own(state.regions, id)) throw new TypeError(`food input has unknown region ${id}`);
    const row = requireObject(value, `food input region ${id}`);
    for (const key of Object.keys(row)) if (!REGION_INPUT_KEYS.has(key)) throw new TypeError(`unknown food input field ${key}`);
    if (row.population !== undefined) requireNumber(row.population, `${id}.population`, { integer: true });
    for (const key of ['weatherIndex', 'irrigationIndex', 'fertilizerIndex']) if (row[key] !== undefined) requireNumber(row[key], `${id}.${key}`, { max: 2 });
    if (row.technologyIndex !== undefined) requireNumber(row.technologyIndex, `${id}.technologyIndex`, { min: 0.25, max: 2 });
    if (row.farmInvestment !== undefined) requireNumber(row.farmInvestment, `${id}.farmInvestment`);
    if (row.investment !== undefined) requireNumber(row.investment, `${id}.investment`);
    if (row.demandWeight !== undefined) requireNumber(row.demandWeight, `${id}.demandWeight`, { min: 0.25, max: 3 });
    if (row.demandPerCapita !== undefined) requireNumber(row.demandPerCapita, `${id}.demandPerCapita`, { min: Number.MIN_VALUE });
    for (const key of ['imports', 'import', 'exports', 'export']) if (row[key] !== undefined) requireNumber(row[key], `${id}.${key}`);
    if (row.priceShock !== undefined) requireNumber(row.priceShock, `${id}.priceShock`, { min: -1, max: 10 });
  }
  if (input.policy !== undefined) validateFoodPolicy(input.policy, state.policy);
  return { global, regions };
}

function calculateRegion(region, input, state, transport) {
  const previous = region;
  const population = input.population ?? previous.population;
  const weather = input.weatherIndex ?? 1;
  const irrigation = input.irrigationIndex ?? 1;
  const fertilizer = input.fertilizerIndex ?? 1;
  const technology = input.technologyIndex ?? 1;
  const investment = input.farmInvestment ?? input.investment ?? 0;
  const laggedInvestment = nonNegative(previous.pendingInvestment);
  const investmentEffect = clamp(laggedInvestment / 1_000_000, 0, 0.25);
  const cultivatedGain = clamp(laggedInvestment / 2_000_000, 0, previous.arableLand * 0.02);
  const cultivatedLand = clamp(previous.cultivatedLand + cultivatedGain, 0, previous.arableLand);
  const yieldPerHectare = previous.yieldPerHectare * (1 + investmentEffect * 0.4);
  const annualProduction = cultivatedLand * yieldPerHectare * weather * irrigation * fertilizer * technology;
  const production = nonNegative(annualProduction / MONTHS_PER_YEAR);
  const demandWeight = input.demandWeight ?? 1;
  const demandPerCapita = input.demandPerCapita ?? state.demandPerCapita;
  const demand = population * demandPerCapita * demandWeight;
  const reserveTarget = demand * clamp(state.policy.reserveMonths, 0, 12);
  const inventoryBefore = previous.inventory;
  const spoilage = Math.min(inventoryBefore, inventoryBefore * previous.storageLossRate);
  const localAvailable = Math.max(0, inventoryBefore - spoilage + production);
  const explicitImports = input.imports ?? input.import ?? 0;
  const baseShortage = Math.max(0, demand + reserveTarget - localAvailable);
  const automaticImports = state.policy.autoImport ? Math.min(baseShortage, previous.importCapacity) : 0;
  const requestedImports = explicitImports + automaticImports;
  const transportCapacity = transport?.capacityTonnesPerMonth ?? Number.POSITIVE_INFINITY;
  const imports = Math.min(requestedImports, transportCapacity);
  const availableBeforeTrade = localAvailable + imports;
  const requestedExports = input.exports ?? input.export ?? 0;
  const exportable = Math.max(0, availableBeforeTrade - demand - reserveTarget);
  const remainingTransportCapacity = Math.max(0, transportCapacity - imports);
  const exports = Math.min(requestedExports, exportable, remainingTransportCapacity);
  const afterTrade = Math.max(0, availableBeforeTrade - exports);
  const servedDemand = Math.min(afterTrade, demand);
  const shortage = Math.max(0, demand - servedDemand);
  const excess = Math.max(0, afterTrade - servedDemand);
  const waste = Math.max(0, excess - previous.storageCapacity);
  const endingInventory = Math.max(0, excess - waste);
  const shortageRatio = demand > EPS ? shortage / demand : 0;
  const supplyRatio = demand > EPS ? endingInventory / demand : 1;
  const pricePressure = shortageRatio * 0.9 - clamp(supplyRatio - 0.5, -0.5, 1) * 0.12;
  const priceShock = finite(input.priceShock, 0);
  const priceIndex = clamp(previous.priceIndex * (1 + pricePressure + priceShock), state.policy.priceFloor, state.policy.priceCeiling);
  const security = demand > EPS ? servedDemand / demand : 1;
  const last = {
    periodKey: state.periodKey,
    inventoryBefore: round(inventoryBefore), production: round(production), imports: round(imports), exports: round(exports),
    demand: round(demand), servedDemand: round(servedDemand), shortage: round(shortage), spoilage: round(spoilage),
    waste: round(waste), endingInventory: round(endingInventory), priceIndex: round(priceIndex), security: round(security),
    transportedTonnes: round(imports + exports),
    routeCostUnits: round(transport ? (imports + exports) * transport.routeKm * transport.logisticsCostIndex / 100 : 0),
  };
  return {
    ...previous,
    population,
    cultivatedLand: round(cultivatedLand),
    yieldPerHectare: round(yieldPerHectare),
    inventory: round(endingInventory),
    priceIndex: round(priceIndex),
    pendingInvestment: round(investment),
    last,
  };
}

function nationalSummary(regions) {
  const rows = Object.values(regions);
  const total = key => rows.reduce((sum, region) => sum + nonNegative(region.last[key]), 0);
  const demand = total('demand');
  const servedDemand = total('servedDemand');
  const imports = total('imports');
  const weightedPrice = rows.reduce((sum, region) => sum + region.last.priceIndex * region.last.demand, 0) / Math.max(EPS, demand);
  return {
    demand: round(demand), production: round(total('production')), imports: round(imports), exports: round(total('exports')),
    servedDemand: round(servedDemand), shortage: round(total('shortage')), spoilage: round(total('spoilage')), waste: round(total('waste')),
    endingInventory: round(rows.reduce((sum, region) => sum + region.inventory, 0)), priceIndex: round(weightedPrice || 100),
    transportedTonnes: round(total('transportedTonnes')), routeCostUnits: round(total('routeCostUnits')),
    importDependency: round(imports / Math.max(EPS, servedDemand)), foodSecurity: round(servedDemand / Math.max(EPS, demand)),
    cultivatedLand: round(rows.reduce((sum, region) => sum + region.cultivatedLand, 0)),
  };
}

/** Advance exactly one closed world month. Replaying a period is idempotent. */
export function advanceFoodMonth(previous, periodKey, input = {}) {
  validateFoodSystem(previous);
  requirePeriod(periodKey);
  requireObject(input, 'food period input');
  const { global: globalInputs, regions: regionInputs } = validateFoodStepInput(input, previous);
  const life = input.lifeTransport === undefined
    ? null
    : validateLifeFreightInput(input.lifeTransport, Object.keys(previous.regions));
  if (periodKey === previous.periodKey || previous.receipts[periodKey]) {
    const inputHash = stableHash(input);
    const prior = previous.receipts[periodKey];
    if (prior && prior.inputHash !== inputHash) throw new Error('food period input conflicts with receipt');
    return { state: deepClone(previous), receipt: prior ?? { periodKey, replayed: true }, replayed: true };
  }
  if (periodKey < previous.periodKey) throw new RangeError('food period cannot move backward');
  const next = deepClone(previous);
  const simulationState = { ...previous, periodKey, policy: { ...previous.policy, ...(input.policy ?? {}) } };
  const regions = {};
  for (const [id, region] of Object.entries(previous.regions)) {
    regions[id] = calculateRegion(region, { ...globalInputs, ...(regionInputs[id] ?? {}) }, simulationState, life?.regions[id]);
  }
  next.periodKey = periodKey;
  next.periodIndex += 1;
  next.regions = regions;
  next.national = nationalSummary(regions);
  next.history.push({ periodKey, national: deepClone(next.national) });
  next.history = next.history.slice(-240);
  const inputHash = stableHash(input);
  const stateHash = stableHash({ periodKey, national: next.national, regions: next.regions });
  const receipt = Object.freeze({
    periodKey, inputHash, stateHash, replayed: false,
    sourceEvents: life ? [{ schema: life.schema, version: life.version, sourceRevision: life.sourceRevision, eventId: life.eventId, worldMs: life.worldMs }] : []
  });
  next.receipts[periodKey] = receipt;
  validateFoodSystem(next);
  return { state: next, receipt, replayed: false };
}

export function foodSummary(state) {
  validateFoodSystem(state);
  return { schema: FOOD_SCHEMA, version: FOOD_VERSION, periodKey: state.periodKey, periodIndex: state.periodIndex, currency: state.currency, units: deepClone(state.units), inputSources: deepClone(state.inputSources), ...deepClone(state.national) };
}

