/**
 * Deterministic aggregate credit and financial-stability simulator.
 *
 * This module records credit activity in the existing game currency. It does
 * not mint currency, alter bank permissions, or store account identities. A
 * caller supplies trusted aggregate observations for each closed month.
 */

export const CREDIT_SCHEMA = 'xile-macro/credit-1';
export const CREDIT_VERSION = 1;
const MAX_HISTORY = 240;
const MAX_AMOUNT = Number.MAX_SAFE_INTEGER;
const EPS = 1e-9;

const clone = value => structuredClone(value);
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = (value, fallback = 0) => Math.max(0, finite(value, fallback));
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = (value, places = 6) => {
  const p = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * p) / p;
};
const integer = (value, name, min = 0) => {
  if (!Number.isSafeInteger(value) || value < min || value > MAX_AMOUNT) throw new TypeError(`${name} must be a safe integer`);
  return value;
};
const sum = values => values.reduce((total, value) => total + finite(value), 0);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function text(value, name, max = 120) {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) throw new TypeError(`${name} must be text`);
  return value;
}

function stable(value) {
  if (value === undefined) return 'undefined';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
}

function digest(value) {
  let hash = 2166136261;
  for (const char of stable(value)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

function periodKey(value) {
  text(value, 'periodKey');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) throw new TypeError('periodKey must be YYYY-MM');
  return value;
}

const DEFAULT_POLICY = Object.freeze({
  baseRateAnnual: 0.035,
  lendingSpread: 0.035,
  depositRateAnnual: 0.012,
  reserveRequirement: 0.08,
  approvalRate: 0.62,
  repaymentRateAnnual: 0.12,
  defaultRateAnnual: 0.012,
  maxLoanToValue: 0.8,
  liquidityStressThreshold: 0.18,
  stressRatePassThrough: 0.04
});

function normalisePolicy(policy = {}) {
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) throw new TypeError('credit policy must be an object');
  const out = { ...DEFAULT_POLICY, ...policy };
  for (const key of ['baseRateAnnual', 'lendingSpread', 'depositRateAnnual', 'reserveRequirement', 'approvalRate', 'repaymentRateAnnual', 'defaultRateAnnual', 'maxLoanToValue', 'liquidityStressThreshold', 'stressRatePassThrough']) {
    if (!Number.isFinite(out[key])) throw new TypeError(`credit policy ${key} must be finite`);
  }
  out.baseRateAnnual = clamp(out.baseRateAnnual, 0, 1);
  out.lendingSpread = clamp(out.lendingSpread, 0, 1);
  out.depositRateAnnual = clamp(out.depositRateAnnual, 0, 1);
  out.reserveRequirement = clamp(out.reserveRequirement, 0.01, 0.5);
  out.approvalRate = clamp(out.approvalRate, 0, 1);
  out.repaymentRateAnnual = clamp(out.repaymentRateAnnual, 0, 1);
  out.defaultRateAnnual = clamp(out.defaultRateAnnual, 0, 1);
  out.maxLoanToValue = clamp(out.maxLoanToValue, 0.05, 1.2);
  out.liquidityStressThreshold = clamp(out.liquidityStressThreshold, 0.01, 1);
  out.stressRatePassThrough = clamp(out.stressRatePassThrough, 0, 0.2);
  return out;
}

function normaliseRegion(input = {}, index = 0) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('credit region must be an object');
  const id = String(input.id ?? `region-${index + 1}`);
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) throw new TypeError('credit region id is invalid');
  return {
    id,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : id,
    population: integer(Math.round(nonNegative(input.population)), 'population'),
    deposits: nonNegative(input.deposits),
    loanPrincipal: nonNegative(input.loanPrincipal),
    performingLoans: nonNegative(input.performingLoans, nonNegative(input.loanPrincipal)),
    nonPerformingLoans: nonNegative(input.nonPerformingLoans),
    collateralValue: nonNegative(input.collateralValue),
    income: nonNegative(input.income),
    output: nonNegative(input.output),
    last: {
      depositsInflow: 0, newLoans: 0, repayments: 0, defaults: 0,
      interestIncome: 0, interestExpense: 0, creditDemand: 0, creditGap: 0,
      loanRate: DEFAULT_POLICY.baseRateAnnual + DEFAULT_POLICY.lendingSpread,
      depositRate: DEFAULT_POLICY.depositRateAnnual, liquidityRatio: 1,
      debtServiceRatio: 0, nplRatio: 0, financialStress: 0
    }
  };
}

function aggregate(regions, policy) {
  const rows = Object.values(regions);
  const deposits = sum(rows.map(row => row.deposits));
  const loanPrincipal = sum(rows.map(row => row.loanPrincipal));
  const performingLoans = sum(rows.map(row => row.performingLoans));
  const nonPerformingLoans = sum(rows.map(row => row.nonPerformingLoans));
  const weighted = key => rows.reduce((total, row) => total + row.last[key] * Math.max(1, row.population), 0) / Math.max(1, sum(rows.map(row => Math.max(1, row.population))));
  const creditDemand = sum(rows.map(row => row.last.creditDemand));
  const newLoans = sum(rows.map(row => row.last.newLoans));
  const repayments = sum(rows.map(row => row.last.repayments));
  const defaults = sum(rows.map(row => row.last.defaults));
  const interestIncome = sum(rows.map(row => row.last.interestIncome));
  const interestExpense = sum(rows.map(row => row.last.interestExpense));
  const creditGap = sum(rows.map(row => row.last.creditGap));
  const liquidityBuffer = deposits - performingLoans - nonPerformingLoans;
  const reserveAssets = deposits * policy.reserveRequirement;
  const liquidityRatio = deposits > 0 ? Math.max(0, liquidityBuffer) / deposits : 1;
  const nplRatio = loanPrincipal > 0 ? nonPerformingLoans / loanPrincipal : 0;
  const financialStress = clamp(
    nplRatio * 0.55 + Math.max(0, policy.liquidityStressThreshold - liquidityRatio) / Math.max(EPS, policy.liquidityStressThreshold) * 0.3 +
      creditGap / Math.max(1, creditDemand) * 0.15, 0, 1
  );
  return {
    deposits: round(deposits), loanPrincipal: round(loanPrincipal), performingLoans: round(performingLoans),
    nonPerformingLoans: round(nonPerformingLoans), reserveAssets: round(reserveAssets), liquidityBuffer: round(liquidityBuffer),
    liquidityRatio: round(liquidityRatio), creditDemand: round(creditDemand), creditGap: round(creditGap),
    newLoans: round(newLoans), repayments: round(repayments), defaults: round(defaults),
    interestIncome: round(interestIncome), interestExpense: round(interestExpense), netInterestMargin: round(interestIncome - interestExpense),
    averageLoanRate: round(weighted('loanRate')), averageDepositRate: round(weighted('depositRate')),
    debtServiceRatio: round(weighted('debtServiceRatio')), nplRatio: round(nplRatio), financialStress: round(financialStress),
    creditGrowth: loanPrincipal > 0 ? round((newLoans - repayments - defaults) / Math.max(1, loanPrincipal)) : 0
  };
}

function validateRegion(row) {
  for (const key of ['population', 'deposits', 'loanPrincipal', 'performingLoans', 'nonPerformingLoans', 'collateralValue', 'income', 'output']) {
    if (!Number.isFinite(row[key]) || row[key] < -EPS) throw new TypeError(`invalid credit ${key} in ${row.id}`);
  }
  // At national scale, a six-decimal balance can exceed the precision of a
  // JavaScript Number's ULP. Allow only a handful of representational units;
  // larger differences remain a real stock-flow violation.
  const loanTolerance = Math.max(1e-6, Number.EPSILON * Math.max(1, row.loanPrincipal, row.performingLoans, row.nonPerformingLoans) * 4);
  if (row.performingLoans + row.nonPerformingLoans > row.loanPrincipal + loanTolerance) throw new Error(`credit loan buckets exceed principal in ${row.id}`);
  if (!row.last || typeof row.last !== 'object') throw new TypeError(`invalid credit flow in ${row.id}`);
  for (const key of ['depositsInflow', 'newLoans', 'repayments', 'defaults', 'interestIncome', 'interestExpense', 'creditDemand', 'creditGap', 'loanRate', 'depositRate', 'liquidityRatio', 'debtServiceRatio', 'nplRatio', 'financialStress']) {
    if (!Number.isFinite(row.last[key]) || (key !== 'depositsInflow' && row.last[key] < -EPS)) throw new TypeError(`invalid credit period metric ${key} in ${row.id}`);
  }
  for (const key of ['loanRate', 'depositRate', 'liquidityRatio', 'debtServiceRatio', 'nplRatio', 'financialStress']) {
    if (row.last[key] > 1 + EPS && ['loanRate', 'depositRate', 'liquidityRatio', 'nplRatio', 'financialStress'].includes(key)) throw new TypeError(`credit period metric ${key} out of bounds in ${row.id}`);
  }
}

export function validateCreditMarket(state) {
  if (!state || state.schema !== CREDIT_SCHEMA || state.version !== CREDIT_VERSION) throw new TypeError('invalid credit schema');
  periodKey(state.periodKey);
  if (!state.policy || !state.regions || typeof state.regions !== 'object' || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('credit state incomplete');
  normalisePolicy(state.policy);
  const ids = new Set();
  for (const row of Object.values(state.regions)) {
    if (ids.has(row.id)) throw new Error(`duplicate credit region ${row.id}`);
    ids.add(row.id);
    validateRegion(row);
  }
  if (!state.national || state.national.deposits < -EPS || state.national.loanPrincipal < -EPS || state.national.financialStress < -EPS || state.national.financialStress > 1 + EPS) throw new TypeError('invalid credit national summary');
  if (!Array.isArray(state.history) || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('credit history missing');
  return true;
}

export function createCreditMarket({ regions = [], periodKey: startPeriod = '2026-01', policy = {}, currency = '联邦币' } = {}) {
  const period = periodKey(startPeriod);
  const source = regions.length ? regions : [
    { id: 'central', name: '中央区金融市场', population: 120000, deposits: 2_000_000_000, loanPrincipal: 1_400_000_000, collateralValue: 3_000_000_000, income: 460_000_000, output: 1_900_000_000 },
    { id: 'harbor', name: '南湾区金融市场', population: 76000, deposits: 1_200_000_000, loanPrincipal: 720_000_000, collateralValue: 1_700_000_000, income: 260_000_000, output: 1_100_000_000 },
    { id: 'ridge', name: '北岭区金融市场', population: 48000, deposits: 680_000_000, loanPrincipal: 340_000_000, collateralValue: 850_000_000, income: 140_000_000, output: 560_000_000 }
  ];
  const map = {};
  for (const [index, input] of source.entries()) {
    const row = normaliseRegion(input, index);
    if (own(map, row.id)) throw new Error(`duplicate credit region ${row.id}`);
    map[row.id] = row;
  }
  const normalizedPolicy = normalisePolicy(policy);
  const state = {
    schema: CREDIT_SCHEMA, version: CREDIT_VERSION, currency: typeof currency === 'string' && currency ? currency : '联邦币',
    periodKey: period, periodIndex: 0, policy: normalizedPolicy, regions: map,
    national: aggregate(map, normalizedPolicy), history: [], receipts: {}
  };
  validateCreditMarket(state);
  return state;
}

function inputForRegion(input, id) {
  const row = input?.regions?.[id] ?? input?.byRegion?.[id] ?? {};
  return row && typeof row === 'object' && !Array.isArray(row) ? row : {};
}

function settleRegion(previous, input, policy) {
  const row = clone(previous);
  const population = integer(Math.round(nonNegative(input.population, previous.population)), 'population');
  const income = nonNegative(input.income, previous.income);
  const output = nonNegative(input.output, previous.output);
  const households = Math.max(1, Math.round(nonNegative(input.households, population / 2.7)));
  const employmentRate = clamp(nonNegative(input.employmentRate, 0.92), 0, 1);
  const unemploymentRate = clamp(1 - employmentRate, 0, 1);
  const avgWage = nonNegative(input.avgWage, income / Math.max(1, population * 0.62));
  const propertyValue = nonNegative(input.propertyValue, previous.collateralValue);
  const depositRate = clamp(nonNegative(input.depositRate, policy.depositRateAnnual), 0, 1);
  const policyRate = clamp(nonNegative(input.baseRateAnnual, policy.baseRateAnnual), 0, 1);
  const stressInput = clamp(nonNegative(input.financialStress), 0, 1);
  const loanRate = clamp(policyRate + policy.lendingSpread + stressInput * policy.stressRatePassThrough, 0, 1);
  const depositsInflow = finite(input.depositsInflow, income * clamp(nonNegative(input.savingRate, 0.12), 0, 1) - nonNegative(input.withdrawals));
  const deposits = Math.max(0, previous.deposits + depositsInflow + previous.deposits * clamp(finite(input.depositGrowthRate, 0), -0.2, 0.2));
  const collateralLimit = propertyValue * policy.maxLoanToValue;
  const creditDemand = nonNegative(input.creditDemand, output * 0.08 + households * avgWage * 0.35 + propertyValue * 0.04);
  const liquidityAvailable = Math.max(0, deposits * (1 - policy.reserveRequirement) - previous.loanPrincipal);
  const requestedNewLoans = nonNegative(input.newLoans, creditDemand * policy.approvalRate);
  const newLoans = Math.min(requestedNewLoans, liquidityAvailable, Math.max(0, collateralLimit - previous.loanPrincipal * 0.2));
  const repaymentRate = clamp(nonNegative(input.repaymentRateAnnual, policy.repaymentRateAnnual), 0, 1);
  const repayments = Math.min(previous.loanPrincipal, nonNegative(input.repayments, previous.loanPrincipal * repaymentRate / 12));
  const defaultRate = clamp(nonNegative(input.defaultRateAnnual, policy.defaultRateAnnual) + unemploymentRate * 0.025 + stressInput * 0.04, 0, 0.5);
  const defaults = Math.min(Math.max(0, previous.loanPrincipal - repayments), nonNegative(input.defaults, previous.loanPrincipal * defaultRate / 12));
  const loanPrincipal = Math.max(0, previous.loanPrincipal + newLoans - repayments);
  const performingRepayment = Math.min(previous.performingLoans, repayments);
  const nonPerformingRepayment = Math.min(previous.nonPerformingLoans, Math.max(0, repayments - performingRepayment));
  const remainingPerforming = Math.max(0, previous.performingLoans - performingRepayment);
  const defaultsApplied = Math.min(remainingPerforming, defaults);
  const nonPerformingLoans = Math.max(0, Math.min(loanPrincipal, previous.nonPerformingLoans - nonPerformingRepayment + defaultsApplied));
  const performingLoans = Math.max(0, loanPrincipal - nonPerformingLoans);
  const interestIncome = Math.max(0, (previous.loanPrincipal + loanPrincipal) / 2 * loanRate / 12);
  const interestExpense = Math.max(0, (previous.deposits + deposits) / 2 * depositRate / 12);
  const debtServiceRatio = (loanPrincipal * (loanRate / 12 + repaymentRate / 12)) / Math.max(1, income);
  const liquidityBuffer = deposits - loanPrincipal - deposits * policy.reserveRequirement;
  const liquidityRatio = deposits > 0 ? Math.max(0, liquidityBuffer) / deposits : 1;
  const nplRatio = loanPrincipal > 0 ? nonPerformingLoans / loanPrincipal : 0;
  const creditGap = Math.max(0, creditDemand - newLoans);
  const financialStress = clamp(
    nplRatio * 0.55 + Math.max(0, policy.liquidityStressThreshold - liquidityRatio) / Math.max(EPS, policy.liquidityStressThreshold) * 0.3 + creditGap / Math.max(1, creditDemand) * 0.15,
    0, 1
  );
  row.population = population;
  row.deposits = round(deposits);
  row.loanPrincipal = round(loanPrincipal);
  row.nonPerformingLoans = Math.min(row.loanPrincipal, round(nonPerformingLoans));
  row.performingLoans = Math.max(0, row.loanPrincipal - row.nonPerformingLoans);
  row.collateralValue = round(propertyValue);
  row.income = round(income);
  row.output = round(output);
  row.last = {
    depositsInflow: round(depositsInflow), newLoans: round(newLoans), repayments: round(repayments), defaults: round(defaults),
    interestIncome: round(interestIncome), interestExpense: round(interestExpense), creditDemand: round(creditDemand), creditGap: round(creditGap),
    loanRate: round(loanRate), depositRate: round(depositRate), liquidityRatio: round(liquidityRatio),
    debtServiceRatio: round(debtServiceRatio), nplRatio: round(nplRatio), financialStress: round(financialStress)
  };
  return row;
}

/** Advance exactly one closed month. Replaying a period is idempotent. */
export function advanceCreditMonth(previous, nextPeriodKey, input = {}) {
  validateCreditMarket(previous);
  const period = periodKey(nextPeriodKey);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('credit input must be an object');
  const inputHash = digest({ periodKey: period, input });
  const prior = previous.receipts[period];
  if (prior) {
    if (prior.inputHash !== inputHash) throw new Error('credit period input conflict');
    return { state: clone(previous), receipt: { ...prior, replayed: true }, replayed: true };
  }
  if (period <= previous.periodKey) throw new RangeError('credit period must move forward');
  const next = clone(previous);
  next.policy = normalisePolicy({ ...previous.policy, ...(input.policy ?? {}) });
  const regions = {};
  for (const [id, row] of Object.entries(previous.regions)) regions[id] = settleRegion(row, inputForRegion(input, id), next.policy);
  next.periodKey = period;
  next.periodIndex += 1;
  next.regions = regions;
  next.national = aggregate(regions, next.policy);
  next.history.push({ periodKey: period, periodIndex: next.periodIndex, national: clone(next.national) });
  next.history = next.history.slice(-MAX_HISTORY);
  const outputHash = digest({ periodKey: period, national: next.national, regions });
  const receipt = Object.freeze({ schema: CREDIT_SCHEMA, periodKey: period, periodIndex: next.periodIndex, inputHash, outputHash, newLoans: next.national.newLoans, repayments: next.national.repayments, defaults: next.national.defaults, financialStress: next.national.financialStress, replayed: false });
  next.receipts[period] = receipt;
  validateCreditMarket(next);
  return { state: next, receipt, replayed: false };
}

export function creditSummary(state) {
  validateCreditMarket(state);
  return { schema: CREDIT_SCHEMA, version: CREDIT_VERSION, currency: state.currency, periodKey: state.periodKey, periodIndex: state.periodIndex, ...clone(state.national) };
}

export { digest };
