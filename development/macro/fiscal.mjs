/**
 * Deterministic national fiscal simulator for the Xile macro layer.
 *
 * Monetary values are safe integer counts of the existing currency's smallest
 * accounting unit. This module is
 * deliberately pure and database agnostic. A caller gives it trusted,
 * already-aggregated observations and SHARK-approved receipt events for one
 * closed world-time period. Its macro budget ledger is not a bank ledger.
 * Replaying a period key is idempotent and returns the original receipt.
 */

export const FISCAL_SCHEMA = 'xile-macro/fiscal-1';
export const FISCAL_CURRENCIES = Object.freeze(['联邦币']);
const AGGREGATE_RECEIPT_VERSION = 1;
const ACCEPTED_RECEIPT_STATUSES = new Set(['settled', 'success']);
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
  defaultPeriodDays: 30,
  policyVersion: null,
  treasuryPartyId: null
});

const EXPENSE_KEYS = Object.freeze(['education', 'health', 'transport', 'housing', 'administration']);
const BENEFIT_KEYS = Object.freeze(['unemployment', 'pension', 'disability', 'hardship']);
const TAX_KEYS = Object.freeze(['payroll', 'corporate', 'sales', 'property']);
const RECEIPT_CATEGORIES = Object.freeze({
  'tax:payroll': { account: 'revenue:tax:payroll', direction: 'in', bucket: 'taxRevenue' },
  'tax:corporate': { account: 'revenue:tax:corporate', direction: 'in', bucket: 'taxRevenue' },
  'tax:sales': { account: 'revenue:tax:sales', direction: 'in', bucket: 'taxRevenue' },
  'tax:property': { account: 'revenue:tax:property', direction: 'in', bucket: 'taxRevenue' },
  'revenue:other': { account: 'revenue:other', direction: 'in', bucket: null },
  'expense:service:education': { account: 'expense:service:education', direction: 'out', bucket: null },
  'expense:service:health': { account: 'expense:service:health', direction: 'out', bucket: null },
  'expense:service:transport': { account: 'expense:service:transport', direction: 'out', bucket: null },
  'expense:service:housing': { account: 'expense:service:housing', direction: 'out', bucket: null },
  'expense:service:administration': { account: 'expense:service:administration', direction: 'out', bucket: null },
  'expense:benefit:unemployment': { account: 'expense:benefit:unemployment', direction: 'out', bucket: 'benefits' },
  'expense:benefit:pension': { account: 'expense:benefit:pension', direction: 'out', bucket: 'benefits' },
  'expense:benefit:disability': { account: 'expense:benefit:disability', direction: 'out', bucket: 'benefits' },
  'expense:benefit:hardship': { account: 'expense:benefit:hardship', direction: 'out', bucket: 'benefits' },
  'expense:transfer': { account: 'expense:transfer', direction: 'out', bucket: 'transfers' },
  'expense:public-investment': { account: 'expense:public-investment', direction: 'out', bucket: 'publicInvestment' }
});
const AGGREGATE_RECEIPT_FIELDS = new Set([
  'version', 'sourceRevision', 'eventId', 'worldMs', 'requestId', 'payer', 'payee',
  'amountMinor', 'currency', 'status', 'regionId', 'category', 'reversalOfEventId'
]);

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

function knownCurrency(value, name = 'currency') {
  const currency = nonEmpty(value, name);
  if (!FISCAL_CURRENCIES.includes(currency)) fail(`unsupported game currency: ${currency}`);
  return currency;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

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
    defaultPeriodDays: overrides.defaultPeriodDays ?? DEFAULT_FISCAL_CONFIG.defaultPeriodDays,
    policyVersion: overrides.policyVersion == null ? null : nonEmpty(overrides.policyVersion, 'policyVersion'),
    treasuryPartyId: overrides.treasuryPartyId == null ? null : nonEmpty(overrides.treasuryPartyId, 'treasuryPartyId')
  };
  integer(out.maxDebt, 'maxDebt');
  integer(out.defaultPeriodDays, 'defaultPeriodDays', { min: 1, max: 366 });
  return out;
}

function regionDefaults(regionId) {
  return { regionId, population: 0, revenue: 0, expenditure: 0, taxes: 0, interest: 0, benefits: 0, transfers: 0, publicInvestment: 0, debtIssued: 0, debtRepaid: 0 };
}

export function createFiscalState({
  currency = '联邦币',
  treasuryCash = 0,
  debtPrincipal = 0,
  worldMs = 0,
  config = {}
} = {}) {
  const resolvedCurrency = knownCurrency(currency);
  integer(treasuryCash, 'treasuryCash');
  integer(debtPrincipal, 'debtPrincipal');
  integer(worldMs, 'worldMs');
  const cfg = configWith(config);
  if (debtPrincipal > cfg.maxDebt) fail('debtPrincipal exceeds maxDebt');
  const state = {
    schema: FISCAL_SCHEMA,
    currency: resolvedCurrency,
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
    aggregateReceipts: {},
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

function minorUnit(value, name) {
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = BigInt(value);
    if (parsed > 0n && parsed <= BigInt(MAX_MONEY)) return Number(parsed);
  }
  return integer(value, name, { min: 1 });
}

function normaliseAggregateReceipt(event, index, { periodKey, startWorldMs, endWorldMs, policyVersion, treasuryPartyId, currency }) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) fail(`aggregateReceipts[${index}] must be an object`);
  if (own(event, 'amount')) fail(`aggregateReceipts[${index}] must use amountMinor`);
  for (const key of Object.keys(event)) if (!AGGREGATE_RECEIPT_FIELDS.has(key)) fail(`aggregateReceipts[${index}] has unsupported field ${key}`);
  if (event.version !== AGGREGATE_RECEIPT_VERSION) fail(`aggregateReceipts[${index}].version is unsupported`);
  const eventId = nonEmpty(event.eventId, `aggregateReceipts[${index}].eventId`);
  const requestId = nonEmpty(event.requestId, `aggregateReceipts[${index}].requestId`);
  const sourceRevision = integer(event.sourceRevision, `aggregateReceipts[${index}].sourceRevision`);
  const worldMs = integer(event.worldMs, `aggregateReceipts[${index}].worldMs`);
  const regionId = nonEmpty(event.regionId, `aggregateReceipts[${index}].regionId`);
  const category = nonEmpty(event.category, `aggregateReceipts[${index}].category`);
  const categoryInfo = RECEIPT_CATEGORIES[category];
  if (!categoryInfo) fail(`aggregate receipt ${eventId} has unsupported category`);
  const payer = nonEmpty(event.payer, `aggregateReceipts[${index}].payer`);
  const payee = nonEmpty(event.payee, `aggregateReceipts[${index}].payee`);
  const amountMinor = minorUnit(event.amountMinor, `aggregateReceipts[${index}].amountMinor`);
  const receiptCurrency = knownCurrency(event.currency, `aggregateReceipts[${index}].currency`);
  if (receiptCurrency !== currency) fail(`aggregate receipt ${eventId} currency does not match fiscal state`);
  if (!ACCEPTED_RECEIPT_STATUSES.has(event.status)) fail(`aggregate receipt ${eventId} is not settled`);
  if (!policyVersion) fail('SHARK policyVersion is required for aggregate receipts');
  if (!treasuryPartyId) fail('SHARK treasuryPartyId is required for aggregate receipts');
  const reversalOfEventId = event.reversalOfEventId == null ? null : nonEmpty(event.reversalOfEventId, `aggregateReceipts[${index}].reversalOfEventId`);
  const treasuryDirection = payer === treasuryPartyId ? 'out' : payee === treasuryPartyId ? 'in' : null;
  if (!treasuryDirection || (payer === treasuryPartyId && payee === treasuryPartyId)) fail(`aggregate receipt ${eventId} does not cross the SHARK treasury`);
  const fingerprintValue = fingerprint({
    version: event.version, sourceRevision, eventId, requestId, worldMs, regionId,
    category, amountMinor, currency: receiptCurrency, status: event.status,
    payer, payee, reversalOfEventId, policyVersion
  });
  return {
    version: event.version, sourceRevision, eventId, requestId, worldMs, regionId,
    category, categoryInfo, amountMinor, currency: receiptCurrency, status: event.status,
    treasuryDirection, reversalOfEventId, fingerprint: fingerprintValue, periodKey
  };
}

function distribute(amount, rows, weightFor) {
  if (!amount || rows.length === 0) return rows.map(() => 0);
  const weights = rows.map(weightFor);
  const totalWeight = weights.reduce((total, value) => total + BigInt(value), 0n);
  const denominator = totalWeight || BigInt(rows.length);
  const numerators = rows.map((row, index) => BigInt(amount) * (totalWeight ? BigInt(weights[index]) : 1n));
  const bigShares = numerators.map(value => value / denominator);
  let remainder = BigInt(amount) - bigShares.reduce((total, value) => total + value, 0n);
  const order = rows.map((row, index) => ({ index, remainder: numerators[index] % denominator, id: row.regionId }))
    .sort((a, b) => a.remainder === b.remainder ? a.id.localeCompare(b.id) : a.remainder > b.remainder ? -1 : 1);
  const shares = bigShares.map(Number);
  for (let index = 0; remainder > 0n; index += 1, remainder -= 1n) shares[order[index % order.length].index] += 1;
  return shares;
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

function safeSignedSum(rows, key, name) {
  const value = rows.reduce((total, row) => total + (row[key] ?? 0), 0);
  return integer(value, name, { min: -MAX_MONEY, max: MAX_MONEY });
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
  return { regionId, revenue, taxTotal, expenditure, benefits, transfer, publicInvestment, interest: 0, debtIssued: 0, debtRepaid: 0 };
}

function interestFor(principal, annualRate, days) {
  return Math.round(principal * annualRate * days / 365);
}

function receiptFromState(state, periodKey, fingerprintValue, period, computed) {
  return Object.freeze({
    schema: FISCAL_SCHEMA,
    currency: state.currency,
    periodKey,
    policyVersion: state.config.policyVersion,
    fingerprint: fingerprintValue,
    worldMs: period.end,
    days: period.days,
    revenue: computed.revenue,
    expenditure: computed.expenditure,
    balance: computed.revenue - computed.expenditure,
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
    regional: clone(computed.regional),
    aggregateReceiptCount: computed.aggregateReceiptCount,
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
  if (input.policyVersion != null && input.config?.policyVersion != null && input.policyVersion !== input.config.policyVersion) fail('conflicting SHARK policy versions');
  const cfg = configWith({
    ...previousState.config,
    ...(input.config || {}),
    policyVersion: input.policyVersion ?? input.config?.policyVersion ?? previousState.config.policyVersion
  });
  state.config = cfg;
  const beforeLedger = state.ledger.length;
  const computedRegions = regions.map(region => computeRegion(state, region, periodKey, period.end, period.days, cfg));
  if (new Set(computedRegions.map(row => row.regionId)).size !== computedRegions.length) fail('duplicate region in period');
  const regionById = new Map(computedRegions.map(row => [row.regionId, row]));
  const aggregateReceipts = input.aggregateReceipts ?? [];
  if (!Array.isArray(aggregateReceipts)) fail('aggregateReceipts must be an array');
  if (aggregateReceipts.length && (!cfg.policyVersion || !cfg.treasuryPartyId)) fail('SHARK policyVersion and treasuryPartyId are required for aggregate receipts');
  const batchEventIds = new Map();
  let aggregateReceiptCount = 0;
  for (let index = 0; index < aggregateReceipts.length; index += 1) {
    const event = normaliseAggregateReceipt(aggregateReceipts[index], index, {
      periodKey, startWorldMs: input.startWorldMs, endWorldMs: period.end,
      policyVersion: cfg.policyVersion, treasuryPartyId: cfg.treasuryPartyId, currency: state.currency
    });
    const duplicateInBatch = batchEventIds.get(event.eventId);
    if (duplicateInBatch) {
      if (duplicateInBatch.fingerprint !== event.fingerprint) fail(`aggregate event ${event.eventId} conflicts within period`);
      continue;
    }
    batchEventIds.set(event.eventId, event);
    const existing = state.aggregateReceipts[event.eventId];
    if (existing) {
      if (existing.fingerprint !== event.fingerprint) fail(`aggregate event ${event.eventId} conflicts with a prior receipt`);
      continue;
    }
    if (Object.values(state.aggregateReceipts).some(row => row.requestId === event.requestId)) fail(`aggregate request ${event.requestId} was already used`);
    if ((input.startWorldMs !== undefined && event.worldMs < input.startWorldMs) || event.worldMs > period.end) fail(`aggregate receipt ${event.eventId} is outside its fiscal period`);
    const category = event.categoryInfo;
    const isReversal = Boolean(event.reversalOfEventId);
    let ledgerAmount = category.direction === 'in' ? event.amountMinor : -event.amountMinor;
    if (isReversal) {
      const original = state.aggregateReceipts[event.reversalOfEventId];
      if (!original || original.reversalOfEventId) fail(`aggregate reversal ${event.eventId} references an unknown original event`);
      if (original.periodKey === periodKey || event.worldMs <= original.worldMs) fail(`aggregate reversal ${event.eventId} must be a later-period event`);
      if (original.regionId !== event.regionId || original.category !== event.category || original.amountMinor !== event.amountMinor || original.currency !== event.currency) fail(`aggregate reversal ${event.eventId} does not match its original event`);
      if (original.treasuryDirection === event.treasuryDirection) fail(`aggregate reversal ${event.eventId} must reverse the treasury flow`);
      if (Object.values(state.aggregateReceipts).some(row => row.reversalOfEventId === event.reversalOfEventId)) fail(`aggregate event ${event.reversalOfEventId} was already reversed`);
      ledgerAmount = -original.ledgerAmount;
    } else if (event.treasuryDirection !== category.direction) {
      fail(`aggregate receipt ${event.eventId} payer/payee direction conflicts with its category`);
    }
    const regionalRow = regionById.get(event.regionId);
    if (!regionalRow) fail(`aggregate receipt ${event.eventId} references an unknown region`);
    const delta = isReversal ? -event.amountMinor : event.amountMinor;
    const revenueDelta = category.direction === 'in' ? delta : 0;
    const expenditureDelta = category.direction === 'out' ? delta : 0;
    regionalRow.revenue += revenueDelta;
    regionalRow.expenditure += expenditureDelta;
    if (category.bucket === 'taxRevenue') regionalRow.taxTotal += delta;
    if (category.bucket === 'benefits') regionalRow.benefits += delta;
    if (category.bucket === 'transfers') regionalRow.transfer += delta;
    if (category.bucket === 'publicInvestment') regionalRow.publicInvestment += delta;
    const current = state.regional[event.regionId];
    current.revenue += revenueDelta;
    current.expenditure += expenditureDelta;
    if (category.bucket === 'taxRevenue') current.taxes += delta;
    if (category.bucket === 'benefits') current.benefits += delta;
    if (category.bucket === 'transfers') current.transfers += delta;
    if (category.bucket === 'publicInvestment') current.publicInvestment += delta;
    addLedger(state, { periodKey, worldMs: event.worldMs, account: category.account, regionId: event.regionId, amount: ledgerAmount, source: `shark-receipt:${event.eventId}` });
    state.aggregateReceipts[event.eventId] = {
      fingerprint: event.fingerprint, periodKey, worldMs: event.worldMs, regionId: event.regionId,
      eventId: event.eventId, requestId: event.requestId, sourceRevision: event.sourceRevision, policyVersion: cfg.policyVersion,
      category: event.category, amountMinor: event.amountMinor, currency: event.currency,
      treasuryDirection: event.treasuryDirection, ledgerAmount, reversalOfEventId: event.reversalOfEventId
    };
    aggregateReceiptCount += 1;
  }
  let revenue = computedRegions.reduce((n, row) => n + row.revenue, 0);
  let expenditure = computedRegions.reduce((n, row) => n + row.expenditure, 0);
  let taxRevenue = computedRegions.reduce((n, row) => n + row.taxTotal, 0);
  let transfers = computedRegions.reduce((n, row) => n + row.transfer, 0);
  let publicInvestment = computedRegions.reduce((n, row) => n + row.publicInvestment, 0);
  const interest = interestFor(state.debtPrincipal, cfg.annualDebtInterestRate, period.days);
  const interestShares = distribute(interest, computedRegions, row => Math.max(0, row.expenditure, row.revenue));
  for (let index = 0; index < computedRegions.length; index += 1) {
    const row = computedRegions[index];
    const share = interestShares[index];
    if (share) {
      addLedger(state, { periodKey, worldMs: period.end, account: 'expense:debt-interest', regionId: row.regionId, amount: -share, source: 'debt-principal' });
      state.regional[row.regionId].expenditure += share;
      state.regional[row.regionId].interest += share;
      row.expenditure += share;
      row.interest = share;
    }
  }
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
    const shares = distribute(debtIssued, computedRegions, row => Math.max(0, row.expenditure - row.revenue));
    for (let index = 0; index < computedRegions.length; index += 1) {
      computedRegions[index].debtIssued = shares[index];
      state.regional[computedRegions[index].regionId].debtIssued += shares[index];
    }
  } else if (state.debtPrincipal > 0 && net > 0) {
    debtRepaid = Math.min(state.debtPrincipal, Math.floor(net * cfg.maxDebtRepaymentShare));
    if (debtRepaid) {
      addLedger(state, { periodKey, worldMs: period.end, account: 'financing:debt-repaid', amount: -debtRepaid, source: 'surplus-repayment' });
      state.debtPrincipal -= debtRepaid;
      const shares = distribute(debtRepaid, computedRegions, row => Math.max(0, row.revenue - row.expenditure));
      for (let index = 0; index < computedRegions.length; index += 1) {
        computedRegions[index].debtRepaid = shares[index];
        state.regional[computedRegions[index].regionId].debtRepaid += shares[index];
      }
    }
  }
  const changeInCash = revenue - expenditure + debtIssued - debtRepaid;
  state.treasuryCash += changeInCash;
  if (state.treasuryCash < 0) fail('fiscal insolvency: treasury cash would be negative');
  state.lastWorldMs = period.end;
  state.revision += 1;
  addTotal(state, 'revenue', revenue);
  addTotal(state, 'expenditure', expenditure);
  addTotal(state, 'taxRevenue', taxRevenue);
  addTotal(state, 'interest', interest);
  addTotal(state, 'transfers', transfers);
  addTotal(state, 'publicInvestment', publicInvestment);
  addTotal(state, 'debtIssued', debtIssued);
  addTotal(state, 'debtRepaid', debtRepaid);
  if (net < 0) addTotal(state, 'deficit', -net);
  else addTotal(state, 'surplus', net);
  const ledgerEntries = state.ledger.length - beforeLedger;
  const receipt = receiptFromState(state, periodKey, fingerprint(input), period, {
    revenue, expenditure, taxRevenue, interest, transfers, publicInvestment,
    deficit: net < 0 ? -net : 0, surplus: net > 0 ? net : 0,
    debtIssued, debtRepaid, ledgerEntries,
    regional: Object.fromEntries(computedRegions.map(row => [row.regionId, {
      revenue: row.revenue, expenditure: row.expenditure, balance: row.revenue - row.expenditure,
      taxRevenue: row.taxTotal, interest: row.interest, transfers: row.transfer,
      publicInvestment: row.publicInvestment, debtIssued: row.debtIssued, debtRepaid: row.debtRepaid,
      netAfterFinancing: row.revenue - row.expenditure + row.debtIssued - row.debtRepaid
    }])),
    aggregateReceiptCount
  });
  state.receipts[periodKey] = receipt;
  state.events.push({ type: 'fiscal-period-closed', periodKey, worldMs: period.end, revision: state.revision, ledgerEntries });
  validateFiscalState(state);
  return { state, receipt, replayed: false };
}

export function validateFiscalState(state) {
  if (!state || state.schema !== FISCAL_SCHEMA) fail('invalid fiscal schema');
  knownCurrency(state.currency);
  for (const key of ['openingCash', 'openingDebt', 'treasuryCash', 'debtPrincipal', 'lastWorldMs', 'revision']) integer(state[key], key);
  if (state.debtPrincipal > state.config.maxDebt) fail('debt exceeds configured ceiling');
  if (!Array.isArray(state.ledger) || !state.receipts || typeof state.receipts !== 'object' || !state.aggregateReceipts || typeof state.aggregateReceipts !== 'object') fail('invalid fiscal ledgers');
  configWith(state.config);
  for (const key of ['revenue', 'expenditure', 'taxRevenue', 'interest', 'transfers', 'publicInvestment', 'debtIssued', 'debtRepaid', 'deficit', 'surplus']) integer(state.totals[key], `totals.${key}`);
  let cash = state.openingCash;
  let issued = state.openingDebt;
  let ledgerRevenue = 0;
  let ledgerExpenditure = 0;
  let ledgerTaxes = 0;
  let ledgerInterest = 0;
  let ledgerTransfers = 0;
  let ledgerInvestment = 0;
  let ledgerDebtIssued = 0;
  let ledgerDebtRepaid = 0;
  const periodKeys = new Set();
  for (const entry of state.ledger) {
    integer(entry.amount, 'ledger.amount', { min: -MAX_MONEY, max: MAX_MONEY });
    nonEmpty(entry.periodKey, 'ledger.periodKey');
    nonEmpty(entry.account, 'ledger.account');
    integer(entry.worldMs, 'ledger.worldMs');
    cash += entry.amount;
    if (entry.account === 'financing:debt-issued') { issued += entry.amount; ledgerDebtIssued += entry.amount; }
    if (entry.account === 'financing:debt-repaid') { issued += entry.amount; ledgerDebtRepaid -= entry.amount; }
    if (entry.account.startsWith('revenue:')) ledgerRevenue += entry.amount;
    if (entry.account.startsWith('expense:')) ledgerExpenditure -= entry.amount;
    if (entry.account.startsWith('revenue:tax:')) ledgerTaxes += entry.amount;
    if (entry.account === 'expense:debt-interest') ledgerInterest -= entry.amount;
    if (entry.account === 'expense:transfer') ledgerTransfers -= entry.amount;
    if (entry.account === 'expense:public-investment') ledgerInvestment -= entry.amount;
    if (entry.entryId !== `${entry.periodKey}:${entry.sequence}`) fail('ledger sequence mismatch');
    periodKeys.add(entry.periodKey);
  }
  if (cash !== state.treasuryCash) fail('ledger cash does not reconcile');
  if (issued !== state.debtPrincipal) fail('debt ledger does not reconcile');
  if (ledgerRevenue !== state.totals.revenue || ledgerExpenditure !== state.totals.expenditure) fail('budget flows do not reconcile to the macro ledger');
  if (ledgerTaxes !== state.totals.taxRevenue || ledgerInterest !== state.totals.interest || ledgerTransfers !== state.totals.transfers || ledgerInvestment !== state.totals.publicInvestment) fail('fiscal categories do not reconcile to the macro ledger');
  if (ledgerDebtIssued !== state.totals.debtIssued || ledgerDebtRepaid !== state.totals.debtRepaid) fail('fiscal debt totals do not reconcile');
  const regionalRows = Object.values(state.regional);
  for (const row of regionalRows) {
    nonEmpty(row.regionId, 'regional.regionId');
    for (const key of ['population', 'revenue', 'expenditure', 'taxes', 'interest', 'benefits', 'transfers', 'publicInvestment', 'debtIssued', 'debtRepaid']) integer(row[key], `regional.${key}`);
  }
  for (const [key, total] of [
    ['revenue', state.totals.revenue], ['expenditure', state.totals.expenditure], ['taxes', state.totals.taxRevenue],
    ['interest', state.totals.interest], ['transfers', state.totals.transfers], ['publicInvestment', state.totals.publicInvestment],
    ['debtIssued', state.totals.debtIssued], ['debtRepaid', state.totals.debtRepaid]
  ]) if (safeSignedSum(regionalRows, key, `regional.${key}.total`) !== total) fail(`regional ${key} does not reconcile`);
  for (const [periodKey, receipt] of Object.entries(state.receipts)) {
    if (periodKey !== receipt.periodKey || !periodKeys.has(periodKey)) fail('receipt does not reference ledger');
    if (receipt.currency !== state.currency || !Array.isArray(receipt.regional) && (!receipt.regional || typeof receipt.regional !== 'object')) fail('invalid fiscal period receipt');
    const periodRows = Object.entries(receipt.regional).map(([regionId, row]) => ({ regionId, ...row }));
    for (const [key, field] of [['revenue', 'revenue'], ['expenditure', 'expenditure'], ['taxRevenue', 'taxRevenue'], ['interest', 'interest'], ['transfers', 'transfers'], ['publicInvestment', 'publicInvestment'], ['debtIssued', 'debtIssued'], ['debtRepaid', 'debtRepaid']]) {
      if (safeSignedSum(periodRows, key, `receipt.${periodKey}.${key}`) !== receipt[field]) fail(`period ${periodKey} regional ${key} does not reconcile`);
    }
    if (receipt.balance !== receipt.revenue - receipt.expenditure) fail(`period ${periodKey} balance does not reconcile`);
    if (safeSignedSum(periodRows, 'netAfterFinancing', `receipt.${periodKey}.netAfterFinancing`) !== receipt.revenue - receipt.expenditure + receipt.debtIssued - receipt.debtRepaid) fail(`period ${periodKey} financing does not reconcile`);
  }
  const ledgerSources = new Set(state.ledger.map(entry => entry.source));
  const receiptRequestIds = new Set();
  for (const [eventId, event] of Object.entries(state.aggregateReceipts)) {
    nonEmpty(eventId, 'aggregateReceipt.eventId');
    if (event.eventId !== undefined && event.eventId !== eventId) fail('aggregate receipt event id mismatch');
    if (typeof event.fingerprint !== 'string' || !event.fingerprint || !Number.isSafeInteger(event.amountMinor) || event.amountMinor <= 0 || event.currency !== state.currency) fail('invalid aggregate receipt index');
    nonEmpty(event.requestId, 'aggregateReceipt.requestId');
    if (receiptRequestIds.has(event.requestId)) fail('duplicate aggregate receipt request id');
    receiptRequestIds.add(event.requestId);
    integer(event.sourceRevision, 'aggregateReceipt.sourceRevision');
    nonEmpty(event.policyVersion, 'aggregateReceipt.policyVersion');
    if (!ledgerSources.has(`shark-receipt:${eventId}`)) fail('aggregate receipt does not reference the macro ledger');
  }
  return true;
}

export function summarizeFiscalState(state) {
  validateFiscalState(state);
  const totals = clone(state.totals);
  const balance = totals.revenue - totals.expenditure;
  const regional = Object.fromEntries(Object.entries(state.regional).map(([regionId, row]) => [regionId, {
    ...clone(row), balance: row.revenue - row.expenditure,
    debtPrincipalChange: row.debtIssued - row.debtRepaid,
    netAfterFinancing: row.revenue - row.expenditure + row.debtIssued - row.debtRepaid
  }]));
  return Object.freeze({
    schema: state.schema,
    currency: state.currency,
    worldMs: state.lastWorldMs,
    revision: state.revision,
    treasuryCash: state.treasuryCash,
    debtPrincipal: state.debtPrincipal,
    totals,
    balance,
    regional,
    processedPeriods: Object.keys(state.receipts).length
  });
}
