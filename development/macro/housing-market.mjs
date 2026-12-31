/**
 * Deterministic aggregate housing and real-estate market simulator.
 *
 * Each region keeps housing stocks and financial aggregates. The model does
 * not create individual properties or residents, and every closed period has
 * an auditable stock-flow receipt.
 */

export const HOUSING_SCHEMA = 'xile-housing-market/1';
export const HOUSING_VERSION = 1;

const EPS = 1e-9;
const MAX_HISTORY = 240;
const MAX_EVENT_RECEIPTS = 100_000;
const EVENT_RECEIPT_MONTHS = 240;
const PERIOD_RECEIPT_MONTHS = 240;
const clone = value => structuredClone(value);
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = (value, fallback = 0) => Math.max(0, finite(value, fallback));
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = (value, places = 4) => {
  const p = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * p) / p;
};
const sum = values => values.reduce((total, value) => total + finite(value), 0);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function requirePeriod(periodKey) {
  if (typeof periodKey !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey)) throw new TypeError('periodKey must be YYYY-MM');
  return periodKey;
}

function monthOrdinal(periodKey) {
  requirePeriod(periodKey);
  const [year, month] = periodKey.split('-').map(Number);
  return year * 12 + month;
}

function stable(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
}

function stableHash(value) {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(stable(value))) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

function normaliseRegion(input, index) {
  if (!input || typeof input !== 'object') throw new TypeError('housing region must be an object');
  const id = String(input.id ?? input.districtId ?? `region-${index + 1}`);
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) throw new TypeError('housing region id is invalid');
  if (input.tier && input.tier !== 'district') throw new TypeError(`housing input must use district rows, received ${input.tier}`);
  if (input.populationScope === 'administrative-city') throw new TypeError('administrative city population is not a district housing input');
  const population = Math.round(nonNegative(input.population));
  const households = Math.max(0, Math.round(nonNegative(input.households, population / 2.7)));
  const units = Math.max(0, Math.round(nonNegative(input.housingUnits, households * 1.02)));
  const occupiedUnits = clamp(Math.round(nonNegative(input.occupiedUnits, Math.min(units, households))), 0, units);
  const hasSettlementSplit = Number.isFinite(input.urban) || Number.isFinite(input.rural);
  const urban = hasSettlementSplit
    ? Number.isFinite(input.urban) ? Math.round(nonNegative(input.urban)) : Math.max(0, population - Math.round(nonNegative(input.rural)))
    : null;
  const rural = hasSettlementSplit
    ? Number.isFinite(input.rural) ? Math.round(nonNegative(input.rural)) : Math.max(0, population - urban)
    : null;
  if (hasSettlementSplit && Math.abs(urban + rural - population) > 1) throw new RangeError(`urban and rural population do not reconcile in ${id}`);
  const adjustedRural = hasSettlementSplit ? Math.max(0, population - urban) : null;
  const renterShare = clamp(nonNegative(input.renterShare, 0.35), 0, 1);
  const housingDemand = Math.max(0, Math.round(nonNegative(input.housingDemand, households)));
  const rentalDemand = Math.round(housingDemand * renterShare);
  return {
    id,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : id,
    tier: input.tier ?? 'district',
    population,
    urban,
    rural: adjustedRural,
    households,
    housingUnits: units,
    occupiedUnits,
    pipelineUnits: Math.round(nonNegative(input.pipelineUnits)),
    constructionCapacity: Math.max(0, Math.round(nonNegative(input.constructionCapacity, Math.max(1, households * 0.01)))),
    demolitionRate: clamp(nonNegative(input.demolitionRate, 0.001), 0, 0.1),
    medianRent: nonNegative(input.medianRent, 700),
    medianPrice: nonNegative(input.medianPrice, 180_000),
    averageIncome: nonNegative(input.averageIncome, 2_400),
    mortgageDebt: nonNegative(input.mortgageDebt),
    mortgageRate: clamp(nonNegative(input.mortgageRate, 0.04), 0, 1),
    landAvailable: nonNegative(input.landAvailable, Math.max(0, units * 0.002)),
    renterShare,
    last: {
      completions: 0, demolitions: 0, constructionStarts: 0, shortage: Math.max(0, housingDemand - units),
      vacancyRate: units ? (units - occupiedUnits) / units : 0,
      rentGrowth: 0, priceGrowth: 0, housingBurden: 0,
      housingDemand, rentalDemand, purchaseDemand: housingDemand - rentalDemand,
      urbanHousingDemand: hasSettlementSplit ? Math.round(housingDemand * urban / Math.max(1, population)) : null,
      ruralHousingDemand: hasSettlementSplit ? housingDemand - Math.round(housingDemand * urban / Math.max(1, population)) : null,
      developmentInvestment: 0,
      mortgageOriginations: 0, mortgagePayments: 0,
      mortgageDebtService: 0, debtToIncome: 0,
    },
  };
}

const DEFAULT_POLICY = Object.freeze({
  targetVacancy: 0.04,
  renterShareDefault: 0.35,
  rentGrowthCap: 0.08,
  annualMortgageRate: 0.04,
  constructionCostPerUnit: 180_000,
  maxConstructionPerMonth: 100_000,
  demolitionSubsidy: 0,
  affordableHousingShare: 0.1,
});

function normalisePolicy(policy = {}) {
  const value = { ...DEFAULT_POLICY, ...(policy || {}) };
  value.targetVacancy = clamp(nonNegative(value.targetVacancy), 0, 0.5);
  value.renterShareDefault = clamp(nonNegative(value.renterShareDefault, DEFAULT_POLICY.renterShareDefault), 0, 1);
  value.rentGrowthCap = clamp(nonNegative(value.rentGrowthCap), 0.005, 0.4);
  value.annualMortgageRate = clamp(nonNegative(value.annualMortgageRate), 0, 1);
  value.constructionCostPerUnit = Math.max(1, Math.round(nonNegative(value.constructionCostPerUnit, DEFAULT_POLICY.constructionCostPerUnit)));
  value.maxConstructionPerMonth = Math.max(1, Math.round(nonNegative(value.maxConstructionPerMonth, DEFAULT_POLICY.maxConstructionPerMonth)));
  value.demolitionSubsidy = nonNegative(value.demolitionSubsidy);
  value.affordableHousingShare = clamp(nonNegative(value.affordableHousingShare), 0, 1);
  return value;
}

function regionInput(input, id) {
  const value = input?.regions?.[id] ?? input?.byRegion?.[id] ?? {};
  return value && typeof value === 'object' ? value : {};
}

function housingEvents(events, regionRows, previousEventReceipts = {}, periodKey, worldMs) {
  if (events == null) events = [];
  if (!Array.isArray(events)) throw new TypeError('housing events must be an array');
  const known = new Set(regionRows.map(row => row.id));
  const seen = new Map();
  const receipts = {};
  const effects = {};
  const keys = {
    'construction-starts': 'constructionStarts',
    completions: 'completions',
    demolitions: 'demolitions',
    'housing-demand': 'housingDemand',
  };
  for (const event of events) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) throw new TypeError('housing event must be an object');
    const eventId = String(event.eventId ?? '').trim();
    if (!eventId) throw new TypeError('housing eventId is required');
    const kind = String(event.kind ?? '');
    const key = keys[kind];
    if (!key) throw new TypeError(`unsupported housing event kind ${kind}`);
    const regionId = String(event.districtId ?? event.regionId ?? '');
    if (!known.has(regionId)) throw new Error(`unknown housing event district ${regionId}`);
    const count = Number(event.units ?? event.households ?? event.amount);
    if (!Number.isSafeInteger(count) || count < 0) throw new TypeError('housing event count must be a non-negative safe integer');
    const version = String(event.version ?? '').trim();
    const sourceRevision = String(event.sourceRevision ?? '').trim();
    const eventPeriodKey = String(event.periodKey ?? '');
    requirePeriod(eventPeriodKey);
    const eventWorldMs = Number(event.worldMs);
    if (!version || !sourceRevision || !Number.isSafeInteger(eventWorldMs) || eventWorldMs < 0) throw new TypeError('housing event version, sourceRevision and worldMs are required');
    if (Number.isSafeInteger(worldMs) && eventWorldMs > worldMs) throw new RangeError('housing event is from the future');
    const expectedUnit = kind === 'housing-demand' ? 'households' : 'housing-units';
    if (event.unit !== expectedUnit) throw new TypeError(`housing event ${kind} requires unit ${expectedUnit}`);
    const inputHash = stableHash({ eventId, version, sourceRevision, periodKey: eventPeriodKey, worldMs: eventWorldMs,
      kind, regionId, count, unit: event.unit });
    if (seen.has(eventId)) {
      if (seen.get(eventId) !== inputHash) throw new Error(`housing eventId conflict: ${eventId}`);
      continue;
    }
    seen.set(eventId, inputHash);
    const prior = previousEventReceipts[eventId];
    if (prior) {
      if (prior.inputHash !== inputHash) throw new Error(`housing eventId conflict: ${eventId}`);
      continue;
    }
    if (eventPeriodKey !== periodKey) throw new RangeError(`unseen housing event must match period ${periodKey}`);
    receipts[eventId] = { inputHash, periodKey: eventPeriodKey, worldMs: eventWorldMs, sourceRevision, version, regionId, kind, count, unit: event.unit };
    if (!effects[regionId]) effects[regionId] = {};
    effects[regionId][key] = (effects[regionId][key] ?? 0) + count;
  }
  return { receipts, effects };
}

function pruneEventReceipts(receipts, periodKey) {
  const current = monthOrdinal(periodKey);
  return Object.fromEntries(Object.entries(receipts ?? {}).filter(([, receipt]) => {
    if (!receipt.periodKey) return true;
    const age = current - monthOrdinal(receipt.periodKey);
    return age >= 0 && age < EVENT_RECEIPT_MONTHS;
  }));
}

function prunePeriodReceipts(receipts, periodKey) {
  const current = monthOrdinal(periodKey);
  return Object.fromEntries(Object.entries(receipts ?? {}).filter(([key]) => {
    const age = current - monthOrdinal(key);
    return age >= 0 && age < PERIOD_RECEIPT_MONTHS;
  }));
}

function validateRegion(row) {
  for (const key of ['population', 'households', 'housingUnits', 'occupiedUnits', 'pipelineUnits', 'constructionCapacity', 'medianRent', 'medianPrice', 'averageIncome', 'mortgageDebt']) {
    if (!Number.isFinite(row[key]) || row[key] < -EPS) throw new TypeError(`invalid housing ${key}`);
  }
  if (row.occupiedUnits > row.housingUnits + EPS) throw new Error(`housing occupancy exceeds stock in ${row.id}`);
  if (row.pipelineUnits < -EPS || row.mortgageDebt < -EPS) throw new Error(`negative housing stock in ${row.id}`);
  if (!Number.isFinite(row.mortgageRate) || row.mortgageRate < -EPS || row.mortgageRate > 1 + EPS) throw new TypeError(`invalid housing mortgageRate in ${row.id}`);
  if (!row.last || typeof row.last !== 'object') throw new TypeError(`invalid housing period flow in ${row.id}`);
  for (const key of ['completions', 'demolitions', 'constructionStarts', 'shortage', 'vacancyRate', 'rentGrowth', 'priceGrowth', 'housingBurden', 'housingDemand', 'rentalDemand', 'purchaseDemand', 'developmentInvestment', 'mortgageOriginations', 'mortgagePayments', 'mortgageDebtService', 'debtToIncome']) {
    if (!Number.isFinite(row.last[key])) throw new TypeError(`invalid housing ${key} in ${row.id}`);
  }
  for (const key of ['population', 'households', 'housingUnits', 'occupiedUnits', 'pipelineUnits', 'constructionCapacity', 'medianRent', 'medianPrice', 'averageIncome', 'mortgageDebt', 'renterShare']) {
    if (row[key] < -EPS) throw new Error(`negative housing ${key} in ${row.id}`);
  }
  for (const key of ['completions', 'demolitions', 'constructionStarts', 'shortage', 'housingDemand', 'rentalDemand', 'purchaseDemand', 'developmentInvestment', 'mortgageOriginations', 'mortgagePayments', 'mortgageDebtService', 'debtToIncome']) {
    if (row.last[key] < -EPS) throw new Error(`negative housing ${key} in ${row.id}`);
  }
  if (row.urban != null && (!Number.isFinite(row.urban) || row.urban < 0)) throw new TypeError(`invalid urban population in ${row.id}`);
  if (row.rural != null && (!Number.isFinite(row.rural) || row.rural < 0)) throw new TypeError(`invalid rural population in ${row.id}`);
  if (row.urban != null && row.rural != null && Math.abs(row.urban + row.rural - row.population) > 1) throw new Error(`urban/rural population does not reconcile in ${row.id}`);
  if (Math.abs(row.last.rentalDemand + row.last.purchaseDemand - row.last.housingDemand) > 0.01) throw new Error(`tenure demand does not reconcile in ${row.id}`);
  if (row.last.vacancyRate < -EPS || row.last.vacancyRate > 1 + EPS) throw new RangeError(`invalid housing vacancy rate in ${row.id}`);
  if (row.last.urbanHousingDemand != null && (!Number.isFinite(row.last.urbanHousingDemand) || row.last.urbanHousingDemand < -EPS)) throw new TypeError(`invalid urban housing demand in ${row.id}`);
  if (row.last.ruralHousingDemand != null && (!Number.isFinite(row.last.ruralHousingDemand) || row.last.ruralHousingDemand < -EPS)) throw new TypeError(`invalid rural housing demand in ${row.id}`);
  if (row.last.urbanHousingDemand != null && Math.abs(row.last.urbanHousingDemand + row.last.ruralHousingDemand - row.last.housingDemand) > 0.01) throw new Error(`urban/rural housing demand does not reconcile in ${row.id}`);
}

export function validateHousingMarket(state) {
  if (!state || state.schema !== HOUSING_SCHEMA || state.version !== HOUSING_VERSION) throw new TypeError('invalid housing schema');
  requirePeriod(state.periodKey);
  if (!state.regions || typeof state.regions !== 'object' || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('housing state incomplete');
  if (state.eventReceipts != null && typeof state.eventReceipts !== 'object') throw new TypeError('housing event receipts invalid');
  const ids = new Set();
  for (const row of Object.values(state.regions)) {
    if (ids.has(row.id)) throw new Error(`duplicate housing region ${row.id}`);
    ids.add(row.id);
    validateRegion(row);
  }
  if (!state.national || !Number.isFinite(state.national.housingUnits) || !Number.isFinite(state.national.shortage)
    || state.national.housingUnits < -EPS || state.national.shortage < -EPS) throw new TypeError('invalid housing national summary');
  return true;
}

export function createHousingMarket({ regions = [], periodKey = '2026-01', policy = {}, currency = '联邦币' } = {}) {
  requirePeriod(periodKey);
  const source = regions.length ? regions : [
    { id: 'central', name: '中央区住房市场', population: 120000, households: 47000, housingUnits: 47000, medianRent: 920, medianPrice: 260000, averageIncome: 3200, constructionCapacity: 520 },
    { id: 'harbor', name: '南湾区住房市场', population: 76000, households: 29000, housingUnits: 29000, medianRent: 720, medianPrice: 210000, averageIncome: 2800, constructionCapacity: 320 },
    { id: 'ridge', name: '北岭区住房市场', population: 48000, households: 20500, housingUnits: 20500, medianRent: 560, medianPrice: 160000, averageIncome: 2400, constructionCapacity: 180 },
  ];
  const map = {};
  const policyState = normalisePolicy(policy);
  for (const [index, value] of source.entries()) {
    const row = normaliseRegion({ ...value, renterShare: value.renterShare ?? policyState.renterShareDefault }, index);
    if (own(map, row.id)) throw new Error(`duplicate housing region ${row.id}`);
    map[row.id] = row;
  }
  const state = { schema: HOUSING_SCHEMA, version: HOUSING_VERSION, periodKey, periodIndex: 0, currency,
    policy: policyState, regions: map,
    national: { population: 0, urbanPopulation: 0, ruralPopulation: 0, housingUnits: 0, occupiedUnits: 0, households: 0, shortage: 0, completions: 0, demolitions: 0,
      vacancyRate: 0, medianRent: 0, medianPrice: 0, rentGrowth: 0, priceGrowth: 0, housingBurden: 0,
      mortgageDebt: 0, homeownershipRate: 0, constructionStarts: 0, housingDemand: 0,
      rentalDemand: 0, purchaseDemand: 0, urbanHousingDemand: 0, ruralHousingDemand: 0,
      developmentInvestment: 0, mortgageOriginations: 0, mortgagePayments: 0, debtToIncome: 0 }, history: [], receipts: {}, eventReceipts: {} };
  state.national = summarise(map);
  validateHousingMarket(state);
  return state;
}

function calculateRegion(previous, input, policy, months = 1) {
  const households = Math.max(0, Math.round(nonNegative(input.households, previous.households)));
  const population = Math.max(0, Math.round(nonNegative(input.population, previous.population)));
  let urban = input.urban == null ? previous.urban : Math.round(nonNegative(input.urban));
  let rural = input.rural == null ? previous.rural : Math.round(nonNegative(input.rural));
  if (input.urban != null && input.rural == null) rural = Math.max(0, population - urban);
  else if (input.rural != null && input.urban == null) urban = Math.max(0, population - rural);
  if (urban != null && rural != null) {
    if (input.urban == null && input.rural == null && previous.population > 0) {
      urban = Math.round(population * previous.urban / previous.population);
      rural = Math.max(0, population - urban);
    } else if (Math.abs(urban + rural - population) > 1) {
      throw new RangeError(`urban and rural population do not reconcile in ${previous.id}`);
    } else {
      rural = Math.max(0, population - urban);
    }
  }
  const incomeGrowth = clamp(finite(input.incomeGrowth, 0), -0.2, 0.2);
  const mortgageRate = clamp(nonNegative(input.mortgageRate, policy.annualMortgageRate), 0, 1);
  const investment = nonNegative(input.developmentInvestment ?? input.constructionInvestment);
  const startsFromInvestment = Math.floor(investment / policy.constructionCostPerUnit);
  const starts = Math.min(policy.maxConstructionPerMonth, previous.constructionCapacity, Math.max(0, Math.round(nonNegative(input.constructionStarts, previous.pipelineUnits * 0.15) + startsFromInvestment + nonNegative(input.eventConstructionStarts))));
  const pipeline = previous.pipelineUnits + starts;
  const completions = Math.min(pipeline, Math.max(0, Math.round(nonNegative(input.completions, pipeline * clamp(nonNegative(input.completionRate, 0.25), 0, 1)) + nonNegative(input.eventCompletions))));
  const baseDemolitions = Math.floor(previous.housingUnits * previous.demolitionRate * months);
  const demolitions = Math.min(previous.housingUnits, Math.max(0, Math.round(nonNegative(input.demolitions, baseDemolitions) + nonNegative(input.eventDemolitions))));
  const housingUnits = Math.max(0, previous.housingUnits + completions - demolitions);
  const pipelineUnits = Math.max(0, pipeline - completions);
  const demandShock = clamp(finite(input.demandShock, 0), -0.5, 1);
  const housingDemand = Math.max(0, Math.round(households * (1 + demandShock) + nonNegative(input.eventHousingDemand)));
  const occupiedUnits = Math.min(housingUnits, housingDemand);
  const shortage = Math.max(0, housingDemand - occupiedUnits);
  const vacancyRate = housingUnits > 0 ? (housingUnits - occupiedUnits) / housingUnits : 0;
  const renterShare = clamp(nonNegative(input.renterShare, previous.renterShare ?? policy.renterShareDefault), 0, 1);
  const rentalDemand = Math.round(housingDemand * renterShare);
  const purchaseDemand = housingDemand - rentalDemand;
  const urbanHousingDemand = urban != null && rural != null
    ? Math.round(housingDemand * urban / Math.max(1, population)) : null;
  const ruralHousingDemand = urbanHousingDemand == null ? null : housingDemand - urbanHousingDemand;
  const pressure = (vacancyRate - policy.targetVacancy) * -1;
  const rentGrowth = clamp(pressure * 0.07 + incomeGrowth * 0.25 + demandShock * 0.03, -0.08, policy.rentGrowthCap);
  const medianRent = Math.max(0, previous.medianRent * (1 + rentGrowth));
  const priceGrowth = clamp(rentGrowth * 0.72 - (mortgageRate - previous.mortgageRate) * 0.22 + investment / Math.max(1, previous.medianPrice * housingUnits) * 0.05, -0.12, 0.15);
  const medianPrice = Math.max(0, previous.medianPrice * (1 + priceGrowth));
  const mortgageOriginations = Math.max(0, Math.round(Math.max(0, completions - demolitions) * medianPrice * clamp(nonNegative(input.homePurchaseRate, 0.012), 0, 0.2)));
  const mortgagePayments = Math.min(previous.mortgageDebt, Math.max(0, previous.mortgageDebt * mortgageRate * Math.max(1, months) / 12 * 0.08));
  const mortgageDebt = Math.max(0, previous.mortgageDebt + mortgageOriginations - mortgagePayments);
  const averageIncome = Math.max(0, previous.averageIncome * (1 + incomeGrowth));
  const housingBurden = averageIncome > EPS ? medianRent / averageIncome : medianRent > EPS ? 1 : 0;
  const mortgageDebtService = mortgageDebt * mortgageRate / 12;
  const debtToIncome = mortgageDebt / Math.max(1, households * averageIncome * 12);
  const homeownershipRate = clamp(1 - renterShare, 0, 1);
  const last = {
    completions, demolitions, constructionStarts: starts, shortage, vacancyRate, rentGrowth, priceGrowth, housingBurden,
    housingDemand, rentalDemand, purchaseDemand, urbanHousingDemand, ruralHousingDemand,
    developmentInvestment: investment, mortgageOriginations, mortgagePayments, mortgageDebtService, debtToIncome,
  };
  return { ...previous, population, urban, rural, households, housingUnits, occupiedUnits, pipelineUnits, medianRent, medianPrice,
    averageIncome, mortgageDebt, mortgageRate, renterShare, last };
}

function summarise(regions) {
  const rows = Object.values(regions);
  const housingUnits = sum(rows.map(row => row.housingUnits));
  const occupiedUnits = sum(rows.map(row => row.occupiedUnits));
  const households = sum(rows.map(row => row.households));
  const weighted = (key, denominator = households) => rows.reduce((total, row) => total + row[key] * row.households, 0) / Math.max(EPS, denominator);
  const splitRows = rows.filter(row => row.urban != null && row.rural != null);
  const urbanHousingDemand = sum(rows.map(row => row.last.urbanHousingDemand ?? 0));
  const ruralHousingDemand = sum(rows.map(row => row.last.ruralHousingDemand ?? 0));
  return {
    population: round(sum(rows.map(row => row.population))),
    urbanPopulation: round(sum(splitRows.map(row => row.urban))),
    ruralPopulation: round(sum(splitRows.map(row => row.rural))),
    settlementSplitPopulation: round(sum(splitRows.map(row => row.population))),
    housingUnits: round(housingUnits), occupiedUnits: round(occupiedUnits), households: round(households),
    shortage: round(sum(rows.map(row => row.last.shortage))), housingDemand: round(sum(rows.map(row => row.last.housingDemand))),
    rentalDemand: round(sum(rows.map(row => row.last.rentalDemand))),
    purchaseDemand: round(sum(rows.map(row => row.last.purchaseDemand))),
    urbanHousingDemand: round(urbanHousingDemand), ruralHousingDemand: round(ruralHousingDemand),
    completions: round(sum(rows.map(row => row.last.completions))),
    demolitions: round(sum(rows.map(row => row.last.demolitions))), constructionStarts: round(sum(rows.map(row => row.last.constructionStarts))),
    developmentInvestment: round(sum(rows.map(row => row.last.developmentInvestment))),
    mortgageOriginations: round(sum(rows.map(row => row.last.mortgageOriginations))),
    mortgagePayments: round(sum(rows.map(row => row.last.mortgagePayments))),
    vacancyRate: round(housingUnits > 0 ? (housingUnits - occupiedUnits) / housingUnits : 0), medianRent: round(weighted('medianRent')),
    medianPrice: round(weighted('medianPrice')),
    rentGrowth: round(rows.reduce((total, row) => total + row.last.rentGrowth * row.households, 0) / Math.max(EPS, households)),
    priceGrowth: round(rows.reduce((total, row) => total + row.last.priceGrowth * row.households, 0) / Math.max(EPS, households)),
    housingBurden: round(rows.reduce((total, row) => total + row.last.housingBurden * row.households, 0) / Math.max(EPS, households)),
    mortgageDebt: round(sum(rows.map(row => row.mortgageDebt))),
    debtToIncome: round(rows.reduce((total, row) => total + row.last.debtToIncome * row.households, 0) / Math.max(EPS, households)),
    homeownershipRate: round(clamp(1 - weighted('renterShare'), 0, 1)),
  };
}

/** Advance exactly one closed month. Replaying a period is idempotent. */
export function advanceHousingMonth(previous, periodKey, input = {}) {
  validateHousingMarket(previous);
  requirePeriod(periodKey);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('housing input must be an object');
  const inputHash = stableHash({ periodKey, input });
  if (previous.receipts[periodKey]) {
    if (previous.receipts[periodKey].inputHash !== inputHash) throw new Error('housing period input conflicts with receipt');
    return { state: clone(previous), receipt: { ...previous.receipts[periodKey], replayed: true }, replayed: true };
  }
  if (periodKey <= previous.periodKey) throw new RangeError('housing period must move forward');
  const next = clone(previous);
  next.policy = normalisePolicy({ ...previous.policy, ...(input.policy ?? {}) });
  const months = clamp(nonNegative(input.months, 1), 1, 12);
  const eventResult = housingEvents(input.events, Object.values(previous.regions), previous.eventReceipts ?? {}, periodKey, input.worldMs);
  const retainedEventReceipts = pruneEventReceipts(previous.eventReceipts ?? {}, periodKey);
  if (Object.keys(retainedEventReceipts).length + Object.keys(eventResult.receipts).length > MAX_EVENT_RECEIPTS) {
    throw new RangeError('housing event receipt retention capacity reached');
  }
  const regions = {};
  for (const [id, row] of Object.entries(previous.regions)) {
    const effects = eventResult.effects[id] ?? {};
    regions[id] = calculateRegion(row, {
      ...regionInput(input, id),
      eventConstructionStarts: effects.constructionStarts ?? 0,
      eventCompletions: effects.completions ?? 0,
      eventDemolitions: effects.demolitions ?? 0,
      eventHousingDemand: effects.housingDemand ?? 0,
    }, next.policy, months);
  }
  next.periodKey = periodKey;
  next.periodIndex += 1;
  next.regions = regions;
  next.national = summarise(regions);
  next.eventReceipts = { ...retainedEventReceipts, ...eventResult.receipts };
  next.history.push({
    periodKey,
    national: clone(next.national),
    districts: Object.values(regions).sort((left, right) => left.id.localeCompare(right.id)).map(row => ({
      districtId: row.id,
      population: row.population,
      urban: row.urban,
      rural: row.rural,
      households: row.households,
      housingUnits: row.housingUnits,
      occupiedUnits: row.occupiedUnits,
      shortage: row.last.shortage,
      housingDemand: row.last.housingDemand,
      rentalDemand: row.last.rentalDemand,
      purchaseDemand: row.last.purchaseDemand,
      vacancyRate: row.last.vacancyRate,
      medianRent: row.medianRent,
      medianPrice: row.medianPrice,
      mortgageDebt: row.mortgageDebt,
    })),
  });
  next.history = next.history.slice(-MAX_HISTORY);
  const receipt = Object.freeze({
    periodKey,
    inputHash,
    outputHash: stableHash({ periodKey, national: next.national, regions }),
    revision: next.periodIndex,
    stockFlows: Object.fromEntries(Object.entries(regions).map(([id, row]) => [id, {
      openingUnits: previous.regions[id].housingUnits,
      constructionStarts: row.last.constructionStarts,
      completions: row.last.completions,
      demolitions: row.last.demolitions,
      closingUnits: row.housingUnits,
      openingPipelineUnits: previous.regions[id].pipelineUnits,
      closingPipelineUnits: row.pipelineUnits,
      openingOccupiedUnits: previous.regions[id].occupiedUnits,
      closingOccupiedUnits: row.occupiedUnits,
      housingDemand: row.last.housingDemand,
      rentalDemand: row.last.rentalDemand,
      purchaseDemand: row.last.purchaseDemand,
      vacancyRate: row.last.vacancyRate,
      mortgageOriginations: row.last.mortgageOriginations,
      mortgagePayments: row.last.mortgagePayments,
    }])),
    appliedEventIds: Object.keys(eventResult.receipts),
    replayed: false,
  });
  next.receipts = { ...prunePeriodReceipts(next.receipts, periodKey), [periodKey]: receipt };
  validateHousingMarket(next);
  return { state: next, receipt, replayed: false };
}

export function housingSummary(state) {
  validateHousingMarket(state);
  return {
    schema: HOUSING_SCHEMA,
    version: HOUSING_VERSION,
    periodKey: state.periodKey,
    periodIndex: state.periodIndex,
    currency: state.currency,
    ...clone(state.national),
    districts: Object.values(state.regions).map(row => ({
      districtId: row.id,
      population: row.population,
      urban: row.urban,
      rural: row.rural,
      households: row.households,
      housingUnits: row.housingUnits,
      occupiedUnits: row.occupiedUnits,
      pipelineUnits: row.pipelineUnits,
      shortage: row.last.shortage,
      housingDemand: row.last.housingDemand,
      rentalDemand: row.last.rentalDemand,
      purchaseDemand: row.last.purchaseDemand,
      urbanHousingDemand: row.last.urbanHousingDemand,
      ruralHousingDemand: row.last.ruralHousingDemand,
      vacancyRate: row.last.vacancyRate,
      medianRent: row.medianRent,
      medianPrice: row.medianPrice,
      averageIncome: row.averageIncome,
      mortgageDebt: row.mortgageDebt,
    })).sort((left, right) => left.districtId.localeCompare(right.districtId)),
  };
}

export { stableHash };
