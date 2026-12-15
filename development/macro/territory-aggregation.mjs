/**
 * Read-only territorial hierarchy and aggregate reporting helpers.
 *
 * The official territory directory is supplied by the civic directory layer.
 * This module never creates, signs, mutates, or assigns electoral meaning to
 * that directory. It only validates the four-level federal → state → city →
 * district tree and rolls district macro indicators upward exactly once.
 */

export const TERRITORY_TIERS = Object.freeze(['federal', 'state', 'city', 'district']);
export const OFFICIAL_TERRITORY_COUNTS = Object.freeze({ federal: 1, state: 12, city: 63, district: 296 });

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const DEFAULT_SUM_KEYS = Object.freeze([
  'population', 'total', 'gdp', 'nominalGdp', 'realGdp', 'employment', 'employed', 'laborForce',
  'unemployment', 'unemployed', 'jobs', 'housingStock', 'housingUnits', 'students', 'graduates', 'patients',
  'births', 'deaths', 'inMigration', 'outMigration', 'internalIn', 'internalOut',
  'production', 'consumption', 'investment', 'exports', 'imports', 'taxRevenue',
  'publicSpending', 'revenue', 'spending', 'balance', 'fiscalBalance', 'transfers', 'publicInvestment', 'newDebt', 'debtRepayment',
  'inventory', 'cashBalance', 'publicDebt', 'debt', 'roadKm', 'railKm', 'transitCapacity', 'transitDemand',
  'waterCapacity', 'energyCapacity', 'communicationsCapacity', 'schoolCapacity', 'hospitalBeds', 'careCapacity',
  'businesses', 'enterprises'
]);
const DEFAULT_WEIGHTED_KEYS = Object.freeze([
  'averageWage', 'wages', 'priceIndex', 'cpi', 'lifeExpectancy', 'qualityOfLife'
]);

function fail(message) { throw new TypeError(message); }
function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
function finite(value, label, { nonNegative = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || (nonNegative && value < 0)) fail(`${label} must be finite`);
  return value;
}
function id(value, label) {
  if (typeof value !== 'string' || !ID_RE.test(value) || value.normalize('NFC') !== value) fail(`${label} is invalid`);
  return value;
}
function tier(value) {
  if (!TERRITORY_TIERS.includes(value)) fail(`invalid territory tier: ${value}`);
  return value;
}
function rowOf(value, index) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`territory row ${index} is invalid`);
  if (typeof value.id !== 'string') fail(`territory row ${index}.id is invalid`);
  const row = {
    id: id(value.id, `territory row ${index}.id`),
    tier: tier(value.tier),
    parentId: value.parentId == null ? null : id(String(value.parentId), `territory row ${index}.parentId`),
    name: String(value.name ?? value.label ?? value.id)
  };
  if (!row.name || row.name.length > 160) fail(`territory row ${index}.name is invalid`);
  return Object.freeze(row);
}

/**
 * Validate and index an official directory snapshot.
 *
 * `expectedCounts` defaults to the owner-approved 1/12/63/296 shape. Tests or
 * isolated fixtures may pass another exact count object explicitly.
 */
export function createTerritoryIndex(rows, { expectedCounts = OFFICIAL_TERRITORY_COUNTS } = {}) {
  if (!Array.isArray(rows) || rows.length < 4 || rows.length > 8192) fail('territory rows are invalid');
  const normalized = rows.map(rowOf);
  const byId = new Map();
  const counts = Object.fromEntries(TERRITORY_TIERS.map(name => [name, 0]));
  for (const row of normalized) {
    if (byId.has(row.id)) fail(`duplicate territory id: ${row.id}`);
    byId.set(row.id, row);
    counts[row.tier] += 1;
  }
  for (const name of TERRITORY_TIERS) {
    const expected = expectedCounts?.[name];
    if (expected !== undefined && counts[name] !== expected) fail(`territory ${name} count mismatch`);
  }
  const roots = normalized.filter(row => row.tier === 'federal' && row.parentId === null);
  if (roots.length !== 1) fail('territory tree must have one federal root');
  for (const row of normalized) {
    if (row.tier === 'federal') {
      if (row.parentId !== null) fail(`federal territory ${row.id} cannot have a parent`);
      continue;
    }
    if (!row.parentId || !byId.has(row.parentId)) fail(`territory ${row.id} has an unknown parent`);
    const parent = byId.get(row.parentId);
    const expectedParentTier = TERRITORY_TIERS[TERRITORY_TIERS.indexOf(row.tier) - 1];
    if (parent.tier !== expectedParentTier) fail(`territory ${row.id} has an invalid parent tier`);
  }
  const children = new Map(normalized.map(row => [row.id, []]));
  for (const row of normalized) if (row.parentId !== null) children.get(row.parentId).push(row.id);
  for (const list of children.values()) list.sort();
  const lineage = new Map();
  const visit = (row, trail = []) => {
    if (trail.includes(row.id)) fail(`territory cycle at ${row.id}`);
    const next = [...trail, row.id];
    lineage.set(row.id, Object.freeze(next));
    for (const childId of children.get(row.id)) visit(byId.get(childId), next);
  };
  visit(roots[0]);
  if (lineage.size !== normalized.length) fail('territory tree is disconnected');
  const frozenChildren = new Map([...children].map(([key, value]) => [key, Object.freeze([...value])]));
  return Object.freeze({
    rows: Object.freeze([...normalized]),
    byId,
    children: frozenChildren,
    lineage,
    rootId: roots[0].id,
    counts: Object.freeze(counts),
    districtIds: Object.freeze(normalized.filter(row => row.tier === 'district').map(row => row.id).sort()),
    cityIds: Object.freeze(normalized.filter(row => row.tier === 'city').map(row => row.id).sort()),
    stateIds: Object.freeze(normalized.filter(row => row.tier === 'state').map(row => row.id).sort())
  });
}

function resolveIndex(value, options) {
  if (value?.byId instanceof Map && value?.children instanceof Map) return value;
  return createTerritoryIndex(value, options);
}

function numericMetric(metric, key) {
  const value = metric?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function sumMetric(metrics, key) {
  let total = 0;
  let present = false;
  for (const metric of metrics) {
    const value = numericMetric(metric, key);
    if (value !== null) { total += value; present = true; }
  }
  return present ? total : null;
}

function weightedMetric(metrics, key) {
  let total = 0, denominator = 0, present = false;
  for (const metric of metrics) {
    const value = numericMetric(metric, key);
    if (value === null) continue;
    const weight = Math.max(0, numericMetric(metric, 'population') ?? numericMetric(metric, 'weight') ?? 0);
    if (weight > 0) { total += value * weight; denominator += weight; present = true; }
  }
  if (present && denominator > 0) return total / denominator;
  const values = metrics.map(metric => numericMetric(metric, key)).filter(value => value !== null);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/**
 * Roll district-level indicators to city, state, and federal nodes.
 *
 * District input keys are stable territory IDs. Additive metrics are summed
 * exactly once. Rate/index metrics are population-weighted. Unknown numeric
 * fields are retained using the same weighted rule, so new macro indicators do
 * not silently disappear from higher-level reports.
 */
export function aggregateTerritoryMetrics(directory, districtMetrics, {
  expectedCounts = OFFICIAL_TERRITORY_COUNTS,
  sumKeys = DEFAULT_SUM_KEYS,
  weightedKeys = DEFAULT_WEIGHTED_KEYS
} = {}) {
  const index = resolveIndex(directory, { expectedCounts });
  if (!districtMetrics || typeof districtMetrics !== 'object' || Array.isArray(districtMetrics)) fail('districtMetrics must be an object');
  const districtIds = new Set(index.districtIds);
  const inputIds = Object.keys(districtMetrics);
  for (const territoryId of inputIds) if (!districtIds.has(territoryId)) fail(`district metric has non-district id: ${territoryId}`);
  for (const territoryId of index.districtIds) if (!Object.prototype.hasOwnProperty.call(districtMetrics, territoryId)) fail(`missing district metric: ${territoryId}`);
  const sums = new Set(sumKeys);
  const weighted = new Set(weightedKeys);
  const metrics = new Map();
  for (const territoryId of index.districtIds) metrics.set(territoryId, { ...(districtMetrics[territoryId] ?? {}) });
  const childrenByDepth = [...index.rows].sort((a, b) => TERRITORY_TIERS.indexOf(b.tier) - TERRITORY_TIERS.indexOf(a.tier));
  for (const row of childrenByDepth) {
    if (row.tier === 'district') continue;
    const childrenMetrics = index.children.get(row.id).map(childId => metrics.get(childId));
    const keys = new Set(childrenMetrics.flatMap(metric => Object.keys(metric ?? {})));
    const result = {};
    for (const key of keys) {
      if (key === 'id' || key === 'name' || key === 'tier' || key === 'parentId') continue;
      if (sums.has(key)) result[key] = sumMetric(childrenMetrics, key);
      else if (weighted.has(key)) result[key] = weightedMetric(childrenMetrics, key);
      else {
        const values = childrenMetrics.map(metric => numericMetric(metric, key)).filter(value => value !== null);
        if (values.length) result[key] = weightedMetric(childrenMetrics, key, values);
      }
    }
    result.population = result.population ?? sumMetric(childrenMetrics, 'population');
    metrics.set(row.id, result);
  }
  const nodes = index.rows.map(row => Object.freeze({ ...row, metrics: Object.freeze({ ...(metrics.get(row.id) ?? {}) }) }));
  const byId = Object.fromEntries(nodes.map(node => [node.id, node]));
  return Object.freeze({ schema: 'xile-territory-aggregate/1', rootId: index.rootId, counts: index.counts, nodes: Object.freeze(nodes), byId });
}

function valuesClose(a, b, tolerance) {
  return typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tolerance;
}

/**
 * Check that every parent metric equals its children under the same additive
 * and weighted rules. This is an audit helper and does not mutate state.
 */
export function validateTerritoryAggregation(directory, aggregate, {
  expectedCounts = OFFICIAL_TERRITORY_COUNTS,
  sumKeys = DEFAULT_SUM_KEYS,
  weightedKeys = DEFAULT_WEIGHTED_KEYS,
  tolerance = 1e-7
} = {}) {
  const index = resolveIndex(directory, { expectedCounts });
  const errors = [];
  if (!aggregate || typeof aggregate !== 'object' || !Array.isArray(aggregate.nodes)) return { ok: false, errors: ['aggregate is invalid'] };
  const byId = new Map(aggregate.nodes.map(node => [node.id, node]));
  for (const nodeId of byId.keys()) if (!index.byId.has(nodeId)) errors.push(`unexpected aggregate node: ${nodeId}`);
  for (const row of index.rows) {
    const actual = byId.get(row.id);
    if (!actual) { errors.push(`missing aggregate node: ${row.id}`); continue; }
    if (actual.parentId !== row.parentId || actual.tier !== row.tier) errors.push(`aggregate identity mismatch: ${row.id}`);
    if (row.tier === 'district') continue;
    const children = index.children.get(row.id).map(childId => byId.get(childId)?.metrics ?? {});
    const keys = new Set(children.flatMap(metric => Object.keys(metric)));
    for (const key of keys) {
      const expected = new Set(sumKeys).has(key) ? sumMetric(children, key) : weightedMetric(children, key, []);
      const value = numericMetric(actual.metrics, key);
      if (expected !== null && !valuesClose(value, expected, tolerance)) errors.push(`aggregate mismatch ${row.id}.${key}`);
    }
  }
  return { ok: errors.length === 0, errors, counts: index.counts, rootId: index.rootId };
}

export const territoryMetricKeys = Object.freeze({ sum: DEFAULT_SUM_KEYS, weighted: DEFAULT_WEIGHTED_KEYS });
