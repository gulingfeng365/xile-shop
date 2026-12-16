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
const MAX_EVENT_RECEIPTS = 100_000;
const EVENT_RECEIPT_MONTHS = 240;
const PERIOD_RECEIPT_MONTHS = 240;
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
  const householdSizeInput = finite(input.householdSize, population > 0 && Number.isFinite(input.households) && input.households > 0
    ? population / input.households : 2.7);
  const households = Math.max(0, finite(input.households, population / Math.max(1, householdSizeInput)));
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
    householdSize: households > EPS ? clamp(finite(input.householdSize, population / households), 1.2, 8) : clamp(householdSizeInput, 1.2, 8),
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

function districtSource(source) {
  if (source == null) return [];
  const rows = Array.isArray(source)
    ? source.map((row, index) => [String(row?.id ?? row?.districtId ?? `district-${index + 1}`), row])
    : source && typeof source === 'object' ? Object.entries(source) : null;
  if (!rows) throw new TypeError('household districts must be an array or object');
  const seen = new Set();
  return rows.map(([key, value]) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('household district must be an object');
    const id = String(value.id ?? value.districtId ?? key);
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) throw new TypeError('household district id is invalid');
    if (seen.has(id)) throw new Error(`duplicate household district ${id}`);
    if (value.tier && value.tier !== 'district') throw new TypeError(`household input must use district rows, received ${value.tier}`);
    if (value.populationScope === 'administrative-city') throw new TypeError('administrative city population is not a district household input');
    seen.add(id);
    return { ...value, id };
  });
}

function buildDistrictState(row, defaults, assumptions, previous = null, transferOverride = null) {
  const population = Math.max(0, Math.floor(nonNegative(row.population)));
  const hasSettlementSplit = Number.isFinite(row.urban) || Number.isFinite(row.rural);
  let urban = null;
  let rural = null;
  if (hasSettlementSplit) {
    urban = Number.isFinite(row.urban) ? Math.floor(nonNegative(row.urban))
      : Math.max(0, population - Math.floor(nonNegative(row.rural)));
    rural = Number.isFinite(row.rural) ? Math.floor(nonNegative(row.rural)) : Math.max(0, population - urban);
  } else if (previous?.urban != null && previous?.rural != null && previous.totals.population > 0) {
    urban = Math.round(population * previous.urban / previous.totals.population);
    rural = Math.max(0, population - urban);
  }
  if (hasSettlementSplit && Math.abs(urban + rural - population) > 1) {
    throw new RangeError(`urban and rural population do not reconcile in ${row.id}`);
  }
  const householdSize = clamp(finite(row.householdSize, population > 0 && nonNegative(row.households) > 0
    ? population / nonNegative(row.households) : defaults.householdSize), 1.2, 8);
  const households = Math.max(0, nonNegative(row.households ?? (population / householdSize)));
  const laborForce = clamp(Math.floor(nonNegative(row.laborForce ?? row.labourForce ?? population * defaults.employmentRate)), 0, population);
  const employed = clamp(Math.floor(nonNegative(row.employed ?? laborForce * defaults.employmentRate)), 0, laborForce);
  const avgWage = nonNegative(row.avgWage ?? row.monthlyWage ?? defaults.avgWage);
  const grossIncome = nonNegative(row.grossIncome ?? (employed * avgWage));
  const transferTotal = nonNegative(transferOverride ?? row.transfers ?? defaults.transferTotal * households / Math.max(EPS, defaults.households));
  const districtInput = {
    ...defaults,
    ...row,
    population,
    households,
    householdSize,
    laborForce,
    employed,
    avgWage,
    grossIncome,
    rent: nonNegative(row.housingCostPerHousehold ?? row.medianRent ?? defaults.rent),
    transferTotal,
    employmentRate: laborForce > 0 ? employed / laborForce : 0,
    cpiIndex: Math.max(1, nonNegative(row.cpiIndex ?? defaults.cpiIndex)),
    povertyLinePerPerson: nonNegative(row.povertyLinePerPerson ?? defaults.povertyLinePerPerson),
  };
  const priorCohorts = Array.isArray(previous?.cohorts) && previous.cohorts.length === QUINTILES.length ? previous.cohorts : null;
  const movement = priorCohorts ? movementFor(priorCohorts, { ...districtInput,
    wageGrowth: finite(row.wageGrowth, previous.drivers?.avgWage > EPS ? avgWage / previous.drivers.avgWage - 1 : 0) })
    : { out: Array(QUINTILES.length).fill(0), incoming: Array(QUINTILES.length).fill(0), flows: [], direction: 0, rate: 0 };
  const movedCounts = QUINTILES.map((_, index) => Math.max(0,
    (priorCohorts?.[index].households ?? 0) - movement.out[index] + movement.incoming[index]));
  const movedTotal = sum(movedCounts);
  const counts = priorCohorts && movedTotal > EPS
    ? movedCounts.map(value => value * households / movedTotal)
    : QUINTILES.map(() => households / QUINTILES.length);
  const grossPerHousehold = households > EPS ? grossIncome / households : 0;
  const input = { ...assumptions, ...districtInput, transferShares: assumptions.transferShares };
  const cohorts = finaliseCohorts(QUINTILES.map((_, index) => {
    const cohort = buildCohort(index, input, counts[index], grossPerHousehold, priorCohorts?.[index] ?? null);
    cohort.mobilityOut = round(movement.out[index]);
    cohort.mobilityIn = round(movement.incoming[index]);
    return cohort;
  }));
  const totals = totalsFromCohorts({ cohorts }, districtInput);
  return {
    id: row.id,
    name: typeof row.name === 'string' && row.name.trim() ? row.name.trim() : row.id,
    urban,
    rural,
    periodKey: String(row.periodKey ?? defaults.periodKey),
    drivers: { population, households, householdSize, laborForce, employed, avgWage, cpiIndex: districtInput.cpiIndex,
      grossIncome, transferTotal, rent: districtInput.rent, employmentRate: districtInput.employmentRate,
      povertyLinePerPerson: districtInput.povertyLinePerPerson },
    cohorts,
    totals,
    mobility: {
      upward: round(movement.flows.filter(flow => flow.direction === 'upward').reduce((total, flow) => total + flow.households, 0)),
      downward: round(movement.flows.filter(flow => flow.direction === 'downward').reduce((total, flow) => total + flow.households, 0)),
      rate: round(movement.rate),
      flows: movement.flows,
    },
  };
}

function districtEventTransfers(events, districtRows, previousEventReceipts = {}, currentPeriodKey, worldMs, currency = '联邦币', currencyUnit = null) {
  const transfers = new Map();
  const receipts = {};
  const seen = new Map();
  for (const event of events ?? []) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) throw new TypeError('household event must be an object');
    const eventId = String(event.eventId ?? '').trim();
    if (!eventId) throw new TypeError('household eventId is required');
    if (event.kind !== 'transfer') throw new TypeError(`unsupported household event kind ${event.kind}`);
    const version = String(event.version ?? '').trim();
    const sourceRevision = String(event.sourceRevision ?? '').trim();
    const eventPeriodKey = String(event.periodKey ?? '');
    parseMonth(eventPeriodKey);
    const eventWorldMs = Number(event.worldMs);
    if (!version || !sourceRevision || !Number.isSafeInteger(eventWorldMs) || eventWorldMs < 0) throw new TypeError('household event version, sourceRevision and worldMs are required');
    if (Number.isSafeInteger(worldMs) && eventWorldMs > worldMs) throw new RangeError('household event is from the future');
    const syntheticFixture = event.syntheticFixture === true;
    let amount;
    if (syntheticFixture) {
      if (String(event.currency ?? '') !== 'fixture-unit' || !Number.isSafeInteger(event.amount) || event.amount < 0) {
        throw new TypeError('synthetic household transfer requires a fixture-unit amount');
      }
      amount = event.amount;
    } else {
      if (String(event.currency ?? '') !== currency || event.status !== 'success' || !Number.isSafeInteger(event.amountMinor) || event.amountMinor < 0) {
        throw new TypeError('household transfer requires a successful receipt in the configured currency');
      }
      if (currencyUnit !== 'minor') throw new TypeError('household receipt currency unit is not configured');
      amount = event.amountMinor;
    }
    const districtId = event.districtId == null ? null : String(event.districtId);
    if (districtId && !districtRows.some(row => row.id === districtId)) throw new Error(`unknown household event district ${districtId}`);
    const hash = stableHash({ eventId, version, sourceRevision, periodKey: eventPeriodKey, worldMs: eventWorldMs,
      kind: event.kind, amount, currency: event.currency, syntheticFixture, districtId, status: event.status ?? null });
    if (seen.has(eventId)) {
      if (seen.get(eventId) !== hash) throw new Error(`household eventId conflict: ${eventId}`);
      continue;
    }
    seen.set(eventId, hash);
    const prior = previousEventReceipts[eventId];
    if (prior) {
      if (prior.inputHash !== hash) throw new Error(`household eventId conflict: ${eventId}`);
      continue;
    }
    if (eventPeriodKey !== currentPeriodKey) throw new RangeError(`unseen household event must match period ${currentPeriodKey}`);
    receipts[eventId] = { inputHash: hash, periodKey: eventPeriodKey, districtId, amount };
    const key = districtId ?? '*';
    transfers.set(key, (transfers.get(key) ?? 0) + amount);
  }
  return { transfers, receipts };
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

function householdDistrictSummary(state) {
  return Object.values(state.districts ?? {}).map(district => ({
    districtId: district.id,
    periodKey: district.periodKey,
    population: district.totals.population,
    urban: district.urban,
    rural: district.rural,
    households: district.totals.households,
    laborForce: district.totals.laborForce,
    employed: district.totals.employed,
    grossIncome: district.totals.grossIncome,
    disposableIncome: district.totals.disposableIncome,
    consumption: district.totals.consumption,
    housingCost: district.totals.housingCost,
    savings: district.totals.savings,
    wealth: district.totals.wealth,
    debt: district.totals.debt,
    povertyRate: district.totals.povertyRate,
    housingBurden: district.totals.housingBurden,
  })).sort((left, right) => left.districtId.localeCompare(right.districtId));
}

function aggregateDistricts(districts, assumptions) {
  const rows = Object.values(districts ?? {});
  if (!rows.length) return null;
  const households = sum(rows.map(row => row.totals.households));
  const population = sum(rows.map(row => row.totals.population));
  const laborForce = sum(rows.map(row => row.totals.laborForce));
  const employed = sum(rows.map(row => row.totals.employed));
  const grossIncome = sum(rows.map(row => row.totals.grossIncome));
  const disposableIncome = sum(rows.map(row => row.totals.disposableIncome));
  const cohorts = finaliseCohorts(QUINTILES.map((id, index) => {
    const parts = rows.map(row => row.cohorts[index]);
    const cohortHouseholds = sum(parts.map(row => row.households));
    const cohortPersons = sum(parts.map(row => row.persons));
    const cohortGrossIncome = sum(parts.map(row => row.grossIncome));
    const cohortDisposableIncome = sum(parts.map(row => row.disposableIncome));
    const cohortHousingCost = sum(parts.map(row => row.housingCost));
    return {
      id,
      households: round(cohortHouseholds),
      persons: round(cohortPersons),
      grossIncome: round(cohortGrossIncome),
      taxes: round(sum(parts.map(row => row.taxes))),
      transfers: round(sum(parts.map(row => row.transfers))),
      disposableIncome: round(cohortDisposableIncome),
      averageIncome: round(cohortHouseholds > EPS ? cohortGrossIncome / cohortHouseholds : 0),
      averageDisposableIncome: round(cohortHouseholds > EPS ? cohortDisposableIncome / cohortHouseholds : 0),
      housingCost: round(cohortHousingCost),
      consumption: round(sum(parts.map(row => row.consumption))),
      savings: round(sum(parts.map(row => row.savings))),
      wealth: round(sum(parts.map(row => row.wealth))),
      debt: round(sum(parts.map(row => row.debt))),
      savingsRate: round(cohortDisposableIncome > EPS ? sum(parts.map(row => row.savings)) / cohortDisposableIncome : 0),
      housingBurden: round(cohortDisposableIncome > EPS ? cohortHousingCost / cohortDisposableIncome : (cohortHousingCost > EPS ? 1 : 0)),
      povertyRate: round(cohortHouseholds > EPS ? sum(parts.map(row => row.households * row.povertyRate)) / cohortHouseholds : 0),
      incomeShare: 0,
      wealthShare: 0,
      mobilityIn: round(sum(parts.map(row => row.mobilityIn))),
      mobilityOut: round(sum(parts.map(row => row.mobilityOut))),
    };
  }));
  const totals = totalsFromCohorts({ cohorts }, {
    population, households, laborForce, employed,
  });
  const flowRows = new Map();
  for (const district of rows) for (const flow of district.mobility?.flows ?? []) {
    const key = `${flow.from}:${flow.to}:${flow.direction}`;
    const prior = flowRows.get(key) ?? { from: flow.from, to: flow.to, direction: flow.direction, households: 0 };
    prior.households += flow.households;
    flowRows.set(key, prior);
  }
  const flows = [...flowRows.values()].map(flow => ({ ...flow, households: round(flow.households) }));
  const upward = sum(rows.map(row => row.mobility?.upward ?? 0));
  const downward = sum(rows.map(row => row.mobility?.downward ?? 0));
  const mobility = {
    upward: round(upward),
    downward: round(downward),
    rate: round(rows.reduce((total, row) => total + (row.mobility?.rate ?? 0) * row.totals.households, 0) / Math.max(EPS, households)),
    index: round((upward + downward) / Math.max(EPS, households)),
    flows,
  };
  const weightedDriver = key => rows.reduce((total, row) => total + nonNegative(row.drivers[key]) * row.totals.households, 0) / Math.max(EPS, households);
  const drivers = {
    population: round(population), households: round(households), laborForce: Math.round(laborForce), employed: Math.round(employed),
    avgWage: round(employed > EPS ? grossIncome / employed : 0),
    householdSize: round(households > EPS ? population / households : 2.7),
    cpiIndex: round(weightedDriver('cpiIndex')),
    rent: round(weightedDriver('rent')),
    employmentRate: laborForce > EPS ? employed / laborForce : 0,
    povertyLinePerPerson: round(rows.reduce((total, row) => total + nonNegative(row.drivers.povertyLinePerPerson) * row.totals.population, 0) / Math.max(EPS, population)),
    transferTotal: round(totals.transfers),
    taxRate: assumptions.taxRate,
  };
  return { cohorts, totals, mobility, drivers, indicators: null };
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
  assert(!state.eventReceipts || typeof state.eventReceipts === 'object', 'household event receipts invalid');
  assert(!state.districts || typeof state.districts === 'object', 'household districts invalid');
  for (const [id, district] of Object.entries(state.districts ?? {})) {
    assert(district?.id === id && Array.isArray(district.cohorts) && district.cohorts.length === QUINTILES.length, `invalid household district ${id}`);
    district.cohorts.forEach(validateCohort);
    assert(Math.abs(sum(district.cohorts.map(row => row.households)) - district.totals.households) < 0.01, `district households do not reconcile for ${id}`);
    assert(Math.abs(sum(district.cohorts.map(row => row.persons)) - district.totals.population) < 0.1, `district population does not reconcile for ${id}`);
    for (const key of ['consumption', 'wealth', 'debt', 'housingCost']) assert(Number.isFinite(district.totals[key]) && district.totals[key] >= -EPS, `invalid district ${key} for ${id}`);
  }
  return true;
}

export function createHouseholdState(config = {}) {
  const input = normaliseConfig(config);
  if ((input.population <= EPS) !== (input.households <= EPS)) throw new TypeError('household population and household counts must both be zero or positive');
  const grossPerHousehold = input.households > EPS ? input.employed * input.avgWage / input.households : 0;
  const cohorts = finaliseCohorts(QUINTILES.map((_, index) => buildCohort(index, input, input.households / QUINTILES.length, grossPerHousehold)));
  const state = {
    schema: HOUSEHOLD_SCHEMA,
    version: HOUSEHOLD_VERSION,
    periodIndex: 0,
    periodKey: input.periodKey,
    currency: String(config.currency ?? '联邦币'),
    currencyUnit: typeof config.currencyUnit === 'string' && config.currencyUnit.trim() ? config.currencyUnit.trim() : null,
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
      householdSize: input.householdSize,
      cpiIndex: input.cpiIndex,
      rent: input.rent,
      employmentRate: input.employmentRate,
      povertyLinePerPerson: input.povertyLinePerPerson,
      transferTotal: input.transferTotal,
    },
    totals: {
      population: round(input.population), households: round(input.households), laborForce: input.laborForce,
      employed: input.employed, grossIncome: 0, taxes: 0, transfers: 0, disposableIncome: 0,
      consumption: 0, housingCost: 0, savings: 0, wealth: 0, debt: 0, povertyRate: 0, housingBurden: 0,
    },
    cohorts,
    mobility: { upward: 0, downward: 0, rate: 0, index: 0, flows: [] },
    indicators: {},
    history: [],
    receipts: {},
    eventReceipts: {},
    districts: {},
  };
  const source = districtSource(config.regions);
  const districtHouseholds = sum(source.map(row => nonNegative(row.households ?? (nonNegative(row.population) / Math.max(1.2, finite(row.householdSize, input.householdSize))))));
  const eventTransfers = new Map();
  state.districts = Object.fromEntries(source.map(row => {
    const households = nonNegative(row.households ?? (nonNegative(row.population) / Math.max(1.2, finite(row.householdSize, input.householdSize))));
    const regionalBase = nonNegative(row.transfers ?? input.transferTotal * households / Math.max(EPS, districtHouseholds));
    const transferTotal = regionalBase + (eventTransfers.get(row.id) ?? 0) + (eventTransfers.get('*') ?? 0) * households / Math.max(EPS, districtHouseholds);
    return [row.id, buildDistrictState(row, input, state.assumptions, null, transferTotal)];
  }));
  const districtAggregate = aggregateDistricts(state.districts, state.assumptions);
  if (districtAggregate) {
    state.cohorts = districtAggregate.cohorts;
    state.drivers = districtAggregate.drivers;
    state.mobility = districtAggregate.mobility;
  }
  state.totals = totalsFromCohorts(state, input);
  if (districtAggregate) state.totals = { ...districtAggregate.totals };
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
    housingCost: round(sum(cohorts.map(row => row.housingCost))),
    savings: round(sum(cohorts.map(row => row.savings))),
    wealth: round(sum(cohorts.map(row => row.wealth))),
    debt: round(sum(cohorts.map(row => row.debt))),
    povertyRate: round(sum(cohorts.map(row => row.households * row.povertyRate)) / Math.max(EPS, households)),
    housingBurden: round(disposableIncome > EPS
      ? sum(cohorts.map(row => row.housingCost)) / disposableIncome
      : (sum(cohorts.map(row => row.housingCost)) > EPS ? 1 : 0)),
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
  const households = Math.max(0, finite(input.households, previous.households || population / Math.max(1.2, finite(previous.householdSize, 2.7))));
  if ((population <= EPS) !== (households <= EPS)) throw new TypeError('household population and household counts must both be zero or positive');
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
  const priorReceipt = previous.receipts[periodKey];
  if (priorReceipt) {
    if (priorReceipt.inputHash !== inputHash) throw new Error('household period input conflict');
    return { state: clone(previous), receipt: priorReceipt, replayed: true };
  }
  if (monthOrdinal(periodKey) <= monthOrdinal(previous.periodKey)) throw new Error('household period must move forward');
  const incomingDistricts = input.regions == null
    ? Object.values(previous.districts ?? {}).map(row => ({ ...row.drivers, id: row.id, name: row.name, urban: row.urban, rural: row.rural, grossIncome: row.totals.grossIncome, transfers: row.drivers.transferTotal }))
    : districtSource(input.regions);
  const eventResult = districtEventTransfers(input.events ?? [], incomingDistricts, previous.eventReceipts ?? {}, periodKey, input.worldMs, previous.currency, previous.currencyUnit);
  const retainedEventReceipts = pruneEventReceipts(previous.eventReceipts ?? {}, periodKey);
  if (Object.keys(retainedEventReceipts).length + Object.keys(eventResult.receipts).length > MAX_EVENT_RECEIPTS) {
    throw new RangeError('household event receipt retention capacity reached');
  }
  const eventTransferTotal = sum(Object.values(eventResult.receipts).map(row => row.amount));
  const baseTransferTotal = nonNegative(input.transfers ?? input.socialTransfers);
  const drivers = inputForState(previous, { ...input, transfers: baseTransferTotal + eventTransferTotal });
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
      employed: drivers.employed, avgWage: drivers.avgWage, householdSize: drivers.population / Math.max(EPS, drivers.households), cpiIndex: drivers.cpiIndex,
      rent: drivers.rent, employmentRate: drivers.employmentRate, povertyLinePerPerson: drivers.povertyLinePerPerson,
      transferTotal: drivers.transferTotal,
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
  const districtHouseholds = sum(incomingDistricts.map(row => nonNegative(row.households ?? (nonNegative(row.population) / Math.max(1.2, finite(row.householdSize, drivers.population / Math.max(EPS, drivers.households)))))));
  const districtEventTransfersById = eventResult.transfers;
  const priorDistricts = previous.districts ?? {};
  state.districts = Object.fromEntries(incomingDistricts.map(row => {
    const households = nonNegative(row.households ?? (nonNegative(row.population) / Math.max(1.2, finite(row.householdSize, drivers.population / Math.max(EPS, drivers.households)))));
    const previousDistrict = priorDistricts[row.id] ?? null;
    const baseTransfer = nonNegative(row.transfers ?? baseTransferTotal * households / Math.max(EPS, districtHouseholds));
    const transferTotal = baseTransfer + (districtEventTransfersById.get(row.id) ?? 0) + (districtEventTransfersById.get('*') ?? 0) * households / Math.max(EPS, districtHouseholds);
    const district = buildDistrictState(row, drivers, previous.assumptions, previousDistrict, transferTotal);
    district.periodKey = periodKey;
    return [row.id, district];
  }));
  state.eventReceipts = { ...retainedEventReceipts, ...eventResult.receipts };
  const districtAggregate = aggregateDistricts(state.districts, previous.assumptions);
  if (districtAggregate) {
    state.cohorts = districtAggregate.cohorts;
    state.drivers = districtAggregate.drivers;
    state.mobility = districtAggregate.mobility;
    state.totals = districtAggregate.totals;
    state.indicators = indicatorsFromState(state);
  }
  const snapshot = { periodKey, totals: state.totals, indicators: state.indicators, mobility: state.mobility, cohorts: state.cohorts,
    districts: householdDistrictSummary(state) };
  const outputHash = stableHash(snapshot);
  const receipt = { periodKey, inputHash, outputHash, revision: state.periodIndex, appliedEventIds: Object.keys(eventResult.receipts), replayed: false };
  state.receipts = { ...prunePeriodReceipts(state.receipts, periodKey), [periodKey]: receipt };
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
    districts: householdDistrictSummary(state),
  };
}

export { stableHash };
