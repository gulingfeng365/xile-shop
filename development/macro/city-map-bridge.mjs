/**
 * Bridge the district-level macro state to the spatial city renderer.
 *
 * The national simulator owns aggregate stocks. The renderer owns parcels,
 * buildings and routes. This module only joins those two read models through
 * the approved territory IDs. It never creates electoral assignments, votes,
 * stations or resident identities.
 */

import { validateCityState } from './city.mjs';
import { createTerritoryIndex, TERRITORY_TIERS, OFFICIAL_TERRITORY_COUNTS } from './territory-aggregation.mjs';

export const CITY_MAP_BRIDGE_SCHEMA = 'xile-city-map-bridge/1';
export { TERRITORY_TIERS };
export const APPROVED_TERRITORY_COUNTS = Object.freeze({ ...OFFICIAL_TERRITORY_COUNTS, total: 372 });

const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const finite = value => typeof value === 'number' && Number.isFinite(value);
const integer = value => Number.isSafeInteger(value);
const nonNegative = value => finite(value) && value >= 0;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const round = value => Math.round(finite(value) ? value : 0);
const clone = value => structuredClone(value);
const sum = values => values.reduce((total, value) => total + (finite(value) ? value : 0), 0);

function fail(message) { throw new TypeError(message); }

function validId(value, name) {
  if (typeof value !== 'string' || !ID.test(value) || value.normalize('NFC') !== value) fail(`${name} is invalid`);
  return value;
}

function normaliseRows(rows, expectedCounts = APPROVED_TERRITORY_COUNTS) {
  if (!Array.isArray(rows) || rows.length === 0) fail('territory rows are required');
  const expected = expectedCounts && Object.fromEntries(TERRITORY_TIERS.map(tier => [tier, expectedCounts[tier]]).filter(([, value]) => value != null));
  const index = createTerritoryIndex(rows, { expectedCounts: expected });
  const counts = { ...index.counts, total: index.rows.length };
  if (expectedCounts?.total != null && counts.total !== expectedCounts.total) fail('territory total count mismatch');
  return { rows: index.rows, byId: index.byId, counts };
}

export function validateTerritoryRows(rows, options = {}) {
  const expectedCounts = options.allowPartial ? {} : (options.expectedCounts ?? APPROVED_TERRITORY_COUNTS);
  return normaliseRows(rows, expectedCounts).counts;
}

function ancestorMap(territory) {
  const byId = territory.byId;
  const stateByDistrict = new Map();
  const cityByDistrict = new Map();
  for (const district of territory.rows.filter(row => row.tier === 'district')) {
    const city = byId.get(district.parentId);
    const state = city && byId.get(city.parentId);
    if (!city || !state) fail(`district lineage is incomplete for ${district.id}`);
    stateByDistrict.set(district.id, state.id);
    cityByDistrict.set(district.id, city.id);
  }
  return { stateByDistrict, cityByDistrict };
}

function districtMetrics(region) {
  const population = Math.max(0, round(region.population));
  const households = Math.max(0, round(region.households));
  const jobs = Math.max(0, round(region.jobs));
  const employed = Math.max(0, round(region.employed));
  const unemployed = Math.max(0, round(region.unemployed));
  const housingUnits = Math.max(0, round(region.housingUnits));
  const occupiedHousingUnits = Math.max(0, round(region.occupiedHousingUnits));
  const school = region.facilities?.schools ?? {};
  const hospital = region.facilities?.hospitals ?? {};
  const care = region.facilities?.care ?? {};
  const utilities = region.utilities ?? {};
  const infrastructure = region.infrastructure ?? {};
  return {
    population,
    households,
    jobs,
    employed,
    unemployed,
    employmentRate: employed / Math.max(1, employed + unemployed),
    housingUnits,
    occupiedHousingUnits,
    housingAvailability: Math.max(0, housingUnits - occupiedHousingUnits),
    housingPressure: households / Math.max(1, housingUnits),
    medianRent: Math.max(0, finite(region.medianRent) ? region.medianRent : 0),
    wageIndex: Math.max(0, finite(region.wageIndex) ? region.wageIndex : 0),
    costOfLivingIndex: Math.max(0, finite(region.costOfLivingIndex) ? region.costOfLivingIndex : 0),
    schoolCapacity: Math.max(0, round(school.capacity)),
    schoolEnrolled: Math.max(0, round(school.enrolled)),
    schoolQuality: clamp(finite(school.quality) ? school.quality : 0, 0, 1),
    hospitalBeds: Math.max(0, round(hospital.beds)),
    hospitalOccupiedBeds: Math.max(0, round(hospital.occupiedBeds)),
    hospitalQuality: clamp(finite(hospital.quality) ? hospital.quality : 0, 0, 1),
    careCapacity: Math.max(0, round(care.capacity)),
    careUsers: Math.max(0, round(care.users)),
    waterCapacity: Math.max(0, finite(utilities.waterCapacity) ? utilities.waterCapacity : 0),
    waterDemand: Math.max(0, finite(utilities.waterDemand) ? utilities.waterDemand : 0),
    energyCapacity: Math.max(0, finite(utilities.energyCapacity) ? utilities.energyCapacity : 0),
    energyDemand: Math.max(0, finite(utilities.energyDemand) ? utilities.energyDemand : 0),
    utilityReliability: clamp(finite(utilities.reliability) ? utilities.reliability : 0, 0, 1),
    roadKm: Math.max(0, finite(infrastructure.roadKm) ? infrastructure.roadKm : 0),
    railKm: Math.max(0, finite(infrastructure.railKm) ? infrastructure.railKm : 0),
    transitCapacity: Math.max(0, finite(infrastructure.transitCapacity) ? infrastructure.transitCapacity : 0),
    transitDemand: Math.max(0, finite(infrastructure.transitDemand) ? infrastructure.transitDemand : 0),
    infrastructureCondition: clamp(finite(infrastructure.condition) ? infrastructure.condition : 0, 0, 1),
    maintenanceBacklog: Math.max(0, finite(infrastructure.maintenanceBacklog) ? infrastructure.maintenanceBacklog : 0)
  };
}

function aggregateMetrics(rows) {
  const totalPopulation = sum(rows.map(row => row.population));
  const weighted = key => totalPopulation ? sum(rows.map(row => row[key] * row.population)) / totalPopulation : 0;
  const total = keys => Object.fromEntries(keys.map(key => [key, sum(rows.map(row => row[key]))]));
  const result = total(['population', 'households', 'jobs', 'employed', 'unemployed', 'housingUnits', 'occupiedHousingUnits', 'housingAvailability', 'schoolCapacity', 'schoolEnrolled', 'hospitalBeds', 'hospitalOccupiedBeds', 'careCapacity', 'careUsers', 'waterCapacity', 'waterDemand', 'energyCapacity', 'energyDemand', 'roadKm', 'railKm', 'transitCapacity', 'transitDemand', 'maintenanceBacklog']);
  return {
    ...result,
    employmentRate: result.employed / Math.max(1, result.employed + result.unemployed),
    housingPressure: result.households / Math.max(1, result.housingUnits),
    medianRent: weighted('medianRent'),
    wageIndex: weighted('wageIndex'),
    costOfLivingIndex: weighted('costOfLivingIndex'),
    schoolQuality: weighted('schoolQuality'),
    hospitalQuality: weighted('hospitalQuality'),
    utilityReliability: weighted('utilityReliability'),
    infrastructureCondition: weighted('infrastructureCondition')
  };
}

function spatialRows(items, districtIds, metricsByDistrict, type, idKeys) {
  if (items == null) return [];
  if (!Array.isArray(items)) fail(`${type} must be an array`);
  const ids = new Set();
  return items.map((item, index) => {
    if (!item || typeof item !== 'object') fail(`${type} ${index} is invalid`);
    const districtId = item.districtId;
    if (typeof districtId !== 'string' || !districtIds.has(districtId)) fail(`${type} ${index} has an unknown district`);
    const idKey = idKeys.find(key => item[key] != null);
    const id = validId(String(item[idKey] ?? `${type}-${index + 1}`), `${type} ${index} id`);
    if (ids.has(id)) fail(`duplicate ${type} id`);
    ids.add(id);
    return Object.freeze({ ...clone(item), id, districtId, macro: clone(metricsByDistrict.get(districtId)) });
  });
}

function flowRows(items, districtIds) {
  if (items == null) return [];
  if (!Array.isArray(items)) fail('flows must be an array');
  return items.map((item, index) => {
    if (!item || typeof item !== 'object') fail(`flow ${index} is invalid`);
    const fromDistrictId = item.fromDistrictId == null ? null : item.fromDistrictId;
    const toDistrictId = item.toDistrictId == null ? null : item.toDistrictId;
    if (fromDistrictId && !districtIds.has(fromDistrictId)) fail(`flow ${index} source is unknown`);
    if (toDistrictId && !districtIds.has(toDistrictId)) fail(`flow ${index} destination is unknown`);
    if (!fromDistrictId && !toDistrictId) fail(`flow ${index} has no endpoint`);
    if (item.volume != null && (!finite(item.volume) || item.volume < 0)) fail(`flow ${index} volume is invalid`);
    return Object.freeze({ ...clone(item), fromDistrictId, toDistrictId, volume: Math.max(0, finite(item.volume) ? item.volume : 0) });
  });
}

/**
 * Produce the read-only spatial payload consumed by map renderers.
 * `territoryRows` must be the owner-approved 372-row registry. `cityState`
 * must have exactly one region for every approved district.
 */
export function createCityMapSnapshot({ cityState, territoryRows, parcels = [], buildings = [], routes = [], expectedCounts = APPROVED_TERRITORY_COUNTS } = {}) {
  validateCityState(cityState);
  const territory = normaliseRows(territoryRows, expectedCounts);
  const districts = territory.rows.filter(row => row.tier === 'district');
  const districtIds = new Set(districts.map(row => row.id));
  const regions = new Map(cityState.regions.map(region => [region.id, region]));
  if (regions.size !== districts.length || districts.some(row => !regions.has(row.id))) fail('city state must contain every approved district');
  if ([...regions.keys()].some(id => !districtIds.has(id))) fail('city state contains a non-district region');
  const { stateByDistrict, cityByDistrict } = ancestorMap(territory);
  const metricsByDistrict = new Map(districts.map(row => [row.id, districtMetrics(regions.get(row.id))]));
  const districtPayload = districts.map(row => Object.freeze({
    id: row.id,
    name: row.name,
    parentId: row.parentId,
    cityId: cityByDistrict.get(row.id),
    stateId: stateByDistrict.get(row.id),
    metrics: clone(metricsByDistrict.get(row.id))
  }));
  const aggregate = tier => {
    const ids = new Set(territory.rows.filter(row => row.tier === tier).map(row => row.id));
    const rows = districtPayload.filter(row => ids.has(row.id) || (tier === 'city' && ids.has(row.cityId)) || (tier === 'state' && ids.has(row.stateId)));
    return rows;
  };
  const cityPayload = territory.rows.filter(row => row.tier === 'city').map(row => Object.freeze({
    id: row.id,
    name: row.name,
    parentId: row.parentId,
    metrics: aggregateMetrics(districtPayload.filter(district => district.cityId === row.id).map(district => district.metrics))
  }));
  const statePayload = territory.rows.filter(row => row.tier === 'state').map(row => Object.freeze({
    id: row.id,
    name: row.name,
    parentId: row.parentId,
    metrics: aggregateMetrics(districtPayload.filter(district => district.stateId === row.id).map(district => district.metrics))
  }));
  const federalRow = territory.rows.find(row => row.tier === 'federal');
  const federalPayload = Object.freeze({ id: federalRow.id, name: federalRow.name, parentId: null, metrics: aggregateMetrics(districtPayload.map(row => row.metrics)) });
  const spatial = {
    parcels: spatialRows(parcels, districtIds, metricsByDistrict, 'parcel', ['id', 'parcelId']),
    buildings: spatialRows(buildings, districtIds, metricsByDistrict, 'building', ['id', 'buildingId']),
    routes: flowRows(routes, districtIds)
  };
  return Object.freeze({
    schema: CITY_MAP_BRIDGE_SCHEMA,
    worldMs: cityState.lastWorldMs,
    periodKey: cityState.lastPeriodKey,
    territory: { counts: clone(territory.counts), rootId: federalRow.id, rows: clone(territory.rows) },
    federal: federalPayload,
    states: Object.freeze(statePayload),
    cities: Object.freeze(cityPayload),
    districts: Object.freeze(districtPayload),
    spatial
  });
}

/** Convenience boundary for the national orchestrator. */
export function createNationalCityMapSnapshot({ nationalState, ...options } = {}) {
  if (!nationalState || typeof nationalState !== 'object' || !nationalState.city) fail('national state city is required');
  return createCityMapSnapshot({ ...options, cityState: nationalState.city });
}

export function districtMapPayload(snapshot, districtId) {
  if (!snapshot || snapshot.schema !== CITY_MAP_BRIDGE_SCHEMA) fail('invalid city map snapshot');
  const district = snapshot.districts.find(row => row.id === districtId);
  if (!district) return null;
  return Object.freeze({
    schema: 'xile-city-map-district/1',
    worldMs: snapshot.worldMs,
    periodKey: snapshot.periodKey,
    district: clone(district),
    parcels: snapshot.spatial.parcels.filter(row => row.districtId === districtId),
    buildings: snapshot.spatial.buildings.filter(row => row.districtId === districtId),
    routes: snapshot.spatial.routes.filter(row => row.fromDistrictId === districtId || row.toDistrictId === districtId)
  });
}

export function validateCityMapSnapshot(snapshot) {
  if (!snapshot || snapshot.schema !== CITY_MAP_BRIDGE_SCHEMA || !integer(snapshot.worldMs) || snapshot.worldMs < 0) fail('invalid city map snapshot');
  const counts = snapshot.territory?.counts;
  if (!counts || !integer(counts.federal) || !integer(counts.state) || !integer(counts.city) || !integer(counts.district) || !integer(counts.total)) fail('invalid city map territory');
  if (!Array.isArray(snapshot.districts) || snapshot.districts.length !== counts.district) fail('invalid district payload');
  if (!Array.isArray(snapshot.cities) || snapshot.cities.length !== counts.city) fail('invalid city payload');
  if (!Array.isArray(snapshot.states) || snapshot.states.length !== counts.state) fail('invalid state payload');
  if (!snapshot.federal?.metrics) fail('invalid federal payload');
  const districts = snapshot.districts;
  const sumPopulation = sum(districts.map(row => row.metrics.population));
  if (sumPopulation !== snapshot.federal.metrics.population) fail('federal population does not reconcile');
  for (const city of snapshot.cities) {
    const expected = sum(districts.filter(row => row.cityId === city.id).map(row => row.metrics.population));
    if (expected !== city.metrics.population) fail(`city population does not reconcile for ${city.id}`);
  }
  for (const state of snapshot.states) {
    const expected = sum(districts.filter(row => row.stateId === state.id).map(row => row.metrics.population));
    if (expected !== state.metrics.population) fail(`state population does not reconcile for ${state.id}`);
  }
  return true;
}

