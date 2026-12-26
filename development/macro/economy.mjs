/**
 * Xile macro-economy kernel.
 *
 * This module is intentionally independent from Cloudflare and the browser. It
 * advances aggregate households, industries and enterprises by closed world
 * month. All formulas consume state and inputs, and no random source is used.
 * The caller can persist the returned state as a snapshot and replay a period
 * with the same `periodKey` without double-counting.
 */

export const ECONOMY_VERSION = 1;
export const DEFAULT_TAX_RATE = 0.18;
export const DEFAULT_POLICY = Object.freeze({
  incomeTaxRate: DEFAULT_TAX_RATE,
  interestRateAnnual: 0.04,
  wageFloor: 8,
  priceFloor: 0.01,
});

const EPS = 1e-9;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const round = (n, places = 6) => {
  const p = 10 ** places;
  return Math.round((finite(n) + Number.EPSILON) * p) / p;
};
const nonNegative = n => Math.max(0, finite(n));
const sum = values => values.reduce((a, b) => a + finite(b), 0);
const deepClone = value => JSON.parse(JSON.stringify(value));
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function requireId(value, name) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value)) {
    throw new TypeError(`${name} must be a stable identifier`);
  }
  return value;
}
function positiveNumber(value, name, allowZero = false) {
  if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
    throw new TypeError(`${name} must be ${allowZero ? 'non-negative' : 'positive'}`);
  }
  return value;
}
function normaliseIndustry(input, idFallback) {
  const id = requireId(input?.id ?? idFallback, 'industry id');
  return {
    id,
    name: typeof input?.name === 'string' && input.name.trim() ? input.name.trim() : id,
    demandWeight: clamp(finite(input?.demandWeight, 1), 0.001, 1000),
    priceIndex: clamp(finite(input?.priceIndex, 100), 1, 100000),
    previousPriceIndex: clamp(finite(input?.previousPriceIndex, input?.priceIndex ?? 100), 1, 100000),
    demand: nonNegative(input?.demand),
    supply: nonNegative(input?.supply),
    output: nonNegative(input?.output),
    sales: nonNegative(input?.sales),
    employment: Math.max(0, Math.floor(finite(input?.employment))),
    wage: Math.max(0, finite(input?.wage, 12)),
    previousWage: Math.max(0, finite(input?.previousWage, input?.wage ?? 12)),
    valueAdded: nonNegative(input?.valueAdded),
    inventory: nonNegative(input?.inventory),
  };
}

function normaliseEnterprise(input) {
  const id = requireId(input?.id, 'enterprise id');
  const industry = requireId(input?.industry, 'enterprise industry');
  const region = requireId(input?.region ?? 'national', 'enterprise region');
  const employees = Math.max(0, Math.floor(finite(input?.employees)));
  const wage = Math.max(0, finite(input?.wage, 12));
  const productivity = positiveNumber(finite(input?.productivity, 1), 'enterprise productivity');
  const unitCost = Math.max(0, finite(input?.unitCost, 0.45));
  const price = positiveNumber(finite(input?.price, 1), 'enterprise price');
  const capacity = Math.max(0, finite(input?.capacity, employees * productivity));
  const inventory = Math.max(0, finite(input?.inventory));
  const cash = finite(input?.cash, 1000);
  const debt = Math.max(0, finite(input?.debt));
  const fixedAssets = Math.max(0, finite(input?.fixedAssets, 0));
  const inventoryValue = inventory * price * unitCost;
  const assets = Math.max(0, finite(input?.assets, cash + inventoryValue + fixedAssets));
  const liabilities = Math.max(0, finite(input?.liabilities, debt));
  return {
    id, name: typeof input?.name === 'string' ? input.name : id, industry, region,
    status: input?.status === 'bankrupt' ? 'bankrupt' : 'active',
    employees, wage, productivity, unitCost, price, capacity, inventory,
    cash, debt, fixedAssets, assets, liabilities,
    equity: round(assets - liabilities),
    taxRate: clamp(finite(input?.taxRate, DEFAULT_TAX_RATE), 0, 1),
    lastRevenue: nonNegative(input?.lastRevenue), lastProfit: finite(input?.lastProfit),
    negativePeriods: Math.max(0, Math.floor(finite(input?.negativePeriods))),
    lifetimeRevenue: nonNegative(input?.lifetimeRevenue),
    lifetimeTaxes: nonNegative(input?.lifetimeTaxes),
    lifetimePayroll: nonNegative(input?.lifetimePayroll),
    lastPeriodKey: input?.lastPeriodKey ?? null,
    marketShare: nonNegative(input?.marketShare),
  };
}

function normaliseHouseholds(input = {}) {
  const population = Math.max(0, Math.floor(finite(input.population, 100000)));
  const laborForce = Math.max(0, Math.floor(finite(input.laborForce, Math.round(population * 0.62))));
  const employed = Math.max(0, Math.floor(finite(input.employed, Math.round(laborForce * 0.94))));
  const avgWage = Math.max(0, finite(input.avgWage, 12));
  const consumption = Math.max(0, finite(input.consumption, employed * avgWage * 0.65));
  const savings = Math.max(0, finite(input.savings, 0));
  return {
    population, laborForce, employed: Math.min(employed, laborForce), avgWage,
    consumption, savings, disposableIncome: Math.max(0, finite(input.disposableIncome, employed * avgWage)),
    unemployment: Math.max(0, laborForce - Math.min(employed, laborForce)),
  };
}

function assertState(state) {
  if (!state || state.version !== ECONOMY_VERSION || !Number.isInteger(state.periodIndex) || state.periodIndex < 0) {
    throw new TypeError('invalid economy state');
  }
  if (!state.industries || typeof state.industries !== 'object' || !state.enterprises || typeof state.enterprises !== 'object') {
    throw new TypeError('economy state is missing registries');
  }
  if (!state.receipts || typeof state.receipts !== 'object') throw new TypeError('economy state is missing receipts');
  for (const e of Object.values(state.enterprises)) {
    if (e.assets + EPS < e.liabilities + e.equity || e.assets - EPS > e.liabilities + e.equity) {
      throw new Error(`enterprise ${e.id} balance sheet does not balance`);
    }
  }
  return state;
}

export function createEconomy(config = {}) {
  const industryInputs = Array.isArray(config.industries) && config.industries.length
    ? config.industries : [
      { id: 'agriculture', name: '农业', demandWeight: 1.1, priceIndex: 100 },
      { id: 'manufacturing', name: '制造业', demandWeight: 1.0, priceIndex: 100 },
      { id: 'services', name: '服务业', demandWeight: 1.7, priceIndex: 100 },
      { id: 'construction', name: '建筑业', demandWeight: 0.7, priceIndex: 100 },
    ];
  const industries = Object.fromEntries(industryInputs.map((x, i) => {
    const item = normaliseIndustry(x, `industry-${i + 1}`);
    return [item.id, item];
  }));
  const enterprises = {};
  for (const input of (config.enterprises ?? [])) {
    const item = normaliseEnterprise(input);
    if (!own(industries, item.industry)) throw new Error(`unknown industry ${item.industry}`);
    if (own(enterprises, item.id)) throw new Error(`duplicate enterprise ${item.id}`);
    enterprises[item.id] = item;
  }
  const households = normaliseHouseholds(config.households);
  const state = {
    version: ECONOMY_VERSION,
    periodIndex: Math.max(0, Math.floor(finite(config.periodIndex))),
    periodKey: config.periodKey ?? null,
    currency: typeof config.currency === 'string' ? config.currency : 'federal-credit',
    policy: { ...DEFAULT_POLICY, ...(config.policy ?? {}) },
    households,
    industries,
    enterprises,
    regions: deepClone(config.regions ?? {}),
    events: [],
    receipts: {},
    history: [],
    indicators: {
      nominalGdp: 0, realGdp: 0, previousRealGdp: 0, growthRate: 0,
      cpi: 100, previousCpi: 100, inflationRate: 0,
      employment: households.employed, laborForce: households.laborForce,
      unemployment: households.unemployment,
      unemploymentRate: households.laborForce ? households.unemployment / households.laborForce : 0,
      averageWage: households.avgWage, consumption: households.consumption,
      investment: 0, governmentDemand: 0, exports: 0, imports: 0,
      taxBase: 0, taxRevenue: 0, payroll: 0, inventoryValue: 0,
      enterpriseCount: Object.keys(enterprises).length, activeEnterpriseCount: Object.values(enterprises).filter(e => e.status === 'active').length,
      bankruptcies: 0, output: 0, moneyVelocity: 0,
    },
  };
  return assertState(state);
}

export function registerEnterprise(state, input) {
  assertState(state);
  const next = deepClone(state);
  const item = normaliseEnterprise(input);
  if (!own(next.industries, item.industry)) throw new Error(`unknown industry ${item.industry}`);
  if (own(next.enterprises, item.id)) throw new Error(`duplicate enterprise ${item.id}`);
  next.enterprises[item.id] = item;
  next.indicators.enterpriseCount += 1;
  next.indicators.activeEnterpriseCount += item.status === 'active' ? 1 : 0;
  return next;
}

function ensurePeriodKey(periodKey) {
  if (typeof periodKey !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9:._/-]{0,95}$/.test(periodKey)) {
    throw new TypeError('periodKey must be a stable period identifier');
  }
}

export function recordTransaction(state, event) {
  assertState(state);
  if (!event || typeof event !== 'object') throw new TypeError('event is required');
  const eventId = requireId(event.eventId, 'eventId');
  ensurePeriodKey(event.periodKey ?? state.periodKey ?? `month:${state.periodIndex}`);
  const periodKey = event.periodKey ?? state.periodKey ?? `month:${state.periodIndex}`;
  const kind = ['sale', 'wage', 'investment', 'tax', 'transfer', 'import', 'export'].includes(event.kind) ? event.kind : null;
  if (!kind) throw new TypeError('unsupported transaction kind');
  const amount = positiveNumber(event.amount, 'event amount');
  const next = deepClone(state);
  const prior = next.receipts[eventId];
  if (prior) {
    if (prior.periodKey !== periodKey || prior.amount !== amount || prior.kind !== kind) throw new Error('event id conflict');
    return next;
  }
  const item = {
    eventId, periodKey, kind, amount: round(amount), industry: event.industry ? requireId(event.industry, 'industry') : null,
    enterpriseId: event.enterpriseId ? requireId(event.enterpriseId, 'enterpriseId') : null,
    region: event.region ? requireId(event.region, 'region') : null,
    worldMs: Number.isSafeInteger(event.worldMs) ? event.worldMs : null,
  };
  if (item.industry && !own(next.industries, item.industry)) throw new Error(`unknown industry ${item.industry}`);
  if (item.enterpriseId && !own(next.enterprises, item.enterpriseId)) throw new Error(`unknown enterprise ${item.enterpriseId}`);
  next.receipts[eventId] = item;
  next.events.push(item);
  return next;
}

function actualsForPeriod(state, periodKey) {
  const actuals = { sales: 0, wages: 0, investment: 0, taxes: 0, transfers: 0, imports: 0, exports: 0, byIndustry: {} };
  for (const event of state.events) {
    if (event.periodKey !== periodKey) continue;
    const bucket = ({ wage: 'wages', tax: 'taxes' })[event.kind] ?? `${event.kind}s`;
    actuals[bucket] += event.amount;
    if (event.kind === 'sale' && event.industry) actuals.byIndustry[event.industry] = (actuals.byIndustry[event.industry] ?? 0) + event.amount;
  }
  return actuals;
}

function calcIndustryDemand(state, industry, actualSales, inputDemand) {
  const previous = nonNegative(industry.demand);
  const householdDemand = Math.max(0, finite(inputDemand, state.households.consumption * industry.demandWeight /
    Math.max(EPS, sum(Object.values(state.industries).map(x => x.demandWeight)))));
  const realised = nonNegative(actualSales);
  // Actual transactions carry most weight. Carrying previous demand forward keeps
  // the model alive when nobody is online and avoids invented random demand.
  return nonNegative(realised + householdDemand * 0.55 + previous * 0.45);
}

function updateBalanceSheet(e) {
  const inventoryValue = e.inventory * e.price * e.unitCost;
  e.assets = round(Math.max(0, e.cash) + inventoryValue + Math.max(0, e.fixedAssets));
  e.liabilities = round(Math.max(0, e.debt));
  e.equity = round(e.assets - e.liabilities);
}

function closeEnterprise(e, periodKey, demand, taxRate, interestRateMonthly) {
  if (e.status !== 'active') {
    e.employees = 0;
    e.lastRevenue = 0;
    e.lastProfit = 0;
    e.lastPeriodKey = periodKey;
    updateBalanceSheet(e);
    return { output: 0, sales: 0, revenue: 0, profit: 0, taxes: 0, payroll: 0, investment: 0, interest: 0, bankrupt: false };
  }
  const safePrice = Math.max(e.price, 0.01);
  const maxOutput = Math.max(0, Math.min(e.capacity, e.employees * e.productivity));
  const available = e.inventory + maxOutput;
  const sales = Math.min(available, Math.max(0, demand));
  const output = Math.min(maxOutput, Math.max(0, sales - e.inventory));
  const revenue = sales * safePrice;
  const materialCost = output * safePrice * clamp(e.unitCost, 0, 1.5);
  const payroll = e.employees * Math.max(0, e.wage);
  const fixedCost = Math.max(0, e.fixedAssets) * 0.002;
  const interest = Math.max(0, e.debt) * Math.max(0, interestRateMonthly);
  const preTaxProfit = revenue - materialCost - payroll - fixedCost - interest;
  const taxes = Math.max(0, preTaxProfit) * clamp(e.taxRate ?? taxRate, 0, 1);
  const profit = preTaxProfit - taxes;
  e.cash = round(e.cash + revenue - materialCost - payroll - fixedCost - interest - taxes);
  if (e.cash < 0) {
    // A negative operating balance becomes an explicit liability, preserving
    // the accounting identity and making insolvency observable.
    e.debt = round(e.debt - e.cash);
    e.cash = 0;
  }
  e.inventory = round(Math.max(0, e.inventory + output - sales) * 0.995); // modest storage loss
  e.lastRevenue = round(revenue);
  e.lastProfit = round(profit);
  e.lifetimeRevenue = round(e.lifetimeRevenue + revenue);
  e.lifetimeTaxes = round(e.lifetimeTaxes + taxes);
  e.lifetimePayroll = round(e.lifetimePayroll + payroll);
  e.negativePeriods = profit < 0 ? e.negativePeriods + 1 : 0;
  e.lastPeriodKey = periodKey;
  updateBalanceSheet(e);
  if (e.equity < 0 || e.negativePeriods >= 12) {
    e.status = 'bankrupt';
    e.employees = 0;
    e.cash = 0;
    e.inventory = 0;
    updateBalanceSheet(e);
  }
  return { output, sales, revenue, profit, taxes, payroll, investment: 0, interest, bankrupt: e.status === 'bankrupt' };
}

function targetHiring(e, demand, price) {
  const targetOutput = Math.min(e.capacity, demand / Math.max(price, 0.01));
  const targetEmployees = Math.ceil(targetOutput / Math.max(e.productivity, EPS));
  const delta = clamp(targetEmployees - e.employees, -Math.max(1, Math.ceil(e.employees * 0.1)), Math.max(1, Math.ceil(e.employees * 0.1)));
  e.employees = Math.max(0, e.employees + delta);
}

function refreshIndicators(next, actuals, outputs, previous) {
  const industries = Object.values(next.industries);
  const active = Object.values(next.enterprises).filter(e => e.status === 'active');
  const nominalGdp = sum(industries.map(i => i.valueAdded));
  const cpi = sum(industries.map(i => i.priceIndex * i.demandWeight)) / Math.max(EPS, sum(industries.map(i => i.demandWeight)));
  const realGdp = nominalGdp / Math.max(EPS, cpi / 100);
  const labourForce = next.households.laborForce;
  const employment = sum(active.map(e => e.employees));
  const payroll = sum(active.map(e => e.employees * e.wage));
  const avgWage = employment ? payroll / employment : 0;
  const unemployment = Math.max(0, labourForce - employment);
  const taxes = sum(active.map(e => Math.max(0, e.lastProfit + e.lastRevenue * 0) * 0)) + sum(Object.values(outputs).map(x => x.taxes));
  const inventoryValue = sum(industries.map(i => i.inventory * i.priceIndex));
  const prevReal = finite(previous?.realGdp, realGdp);
  const prevCpi = finite(previous?.cpi, cpi);
  next.indicators = {
    ...next.indicators,
    nominalGdp: round(nominalGdp), realGdp: round(realGdp), previousRealGdp: round(prevReal),
    growthRate: prevReal ? round(realGdp / prevReal - 1, 8) : 0,
    cpi: round(cpi, 4), previousCpi: round(prevCpi, 4), inflationRate: prevCpi ? round(cpi / prevCpi - 1, 8) : 0,
    employment, laborForce: labourForce, unemployment, unemploymentRate: labourForce ? round(unemployment / labourForce, 8) : 0,
    averageWage: round(avgWage), consumption: round(actuals.sales || next.households.consumption),
    investment: round(actuals.investment), governmentDemand: round(next.indicators.governmentDemand),
    exports: round(actuals.exports), imports: round(actuals.imports), taxBase: round(nominalGdp),
    taxRevenue: round(taxes + actuals.taxes), payroll: round(payroll), inventoryValue: round(inventoryValue),
    enterpriseCount: Object.keys(next.enterprises).length,
    activeEnterpriseCount: active.length,
    bankruptcies: Object.values(next.enterprises).filter(e => e.status === 'bankrupt').length - Object.values(previous?.enterprises ?? {}).filter(e => e.status === 'bankrupt').length,
    output: round(sum(industries.map(i => i.output))),
    moneyVelocity: next.indicators.circulation ? round(nominalGdp / next.indicators.circulation, 8) : 0,
  };
  next.households.employed = employment;
  next.households.unemployment = unemployment;
  next.households.avgWage = round(avgWage || next.households.avgWage);
  next.households.disposableIncome = round(payroll);
}

export function advanceMonth(state, inputs = {}) {
  assertState(state);
  const periodKey = inputs.periodKey ?? `month:${state.periodIndex + 1}`;
  ensurePeriodKey(periodKey);
  if (state.receipts[`period:${periodKey}`]) return deepClone(state);
  const next = deepClone(state);
  const previous = deepClone(state);
  next.periodIndex = state.periodIndex + 1;
  next.periodKey = periodKey;
  const policy = { ...DEFAULT_POLICY, ...state.policy, ...(inputs.policy ?? {}) };
  next.policy = policy;
  if (inputs.households) next.households = normaliseHouseholds({ ...next.households, ...inputs.households });
  const actuals = actualsForPeriod(next, periodKey);
  const demandInput = inputs.demandByIndustry ?? {};
  const active = Object.values(next.enterprises).filter(e => e.status === 'active');
  const sectorDemand = {};
  for (const industry of Object.values(next.industries)) {
    const actualSales = actuals.byIndustry[industry.id] ?? 0;
    sectorDemand[industry.id] = calcIndustryDemand(next, industry, actualSales, demandInput[industry.id]);
  }
  const byIndustry = Object.fromEntries(Object.keys(next.industries).map(id => [id, []]));
  for (const e of active) byIndustry[e.industry].push(e);
  const outputs = {};
  for (const industry of Object.values(next.industries)) {
    const firms = byIndustry[industry.id];
    const totalCapacity = sum(firms.map(e => e.capacity));
    const demandUnits = sectorDemand[industry.id] / Math.max(industry.priceIndex / 100, EPS);
    for (const e of firms) {
      targetHiring(e, demandUnits * (e.capacity / Math.max(totalCapacity, EPS)), e.price);
    }
    let sectorOutput = 0, sectorSales = 0, sectorValue = 0, sectorTaxes = 0, sectorPayroll = 0;
    for (const e of firms) {
      const shareDemand = demandUnits * (e.capacity / Math.max(totalCapacity, EPS));
      const result = closeEnterprise(e, periodKey, shareDemand, policy.incomeTaxRate, policy.interestRateAnnual / 12);
      outputs[e.id] = result;
      sectorOutput += result.output; sectorSales += result.sales; sectorValue += result.revenue - result.output * e.price * e.unitCost;
      sectorTaxes += result.taxes; sectorPayroll += result.payroll;
    }
    const totalSalesValue = sum(firms.map(e => e.lastRevenue));
    industry.demand = round(sectorDemand[industry.id]);
    industry.supply = round(sum(firms.map(e => e.capacity)));
    industry.output = round(sectorOutput);
    industry.sales = round(sectorSales);
    industry.valueAdded = round(sectorValue);
    industry.employment = sum(firms.map(e => e.employees));
    industry.wage = industry.employment ? round(sectorPayroll / industry.employment) : industry.wage;
    industry.inventory = round(sum(firms.map(e => e.inventory)));
    const gap = (industry.demand - Math.max(industry.supply, EPS)) / Math.max(industry.demand, EPS);
    const previousWage = Math.max(industry.previousWage ?? industry.wage, EPS);
    const wagePressure = industry.wage ? (industry.wage / previousWage - 1) : 0;
    industry.previousWage = industry.wage;
    industry.previousPriceIndex = industry.priceIndex;
    industry.priceIndex = round(clamp(industry.priceIndex * (1 + clamp(gap * 0.08, -0.05, 0.05) + clamp(wagePressure * 0.01, -0.02, 0.02)), 1, 100000), 4);
    industry.priceIndex = Math.max(policy.priceFloor, industry.priceIndex);
    for (const e of firms) {
      e.marketShare = totalSalesValue ? round(e.lastRevenue / totalSalesValue, 8) : 0;
      e.price = round(Math.max(policy.priceFloor, e.price * (industry.priceIndex / Math.max(industry.previousPriceIndex, EPS))));
    }
  }
  next.indicators.governmentDemand = nonNegative(inputs.governmentDemand);
  refreshIndicators(next, actuals, outputs, previous.indicators);
  const summary = {
    periodKey,
    periodIndex: next.periodIndex,
    nominalGdp: next.indicators.nominalGdp,
    realGdp: next.indicators.realGdp,
    growthRate: next.indicators.growthRate,
    cpi: next.indicators.cpi,
    inflationRate: next.indicators.inflationRate,
    employment: next.indicators.employment,
    unemployment: next.indicators.unemployment,
    taxRevenue: next.indicators.taxRevenue,
    bankruptcies: next.indicators.bankruptcies,
  };
  next.history.push(summary);
  next.history = next.history.slice(-240);
  next.receipts[`period:${periodKey}`] = { periodKey, periodIndex: next.periodIndex, summary };
  return assertState(next);
}

export function advanceMonths(state, periods, inputsByPeriod = {}) {
  if (!Number.isInteger(periods) || periods < 0 || periods > 1200) throw new RangeError('periods must be 0..1200');
  let next = state;
  for (let i = 1; i <= periods; i += 1) {
    const key = inputsByPeriod[i]?.periodKey ?? `month:${next.periodIndex + 1}`;
    next = advanceMonth(next, { ...(inputsByPeriod[i] ?? {}), periodKey: key });
  }
  return next;
}

export function validateEconomy(state) {
  assertState(state);
  const issues = [];
  const seen = new Set();
  for (const e of Object.values(state.enterprises)) {
    if (seen.has(e.id)) issues.push(`duplicate enterprise ${e.id}`);
    seen.add(e.id);
    if (Math.abs(e.assets - e.liabilities - e.equity) > 1e-5) issues.push(`balance sheet ${e.id}`);
    if (e.employees < 0 || e.inventory < 0 || e.cash < 0 || e.debt < 0) issues.push(`negative stock ${e.id}`);
  }
  const i = state.indicators;
  if (i.laborForce < i.employment) issues.push('employment exceeds labor force');
  if (i.unemployment !== Math.max(0, i.laborForce - i.employment)) issues.push('unemployment closure');
  if (state.history.some((h, n) => n && h.periodIndex <= state.history[n - 1].periodIndex)) issues.push('history order');
  return { ok: issues.length === 0, issues };
}

export const helpers = Object.freeze({ clamp, round, deepClone });
