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
  const id = String(input.id ?? `region-${index + 1}`);
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) throw new TypeError('housing region id is invalid');
  const households = Math.max(1, Math.round(nonNegative(input.households, nonNegative(input.population, 0) / 2.7)));
  const units = Math.max(0, Math.round(nonNegative(input.housingUnits, households * 1.02)));
  const occupiedUnits = clamp(Math.round(nonNegative(input.occupiedUnits, Math.min(units, households))), 0, units);
  return {
    id,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : id,
    population: Math.round(nonNegative(input.population)),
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
    last: {
      completions: 0, demolitions: 0, constructionStarts: 0, shortage: 0,
      vacancyRate: units ? (units - occupiedUnits) / units : 0,
      rentGrowth: 0, priceGrowth: 0, housingBurden: 0,
      housingDemand: households, developmentInvestment: 0,
      mortgageOriginations: 0, mortgagePayments: 0,
      mortgageDebtService: 0, debtToIncome: 0,
    },
  };
}

const DEFAULT_POLICY = Object.freeze({
  targetVacancy: 0.04,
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

function validateRegion(row) {
  for (const key of ['population', 'households', 'housingUnits', 'occupiedUnits', 'pipelineUnits', 'constructionCapacity', 'medianRent', 'medianPrice', 'averageIncome', 'mortgageDebt']) {
    if (!Number.isFinite(row[key]) || row[key] < -EPS) throw new TypeError(`invalid housing ${key}`);
  }
  if (row.occupiedUnits > row.housingUnits + EPS) throw new Error(`housing occupancy exceeds stock in ${row.id}`);
  if (row.pipelineUnits < -EPS || row.mortgageDebt < -EPS) throw new Error(`negative housing stock in ${row.id}`);
  if (!Number.isFinite(row.mortgageRate) || row.mortgageRate < -EPS || row.mortgageRate > 1 + EPS) throw new TypeError(`invalid housing mortgageRate in ${row.id}`);
  if (!row.last || typeof row.last !== 'object') throw new TypeError(`invalid housing period flow in ${row.id}`);
  for (const key of ['completions', 'demolitions', 'constructionStarts', 'shortage', 'vacancyRate', 'rentGrowth', 'priceGrowth', 'housingBurden', 'housingDemand', 'developmentInvestment', 'mortgageOriginations', 'mortgagePayments', 'mortgageDebtService', 'debtToIncome']) {
    if (!Number.isFinite(row.last[key])) throw new TypeError(`invalid housing ${key} in ${row.id}`);
  }
  if (row.last.completions < -EPS || row.last.demolitions < -EPS || row.last.constructionStarts < -EPS || row.last.shortage < -EPS) throw new Error(`negative housing flow in ${row.id}`);
}

export function validateHousingMarket(state) {
  if (!state || state.schema !== HOUSING_SCHEMA || state.version !== HOUSING_VERSION) throw new TypeError('invalid housing schema');
  requirePeriod(state.periodKey);
  if (!state.regions || typeof state.regions !== 'object' || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('housing state incomplete');
  const ids = new Set();
  for (const row of Object.values(state.regions)) {
    if (ids.has(row.id)) throw new Error(`duplicate housing region ${row.id}`);
    ids.add(row.id);
    validateRegion(row);
  }
  if (!state.national || state.national.housingUnits < -EPS || state.national.shortage < -EPS) throw new TypeError('invalid housing national summary');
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
  for (const [index, value] of source.entries()) {
    const row = normaliseRegion(value, index);
    if (own(map, row.id)) throw new Error(`duplicate housing region ${row.id}`);
    map[row.id] = row;
  }
  const state = { schema: HOUSING_SCHEMA, version: HOUSING_VERSION, periodKey, periodIndex: 0, currency,
    policy: normalisePolicy(policy), regions: map,
    national: { housingUnits: 0, occupiedUnits: 0, households: 0, shortage: 0, completions: 0, demolitions: 0,
      vacancyRate: 0, medianRent: 0, medianPrice: 0, rentGrowth: 0, priceGrowth: 0, housingBurden: 0,
      mortgageDebt: 0, homeownershipRate: 0, constructionStarts: 0, housingDemand: 0,
      developmentInvestment: 0, mortgageOriginations: 0, mortgagePayments: 0, debtToIncome: 0 }, history: [], receipts: {} };
  state.national = summarise(map);
  validateHousingMarket(state);
  return state;
}

function calculateRegion(previous, input, policy, months = 1) {
  const households = Math.max(1, Math.round(nonNegative(input.households, previous.households)));
  const population = Math.max(0, Math.round(nonNegative(input.population, previous.population)));
  const incomeGrowth = clamp(finite(input.incomeGrowth, 0), -0.2, 0.2);
  const mortgageRate = clamp(nonNegative(input.mortgageRate, policy.annualMortgageRate), 0, 1);
  const investment = nonNegative(input.developmentInvestment ?? input.constructionInvestment);
  const startsFromInvestment = Math.floor(investment / policy.constructionCostPerUnit);
  const starts = Math.min(policy.maxConstructionPerMonth, previous.constructionCapacity, Math.max(0, Math.round(nonNegative(input.constructionStarts, previous.pipelineUnits * 0.15) + startsFromInvestment)));
  const pipeline = previous.pipelineUnits + starts;
  const completions = Math.min(pipeline, Math.max(0, Math.round(nonNegative(input.completions, pipeline * clamp(nonNegative(input.completionRate, 0.25), 0, 1)))));
  const baseDemolitions = Math.floor(previous.housingUnits * previous.demolitionRate * months);
  const demolitions = Math.min(previous.housingUnits, Math.max(0, Math.round(nonNegative(input.demolitions, baseDemolitions))));
  const housingUnits = Math.max(0, previous.housingUnits + completions - demolitions);
  const pipelineUnits = Math.max(0, pipeline - completions);
  const demandShock = clamp(finite(input.demandShock, 0), -0.5, 1);
  const housingDemand = Math.max(0, Math.round(households * (1 + demandShock)));
  const occupiedUnits = Math.min(housingUnits, housingDemand);
  const shortage = Math.max(0, housingDemand - occupiedUnits);
  const vacancyRate = housingUnits > 0 ? (housingUnits - occupiedUnits) / housingUnits : 0;
  const pressure = (vacancyRate - policy.targetVacancy) * -1;
  const rentGrowth = clamp(pressure * 0.07 + incomeGrowth * 0.25 + demandShock * 0.03, -0.08, policy.rentGrowthCap);
  const medianRent = Math.max(0, previous.medianRent * (1 + rentGrowth));
  const priceGrowth = clamp(rentGrowth * 0.72 - (mortgageRate - previous.mortgageRate) * 0.22 + investment / Math.max(1, previous.medianPrice * housingUnits) * 0.05, -0.12, 0.15);
  const medianPrice = Math.max(0, previous.medianPrice * (1 + priceGrowth));
  const mortgageOriginations = Math.max(0, Math.round(Math.max(0, completions - demolitions) * medianPrice * clamp(nonNegative(input.homePurchaseRate, 0.012), 0, 0.2)));
  const mortgagePayments = Math.min(previous.mortgageDebt, Math.max(0, previous.mortgageDebt * mortgageRate * Math.max(1, months) / 12 * 0.08));
  const mortgageDebt = Math.max(0, previous.mortgageDebt + mortgageOriginations - mortgagePayments);
  const averageIncome = Math.max(1, previous.averageIncome * (1 + incomeGrowth));
  const housingBurden = medianRent / averageIncome;
  const mortgageDebtService = mortgageDebt * mortgageRate / 12;
  const debtToIncome = mortgageDebt / Math.max(1, households * averageIncome * 12);
  const homeownershipRate = clamp(Math.max(0, 1 - mortgageDebt / Math.max(1, households * medianPrice)), 0, 1);
  const last = {
    completions, demolitions, constructionStarts: starts, shortage, vacancyRate, rentGrowth, priceGrowth, housingBurden,
    housingDemand, developmentInvestment: investment, mortgageOriginations, mortgagePayments, mortgageDebtService, debtToIncome,
  };
  return { ...previous, population, households, housingUnits, occupiedUnits, pipelineUnits, medianRent, medianPrice,
    averageIncome, mortgageDebt, mortgageRate, last };
}

function summarise(regions) {
  const rows = Object.values(regions);
  const housingUnits = sum(rows.map(row => row.housingUnits));
  const occupiedUnits = sum(rows.map(row => row.occupiedUnits));
  const households = sum(rows.map(row => row.households));
  const weighted = (key, denominator = households) => rows.reduce((total, row) => total + row[key] * row.households, 0) / Math.max(EPS, denominator);
  return {
    housingUnits: round(housingUnits), occupiedUnits: round(occupiedUnits), households: round(households),
    shortage: round(sum(rows.map(row => row.last.shortage))), housingDemand: round(sum(rows.map(row => row.last.housingDemand))),
    completions: round(sum(rows.map(row => row.last.completions))),
    demolitions: round(sum(rows.map(row => row.last.demolitions))), constructionStarts: round(sum(rows.map(row => row.last.constructionStarts))),
    developmentInvestment: round(sum(rows.map(row => row.last.developmentInvestment))),
    mortgageOriginations: round(sum(rows.map(row => row.last.mortgageOriginations))),
    mortgagePayments: round(sum(rows.map(row => row.last.mortgagePayments))),
    vacancyRate: round((housingUnits - occupiedUnits) / Math.max(1, housingUnits)), medianRent: round(weighted('medianRent')),
    medianPrice: round(weighted('medianPrice')),
    rentGrowth: round(rows.reduce((total, row) => total + row.last.rentGrowth * row.households, 0) / Math.max(EPS, households)),
    priceGrowth: round(rows.reduce((total, row) => total + row.last.priceGrowth * row.households, 0) / Math.max(EPS, households)),
    housingBurden: round(rows.reduce((total, row) => total + row.last.housingBurden * row.households, 0) / Math.max(EPS, households)),
    mortgageDebt: round(sum(rows.map(row => row.mortgageDebt))),
    debtToIncome: round(rows.reduce((total, row) => total + row.last.debtToIncome * row.households, 0) / Math.max(EPS, households)),
    homeownershipRate: round(rows.reduce((total, row) => total + (Math.max(0, 1 - row.mortgageDebt / Math.max(1, row.households * row.medianPrice)) * row.households), 0) / Math.max(EPS, households)),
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
  const regions = {};
  for (const [id, row] of Object.entries(previous.regions)) regions[id] = calculateRegion(row, regionInput(input, id), next.policy, months);
  next.periodKey = periodKey;
  next.periodIndex += 1;
  next.regions = regions;
  next.national = summarise(regions);
  next.history.push({ periodKey, national: clone(next.national) });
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
      mortgageOriginations: row.last.mortgageOriginations,
      mortgagePayments: row.last.mortgagePayments,
    }])),
    replayed: false,
  });
  next.receipts[periodKey] = receipt;
  validateHousingMarket(next);
  return { state: next, receipt, replayed: false };
}

export function housingSummary(state) {
  validateHousingMarket(state);
  return { schema: HOUSING_SCHEMA, version: HOUSING_VERSION, periodKey: state.periodKey, periodIndex: state.periodIndex, currency: state.currency, ...clone(state.national) };
}

export { stableHash };
