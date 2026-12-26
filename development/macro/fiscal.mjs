/**
 * Deterministic national fiscal simulator for the Xile macro layer.
 *
 * Values are whole units of the existing in-game currency. This module is
 * deliberately pure and database agnostic. A caller gives it trusted,
 * already-aggregated economic and demographic observations for one closed
 * world-time period. Replaying a period key is idempotent and returns the
 * original receipt.
 */

export const FISCAL_SCHEMA = 'xile-macro/fiscal-1';
const MAX_MONEY = Number.MAX_SAFE_INTEGER;
const DAY_MS = 86_400_000;

export const DEFAULT_FISCAL_CONFIG = Object.freeze({
  taxRates: Object.freeze({ payroll: 0.15, corporate: 0.2, sales: 0.08, property: 0.01 }),
  // Per-person service costs for one monthly period. A region may provide an
  // explicit serviceSpending object when the policy budget is already known.
  perCapitaSpending: Object.freeze({ education: 12, health: 14, transport: 5, housing: 4, administration: 3 }),
  benefitRates: Object.freeze({ unemployment: 300, pension: 400, disability: 350, hardship: 220 }),
  annualDebtInterestRate: 0.03,
  maxDebtRepaymentShare: 0.5,
  maxDebt: 9_000_000_000_000_000,
  defaultPeriodDays: 30
});

const EXPENSE_KEYS = Object.freeze(['education', 'health', 'transport', 'housing', 'administration']);
const BENEFIT_KEYS = Object.freeze(['unemployment', 'pension', 'disability', 'hardship']);
const TAX_KEYS = Object.freeze(['payroll', 'corporate', 'sales', 'property']);

function fail(message) {
  throw new TypeError(message);
}

function integer(value, name, { min = 0, max = MAX_MONEY } = {}) {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail(`${name} must be a safe integer in range`);
  return value;
}

function rate(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1) fail(`${name} must be between 0 and 1`);
  return value;
}

function nonEmpty(value, name) {
  if (typeof value !== 'string' || value.trim() === '' || value.length > 160) fail(`${name} must be a non-empty string`);
  return value.trim();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
}

function fingerprint(value) {
  // A small deterministic FNV-1a digest is enough to detect a replay mismatch.
  let hash = 2166136261;
  for (const char of stableStringify(value)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function configWith(overrides = {}) {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) fail('config must be an object');
  const taxRates = { ...DEFAULT_FISCAL_CONFIG.taxRates, ...(overrides.taxRates || {}) };
  const perCapitaSpending = { ...DEFAULT_FISCAL_CONFIG.perCapitaSpending, ...(overrides.perCapitaSpending || {}) };
  const benefitRates = { ...DEFAULT_FISCAL_CONFIG.benefitRates, ...(overrides.benefitRates || {}) };
  for (const key of TAX_KEYS) rate(taxRates[key], `taxRates.${key}`);
  for (const key of EXPENSE_KEYS) integer(perCapitaSpending[key], `perCapitaSpending.${key}`);
  for (const key of BENEFIT_KEYS) integer(benefitRates[key], `benefitRates.${key}`);
  rate(overrides.annualDebtInterestRate ?? DEFAULT_FISCAL_CONFIG.annualDebtInterestRate, 'annualDebtInterestRate');
  rate(overrides.maxDebtRepaymentShare ?? DEFAULT_FISCAL_CONFIG.maxDebtRepaymentShare, 'maxDebtRepaymentShare');
  const out = {
    taxRates,
    perCapitaSpending,
    benefitRates,
    annualDebtInterestRate: overrides.annualDebtInterestRate ?? DEFAULT_FISCAL_CONFIG.annualDebtInterestRate,
    maxDebtRepaymentShare: overrides.maxDebtRepaymentShare ?? DEFAULT_FISCAL_CONFIG.maxDebtRepaymentShare,
    maxDebt: overrides.maxDebt ?? DEFAULT_FISCAL_CONFIG.maxDebt,
    defaultPeriodDays: overrides.defaultPeriodDays ?? DEFAULT_FISCAL_CONFIG.defaultPeriodDays
  };
  integer(out.maxDebt, 'maxDebt');
  integer(out.defaultPeriodDays, 'defaultPeriodDays', { min: 1, max: 366 });
  return out;
}

function regionDefaults(regionId) {
  return { regionId, population: 0, revenue: 0, expenditure: 0, taxes: 0, benefits: 0, transfers: 0, publicInvestment: 0 };
}

export function createFiscalState({
  currency = '联邦币',
  treasuryCash = 0,
  debtPrincipal = 0,
  worldMs = 0,
  config = {}
} = {}) {
  nonEmpty(currency, 'currency');
  integer(treasuryCash, 'treasuryCash');
  integer(debtPrincipal, 'debtPrincipal');
  integer(worldMs, 'worldMs');
  const cfg = configWith(config);
  if (debtPrincipal > cfg.maxDebt) fail('debtPrincipal exceeds maxDebt');
  const state = {
    schema: FISCAL_SCHEMA,
    currency,
    openingCash: treasuryCash,
    openingDebt: debtPrincipal,
    treasuryCash,
    debtPrincipal,
    lastWorldMs: worldMs,
    revision: 0,
    config: cfg,
    totals: {
      revenue: 0, expenditure: 0, taxRevenue: 0, interest: 0,
      transfers: 0, publicInvestment: 0, debtIssued: 0, debtRepaid: 0,
      deficit: 0, surplus: 0
    },
    regional: {},
    ledger: [],
    receipts: {},
    events: []
  };
  validateFiscalState(state);
  return state;
}

function checkRegion(region, index) {
  if (!region || typeof region !== 'object' || Array.isArray(region)) fail(`regions[${index}] must be an object`);
  const regionId = nonEmpty(region.regionId, `regions[${index}].regionId`);
  integer(region.population ?? 0, `${regionId}.population`);
  for (const key of ['wageBase', 'corporateProfit', 'consumption', 'propertyValue', 'otherRevenue']) integer(region[key] ?? 0, `${regionId}.${key}`);
  for (const key of [...BENEFIT_KEYS, 'hardshipHouseholds']) integer(region[key] ?? 0, `${regionId}.${key}`);
  if (region.serviceSpending !== undefined) {
    if (!region.serviceSpending || typeof region.serviceSpending !== 'object' || Array.isArray(region.serviceSpending)) fail(`${regionId}.serviceSpending must be an object`);
    for (const key of EXPENSE_KEYS) integer(region.serviceSpending[key] ?? 0, `${regionId}.serviceSpending.${key}`);
  }
  integer(region.transferPayment ?? 0, `${regionId}.transferPayment`);
  if (region.projects !== undefined) {
    if (!Array.isArray(region.projects)) fail(`${regionId}.projects must be an array`);
    region.projects.forEach((project, projectIndex) => {
      if (!project || typeof project !== 'object') fail(`${regionId}.projects[${projectIndex}] must be an object`);
      nonEmpty(project.projectId, `${regionId}.projects[${projectIndex}].projectId`);
      integer(project.cost, `${regionId}.projects[${projectIndex}].cost`);
    });
  }
  return regionId;
}

function periodDays(input, cfg) {
  const start = input.startWorldMs;
  const end = input.endWorldMs ?? input.worldMs;
  if (start !== undefined) integer(start, 'startWorldMs');
  integer(end, 'worldMs');
  if (start !== undefined && end < start) fail('worldMs cannot precede startWorldMs');
  const days = start === undefined ? cfg.defaultPeriodDays : Math.max(1, Math.round((end - start) / DAY_MS));
  return { end, days };
}

function addLedger(state, entry) {
  const amount = integer(entry.amount, 'ledger amount', { min: -MAX_MONEY, max: MAX_MONEY });
  const sequence = state.ledger.length + 1;
  state.ledger.push(Object.freeze({
    sequence,
    entryId: `${entry.periodKey}:${sequence}`,
    periodKey: entry.periodKey,
    worldMs: entry.worldMs,
    account: entry.account,
    regionId: entry.regionId ?? null,
    amount,
    source: entry.source
  }));
}

function addTotal(state, key, value) {
  state.totals[key] = integer(state.totals[key] + value, `totals.${key}`, { min: 0 });
}

function computeRegion(state, region, periodKey, worldMs, days, cfg) {
  const regionId = checkRegion(region, 0);
  const current = state.regional[regionId] || regionDefaults(regionId);
  current.population = region.population ?? 0;
  const bases = {
    payroll: region.wageBase ?? 0,
    corporate: region.corporateProfit ?? 0,
    sales: region.consumption ?? 0,
    property: region.propertyValue ?? 0
  };
  let taxTotal = 0;
  for (const key of TAX_KEYS) {
    const amount = Math.round(bases[key] * cfg.taxRates[key]);
    taxTotal += amount;
    addLedger(state, { periodKey, worldMs, account: `revenue:tax:${key}`, regionId, amount, source: `tax-base:${key}` });
  }
  const otherRevenue = region.otherRevenue ?? 0;
  if (otherRevenue) addLedger(state, { periodKey, worldMs, account: 'revenue:other', regionId, amount: otherRevenue, source: 'region-observation' });
  const revenue = taxTotal + otherRevenue;
  let expenditure = 0;
  const service = region.serviceSpending || {};
  for (const key of EXPENSE_KEYS) {
    const amount = service[key] ?? (region.population ?? 0) * cfg.perCapitaSpending[key] * days / cfg.defaultPeriodDays;
    const rounded = Math.round(amount);
    integer(rounded, `${regionId}.${key} expenditure`);
    if (rounded) addLedger(state, { periodKey, worldMs, account: `expense:service:${key}`, regionId, amount: -rounded, source: service[key] === undefined ? 'per-capita-policy' : 'appropriated-budget' });
    expenditure += rounded;
  }
  let benefits = 0;
  for (const key of BENEFIT_KEYS) {
    const count = region[key] ?? 0;
    const amount = count * cfg.benefitRates[key];
    integer(amount, `${regionId}.${key} benefit`);
    if (amount) addLedger(state, { periodKey, worldMs, account: `expense:benefit:${key}`, regionId, amount: -amount, source: 'eligible-recipients' });
    benefits += amount;
  }
  const transfer = region.transferPayment ?? 0;
  if (transfer) addLedger(state, { periodKey, worldMs, account: 'expense:transfer', regionId, amount: -transfer, source: 'regional-transfer' });
  const projects = region.projects || [];
  const seenProjects = new Set();
  let publicInvestment = 0;
  for (const project of projects) {
    if (seenProjects.has(project.projectId)) fail(`duplicate project ${project.projectId} in ${regionId}`);
    seenProjects.add(project.projectId);
    if (project.cost) addLedger(state, { periodKey, worldMs, account: 'expense:public-investment', regionId, amount: -project.cost, source: `project:${project.projectId}` });
    publicInvestment += project.cost;
  }
  expenditure += benefits + transfer + publicInvestment;
  current.revenue += revenue;
  current.expenditure += expenditure;
  current.taxes += taxTotal;
  current.benefits += benefits;
  current.transfers += transfer;
  current.publicInvestment += publicInvestment;
  state.regional[regionId] = current;
  return { regionId, revenue, taxTotal, expenditure, benefits, transfer, publicInvestment };
}

function interestFor(principal, annualRate, days) {
  return Math.round(principal * annualRate * days / 365);
}

function receiptFromState(state, periodKey, fingerprintValue, period, computed) {
  return Object.freeze({
    schema: FISCAL_SCHEMA,
    periodKey,
    fingerprint: fingerprintValue,
    worldMs: period.end,
    days: period.days,
    revenue: computed.revenue,
    expenditure: computed.expenditure,
    taxRevenue: computed.taxRevenue,
    interest: computed.interest,
    transfers: computed.transfers,
    publicInvestment: computed.publicInvestment,
    deficit: computed.deficit,
    surplus: computed.surplus,
    debtIssued: computed.debtIssued,
    debtRepaid: computed.debtRepaid,
    treasuryCash: state.treasuryCash,
    debtPrincipal: state.debtPrincipal,
    ledgerEntries: computed.ledgerEntries,
    replayed: false
  });
}

export function applyFiscalPeriod(previousState, input) {
  validateFiscalState(previousState);
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('period input must be an object');
  const periodKey = nonEmpty(input.periodKey, 'periodKey');
  if (previousState.receipts[periodKey]) {
    const expected = previousState.receipts[periodKey].fingerprint;
    const actual = fingerprint(input);
    if (expected !== actual) fail(`period ${periodKey} already committed with different input`);
    const replayReceipt = { ...previousState.receipts[periodKey], replayed: true };
    return { state: previousState, receipt: Object.freeze(replayReceipt), replayed: true };
  }
  const regions = input.regions;
  if (!Array.isArray(regions) || regions.length === 0) fail('regions must be a non-empty array');
  const period = periodDays(input, previousState.config);
  if (period.end < previousState.lastWorldMs) fail('world time cannot move backwards');
  const state = clone(previousState);
  const cfg = configWith({ ...previousState.config, ...(input.config || {}) });
  state.config = cfg;
  const beforeLedger = state.ledger.length;
  const computedRegions = regions.map(region => computeRegion(state, region, periodKey, period.end, period.days, cfg));
  if (new Set(computedRegions.map(row => row.regionId)).size !== computedRegions.length) fail('duplicate region in period');
  let revenue = computedRegions.reduce((n, row) => n + row.revenue, 0);
  let expenditure = computedRegions.reduce((n, row) => n + row.expenditure, 0);
  let taxRevenue = computedRegions.reduce((n, row) => n + row.taxTotal, 0);
  let transfers = computedRegions.reduce((n, row) => n + row.transfer, 0);
  let publicInvestment = computedRegions.reduce((n, row) => n + row.publicInvestment, 0);
  const interest = interestFor(state.debtPrincipal, cfg.annualDebtInterestRate, period.days);
  if (interest) addLedger(state, { periodKey, worldMs: period.end, account: 'expense:debt-interest', amount: -interest, source: 'debt-principal' });
  expenditure += interest;
  const net = revenue - expenditure;
  let debtIssued = 0;
  let debtRepaid = 0;
  if (net < 0) {
    const deficit = -net;
    debtIssued = Math.min(deficit, cfg.maxDebt - state.debtPrincipal);
    if (debtIssued < deficit) fail('fiscal insolvency: debt ceiling cannot cover deficit');
    addLedger(state, { periodKey, worldMs: period.end, account: 'financing:debt-issued', amount: debtIssued, source: 'balanced-budget-financing' });
    state.debtPrincipal += debtIssued;
  } else if (state.debtPrincipal > 0 && net > 0) {
    debtRepaid = Math.min(state.debtPrincipal, Math.floor(net * cfg.maxDebtRepaymentShare));
    if (debtRepaid) {
      addLedger(state, { periodKey, worldMs: period.end, account: 'financing:debt-repaid', amount: -debtRepaid, source: 'surplus-repayment' });
      state.debtPrincipal -= debtRepaid;
    }
  }
  const changeInCash = revenue - expenditure + debtIssued - debtRepaid;
  state.treasuryCash += changeInCash;
  if (state.treasuryCash < 0) fail('fiscal insolvency: treasury cash would be negative');
  state.lastWorldMs = period.end;
  state.revision += 1;
  state.totals.revenue += revenue;
  state.totals.expenditure += expenditure;
  state.totals.taxRevenue += taxRevenue;
  state.totals.interest += interest;
  state.totals.transfers += transfers;
  state.totals.publicInvestment += publicInvestment;
  state.totals.debtIssued += debtIssued;
  state.totals.debtRepaid += debtRepaid;
  if (net < 0) state.totals.deficit += -net;
  else state.totals.surplus += net;
  const ledgerEntries = state.ledger.length - beforeLedger;
  const receipt = receiptFromState(state, periodKey, fingerprint(input), period, {
    revenue, expenditure, taxRevenue, interest, transfers, publicInvestment,
    deficit: net < 0 ? -net : 0, surplus: net > 0 ? net : 0,
    debtIssued, debtRepaid, ledgerEntries
  });
  state.receipts[periodKey] = receipt;
  state.events.push({ type: 'fiscal-period-closed', periodKey, worldMs: period.end, revision: state.revision, ledgerEntries });
  validateFiscalState(state);
  return { state, receipt, replayed: false };
}

export function validateFiscalState(state) {
  if (!state || state.schema !== FISCAL_SCHEMA) fail('invalid fiscal schema');
  for (const key of ['openingCash', 'openingDebt', 'treasuryCash', 'debtPrincipal', 'lastWorldMs', 'revision']) integer(state[key], key);
  if (state.debtPrincipal > state.config.maxDebt) fail('debt exceeds configured ceiling');
  if (!Array.isArray(state.ledger) || !state.receipts || typeof state.receipts !== 'object') fail('invalid fiscal ledgers');
  let cash = state.openingCash;
  let issued = state.openingDebt;
  const periodKeys = new Set();
  for (const entry of state.ledger) {
    if (!Number.isSafeInteger(entry.amount) || !nonEmpty(entry.periodKey, 'ledger.periodKey')) fail('invalid ledger entry');
    cash += entry.amount;
    if (entry.account === 'financing:debt-issued') issued += entry.amount;
    if (entry.account === 'financing:debt-repaid') issued += entry.amount; // amount is negative
    if (entry.entryId !== `${entry.periodKey}:${entry.sequence}`) fail('ledger sequence mismatch');
    periodKeys.add(entry.periodKey);
  }
  if (cash !== state.treasuryCash) fail('ledger cash does not reconcile');
  if (issued !== state.debtPrincipal) fail('debt ledger does not reconcile');
  for (const [periodKey, receipt] of Object.entries(state.receipts)) {
    if (periodKey !== receipt.periodKey || !periodKeys.has(periodKey)) fail('receipt does not reference ledger');
  }
  return true;
}

export function summarizeFiscalState(state) {
  validateFiscalState(state);
  const totals = clone(state.totals);
  const balance = totals.revenue - totals.expenditure;
  return Object.freeze({
    schema: state.schema,
    currency: state.currency,
    worldMs: state.lastWorldMs,
    revision: state.revision,
    treasuryCash: state.treasuryCash,
    debtPrincipal: state.debtPrincipal,
    totals,
    balance,
    regional: clone(state.regional),
    processedPeriods: Object.keys(state.receipts).length
  });
}
