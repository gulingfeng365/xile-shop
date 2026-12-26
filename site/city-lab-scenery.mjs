/** Deterministic scenery and landscape objects for the city lab. */

export const SCENERY_SCHEMA = 'xile-city-scenery-v1';

const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));

function hash(value) {
  let result = 2166136261;
  for (const character of String(value)) { result ^= character.codePointAt(0); result = Math.imul(result, 16777619); }
  return result >>> 0;
}

function position(plot, seed, offset = 0) {
  const b = plot.bounds;
  const first = hash(`${seed}:${plot.plotId}:${offset}`) / 0xffffffff;
  const second = hash(`${seed}:${plot.plotId}:${offset}:z`) / 0xffffffff;
  return { x: b.x + 2 + first * Math.max(1, b.width - 4), z: b.z + 2 + second * Math.max(1, b.depth - 4) };
}

function sceneryKinds(plot) {
  const terrain = plot.terrain;
  if (terrain === 'forest') return ['tree-cluster', 'rock'];
  if (terrain === 'wetland') return ['reed-bed', 'boardwalk'];
  if (terrain === 'hill') return ['rock', 'viewpoint'];
  if (terrain === 'waterfront') return ['pier', 'reed-bed'];
  if (terrain === 'farmland') return ['crop-row', 'irrigation-ditch'];
  if (terrain === 'village') return ['tree', 'farm-sign'];
  if (terrain === 'suburban') return ['tree', 'hedge', 'street-lamp'];
  if (terrain === 'urban') return ['street-tree', 'street-lamp', 'bench'];
  return ['tree'];
}

export function createSceneryCatalog(city, { maxItems = Number.POSITIVE_INFINITY } = {}) {
  if (!city?.cityId || !Array.isArray(city.plots)) throw new TypeError('a generated city with plots is required');
  const limit = Number.isFinite(maxItems) ? Math.max(0, Math.floor(maxItems)) : Math.min(city.plots.length * 2, 20000);
  const landscapes = [];
  const stride = city.plots.length > limit ? Math.max(1, Math.floor(city.plots.length / Math.max(1, Math.floor(limit / 2)))) : 1;
  for (let plotIndex = 0; plotIndex < city.plots.length; plotIndex += stride) {
    const plot = city.plots[plotIndex];
    if (landscapes.length >= limit) break;
    const kinds = sceneryKinds(plot);
    const count = plot.terrain === 'urban' ? 1 : kinds.length;
    for (let index = 0; index < count && landscapes.length < limit; index += 1) {
      const kind = kinds[index % kinds.length];
      const point = position(plot, city.seed, index);
      landscapes.push({
        landscapeId: `landscape-${plot.plotId}-${String(index + 1).padStart(2, '0')}`,
        sceneryId: `scenery-${plot.plotId}-${String(index + 1).padStart(2, '0')}`,
        plotId: plot.plotId,
        terrain: plot.terrain,
        kind,
        position: point,
        bounds: { x: point.x - 1.2, z: point.z - 1.2, width: 2.4, depth: 2.4 },
        scale: Math.round((.7 + (hash(`${city.seed}:${plot.plotId}:${kind}`) / 0xffffffff) * 1.1) * 100) / 100,
        interactive: ['boardwalk', 'viewpoint', 'pier', 'bench', 'farm-sign'].includes(kind),
        interaction: ['boardwalk', 'viewpoint', 'pier', 'bench', 'farm-sign'].includes(kind) ? `use-${kind}` : null
      });
    }
  }
  return { schema: SCENERY_SCHEMA, schemaVersion: 1, cityId: city.cityId, scope: city.scope || 'region', landscapes };
}

export function validateSceneryCatalog(catalog, city = null) {
  const errors = [];
  if (!catalog || catalog.schema !== SCENERY_SCHEMA) errors.push('schema');
  const ids = new Set();
  const plotIds = city ? new Set(city.plots.map(plot => plot.plotId)) : null;
  for (const item of catalog?.landscapes || []) {
    if (!item.landscapeId || ids.has(item.landscapeId)) errors.push(`landscape-id:${item.landscapeId || 'missing'}`);
    ids.add(item.landscapeId);
    if (plotIds && !plotIds.has(item.plotId)) errors.push(`landscape-plot:${item.landscapeId}`);
    if (!Number.isFinite(item.position?.x) || !Number.isFinite(item.position?.z)) errors.push(`landscape-position:${item.landscapeId}`);
    const b = item.bounds;
    if (!b || ![b.x, b.z, b.width, b.depth].every(Number.isFinite)) errors.push(`landscape-bounds:${item.landscapeId}`);
  }
  return { ok: errors.length === 0, errors };
}

export function selectScenery(catalog, { maxItems = 600, focusX = 0, focusZ = 0, maxDistance = 240 } = {}) {
  const items = (catalog?.landscapes || []).filter(item => Math.hypot(item.position.x - focusX, item.position.z - focusZ) <= maxDistance).sort((a, b) => Math.hypot(a.position.x - focusX, a.position.z - focusZ) - Math.hypot(b.position.x - focusX, b.position.z - focusZ));
  const limit = Math.max(0, Math.floor(maxItems));
  return { items: items.slice(0, limit), total: items.length, culled: Math.max(0, items.length - limit) };
}

export function serializeScenery(catalog) { const checked = validateSceneryCatalog(catalog); if (!checked.ok) throw new Error(`invalid scenery catalog: ${checked.errors.join(',')}`); return JSON.stringify(catalog); }
export function restoreScenery(serialized) { const catalog = typeof serialized === 'string' ? JSON.parse(serialized) : clone(serialized); const checked = validateSceneryCatalog(catalog); if (!checked.ok) throw new Error(`invalid scenery catalog: ${checked.errors.join(',')}`); return catalog; }

