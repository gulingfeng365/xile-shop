/**
 * Deterministic aggregate passenger transport and freight logistics model.
 *
 * Regions retain network stocks, demand, condition, congestion and costs. A
 * period is settled from population, jobs, economic output and explicit
 * infrastructure investment. No vehicle or resident is simulated.
 */

export const TRANSPORT_SCHEMA = 'xile-transport/1';
export const TRANSPORT_VERSION = 1;

const MAX_HISTORY = 240;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const clone = value => structuredClone(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const finiteOr = (value, fallback = 0) => finite(value) ? value : fallback;
const nonNegative = (value, fallback = 0) => finite(value) ? Math.max(0, value) : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, finiteOr(value, low)));
const round = (value, places = 6) => {
  const p = 10 ** places;
  return Math.round((finiteOr(value) + Number.EPSILON) * p) / p;
};
const integer = (value, name, min = 0) => {
  if (!Number.isSafeInteger(value) || value < min || value > MAX_SAFE) throw new TypeError(`${name} must be a safe integer`);
  return value;
};
const text = (value, name, max = 120) => {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) throw new TypeError(`${name} must be text`);
  return value;
};
const period = value => {
  text(value, 'periodKey', 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) throw new TypeError('periodKey must be YYYY-MM');
  return value;
};

function stable(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
}

function digest(value) {
  let hash = 2166136261;
  for (const char of stable(value)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

function id(value, name) {
  text(value, name, 80);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(value)) throw new TypeError(`${name} must be stable`);
  return value;
}

function normaliseRegion(input, index) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('transport region must be an object');
  const regionId = id(String(input.id ?? `region-${index + 1}`), 'region id');
  const population = integer(Math.round(nonNegative(input.population)), 'population');
  const jobs = integer(Math.round(nonNegative(input.jobs)), 'jobs');
  const roadKm = nonNegative(input.roadKm, Math.max(1, population / 250));
  const railKm = nonNegative(input.railKm, population / 1800);
  const transitCapacity = nonNegative(input.transitCapacity, population * 0.35);
  const freightCapacity = nonNegative(input.freightCapacity, Math.max(1, roadKm * 18 + railKm * 90));
  return {
    id: regionId,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : regionId,
    population,
    jobs,
    roadKm,
    railKm,
    transitCapacity,
    freightCapacity,
    roadCondition: clamp(nonNegative(input.roadCondition, 0.82), 0, 1),
    railCondition: clamp(nonNegative(input.railCondition, 0.78), 0, 1),
    transitCondition: clamp(nonNegative(input.transitCondition, 0.8), 0, 1),
    maintenanceBacklog: nonNegative(input.maintenanceBacklog),
    passengerDemand: nonNegative(input.passengerDemand),
    freightDemand: nonNegative(input.freightDemand),
    last: {
      passengerDemand: 0, passengerServed: 0, freightDemand: 0, freightMoved: 0,
      congestion: 0, travelTimeIndex: 1, logisticsCostIndex: 100,
      maintenanceCost: 0, maintenanceSpend: 0
    }
  };
}

function normalisePolicy(policy = {}) {
  const source = policy && typeof policy === 'object' && !Array.isArray(policy) ? policy : {};
  return {
    transitShare: clamp(nonNegative(source.transitShare, 0.42), 0.05, 0.95),
    freightRailShare: clamp(nonNegative(source.freightRailShare, 0.35), 0, 0.95),
    maintenancePriority: clamp(nonNegative(source.maintenancePriority, 0.7), 0, 1),
    congestionPrice: clamp(nonNegative(source.congestionPrice, 0), 0, 2),
    logisticsSubsidy: clamp(nonNegative(source.logisticsSubsidy, 0), 0, 0.5)
  };
}

function aggregate(regions) {
  const rows = Object.values(regions);
  const sum = key => rows.reduce((total, row) => total + nonNegative(row.last[key]), 0);
  const population = rows.reduce((total, row) => total + row.population, 0);
  const demand = sum('passengerDemand');
  const freightDemand = sum('freightDemand');
  const weighted = (key, weightKey = 'passengerDemand', fallback = 0) => {
    const denominator = rows.reduce((total, row) => total + nonNegative(row.last[weightKey]), 0);
    return denominator > 0 ? rows.reduce((total, row) => total + nonNegative(row.last[key]) * nonNegative(row.last[weightKey]), 0) / denominator : fallback;
  };
  return {
    population,
    roadKm: round(rows.reduce((total, row) => total + row.roadKm, 0)),
    railKm: round(rows.reduce((total, row) => total + row.railKm, 0)),
    transitCapacity: round(rows.reduce((total, row) => total + row.transitCapacity, 0)),
    freightCapacity: round(rows.reduce((total, row) => total + row.freightCapacity, 0)),
    passengerDemand: round(demand),
    passengerServed: round(sum('passengerServed')),
    freightDemand: round(freightDemand),
    freightMoved: round(sum('freightMoved')),
    passengerShortage: round(Math.max(0, demand - sum('passengerServed'))),
    freightShortage: round(Math.max(0, freightDemand - sum('freightMoved'))),
    congestion: round(weighted('congestion')),
    travelTimeIndex: round(weighted('travelTimeIndex', 'passengerDemand', 1)),
    logisticsCostIndex: round(weighted('logisticsCostIndex', 'freightDemand', 100)),
    maintenanceCost: round(sum('maintenanceCost')),
    maintenanceSpend: round(sum('maintenanceSpend')),
    reliability: round(weighted('reliability', 'passengerDemand', 1)),
    maintenanceBacklog: round(rows.reduce((total, row) => total + row.maintenanceBacklog, 0)),
    roadCondition: round(rows.reduce((total, row) => total + row.roadCondition * row.population, 0) / Math.max(1, population)),
    railCondition: round(rows.reduce((total, row) => total + row.railCondition * row.population, 0) / Math.max(1, population))
  };
}

function validateRegion(region) {
  id(region.id, 'region id');
  for (const key of ['population', 'jobs', 'roadKm', 'railKm', 'transitCapacity', 'freightCapacity', 'maintenanceBacklog']) {
    if (!finite(region[key]) || region[key] < 0) throw new TypeError(`invalid transport ${key}`);
  }
  for (const key of ['roadCondition', 'railCondition', 'transitCondition']) {
    if (!finite(region[key]) || region[key] < 0 || region[key] > 1) throw new TypeError(`invalid transport ${key}`);
  }
  return true;
}

export function validateTransportState(state) {
  if (!state || state.schema !== TRANSPORT_SCHEMA || state.version !== TRANSPORT_VERSION) throw new TypeError('invalid transport schema');
  period(state.periodKey);
  if (!Number.isInteger(state.periodIndex) || state.periodIndex < 0) throw new TypeError('invalid transport period index');
  if (!state.regions || typeof state.regions !== 'object' || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('transport state is incomplete');
  const seen = new Set();
  for (const region of Object.values(state.regions)) {
    validateRegion(region);
    if (seen.has(region.id)) throw new Error(`duplicate transport region ${region.id}`);
    seen.add(region.id);
  }
  if (!state.national || state.national.passengerDemand < 0 || state.national.freightDemand < 0) throw new TypeError('invalid transport national summary');
  return true;
}

export function createTransportState({ regions = [], periodKey = '2026-01', policy = {}, currency = '联邦币' } = {}) {
  period(periodKey);
  const source = regions.length ? regions : [
    { id: 'central', name: '中央区', population: 120000, jobs: 72000, roadKm: 480, railKm: 68, transitCapacity: 80000, freightCapacity: 14000 },
    { id: 'harbor', name: '南湾区', population: 76000, jobs: 41000, roadKm: 350, railKm: 30, transitCapacity: 42000, freightCapacity: 9500 },
    { id: 'ridge', name: '北岭区', population: 48000, jobs: 21000, roadKm: 290, railKm: 12, transitCapacity: 18000, freightCapacity: 6500 }
  ];
  const map = {};
  for (let index = 0; index < source.length; index += 1) {
    const row = normaliseRegion(source[index], index);
    if (map[row.id]) throw new Error(`duplicate transport region ${row.id}`);
    map[row.id] = row;
  }
  const state = { schema: TRANSPORT_SCHEMA, version: TRANSPORT_VERSION, periodKey, periodIndex: 0,
    currency: typeof currency === 'string' && currency ? currency : '联邦币', policy: normalisePolicy(policy), regions: map,
    national: aggregate(map), history: [], receipts: {} };
  validateTransportState(state);
  return state;
}

function inputForRegion(input, regionId) {
  const row = input?.regions?.[regionId] ?? input?.byRegion?.[regionId] ?? {};
  return row && typeof row === 'object' && !Array.isArray(row) ? row : {};
}

function settleRegion(previous, input, policy) {
  const row = clone(previous);
  const population = integer(Math.round(nonNegative(input.population, previous.population)), 'population');
  const jobs = integer(Math.round(nonNegative(input.jobs, previous.jobs)), 'jobs');
  const economicOutput = nonNegative(input.economicOutput);
  const passengerDemand = nonNegative(input.passengerDemand, population * 0.42 + jobs * 0.18) * (1 + clamp(finiteOr(input.populationGrowth), -0.2, 0.2));
  const transitCapacity = Math.max(1, row.transitCapacity * row.transitCondition);
  const roadCapacity = Math.max(1, row.roadKm * 180 * row.roadCondition);
  const transitDemand = passengerDemand * policy.transitShare;
  const roadDemand = passengerDemand - transitDemand;
  const transitCongestion = transitDemand / transitCapacity;
  const roadCongestion = roadDemand / roadCapacity;
  const congestion = clamp(Math.max(transitCongestion, roadCongestion), 0, 4);
  const passengerServed = Math.min(transitDemand, transitCapacity) + Math.min(roadDemand, roadCapacity);
  const freightDemand = nonNegative(input.freightDemand, economicOutput * 0.00025 + jobs * 0.22 + population * 0.04);
  const nominalRoadFreight = Math.max(0, row.roadKm * 18);
  const nominalRailFreight = Math.max(0, row.railKm * 90);
  const nominalFreight = Math.max(1, nominalRoadFreight + nominalRailFreight);
  const freightScale = row.freightCapacity / nominalFreight;
  const roadFreightCapacity = Math.max(0, nominalRoadFreight * freightScale * row.roadCondition);
  const railFreightCapacity = Math.max(0, nominalRailFreight * freightScale * row.railCondition);
  const roadFreightDemand = freightDemand * (1 - policy.freightRailShare);
  const railFreightDemand = freightDemand * policy.freightRailShare;
  const freightMoved = Math.min(roadFreightDemand, roadFreightCapacity) + Math.min(railFreightDemand, railFreightCapacity);
  const freightShortage = Math.max(0, freightDemand - freightMoved);
  const maintenanceCost = row.roadKm * 850 + row.railKm * 8000 + row.transitCapacity * 0.04;
  const investment = nonNegative(input.investment);
  const maintenanceSpend = Math.min(investment * policy.maintenancePriority, maintenanceCost + row.maintenanceBacklog);
  const construction = input.construction && typeof input.construction === 'object' ? input.construction : {};
  const newRoadKm = nonNegative(construction.roadKm);
  const newRailKm = nonNegative(construction.railKm);
  const newTransitCapacity = nonNegative(construction.transitCapacity);
  const backlog = Math.max(0, row.maintenanceBacklog + maintenanceCost - maintenanceSpend);
  const maintenanceRatio = maintenanceCost > 0 ? maintenanceSpend / maintenanceCost : 1;
  const roadCondition = clamp(row.roadCondition - 0.012 + maintenanceRatio * 0.018 + investment / 20_000_000, 0, 1);
  const railCondition = clamp(row.railCondition - 0.015 + maintenanceRatio * 0.022 + investment / 25_000_000, 0, 1);
  const transitCondition = clamp(row.transitCondition - 0.01 + maintenanceRatio * 0.016 + investment / 18_000_000, 0, 1);
  const travelTimeIndex = clamp(1 + congestion * 0.52 + (1 - roadCondition) * 0.2, 1, 8);
  const logisticsCostIndex = clamp(100 * (1 + congestion * 0.18 + freightShortage / Math.max(1, freightDemand) * 0.32 + (1 - Math.min(roadCondition, railCondition)) * 0.22 + policy.congestionPrice * congestion - policy.logisticsSubsidy), 40, 1000);
  const reliability = clamp((roadCondition + railCondition + transitCondition) / 3 - congestion * 0.06, 0, 1);
  row.population = population;
  row.jobs = jobs;
  row.roadKm = round(row.roadKm + newRoadKm);
  row.railKm = round(row.railKm + newRailKm);
  row.transitCapacity = round(row.transitCapacity + newTransitCapacity);
  row.freightCapacity = round(row.freightCapacity + newRoadKm * 18 + newRailKm * 90 + newTransitCapacity * 0.04);
  row.roadCondition = round(roadCondition);
  row.railCondition = round(railCondition);
  row.transitCondition = round(transitCondition);
  row.maintenanceBacklog = round(backlog);
  row.passengerDemand = round(passengerDemand);
  row.freightDemand = round(freightDemand);
  row.last = { passengerDemand: round(passengerDemand), passengerServed: round(passengerServed), freightDemand: round(freightDemand), freightMoved: round(freightMoved), congestion: round(congestion), travelTimeIndex: round(travelTimeIndex), logisticsCostIndex: round(logisticsCostIndex), maintenanceCost: round(maintenanceCost), maintenanceSpend: round(maintenanceSpend), reliability: round(reliability) };
  return row;
}

/** Advance exactly one closed transport/logistics month. */
export function advanceTransportMonth(previous, periodKey, input = {}) {
  validateTransportState(previous);
  period(periodKey);
  const inputHash = digest({ periodKey, input });
  const prior = previous.receipts[periodKey];
  if (prior) {
    if (prior.inputHash !== inputHash) throw new Error('transport period input conflict');
    return { state: clone(previous), receipt: { ...prior, replayed: true }, replayed: true };
  }
  if (periodKey <= previous.periodKey) throw new RangeError('transport period must move forward');
  const policy = normalisePolicy({ ...previous.policy, ...(input.policy ?? {}) });
  const next = clone(previous);
  const regions = {};
  for (const [regionId, region] of Object.entries(previous.regions)) regions[regionId] = settleRegion(region, inputForRegion(input, regionId), policy);
  next.periodKey = periodKey;
  next.periodIndex += 1;
  next.policy = policy;
  next.regions = regions;
  next.national = aggregate(regions);
  next.history.push({ periodKey, periodIndex: next.periodIndex, national: clone(next.national) });
  next.history = next.history.slice(-MAX_HISTORY);
  const outputHash = digest({ periodKey, national: next.national, regions: next.regions });
  const receipt = Object.freeze({ schema: TRANSPORT_SCHEMA, periodKey, periodIndex: next.periodIndex, inputHash, outputHash, replayed: false });
  next.receipts[periodKey] = receipt;
  validateTransportState(next);
  return { state: next, receipt, replayed: false };
}

export function transportSummary(state) {
  validateTransportState(state);
  return { schema: TRANSPORT_SCHEMA, version: TRANSPORT_VERSION, periodKey: state.periodKey, periodIndex: state.periodIndex, currency: state.currency, ...clone(state.national) };
}

export { stable };
