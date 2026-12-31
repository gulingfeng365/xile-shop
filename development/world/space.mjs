// Read-only offline adapter for the candidate national geography.
// It never owns a clock, identity, population, or production write path.
import {readFileSync} from 'node:fs';
import {pixelsPerKm} from '../../site/city2d-grid.js';

const BASELINE = '29443bf41dfeb875bdc73ddce055bd716cdcbde9';
const DATA = new URL('../../design/world/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, DATA), 'utf8'));
const rules = read('city-scale-rules.json');
const transport = read('transport-network.json');
const feeders = read('rural-links.json');

if (rules.version !== 'XL-GEO-1.0-rc1' || transport.version !== rules.version ||
    transport.status !== rules.status || transport.frame !== rules.frame ||
    rules.status !== 'candidate' || rules.frame !== 'XL-KM-SE-1' ||
    rules.unitsPerKm !== pixelsPerKm || rules.clockRate !== 50) {
  throw new Error('Space candidate metadata does not match the shared coordinate and clock contract');
}

function readFeatures(name) {
  const layer = read(name);
  if (layer.type !== 'FeatureCollection' || layer.version !== rules.version ||
      layer.status !== rules.status || layer.localFrame !== rules.frame ||
      !Array.isArray(layer.features) || !layer.features.length) {
    throw new Error(`Incompatible Space layer: ${name}`);
  }
  return layer.features;
}

const admin = readFeatures('administrative-boundaries.geojson');
const [national] = readFeatures('national-boundary.geojson');
const settlements = read('settlements.json');
const footprints = readFeatures('settlement-footprints.geojson');
const tiles = read('spatial-index.json');
const layerNames = ['areas', 'settlements', 'terrain', 'roads', 'landmarks', 'water'];

export const metadata = Object.freeze({
  version: rules.version,
  sourceRevision: BASELINE,
  status: 'candidate',
  frame: rules.frame,
  unitsPerKm: rules.unitsPerKm,
  widthKm: rules.widthKm,
  heightKm: rules.heightKm,
  origin: rules.origin,
  axes: Object.freeze([...rules.axes]),
});

const bySettlement = new Map(settlements.map(row => [row.id, row]));
const footprintById = new Map(footprints.map(row => [row.id, row]));
const districtFeatures = admin.filter(feature => feature.properties.tier === 'district');
const districtById = new Map(districtFeatures.map(feature => [feature.id, feature]));
const tileById = new Map();
for (const row of tiles) {
  if (typeof row.tile !== 'string' || !/^\d+\/\d+$/.test(row.tile) || tileById.has(row.tile) ||
      layerNames.some(name => Object.hasOwn(row, name) && !Array.isArray(row[name]))) {
    throw new Error(`Invalid or duplicate Space tile: ${row.tile}`);
  }
  tileById.set(row.tile, row);
}
const routeById = new Map([
  ...transport.routes.map(row => [row.id, row]),
  ...feeders.map(row => [row.id, row]),
]);

const finite = value => typeof value === 'number' && Number.isFinite(value);
const safeInt = value => Number.isSafeInteger(value) && value >= 0;
const copy = value => structuredClone(value);

function requestEnvelope(context) {
  const eventId = context?.eventId;
  const clock = context?.clock;
  if (typeof eventId !== 'string' || !/^[A-Za-z0-9_.:/-]{1,128}$/.test(eventId)) {
    throw new TypeError('Space requires the caller-supplied eventId');
  }
  if (!clock || !safeInt(clock.worldMs) || !safeInt(clock.revision) ||
      typeof clock.paused !== 'boolean' ||
      !(clock.paused ? clock.rate === 0 : clock.rate === 50)) {
    throw new TypeError('Space requires a valid caller-supplied Clock snapshot');
  }
  return {...metadata, eventId, worldMs: clock.worldMs};
}

function pointOnSegment(x, y, a, b) {
  const cross = (x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0]);
  if (Math.abs(cross) > 1e-9) return false;
  return x >= Math.min(a[0], b[0]) - 1e-9 && x <= Math.max(a[0], b[0]) + 1e-9 &&
    y >= Math.min(a[1], b[1]) - 1e-9 && y <= Math.max(a[1], b[1]) + 1e-9;
}

function ringContains(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (pointOnSegment(x, y, a, b)) return true;
    if ((a[1] > y) !== (b[1] > y) &&
        x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

function polygonContains(x, y, rings) {
  if (!rings.length || !ringContains(x, y, rings[0])) return false;
  return !rings.slice(1).some(ring => ringContains(x, y, ring));
}

function geometryContains(x, y, geometry) {
  if (geometry.type === 'Polygon') return polygonContains(x, y, geometry.coordinates);
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.some(poly => polygonContains(x, y, poly));
  return false;
}

function coordinatePair(value, label) {
  // Array.every skips missing slots. Reject them before either conversion.
  if (!Array.isArray(value) || value.length !== 2 ||
      !Object.hasOwn(value, 0) || !Object.hasOwn(value, 1) ||
      !finite(value[0]) || !finite(value[1])) {
    throw new TypeError(`${label} must contain two finite coordinates (east, south)`);
  }
  return value;
}

export function toMap(km) {
  const [eastKm, southKm] = coordinatePair(km, 'km');
  const point = [Math.round(eastKm * metadata.unitsPerKm), Math.round(southKm * metadata.unitsPerKm)];
  if (!point.every(Number.isSafeInteger)) throw new RangeError('Map coordinates exceed safe integer range');
  return point;
}

export function toKm(mapUnits) {
  const [east, south] = coordinatePair(mapUnits, 'mapUnits');
  return [east / metadata.unitsPerKm, south / metadata.unitsPerKm];
}

export function getSettlementSpace(settlementId, context) {
  const envelope = requestEnvelope(context);
  const row = bySettlement.get(settlementId);
  const footprint = footprintById.get(settlementId);
  if (!row || !footprint) return null;
  if (footprint.properties.districtId !== row.districtId || footprint.geometry.type !== 'Polygon' ||
      footprint.geometry.coordinates.length !== 1) {
    throw new Error(`Settlement footprint is incompatible with Space v1: ${settlementId}`);
  }
  return {
    ...envelope,
    districtId: row.districtId,
    settlementId,
    eastKm: row.center[0],
    southKm: row.center[1],
    polygon: copy(footprint.geometry.coordinates[0]),
    areaKm2: row.areaKm2,
  };
}

export function getDistrictBoundary(districtId, context) {
  const envelope = requestEnvelope(context);
  const feature = districtById.get(districtId);
  if (!feature) return null;
  return {
    ...envelope,
    districtId,
    cityId: feature.properties.parentId,
    areaKm2: feature.properties.areaKm2,
    geometry: copy(feature.geometry),
  };
}

export function districtAt(eastKm, southKm, context) {
  const envelope = requestEnvelope(context);
  if (!finite(eastKm) || !finite(southKm)) throw new TypeError('Space point must be finite');
  const candidates = districtFeatures
    .filter(feature => geometryContains(eastKm, southKm, feature.geometry))
    .map(feature => feature.id)
    .sort();
  return {
    ...envelope,
    districtId: candidates.length === 1 ? candidates[0] : null,
    candidates,
    ambiguous: candidates.length > 1,
  };
}

export function getTile(eastKm, southKm, context) {
  const envelope = requestEnvelope(context);
  if (!finite(eastKm) || !finite(southKm) || eastKm < 0 || southKm < 0 ||
      eastKm > metadata.widthKm || southKm > metadata.heightKm) return null;
  const tile = `${Math.floor(eastKm / 16)}/${Math.floor(southKm / 16)}`;
  const row = tileById.get(tile);
  // The index omits empty layers, including water on most land tiles.
  // Keep any additional fields and return fresh arrays for every read.
  const layers = row ? copy(row) : {tile};
  for (const name of layerNames) layers[name] ??= [];
  return {...envelope, tile, layers};
}

export function getRoute(routeId, context) {
  const envelope = requestEnvelope(context);
  const route = routeById.get(routeId);
  return route ? {...envelope, route: copy(route)} : null;
}

export function getNationalBoundary(context) {
  return {...requestEnvelope(context), boundary: copy(national.geometry)};
}
