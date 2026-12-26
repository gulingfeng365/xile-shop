/**
 * Aggregate household distribution and consumption kernel.
 *
 * Ordinary households are represented by five income/wealth cohorts. The
 * state keeps cash flow, housing burden, savings, debt, poverty and mobility
 * measures without creating a per-resident behaviour model. All calculations
 * are deterministic and operate on one closed world month at a time.
 */

export const HOUSEHOLD_SCHEMA = 'xile-macro-households/1';
export const HOUSEHOLD_VERSION = 1;
export const QUINTILES = Object.freeze(['q1', 'q2', 'q3', 'q4', 'q5']);

const DEFAULT_INCOME_MULTIPLIERS = Object.freeze([0.34, 0.57, 0.82, 1.18, 2.09]);
const DEFAULT_WEALTH_MULTIPLIERS = Object.freeze([0.20, 0.48, 1.05, 2.35, 6.20]);
const DEFAULT_PROPENSITIES = Object.freeze([0.96, 0.91, 0.84, 0.73, 0.58]);
const EPS = 1e-9;
const clone = value => JSON.parse(JSON.stringify(value));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = value => Math.max(0, finite(value));
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const round = (value, places = 6) => {
  const p = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * p) / p;
};
const sum = values => values.reduce((total, value) => total + finite(value), 0);

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function stableCanonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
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

function parseMonth(periodKey) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(periodKey));
  if (!match) throw new RangeError(`invalid household period: ${periodKey}`);
  return { year: Number(match[1]), month: Number(match[2]) };
}

function monthOrdinal(periodKey) {
  const { year, month } = parseMonth(periodKey);
  return year * 12 + month;
}

function nextMonth(periodKey) {
  const { year, month } = parseMonth(periodKey);
  const date = new Date(Date.UTC(year, month, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function normaliseArray(values, fallback, name) {
  const source = Array.isArray(values) && values.length === QUINTILES.length ? values : fallback;
  const output = source.map(value => nonNegative(value));
  assert(output.every(value => value > 0), `${name} must contain positive values`);
  return output;
}

function normaliseConfig(input = {}) {
  const population = Math.max(0, Math.floor(nonNegative(input.population ?? 100_000)));
  const households = Math.max(1, finite(input.households, population / Math.max(1, finite(input.householdSize, 2.7))));
  const laborForce = clamp(Math.floor(nonNegative(input.laborForce ?? population * 0.63)), 0, population);
  const employed = clamp(Math.floor(nonNegative(input.employed ?? laborForce * 0.94)), 0, laborForce);
  const avgWage = nonNegative(input.avgWage ?? 12);
  const rent = nonNegative(input.housingCostPerHousehold ?? input.medianRent ?? 700);
  const incomeMultipliers = normaliseArray(input.incomeMultipliers, DEFAULT_INCOME_MULTIPLIERS, 'incomeMultipliers');
  const wealthMultipliers = normaliseArray(input.wealthMultipliers, DEFAULT_WEALTH_MULTIPLIERS, 'wealthMultipliers');
  const propensities = normaliseArray(input.propensities, DEFAULT_PROPENSITIES, 'propensities').map(value => clamp(value, 0.2, 1.2));
  const totalMultiplier = sum(incomeMultipliers) / QUINTILES.length;
  const incomeShares = incomeMultipliers.map(value => value / totalMultiplier);
  const transferTotal = nonNegative(input.transfers ?? input.socialTransfers ?? 0);
  const transferShares = [0.52, 0.25, 0.14, 0.07, 0.02];
  const wealthYears = clamp(nonNegative(input.wealthYears ?? 2.5), 0.1, 100);
  return {
    population, households, laborForce, employed, avgWage, rent,
    cpiIndex: Math.max(1, nonNegative(input.cpiIndex ?? 100)),
    taxRate: clamp(nonNegative(input.taxRate ?? 0.18), 0, 0.8),
    povertyLinePerPerson: nonNegative(input.povertyLinePerPerson ?? Math.max(1, avgWage * 0.48)),
    householdSize: clamp(finite(input.householdSize, population / households), 1.2, 8),
    incomeMultipliers, incomeShares, wealthMultipliers, propensities,
    transferTotal, transferShares, wealthYears,
    employmentRate: laborForce ? employed / laborForce : 0,
    periodKey: String(input.periodKey ?? '2026-01'),
  };
}

function weightedGini(rows, valueKey, weightKey = 'households') {
  const totalWeight = sum(rows.map(row => nonNegative(row[weightKey])));
  if (totalWeight <= EPS) return 0;
  const mean = sum(rows.map(row => nonNegative(row[weightKey]) * nonNegative(row[valueKey]))) / totalWeight;
  if (mean <= EPS) return 0;
  let difference = 0;
  for (const left of rows) for (const right of rows) {
    difference += nonNegative(left[weightKey]) * nonNegative(right[weightKey]) * Math.abs(nonNegative(left[valueKey]) - nonNegative(right[valueKey]));
  }
  return clamp(difference / (2 * totalWeight * totalWeight * mean), 0, 1);
}

function cohortId(index) { return QUINTILES[index]; }

function buildCohort(index, input, households, grossPerHousehold, prior = null) {
  const id = cohortId(index);
  const transfer = input.transferTotal * input.transferShares[index];
  const grossIncome = grossPerHousehold * input.incomeShares[index] * households;
  const taxes = grossIncome * input.taxRate;
  const disposableIncome = Math.max(0, grossIncome + transfer - taxes);
  const housingCost = input.rent * households;
  const nonHousingBudget = disposableIncome * input.propensities[index];
  const consumption = Math.max(0, Math.min(disposableIncome + Math.max(0, prior?.wealth ?? 0) * 0.005, nonHousingBudget + housingCost));
  const savings = disposableIncome - consumption;
  const initialWealthPerHousehold = grossPerHousehold * input.wealthYears * input.wealthMultipliers[index];
  const priorWealth = prior ? nonNegative(prior.wealth) : initialWealthPerHousehold * households;
  const debt = Math.max(0, nonNegative(prior?.debt) + Math.max(0, -savings) - Math.max(0, savings) * 0.25);
  const wealth = Math.max(0, priorWealth + savings - debt * 0.0035);
  const persons = households * input.householdSize;
  const poverty = persons > EPS && disposableIncome / persons < input.povertyLinePerPerson;
  return {
    id,
    households: round(households),
    persons: round(persons),
    grossIncome: round(grossIncome),
    taxes: round(taxes),
    transfers: round(transfer),
    disposableIncome: round(disposableIncome),
    averageIncome: round(households > EPS ? grossIncome / households : 0),
    averageDisposableIncome: round(households > EPS ? disposableIncome / households : 0),
    housingCost: round(housingCost),
    consumption: round(consumption),
    savings: round(savings),
    wealth: round(wealth),
    debt: round(debt),
    savingsRate: round(disposableIncome > EPS ? savings / disposableIncome : 0),
    housingBurden: round(disposableIncome > EPS ? housingCost / disposableIncome : 1),
    povertyRate: poverty ? 1 : 0,
    incomeShare: 0,
    wealthShare: 0,
    mobilityIn: 0,
    mobilityOut: 0,
  };
}

function finaliseCohorts(cohorts) {
  const totalIncome = sum(cohorts.map(row => row.grossIncome));
  const totalWealth = sum(cohorts.map(row => row.wealth));
  return cohorts.map(row => ({
    ...row,
    incomeShare: round(totalIncome > EPS ? row.grossIncome / totalIncome : 0),
    wealthShare: round(totalWealth > EPS ? row.wealth / totalWealth : 0),
  }));
}

function validateCohort(row) {
  assert(row && QUINTILES.includes(row.id), 'invalid household cohort');
  for (const key of ['households', 'persons', 'grossIncome', 'disposableIncome', 'consumption', 'wealth', 'debt']) {
    assert(Number.isFinite(row[key]) && row[key] >= -EPS, `invalid household ${key}`);
  }
}

export function validateHouseholdState(state) {
  assert(state?.schema === HOUSEHOLD_SCHEMA && state.version === HOUSEHOLD_VERSION, 'invalid household schema');
  assert(Number.isInteger(state.periodIndex) && state.periodIndex >= 0, 'invalid household period index');
  parseMonth(state.periodKey);
  assert(Array.isArray(state.cohorts) && state.cohorts.length === QUINTILES.length, 'invalid household cohorts');
  state.cohorts.forEach(validateCohort);
  assert(state.assumptions && Array.isArray(state.assumptions.incomeShares) && state.assumptions.incomeShares.length === QUINTILES.length, 'household assumptions missing');
  assert(Math.abs(sum(state.cohorts.map(row => row.households)) - state.totals.households) < 0.01, 'household count does not reconcile');
  assert(Math.abs(sum(state.cohorts.map(row => row.persons)) - state.totals.population) < 0.1, 'household population does not reconcile');
  assert(state.receipts && typeof state.receipts === 'object', 'household receipts missing');
  return true;
}

export function createHouseholdState(config = {}) {
  const input = normaliseConfig(config);
  const grossPerHousehold = input.households > EPS ? input.employed * input.avgWage / input.households : 0;
  const cohorts = finaliseCohorts(QUINTILES.map((_, index) => buildCohort(index, input, input.households / QUINTILES.length, grossPerHousehold)));
  const state = {
    schema: HOUSEHOLD_SCHEMA,
    version: HOUSEHOLD_VERSION,
    periodIndex: 0,
    periodKey: input.periodKey,
    currency: String(config.currency ?? '联邦币'),
    assumptions: {
      incomeShares: input.incomeShares,
      wealthMultipliers: input.wealthMultipliers,
      propensities: input.propensities,
      transferShares: input.transferShares,
      wealthYears: input.wealthYears,
      taxRate: input.taxRate,
    },
    drivers: {
      population: input.population,
      households: input.households,
      laborForce: input.laborForce,
      employed: input.employed,
      avgWage: input.avgWage,
      cpiIndex: input.cpiIndex,
      rent: input.rent,
      employmentRate: input.employmentRate,
      povertyLinePerPerson: input.povertyLinePerPerson,
    },
    totals: {
      population: round(input.population), households: round(input.households), laborForce: input.laborForce,
      employed: input.employed, grossIncome: 0, taxes: 0, transfers: 0, disposableIncome: 0,
      consumption: 0, savings: 0, wealth: 0, debt: 0, povertyRate: 0, housingBurden: 0,
    },
    cohorts,
    mobility: { upward: 0, downward: 0, rate: 0, index: 0, flows: [] },
    indicators: {},
    history: [],
    receipts: {},
  };
  state.totals = totalsFromCohorts(state, input);
  state.indicators = indicatorsFromState(state);
  validateHouseholdState(state);
  return state;
}

function totalsFromCohorts(state, input) {
  const cohorts = state.cohorts;
  const households = sum(cohorts.map(row => row.households));
  const disposableIncome = sum(cohorts.map(row => row.disposableIncome));
  return {
    population: round(sum(cohorts.map(row => row.persons))),
    households: round(households),
    laborForce: Math.round(nonNegative(input.laborForce)),
    employed: Math.round(nonNegative(input.employed)),
    grossIncome: round(sum(cohorts.map(row => row.grossIncome))),
    taxes: round(sum(cohorts.map(row => row.taxes))),
    transfers: round(sum(cohorts.map(row => row.transfers))),
    disposableIncome: round(disposableIncome),
    consumption: round(sum(cohorts.map(row => row.consumption))),
    savings: round(sum(cohorts.map(row => row.savings))),
    wealth: round(sum(cohorts.map(row => row.wealth))),
    debt: round(sum(cohorts.map(row => row.debt))),
    povertyRate: round(sum(cohorts.map(row => row.households * row.povertyRate)) / Math.max(EPS, households)),
    housingBurden: round(sum(cohorts.map(row => row.housingCost)) / Math.max(EPS, disposableIncome)),
  };
}

function indicatorsFromState(state) {
  return {
    incomeGini: round(weightedGini(state.cohorts, 'averageDisposableIncome')),
    wealthGini: round(weightedGini(state.cohorts, 'wealth', 'households')),
    bottom40IncomeShare: round(sum(state.cohorts.slice(0, 2).map(row => row.incomeShare))),
    top20IncomeShare: round(state.cohorts.at(-1)?.incomeShare ?? 0),
    bottom40WealthShare: round(sum(state.cohorts.slice(0, 2).map(row => row.wealthShare))),
    top20WealthShare: round(state.cohorts.at(-1)?.wealthShare ?? 0),
    povertyRate: state.totals.povertyRate,
    housingBurden: state.totals.housingBurden,
    averageSavingsRate: round(state.totals.disposableIncome > EPS ? state.totals.savings / state.totals.disposableIncome : 0),
    socialMobilityIndex: state.mobility.index,
    upwardMobilityRate: state.mobility.rate > 0 ? round(state.mobility.upward / Math.max(EPS, state.totals.households)) : 0,
    downwardMobilityRate: state.mobility.rate > 0 ? round(state.mobility.downward / Math.max(EPS, state.totals.households)) : 0,
  };
}

function movementFor(cohorts, input) {
  const signal = finite(input.wageGrowth) + finite(input.educationInvestment) * 0.02 + finite(input.mobilitySupport) * 0.01
    - Math.max(0, finite(input.unemploymentShock)) * 0.5;
  const direction = signal >= 0 ? 1 : -1;
  const rate = clamp(0.008 + Math.abs(signal) * 0.18 + Math.max(0, finite(input.educationInvestment)) * 0.004, 0.002, 0.08);
  const flows = [];
  const out = Array(QUINTILES.length).fill(0);
  const incoming = Array(QUINTILES.length).fill(0);
  for (let index = 0; index < QUINTILES.length; index += 1) {
    const target = index + direction;
    if (target < 0 || target >= QUINTILES.length) continue;
    const households = Math.min(cohorts[index].households * rate, cohorts[index].households * 0.15);
    if (households <= EPS) continue;
    out[index] += households;
    incoming[target] += households;
    flows.push({ from: cohortId(index), to: cohortId(target), households: round(households), direction: direction > 0 ? 'upward' : 'downward' });
  }
  return { out, incoming, flows, direction, rate };
}

function inputForState(state, input) {
  const previous = state.drivers;
  const population = Math.max(0, finite(input.population, previous.population));
  const households = Math.max(1, finite(input.households, previous.households || population / 2.7));
  const laborForce = clamp(Math.floor(nonNegative(input.laborForce ?? previous.laborForce)), 0, Math.floor(population));
  const employed = clamp(Math.floor(nonNegative(input.employed ?? previous.employed)), 0, laborForce);
  const explicitWageGrowth = Number.isFinite(input.wageGrowth) ? Number(input.wageGrowth) : null;
  const avgWage = nonNegative(input.avgWage ?? (explicitWageGrowth === null ? previous.avgWage : previous.avgWage * (1 + explicitWageGrowth)));
  const rent = nonNegative(input.housingCostPerHousehold ?? input.medianRent ?? previous.rent);
  const wageGrowth = finite(input.wageGrowth, previous.avgWage > EPS ? avgWage / previous.avgWage - 1 : 0);
  const cpiIndex = Math.max(1, nonNegative(input.cpiIndex ?? previous.cpiIndex));
  const inflationRate = finite(input.inflationRate, previous.cpiIndex > EPS ? cpiIndex / previous.cpiIndex - 1 : 0);
  const transferTotal = nonNegative(input.transfers ?? input.socialTransfers ?? 0);
  return { ...previous, ...input, population, households, laborForce, employed, avgWage, rent, wageGrowth, cpiIndex, inflationRate, transferTotal,
    taxRate: clamp(nonNegative(input.taxRate ?? 0.18), 0, 0.8), povertyLinePerPerson: nonNegative(input.povertyLinePerPerson ?? previous.povertyLinePerPerson),
    employmentRate: laborForce ? employed / laborForce : 0 };
}

export function advanceHouseholdMonth(previous, input = {}) {
  validateHouseholdState(previous);
  const periodKey = String(input.periodKey ?? nextMonth(previous.periodKey));
  parseMonth(periodKey);
  const inputHash = stableHash({ periodKey, input });
  const drivers = inputForState(previous, input);
  const priorReceipt = previous.receipts[periodKey];
  if (priorReceipt) {
    if (priorReceipt.inputHash !== inputHash) throw new Error('household period input conflict');
    return { state: clone(previous), receipt: priorReceipt, replayed: true };
  }
  if (monthOrdinal(periodKey) <= monthOrdinal(previous.periodKey)) throw new Error('household period must move forward');
  const targetGross = drivers.employed * drivers.avgWage;
  const movement = movementFor(previous.cohorts, drivers);
  const movedCounts = previous.cohorts.map((row, index) => Math.max(0, row.households - movement.out[index] + movement.incoming[index]));
  const movedTotal = Math.max(EPS, sum(movedCounts));
  const countScale = drivers.households / movedTotal;
  const counts = movedCounts.map(value => value * countScale);
  const baseGrossPerHousehold = drivers.households > EPS ? targetGross / drivers.households : 0;
  const nextInput = {
    ...previous.assumptions,
    ...drivers,
    transferTotal: drivers.transferTotal,
    householdSize: drivers.population / Math.max(EPS, drivers.households),
    povertyLinePerPerson: drivers.povertyLinePerPerson,
  };
  const cohorts = finaliseCohorts(previous.cohorts.map((prior, index) => {
    const item = buildCohort(index, nextInput, counts[index], baseGrossPerHousehold, prior);
    item.mobilityOut = round(movement.out[index]);
    item.mobilityIn = round(movement.incoming[index]);
    return item;
  }));
  const state = {
    ...clone(previous),
    periodIndex: previous.periodIndex + 1,
    periodKey,
    drivers: {
      population: drivers.population, households: drivers.households, laborForce: drivers.laborForce,
      employed: drivers.employed, avgWage: drivers.avgWage, cpiIndex: drivers.cpiIndex,
      rent: drivers.rent, employmentRate: drivers.employmentRate, povertyLinePerPerson: drivers.povertyLinePerPerson,
    },
    cohorts,
    mobility: {
      upward: round(movement.flows.filter(flow => flow.direction === 'upward').reduce((total, flow) => total + flow.households, 0)),
      downward: round(movement.flows.filter(flow => flow.direction === 'downward').reduce((total, flow) => total + flow.households, 0)),
      rate: round(movement.rate), index: round(sum(movement.flows.map(flow => flow.households)) / Math.max(EPS, drivers.households)), flows: movement.flows,
    },
  };
  state.totals = totalsFromCohorts(state, drivers);
  state.indicators = indicatorsFromState(state);
  const snapshot = { periodKey, totals: state.totals, indicators: state.indicators, mobility: state.mobility, cohorts: state.cohorts };
  const outputHash = stableHash(snapshot);
  const receipt = { periodKey, inputHash, outputHash, revision: state.periodIndex, replayed: false };
  state.receipts[periodKey] = receipt;
  state.history.push({ periodKey, revision: state.periodIndex, worldMs: Number.isSafeInteger(input.worldMs) ? input.worldMs : null, snapshot, outputHash });
  state.history = state.history.slice(-120);
  validateHouseholdState(state);
  return { state, receipt, replayed: false };
}

export function householdSummary(state) {
  validateHouseholdState(state);
  return {
    schema: HOUSEHOLD_SCHEMA,
    version: HOUSEHOLD_VERSION,
    periodKey: state.periodKey,
    population: state.totals.population,
    households: state.totals.households,
    disposableIncome: state.totals.disposableIncome,
    consumption: state.totals.consumption,
    savings: state.totals.savings,
    wealth: state.totals.wealth,
    debt: state.totals.debt,
    povertyRate: state.indicators.povertyRate,
    incomeGini: state.indicators.incomeGini,
    wealthGini: state.indicators.wealthGini,
    housingBurden: state.indicators.housingBurden,
    socialMobilityIndex: state.indicators.socialMobilityIndex,
  };
}

export { stableHash };
