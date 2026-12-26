/**
 * Aggregate food, agriculture and supply-chain simulation.
 *
 * The model operates on regional stocks and flows. It keeps enough accounting
 * detail to explain food prices, shortages, imports, storage loss and farm
 * investment without creating a per-resident or per-product simulation.
 */

export const FOOD_SCHEMA = 'xile-food/1';
export const FOOD_VERSION = 1;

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
    priceIndex: clamp(last.priceIndex, 1, 100000),
    security: clamp(last.security, 0, 1),
  };
}

function normaliseRegion(input, index) {
  if (!input || typeof input !== 'object') throw new TypeError('food region must be an object');
  const id = requireId(input.id ?? `region-${index + 1}`, 'food region id');
  const population = Math.max(0, Math.floor(finite(input.population)));
  const arableLand = nonNegative(input.arableLand);
  const cultivatedLand = clamp(input.cultivatedLand ?? arableLand * 0.7, 0, arableLand);
  const yieldPerHectare = nonNegative(input.yieldPerHectare ?? 4);
  const storageCapacity = nonNegative(input.storageCapacity ?? population * DEFAULT_DEMAND_PER_CAPITA * 2);
  const inventory = clamp(input.inventory ?? storageCapacity * 0.4, 0, storageCapacity * 10);
  const storageLossRate = clamp(input.storageLossRate ?? 0.015, 0, 0.2);
  const importCapacity = nonNegative(input.importCapacity ?? population * DEFAULT_DEMAND_PER_CAPITA * 0.15);
  const priceIndex = clamp(input.priceIndex ?? 100, 1, 100000);
  return {
    id,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : id,
    population,
    arableLand,
    cultivatedLand,
    yieldPerHectare,
    storageCapacity,
    inventory,
    storageLossRate,
    importCapacity,
    priceIndex,
    pendingInvestment: nonNegative(input.pendingInvestment),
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

export function createFoodSystem({ regions = [], periodKey = '2026-01', demandPerCapita = DEFAULT_DEMAND_PER_CAPITA, policy = {}, currency = 'federal-credit' } = {}) {
  requirePeriod(periodKey);
  if (!Number.isFinite(demandPerCapita) || demandPerCapita <= 0) throw new TypeError('demandPerCapita must be positive');
  const sourceRegions = regions.length ? regions : [
    { id: 'central', name: '中央区农业带', population: 120000, arableLand: 6500, cultivatedLand: 4700, yieldPerHectare: 4.2, storageCapacity: 3600, importCapacity: 550 },
    { id: 'harbor', name: '南湾区农业带', population: 76000, arableLand: 3000, cultivatedLand: 2100, yieldPerHectare: 3.8, storageCapacity: 2400, importCapacity: 420 },
    { id: 'ridge', name: '北岭区农业带', population: 48000, arableLand: 4700, cultivatedLand: 3300, yieldPerHectare: 3.4, storageCapacity: 1800, importCapacity: 260 },
  ];
  const regionRows = sourceRegions.map(normaliseRegion);
  const map = {};
  for (const region of regionRows) {
    if (own(map, region.id)) throw new Error(`duplicate food region ${region.id}`);
    map[region.id] = region;
  }
  const state = {
    schema: FOOD_SCHEMA,
    version: FOOD_VERSION,
    periodKey,
    periodIndex: 0,
    currency: typeof currency === 'string' && currency ? currency : 'federal-credit',
    demandPerCapita: finite(demandPerCapita, DEFAULT_DEMAND_PER_CAPITA),
    policy: { ...DEFAULT_POLICY, ...policy },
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

function regionInput(input, id) {
  const value = input?.regions?.[id] ?? input?.byRegion?.[id] ?? {};
  return value && typeof value === 'object' ? value : {};
}

function calculateRegion(region, input, state) {
  const previous = region;
  const weather = clamp(input.weatherIndex ?? 1, 0, 2);
  const irrigation = clamp(input.irrigationIndex ?? 1, 0, 2);
  const fertilizer = clamp(input.fertilizerIndex ?? 1, 0, 2);
  const technology = clamp(input.technologyIndex ?? 1, 0.25, 2);
  const investment = nonNegative(input.farmInvestment ?? input.investment ?? 0);
  const laggedInvestment = nonNegative(previous.pendingInvestment);
  const investmentEffect = clamp(laggedInvestment / 1_000_000, 0, 0.25);
  const cultivatedGain = clamp(laggedInvestment / 2_000_000, 0, previous.arableLand * 0.02);
  const cultivatedLand = clamp(previous.cultivatedLand + cultivatedGain, 0, previous.arableLand);
  const yieldPerHectare = previous.yieldPerHectare * (1 + investmentEffect * 0.4);
  const annualProduction = cultivatedLand * yieldPerHectare * weather * irrigation * fertilizer * technology;
  const production = nonNegative(annualProduction / MONTHS_PER_YEAR);
  const demandWeight = clamp(input.demandWeight ?? 1, 0.25, 3);
  const demandPerCapita = finite(input.demandPerCapita, state.demandPerCapita);
  const demand = nonNegative(previous.population * demandPerCapita * demandWeight);
  const reserveTarget = demand * clamp(state.policy.reserveMonths, 0, 12);
  const inventoryBefore = previous.inventory;
  const spoilage = Math.min(inventoryBefore, inventoryBefore * previous.storageLossRate);
  const localAvailable = Math.max(0, inventoryBefore - spoilage + production);
  const explicitImports = nonNegative(input.imports ?? input.import ?? 0);
  const baseShortage = Math.max(0, demand + reserveTarget - localAvailable);
  const automaticImports = state.policy.autoImport ? Math.min(baseShortage, previous.importCapacity) : 0;
  const imports = explicitImports + automaticImports;
  const availableBeforeTrade = localAvailable + imports;
  const requestedExports = nonNegative(input.exports ?? input.export ?? 0);
  const exportable = Math.max(0, availableBeforeTrade - demand - reserveTarget);
  const exports = Math.min(requestedExports, exportable);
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
  };
  return {
    ...previous,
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
    importDependency: round(imports / Math.max(EPS, servedDemand)), foodSecurity: round(servedDemand / Math.max(EPS, demand)),
    cultivatedLand: round(rows.reduce((sum, region) => sum + region.cultivatedLand, 0)),
  };
}

/** Advance exactly one closed world month. Replaying a period is idempotent. */
export function advanceFoodMonth(previous, periodKey, input = {}) {
  validateFoodSystem(previous);
  requirePeriod(periodKey);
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
  for (const [id, region] of Object.entries(previous.regions)) regions[id] = calculateRegion(region, regionInput(input, id), simulationState);
  next.periodKey = periodKey;
  next.periodIndex += 1;
  next.regions = regions;
  next.national = nationalSummary(regions);
  next.history.push({ periodKey, national: deepClone(next.national) });
  next.history = next.history.slice(-240);
  const inputHash = stableHash(input);
  const stateHash = stableHash({ periodKey, national: next.national, regions: next.regions });
  const receipt = Object.freeze({ periodKey, inputHash, stateHash, replayed: false });
  next.receipts[periodKey] = receipt;
  validateFoodSystem(next);
  return { state: next, receipt, replayed: false };
}

export function foodSummary(state) {
  validateFoodSystem(state);
  return { schema: FOOD_SCHEMA, version: FOOD_VERSION, periodKey: state.periodKey, periodIndex: state.periodIndex, currency: state.currency, ...deepClone(state.national) };
}

