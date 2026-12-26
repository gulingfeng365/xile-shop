/**
 * National statistics kernel for Xile.shop macro simulation.
 *
 * The module is deliberately pure and storage-agnostic. Worker/D1 adapters may
 * persist the returned history entries and ledger events, while simulation
 * modules can exchange plain JSON state snapshots without importing a database
 * client. All quantities are fictional in-game units.
 */

const PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const QUARTER_RE = /^(\d{4})-Q([1-4])$/;
const YEAR_RE = /^(\d{4})$/;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const WORLD_LOCAL_OFFSET = 8 * 60 * 60 * 1000;
const FLOW_KEYS = Object.freeze([
  'births', 'deaths', 'inMigration', 'outMigration', 'internalIn', 'internalOut',
  'production', 'consumption', 'investment', 'exports', 'imports', 'taxRevenue',
  'publicSpending', 'transfers', 'publicInvestment', 'newDebt', 'debtRepayment'
]);
const STOCK_KEYS = Object.freeze([
  'total', 'gdp', 'nominalGdp', 'realGdp', 'employment', 'laborForce', 'unemployment',
  'wages', 'priceIndex', 'publicDebt', 'cashBalance', 'inventory', 'housingStock',
  'students', 'graduates', 'patients', 'lifeExpectancy', 'qualityOfLife'
]);

function fail(message) { throw new TypeError(message); }
function isFiniteNumber(v) { return typeof v === 'number' && Number.isFinite(v); }
function isNonNegative(v) { return isFiniteNumber(v) && v >= 0; }
function integer(v, label, { nonNegative = true } = {}) {
  if (!Number.isSafeInteger(v) || (nonNegative && v < 0)) fail(`${label} must be a safe integer`);
  return v;
}
function finite(v, label, { nonNegative = false } = {}) {
  if (!isFiniteNumber(v) || (nonNegative && v < 0)) fail(`${label} must be finite`);
  return v;
}
function clone(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}
function sum(values) {
  return values.reduce((total, value) => total + (isFiniteNumber(value) ? value : 0), 0);
}
function pickNumber(obj, keys, fallback = null) {
  if (!obj || typeof obj !== 'object') return fallback;
  for (const key of keys) if (isFiniteNumber(obj[key])) return obj[key];
  return fallback;
}
function pickInteger(obj, keys, fallback = null) {
  const value = pickNumber(obj, keys, fallback);
  return Number.isSafeInteger(value) ? value : fallback;
}

/** Return a deterministic JSON representation with recursively sorted keys. */
export function canonicalize(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail('cannot canonicalize non-finite number');
    return Object.is(value, -0) ? 0 : value;
  }
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] === undefined) continue;
      result[key] = canonicalize(value[key]);
    }
    return result;
  }
  fail('cannot canonicalize value');
}

export function canonicalJson(value) {
  return JSON.stringify(canonicalize(value));
}

/** FNV-1a 64-bit is small, deterministic, and available in Worker and browser code. */
export function stableHash(value) {
  const text = typeof value === 'string' ? value : canonicalJson(value);
  let hash = 0xcbf29ce484222325n;
  const bytes = new TextEncoder().encode(text);
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

export function parsePeriodKey(key) {
  if (typeof key !== 'string') fail('periodKey must be a string');
  let m = PERIOD_RE.exec(key);
  if (m) return { frequency: 'month', year: Number(m[1]), month: Number(m[2]), key };
  m = QUARTER_RE.exec(key);
  if (m) return { frequency: 'quarter', year: Number(m[1]), quarter: Number(m[2]), key };
  m = YEAR_RE.exec(key);
  if (m) return { frequency: 'year', year: Number(m[1]), key };
  fail(`invalid periodKey: ${key}`);
}

export function periodOrder(key) {
  const p = parsePeriodKey(key);
  if (p.frequency === 'month') return p.year * 12 + p.month - 1;
  if (p.frequency === 'quarter') return p.year * 4 + p.quarter - 1;
  return p.year;
}

export function periodFor(worldMs, frequency = 'month') {
  integer(worldMs, 'worldMs');
  // World dates use the established UTC+08 calendar.
  const d = new Date(worldMs + WORLD_LOCAL_OFFSET);
  if (!Number.isFinite(d.getTime())) fail('worldMs is outside supported date range');
  if (!['month', 'quarter', 'year'].includes(frequency)) fail('invalid frequency');
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  if (frequency === 'month') return `${year}-${String(month).padStart(2, '0')}`;
  if (frequency === 'quarter') return `${year}-Q${Math.ceil(month / 3)}`;
  return String(year);
}

function regionRows(population) {
  if (!population || typeof population !== 'object') return [];
  const rows = population.regions ?? population.areas ?? population.districts;
  return Array.isArray(rows) ? rows : [];
}

function regionId(row, index) {
  const id = row?.id ?? row?.code ?? row?.regionId;
  return id === undefined ? String(index + 1) : String(id);
}

function validateRegion(row, index) {
  if (!row || typeof row !== 'object') fail(`region ${index} must be an object`);
  const id = regionId(row, index);
  if (!id || id.length > 100) fail(`region ${index} has invalid id`);
  for (const key of [...STOCK_KEYS, ...FLOW_KEYS]) {
    if (row[key] !== undefined) finite(row[key], `region ${id}.${key}`, { nonNegative: true });
  }
  return id;
}

/**
 * Validate the common state envelope. Optional fields are retained so a module
 * can add new indicators without changing this contract.
 */
export function validateState(state, { strictPeriod = true } = {}) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) fail('state must be an object');
  const periodKey = state.periodKey ?? (state.worldMs !== undefined ? periodFor(state.worldMs) : null);
  if (strictPeriod) parsePeriodKey(periodKey);
  if (state.worldMs !== undefined) integer(state.worldMs, 'worldMs');
  if (state.revision !== undefined) integer(state.revision, 'revision', { nonNegative: false });
  if (state.population !== undefined) {
    if (!state.population || typeof state.population !== 'object') fail('population must be an object');
    for (const key of [...STOCK_KEYS, ...FLOW_KEYS]) {
      if (state.population[key] !== undefined) finite(state.population[key], `population.${key}`, { nonNegative: true });
    }
    regionRows(state.population).forEach(validateRegion);
  }
  for (const name of ['economy', 'fiscal', 'education', 'health', 'infrastructure', 'development']) {
    const section = state[name];
    if (section === undefined) continue;
    if (!section || typeof section !== 'object' || Array.isArray(section)) fail(`${name} must be an object`);
    for (const key of [...STOCK_KEYS, ...FLOW_KEYS]) {
      if (section[key] !== undefined) finite(section[key], `${name}.${key}`, { nonNegative: true });
    }
  }
  if (state.events !== undefined && !Array.isArray(state.events)) fail('events must be an array');
  return clone({ ...state, periodKey });
}

function metricSection(state, section, names, fallback = null) {
  const source = state?.[section];
  return pickNumber(source, names, pickNumber(state, names, fallback));
}

/** A normalized report contains end stocks and period flows with explicit units. */
export function reportFromState(state, { previous = null, frequency = 'month' } = {}) {
  const current = validateState(state);
  if (!['month', 'quarter', 'year'].includes(frequency)) fail('invalid frequency');
  const p = parsePeriodKey(current.periodKey);
  const key = frequency === p.frequency ? current.periodKey : periodFor(current.worldMs ?? Date.UTC(p.year, (p.month ?? 1) - 1), frequency);
  const population = current.population ?? {};
  const economy = current.economy ?? {};
  const fiscal = current.fiscal ?? {};
  const education = current.education ?? {};
  const health = current.health ?? {};
  const infrastructure = current.infrastructure ?? {};
  const previousPopulation = previous?.population ?? {};

  const flow = {};
  for (const name of FLOW_KEYS) {
    const value = pickNumber(population, [name], null) ?? pickNumber(economy, [name], null) ?? pickNumber(fiscal, [name], null);
    if (value !== null) flow[name] = value;
  }
  const stock = {
    population: pickNumber(population, ['total', 'residents', 'population'], null),
    gdp: pickNumber(economy, ['gdp', 'nominalGdp', 'nominalGDP'], null),
    realGdp: pickNumber(economy, ['realGdp', 'realGDP'], null),
    employment: pickNumber(economy, ['employment', 'employed'], null),
    laborForce: pickNumber(economy, ['laborForce', 'workforce'], pickNumber(population, ['laborForce'], null)),
    unemployment: pickNumber(economy, ['unemployment', 'unemployed'], null),
    wages: pickNumber(economy, ['wages', 'averageWage', 'meanWage'], null),
    priceIndex: pickNumber(economy, ['priceIndex', 'cpi'], null),
    publicDebt: pickNumber(fiscal, ['publicDebt', 'debt'], null),
    fiscalBalance: pickNumber(fiscal, ['balance', 'fiscalBalance', 'surplus'], null),
    students: pickNumber(education, ['students', 'enrolled'], null),
    graduates: pickNumber(education, ['graduates'], null),
    patients: pickNumber(health, ['patients', 'treated'], null),
    lifeExpectancy: pickNumber(health, ['lifeExpectancy'], null),
    qualityOfLife: pickNumber(current.development, ['qualityOfLife', 'livingStandard'], null),
    housingStock: pickNumber(infrastructure, ['housingStock', 'homes'], null)
  };
  const derived = {};
  if (previousPopulation.total !== undefined && stock.population !== null) {
    derived.populationGrowth = stock.population - previousPopulation.total;
  }
  if (stock.laborForce !== null && stock.employment !== null && stock.laborForce > 0) {
    derived.unemploymentRate = (stock.laborForce - stock.employment) / stock.laborForce;
  }
  if (stock.gdp !== null && previous) {
    const old = reportFromState(previous, { frequency }).stock.gdp;
    if (old !== null && old !== 0) derived.gdpGrowth = (stock.gdp - old) / Math.abs(old);
  }
  const regions = regionRows(population).map((row, index) => ({
    id: regionId(row, index), name: row.name ?? row.label ?? regionId(row, index),
    population: pickNumber(row, ['total', 'residents', 'population'], null),
    gdp: pickNumber(row, ['gdp', 'nominalGdp', 'nominalGDP'], null),
    employment: pickNumber(row, ['employment', 'employed'], null),
    unemployment: pickNumber(row, ['unemployment', 'unemployed'], null),
    averageWage: pickNumber(row, ['averageWage', 'wages', 'meanWage'], null),
    priceIndex: pickNumber(row, ['priceIndex', 'cpi'], null),
    housingStock: pickNumber(row, ['housingStock', 'homes'], null)
  }));
  return {
    schema: 'xile-national-report/1', frequency, periodKey: key,
    worldMs: current.worldMs ?? null,
    sourceRevision: current.revision ?? null,
    stock, flow, derived, regions,
    stateHash: stableHash(current)
  };
}

function groupKey(periodKey, frequency) {
  const p = parsePeriodKey(periodKey);
  if (frequency === 'month') return p.frequency === 'month' ? periodKey : `${p.year}-${String((p.quarter - 1) * 3 + 1).padStart(2, '0')}`;
  if (frequency === 'quarter') return `${p.year}-Q${p.frequency === 'quarter' ? p.quarter : p.frequency === 'month' ? Math.ceil(p.month / 3) : 1}`;
  return String(p.year);
}

function aggregateGroup(rows, frequency, key) {
  const sorted = [...rows].sort((a, b) => periodOrder(a.periodKey) - periodOrder(b.periodKey));
  const first = sorted[0], last = sorted.at(-1);
  const flow = {};
  for (const row of sorted) for (const [name, value] of Object.entries(row.flow)) flow[name] = (flow[name] ?? 0) + value;
  const stock = { ...last.stock };
  const derived = { ...last.derived };
  if (first.stock.population !== null && last.stock.population !== null) derived.populationGrowth = last.stock.population - first.stock.population;
  if (first.stock.gdp !== null && last.stock.gdp !== null && first.stock.gdp !== 0) derived.gdpGrowth = (last.stock.gdp - first.stock.gdp) / Math.abs(first.stock.gdp);
  const byRegion = new Map();
  for (const row of sorted) for (const region of row.regions) byRegion.set(region.id, { ...region });
  return {
    schema: 'xile-national-report/1', frequency, periodKey: key,
    worldMs: last.worldMs, sourceRevision: last.sourceRevision,
    stock, flow, derived, regions: [...byRegion.values()],
    stateHash: stableHash({ key, rows: sorted.map(row => row.stateHash) })
  };
}

/** Build monthly, quarterly, or annual reports from validated snapshots. */
export function buildReports(states, { frequency = 'month', previous = null } = {}) {
  if (!Array.isArray(states)) fail('states must be an array');
  const sorted = states.map(validateState).sort((a, b) => periodOrder(a.periodKey) - periodOrder(b.periodKey));
  const reports = [];
  const basePrevious = previous ? validateState(previous) : null;
  for (const [index, state] of sorted.entries()) {
    const prior = index > 0 ? sorted[index - 1] : basePrevious;
    reports.push(reportFromState(state, { previous: prior, frequency: 'month' }));
  }
  if (frequency === 'month') return reports;
  const groups = new Map();
  for (const report of reports) {
    const key = groupKey(report.periodKey, frequency);
    const list = groups.get(key) ?? [];
    list.push(report); groups.set(key, list);
  }
  return [...groups.entries()].sort((a, b) => periodOrder(a[0]) - periodOrder(b[0])).map(([key, rows]) => aggregateGroup(rows, frequency, key));
}

function pathValue(report, path) {
  return String(path).split('.').reduce((value, key) => value == null ? undefined : value[key], report);
}

export function series(reports, path, { unit = null, scope = 'national', regionId = null } = {}) {
  if (!Array.isArray(reports)) fail('reports must be an array');
  return reports.map(report => {
    let value;
    if (regionId !== null) {
      const region = report.regions.find(row => row.id === String(regionId));
      value = pathValue(region, path);
    } else value = pathValue(report, path);
    return { periodKey: report.periodKey, frequency: report.frequency, value: value ?? null, unit, scope: regionId === null ? scope : `region:${regionId}` };
  });
}

export function compareRegions(report, path, ids = null) {
  if (!report || !Array.isArray(report.regions)) fail('report has no regions');
  const chosen = ids ? new Set(ids.map(String)) : null;
  return report.regions.filter(row => !chosen || chosen.has(row.id)).map(row => ({
    id: row.id, name: row.name, value: pathValue(row, path) ?? null
  }));
}

function populationClosure(state, previous) {
  const p = state.population ?? {}, old = previous?.population ?? {};
  if (!Number.isSafeInteger(old.total) || !Number.isSafeInteger(p.total)) return null;
  const births = pickInteger(p, ['births'], 0), deaths = pickInteger(p, ['deaths'], 0);
  const incoming = pickInteger(p, ['inMigration', 'externalArrivals', 'reentries'], 0) + pickInteger(p, ['internalIn'], 0);
  const outgoing = pickInteger(p, ['outMigration', 'departures'], 0) + pickInteger(p, ['internalOut'], 0);
  const expected = old.total + births + incoming - deaths - outgoing;
  return { expected, actual: p.total, delta: p.total - expected, ok: expected === p.total };
}

function economyIdentity(state) {
  const e = state.economy ?? {};
  const gdp = pickNumber(e, ['gdp', 'nominalGdp', 'nominalGDP'], null);
  const parts = ['consumption', 'investment', 'publicSpending', 'governmentSpending', 'exports'].map(k => pickNumber(e, [k], null));
  const imports = pickNumber(e, ['imports'], null);
  if (gdp === null || parts.some(v => v === null)) return null;
  const expected = parts[0] + parts[1] + parts[2] + parts[3] + parts[4] - (imports ?? 0);
  return { expected, actual: gdp, delta: gdp - expected, ok: Math.abs(gdp - expected) < 1e-7 };
}

function fiscalIdentity(state) {
  const f = state.fiscal ?? {};
  const revenue = pickNumber(f, ['revenue', 'taxRevenue', 'income'], null);
  const spending = pickNumber(f, ['spending', 'publicSpending', 'outlays'], null);
  const balance = pickNumber(f, ['balance', 'fiscalBalance', 'surplus'], null);
  if (revenue === null || spending === null || balance === null) return null;
  return { expected: revenue - spending, actual: balance, delta: balance - (revenue - spending), ok: Math.abs(balance - (revenue - spending)) < 1e-7 };
}

/**
 * Cross-system checks return every issue so a scheduled job can record a useful
 * audit entry instead of failing on the first malformed indicator.
 */
export function consistencyReport(state, { previous = null, ledger = [] } = {}) {
  const errors = [], warnings = [];
  let current;
  try { current = validateState(state); } catch (error) { return { ok: false, errors: [error.message], warnings: [] }; }
  let prior = null;
  if (previous) {
    try { prior = validateState(previous); } catch (error) { errors.push(`previous: ${error.message}`); }
    if (prior && periodOrder(current.periodKey) <= periodOrder(prior.periodKey)) errors.push('periodKey must advance monotonically');
  }
  const closure = prior && populationClosure(current, prior);
  if (closure && !closure.ok) errors.push(`population stock-flow mismatch (${closure.delta})`);
  const economy = economyIdentity(current);
  if (economy && !economy.ok) errors.push(`GDP identity mismatch (${economy.delta})`);
  const fiscal = fiscalIdentity(current);
  if (fiscal && !fiscal.ok) errors.push(`fiscal balance mismatch (${fiscal.delta})`);
  if (ledger !== undefined) {
    if (!Array.isArray(ledger)) errors.push('ledger must be an array');
    else {
      const seen = new Set();
      for (const event of ledger) {
        if (!event || typeof event !== 'object' || typeof event.id !== 'string' || !event.id) { errors.push('ledger event has no id'); continue; }
        if (seen.has(event.id)) errors.push(`duplicate ledger event ${event.id}`);
        seen.add(event.id);
      }
    }
  }
  if (current.population && regionRows(current.population).length) {
    const regions = regionRows(current.population);
    const regionTotal = sum(regions.map(row => pickNumber(row, ['total', 'residents', 'population'], 0)));
    const total = pickNumber(current.population, ['total', 'residents', 'population'], null);
    if (total !== null && Math.abs(regionTotal - total) > 1e-7) errors.push(`regional population mismatch (${regionTotal - total})`);
  }
  const labor = current.economy ?? {};
  const workforce = pickNumber(labor, ['laborForce', 'workforce'], null);
  const employed = pickNumber(labor, ['employment', 'employed'], null);
  if (workforce !== null && employed !== null && employed > workforce) errors.push('employment exceeds labor force');
  if (current.fiscal?.publicDebt !== undefined && current.fiscal.publicDebt < 0) errors.push('public debt cannot be negative');
  if (current.worldMs !== undefined && current.periodKey && periodFor(current.worldMs) !== current.periodKey && parsePeriodKey(current.periodKey).frequency === 'month') warnings.push('periodKey does not match UTC worldMs month');
  return { ok: errors.length === 0, errors, warnings, periodKey: current.periodKey, stateHash: stableHash(current), checks: { populationClosure: closure, economyIdentity: economy, fiscalIdentity: fiscal } };
}

export function assertConsistent(state, options = {}) {
  const result = consistencyReport(state, options);
  if (!result.ok) fail(`inconsistent national state: ${result.errors.join('; ')}`);
  return result;
}

function validateLedgerEvent(event) {
  if (!event || typeof event !== 'object') fail('ledger event must be an object');
  if (typeof event.id !== 'string' || !/^[\w:.\-/]{1,180}$/.test(event.id)) fail('ledger event id is invalid');
  if (typeof event.periodKey !== 'string') fail('ledger event periodKey is invalid');
  parsePeriodKey(event.periodKey);
  if (typeof event.type !== 'string' || !/^[a-z][a-z0-9_.:-]{1,80}$/i.test(event.type)) fail('ledger event type is invalid');
  if (event.amount !== undefined) finite(event.amount, 'ledger event amount');
  return clone(event);
}

/** In-memory adapter suitable for tests and a D1 bridge. */
export function createHistory({ maxEntries = 2400 } = {}) {
  integer(maxEntries, 'maxEntries');
  if (maxEntries < 1) fail('maxEntries must be positive');
  const snapshots = new Map();
  const events = new Map();
  function appendEvent(event) {
    const next = validateLedgerEvent(event);
    const existing = events.get(next.id);
    if (existing) {
      if (canonicalJson(existing) !== canonicalJson(next)) fail(`ledger event id conflict: ${next.id}`);
      return clone(existing);
    }
    events.set(next.id, next);
    return clone(next);
  }
  function recordSnapshot(state, { previous = null, ledger = [] } = {}) {
    const next = validateState(state);
    const key = next.periodKey;
    const hash = stableHash(next);
    const existing = snapshots.get(key);
    if (existing) {
      if (existing.stateHash !== hash) fail(`snapshot period conflict: ${key}`);
      return clone(existing);
    }
    const priorKey = [...snapshots.keys()].at(-1);
    if (priorKey && periodOrder(key) <= periodOrder(priorKey)) fail('snapshot period must advance monotonically');
    const check = consistencyReport(next, { previous: previous ?? (priorKey ? snapshots.get(priorKey).state : null), ledger });
    if (!check.ok) fail(check.errors.join('; '));
    const entry = { schema: 'xile-national-snapshot/1', periodKey: key, worldMs: next.worldMs ?? null, stateHash: hash, state: next, consistency: check };
    snapshots.set(key, entry);
    if (snapshots.size > maxEntries) snapshots.delete(snapshots.keys().next().value);
    return clone(entry);
  }
  function getSnapshot(periodKey) { return clone(snapshots.get(periodKey) ?? null); }
  function listSnapshots({ from = null, to = null, limit = maxEntries } = {}) {
    integer(limit, 'limit');
    const low = from ? periodOrder(from) : -Infinity, high = to ? periodOrder(to) : Infinity;
    return [...snapshots.values()].filter(entry => { const order = periodOrder(entry.periodKey); return order >= low && order <= high; }).slice(-limit).map(clone);
  }
  function reports(options = {}) { return buildReports(listSnapshots().map(entry => entry.state), options); }
  function querySeries(path, options = {}) { return series(reports({ frequency: options.frequency ?? 'month' }), path, options); }
  return Object.freeze({
    appendEvent, recordSnapshot, getSnapshot, listSnapshots, reports, querySeries,
    get ledger() { return [...events.values()].map(clone); },
    get size() { return snapshots.size; },
    get eventCount() { return events.size; }
  });
}

export function toCsv(rows, columns = null) {
  if (!Array.isArray(rows)) fail('rows must be an array');
  const keys = columns ?? [...new Set(rows.flatMap(row => Object.keys(row ?? {})))];
  const quote = value => {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [keys.map(quote).join(','), ...rows.map(row => keys.map(key => quote(row?.[key])).join(','))].join('\n');
}

export const STATISTICS_SCHEMA = Object.freeze({
  name: 'xile-national-statistics', version: 1,
  periodKeys: ['YYYY-MM', 'YYYY-Qn', 'YYYY'],
  units: { population: 'persons', currency: 'game currency units', rate: 'ratio', index: 'base 100' },
  flowKeys: FLOW_KEYS, stockKeys: STOCK_KEYS
});
