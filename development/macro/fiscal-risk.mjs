/**
 * Deterministic fiscal sustainability and macro-risk diagnostics.
 *
 * This module consumes the formal fiscal ledger summary and aggregate economic
 * observations. It never issues currency, changes debt, or writes a second
 * financial ledger. Its outputs are risk measurements, budget-rule checks and
 * automatic-stabiliser estimates that callers may use for policy decisions.
 */

export const FISCAL_RISK_SCHEMA = 'xile-macro/fiscal-risk-1';
export const FISCAL_RISK_VERSION = 1;
const MAX_HISTORY = 240;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const clone = value => structuredClone(value);
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = (value, fallback = 0) => Math.max(0, finite(value, fallback));
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = value => Math.round(finite(value));
const sum = values => values.reduce((total, value) => total + finite(value), 0);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function assert(condition, message) { if (!condition) throw new TypeError(message); }
function integer(value, name, min = 0) {
  assert(Number.isSafeInteger(value) && value >= min && value <= MAX_SAFE, `${name} must be a safe integer`);
  return value;
}
function text(value, name) {
  assert(typeof value === 'string' && value.trim().length > 0 && value.length <= 120, `${name} must be text`);
  return value.trim();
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
function normalisePolicy(policy = {}) {
  assert(policy && typeof policy === 'object' && !Array.isArray(policy), 'fiscal risk policy must be an object');
  return {
    maxDebtToGdp: clamp(nonNegative(policy.maxDebtToGdp, 0.9), 0.05, 20),
    maxInterestToRevenue: clamp(nonNegative(policy.maxInterestToRevenue, 0.2), 0.01, 1),
    minCashMonths: clamp(nonNegative(policy.minCashMonths, 3), 0.1, 36),
    targetStructuralBalancePct: clamp(finite(policy.targetStructuralBalancePct, -0.03), -1, 1),
    crisisDebtToGdp: clamp(nonNegative(policy.crisisDebtToGdp, 1.5), 0.1, 50),
    autoStabilizers: policy.autoStabilizers !== false,
    naturalUnemploymentRate: clamp(nonNegative(policy.naturalUnemploymentRate, 0.05), 0, 1),
    averageMonthlyBenefit: nonNegative(policy.averageMonthlyBenefit, 300),
    taxReliefSensitivity: clamp(nonNegative(policy.taxReliefSensitivity, 0.45), 0, 3),
    maxTransferRatio: clamp(nonNegative(policy.maxTransferRatio, 0.3), 0, 1),
    reserveFloor: integer(round(nonNegative(policy.reserveFloor, 0)), 'reserveFloor'),
    potentialGrowthRate: clamp(finite(policy.potentialGrowthRate, 0.02), -1, 1)
  };
}
function normaliseFiscal(input = {}) {
  assert(input && typeof input === 'object' && !Array.isArray(input), 'fiscal observation must be an object');
  const keys = ['revenue', 'expenditure', 'interest', 'debtPrincipal', 'treasuryCash', 'taxRevenue', 'transfers', 'publicInvestment'];
  const result = {};
  for (const key of keys) result[key] = integer(round(nonNegative(input[key])), `fiscal.${key}`);
  result.deficit = integer(round(nonNegative(input.deficit)), 'fiscal.deficit');
  result.surplus = integer(round(nonNegative(input.surplus)), 'fiscal.surplus');
  result.periodDays = integer(round(nonNegative(input.periodDays, 30)), 'fiscal.periodDays', 1);
  return result;
}
function normaliseEconomy(input = {}) {
  assert(input && typeof input === 'object' && !Array.isArray(input), 'economy observation must be an object');
  return {
    nominalGdp: integer(round(nonNegative(input.nominalGdp ?? input.gdp)), 'economy.nominalGdp'),
    realGdp: integer(round(nonNegative(input.realGdp ?? input.gdp)), 'economy.realGdp'),
    growthRate: clamp(finite(input.growthRate, 0), -1, 1),
    unemploymentRate: clamp(nonNegative(input.unemploymentRate, 0), 0, 1),
    inflationRate: clamp(finite(input.inflationRate, 0), -1, 5),
    potentialGdp: integer(round(nonNegative(input.potentialGdp)), 'economy.potentialGdp'),
    laborForce: integer(round(nonNegative(input.laborForce)), 'economy.laborForce'),
    population: integer(round(nonNegative(input.population)), 'economy.population')
  };
}
function normaliseRegion(row, index) {
  assert(row && typeof row === 'object' && !Array.isArray(row), `regions[${index}] must be an object`);
  const id = text(String(row.id ?? row.regionId ?? `region-${index + 1}`), `regions[${index}].id`);
  return {
    id,
    population: integer(round(nonNegative(row.population)), `${id}.population`),
    revenue: integer(round(nonNegative(row.revenue)), `${id}.revenue`),
    expenditure: integer(round(nonNegative(row.expenditure)), `${id}.expenditure`),
    transferReceived: integer(round(nonNegative(row.transferReceived ?? row.transfersReceived)), `${id}.transferReceived`),
    transferPaid: integer(round(nonNegative(row.transferPaid ?? row.transfersPaid)), `${id}.transferPaid`),
    publicInvestment: integer(round(nonNegative(row.publicInvestment)), `${id}.publicInvestment`)
  };
}
function validateRegion(row) {
  for (const key of ['population', 'revenue', 'expenditure', 'transferReceived', 'transferPaid', 'publicInvestment']) integer(row[key], `regional.${key}`);
  return true;
}

export function validateFiscalRiskState(state) {
  assert(state && state.schema === FISCAL_RISK_SCHEMA && state.version === FISCAL_RISK_VERSION, 'invalid fiscal risk schema');
  text(state.currency, 'currency');
  integer(state.lastWorldMs, 'lastWorldMs');
  text(state.lastPeriodKey, 'lastPeriodKey');
  integer(state.revision, 'revision');
  assert(state.policy && typeof state.policy === 'object', 'invalid fiscal risk policy');
  assert(state.national && typeof state.national === 'object', 'invalid fiscal risk national summary');
  for (const key of ['debtToGdp', 'interestToRevenue', 'cashRunwayMonths', 'fiscalSpace', 'overallRisk', 'debtRisk', 'liquidityRisk', 'deficitRisk', 'regionalRisk', 'cyclicalRisk']) {
    assert(Number.isFinite(state.national[key]) && state.national[key] >= 0, `invalid fiscal risk ${key}`);
  }
  assert(Number.isFinite(state.national.primaryBalancePct), 'invalid fiscal risk primaryBalancePct');
  assert(state.national.overallRisk <= 1 + 1e-9 && state.national.fiscalSpace <= 1 + 1e-9, 'fiscal risk bounds exceeded');
  assert(['stable', 'watch', 'stressed', 'crisis'].includes(state.national.status), 'invalid fiscal risk status');
  assert(Array.isArray(state.history) && state.history.length <= MAX_HISTORY, 'invalid fiscal risk history');
  assert(state.receipts && typeof state.receipts === 'object' && !Array.isArray(state.receipts), 'invalid fiscal risk receipts');
  for (const row of Object.values(state.regional ?? {})) validateRegion(row);
  return true;
}

export function createFiscalRiskState({ currency = '联邦币', worldMs = 0, periodKey = 'baseline', policy = {} } = {}) {
  text(currency, 'currency');
  integer(worldMs, 'worldMs');
  text(periodKey, 'periodKey');
  const normalisedPolicy = normalisePolicy(policy);
  const state = {
    schema: FISCAL_RISK_SCHEMA,
    version: FISCAL_RISK_VERSION,
    currency,
    lastWorldMs: worldMs,
    lastPeriodKey: periodKey,
    revision: 0,
    policy: normalisedPolicy,
    national: {
      revenue: 0, expenditure: 0, interest: 0, debtPrincipal: 0, treasuryCash: 0,
      nominalGdp: 0, primaryBalance: 0, primaryBalancePct: 0, balance: 0,
      debtToGdp: 0, interestToRevenue: 0, cashRunwayMonths: 0, fiscalSpace: 1,
      debtRisk: 0, liquidityRisk: 0, deficitRisk: 0, regionalRisk: 0, cyclicalRisk: 0,
      automaticStabilizerNeed: 0, transferNeed: 0, status: 'stable', overallRisk: 0,
      budgetRules: { debtRuleBreached: false, interestRuleBreached: false, reserveRuleBreached: false, structuralBalanceRuleBreached: false }
    },
    regional: {},
    history: [],
    receipts: {},
    events: []
  };
  validateFiscalRiskState(state);
  return state;
}

function calculateRegions(rows, policy) {
  const regional = {};
  let transferNeed = 0;
  let transferReceived = 0;
  let stressed = 0;
  for (const row of rows) {
    const gapBeforeTransfers = Math.max(0, row.expenditure - row.revenue);
    const netGap = Math.max(0, gapBeforeTransfers - row.transferReceived);
    const balance = row.revenue + row.transferReceived - row.expenditure - row.transferPaid;
    const reliance = row.expenditure > 0 ? row.transferReceived / row.expenditure : 0;
    const stress = clamp(netGap / Math.max(1, row.expenditure), 0, 1);
    if (stress >= 0.5) stressed += 1;
    transferNeed += gapBeforeTransfers;
    transferReceived += row.transferReceived;
    regional[row.id] = { ...row, balance, gapBeforeTransfers, netGap, transferReliance: clamp(reliance, 0, 1), stress };
  }
  const totalExpenditure = sum(rows.map(row => row.expenditure));
  const coverage = transferNeed > 0 ? transferReceived / transferNeed : 1;
  const transferRatio = totalExpenditure > 0 ? transferReceived / totalExpenditure : 0;
  const regionalRisk = clamp((1 - Math.min(1, coverage)) * 0.6 + clamp(transferRatio / Math.max(0.01, policy.maxTransferRatio), 0, 1) * 0.25 + (rows.length ? stressed / rows.length : 0) * 0.15, 0, 1);
  return { regional, transferNeed, transferReceived, transferRatio, coverage, regionalRisk };
}

function calculateResult(previous, input) {
  const fiscal = normaliseFiscal(input.fiscal);
  const economy = normaliseEconomy(input.economy);
  const policy = normalisePolicy({ ...previous.policy, ...(input.policy ?? {}) });
  const rows = Array.isArray(input.regions) ? input.regions.map(normaliseRegion) : [];
  const ids = new Set();
  for (const row of rows) { if (ids.has(row.id)) throw new Error(`duplicate fiscal risk region ${row.id}`); ids.add(row.id); }
  const regional = calculateRegions(rows, policy);
  const monthlyExpenditure = fiscal.expenditure * 30 / Math.max(1, fiscal.periodDays);
  const primaryBalance = fiscal.revenue - Math.max(0, fiscal.expenditure - fiscal.interest);
  const balance = fiscal.revenue - fiscal.expenditure;
  const debtToGdp = fiscal.debtPrincipal / Math.max(1, economy.nominalGdp);
  const interestToRevenue = fiscal.interest / Math.max(1, fiscal.revenue);
  const cashRunwayMonths = fiscal.treasuryCash / Math.max(1, monthlyExpenditure);
  const primaryBalancePct = primaryBalance / Math.max(1, economy.nominalGdp);
  const debtRisk = clamp((debtToGdp - policy.maxDebtToGdp) / Math.max(0.01, policy.crisisDebtToGdp - policy.maxDebtToGdp), 0, 1);
  const interestRisk = clamp(interestToRevenue / policy.maxInterestToRevenue, 0, 1);
  const liquidityRisk = clamp(1 - cashRunwayMonths / policy.minCashMonths, 0, 1);
  const deficitRisk = clamp((-primaryBalancePct - Math.max(0, -policy.targetStructuralBalancePct)) / 0.15, 0, 1);
  const cyclicalGap = Math.max(0, economy.unemploymentRate - policy.naturalUnemploymentRate);
  const outputGap = economy.potentialGdp > 0 ? Math.max(0, 1 - economy.realGdp / economy.potentialGdp) : Math.max(0, -economy.growthRate / Math.max(0.01, policy.potentialGrowthRate));
  const cyclicalRisk = clamp(cyclicalGap / 0.15 * 0.65 + outputGap * 0.35, 0, 1);
  const automaticStabilizerNeed = policy.autoStabilizers
    ? round(economy.population * cyclicalGap * policy.averageMonthlyBenefit + fiscal.taxRevenue * Math.max(0, -economy.growthRate) * policy.taxReliefSensitivity)
    : 0;
  const reserveRuleBreached = fiscal.treasuryCash <= policy.reserveFloor;
  const budgetRules = {
    debtRuleBreached: debtToGdp > policy.maxDebtToGdp,
    interestRuleBreached: interestToRevenue > policy.maxInterestToRevenue,
    reserveRuleBreached,
    structuralBalanceRuleBreached: primaryBalancePct < policy.targetStructuralBalancePct
  };
  const overallRisk = clamp(debtRisk * 0.28 + interestRisk * 0.18 + liquidityRisk * 0.22 + deficitRisk * 0.16 + regional.regionalRisk * 0.08 + cyclicalRisk * 0.08, 0, 1);
  const status = overallRisk >= 0.8 || debtToGdp >= policy.crisisDebtToGdp || (liquidityRisk >= 0.95 && debtRisk > 0.5)
    ? 'crisis' : overallRisk >= 0.6 ? 'stressed' : overallRisk >= 0.35 ? 'watch' : 'stable';
  const fiscalSpace = clamp(1 - overallRisk, 0, 1);
  return {
    policy,
    fiscal,
    economy,
    regional,
    national: {
      ...fiscal,
      ...economy,
      primaryBalance,
      primaryBalancePct,
      balance,
      debtToGdp,
      interestToRevenue,
      cashRunwayMonths,
      fiscalSpace,
      debtRisk,
      liquidityRisk,
      deficitRisk,
      regionalRisk: regional.regionalRisk,
      cyclicalRisk,
      automaticStabilizerNeed,
      transferNeed: regional.transferNeed,
      transferReceived: regional.transferReceived,
      transferCoverage: regional.coverage,
      transferRatio: regional.transferRatio,
      status,
      overallRisk,
      budgetRules
    }
  };
}

export function advanceFiscalRiskPeriod(previous, input = {}) {
  validateFiscalRiskState(previous);
  assert(input && typeof input === 'object' && !Array.isArray(input), 'fiscal risk input must be an object');
  const periodKey = text(input.periodKey, 'periodKey');
  const worldMs = integer(input.worldMs, 'worldMs');
  if (worldMs < previous.lastWorldMs) throw new RangeError('worldMs cannot move backwards');
  const fingerprint = digest(input);
  if (previous.receipts[periodKey]) {
    if (previous.receipts[periodKey].fingerprint !== fingerprint) throw new Error('fiscal risk period input conflict');
    return { state: clone(previous), receipt: { ...previous.receipts[periodKey], replayed: true }, replayed: true };
  }
  if (periodKey < previous.lastPeriodKey && previous.revision > 0) throw new RangeError('fiscal risk period cannot move backwards');
  const result = calculateResult(previous, input);
  const next = clone(previous);
  next.policy = result.policy;
  next.lastWorldMs = worldMs;
  next.lastPeriodKey = periodKey;
  next.revision += 1;
  next.national = result.national;
  next.regional = result.regional.regional;
  const receipt = Object.freeze({
    schema: FISCAL_RISK_SCHEMA,
    version: FISCAL_RISK_VERSION,
    periodKey,
    worldMs,
    fingerprint,
    revision: next.revision,
    status: result.national.status,
    overallRisk: result.national.overallRisk,
    debtToGdp: result.national.debtToGdp,
    primaryBalance: result.national.primaryBalance,
    automaticStabilizerNeed: result.national.automaticStabilizerNeed,
    transferCoverage: result.national.transferCoverage,
    replayed: false
  });
  next.receipts[periodKey] = receipt;
  next.history.push({ periodKey, worldMs, revision: next.revision, national: clone(next.national), regional: clone(next.regional) });
  next.history = next.history.slice(-MAX_HISTORY);
  next.events.push({ type: 'fiscal-risk-period-closed', periodKey, worldMs, revision: next.revision, status: next.national.status, overallRisk: next.national.overallRisk, budgetRules: clone(next.national.budgetRules) });
  next.events = next.events.slice(-MAX_HISTORY);
  validateFiscalRiskState(next);
  return { state: next, receipt, replayed: false };
}

export function fiscalRiskSummary(state) {
  validateFiscalRiskState(state);
  return { schema: FISCAL_RISK_SCHEMA, version: FISCAL_RISK_VERSION, currency: state.currency, periodKey: state.lastPeriodKey, worldMs: state.lastWorldMs, revision: state.revision, ...clone(state.national) };
}
