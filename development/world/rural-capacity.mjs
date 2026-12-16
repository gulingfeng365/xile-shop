// Offline CITY adapter for candidate GEO outlines and candidate MACRO demand.
// This module does not place buildings, write saves, or activate geography.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL(`../../design/world/${name}`, import.meta.url), 'utf8'));
const scale = read('city-scale-rules.json');
const settlements = read('settlements.json');
const footprints = read('settlement-footprints.geojson');
const links = read('rural-links.json');
const regions = read('regions.json');
const populationStructure = read('population-structure.json');

const RURAL_KINDS = new Set(['village', 'hamlet', 'dispersed']);
const MAX_INT64 = 9223372036854775807n;
const KIND_LABEL = Object.freeze({
  village: 'village',
  hamlet: 'farmstead-or-other-settlement',
  dispersed: 'dispersed-home-group',
});

assert.equal(scale.status, 'candidate');
assert.equal(scale.version, footprints.version);
assert.equal(footprints.status, 'candidate');
assert.equal(footprints.localFrame, 'XL-KM-SE-1');

const ruralSettlements = settlements.filter(row => RURAL_KINDS.has(row.kind));
const districtIds = new Set(regions.filter(row => row.tier === 'district').map(row => row.id));
const ruralByDistrict = new Map();
for (const row of ruralSettlements) {
  const list = ruralByDistrict.get(row.districtId) ?? [];
  list.push(row);
  ruralByDistrict.set(row.districtId, list);
}
for (const list of ruralByDistrict.values()) list.sort((a, b) => a.id.localeCompare(b.id));

const settlementById = new Map(settlements.map(row => [row.id, row]));
const outlineById = new Map(footprints.features.map(feature => [feature.properties.id, feature]));
const routesBySettlement = new Map();
for (const route of links) {
  for (const endpoint of [route.origin, route.destination]) {
    const settlement = settlementById.get(endpoint);
    if (!settlement || !RURAL_KINDS.has(settlement.kind)) continue;
    const rows = routesBySettlement.get(endpoint) ?? [];
    rows.push(route);
    routesBySettlement.set(endpoint, rows);
  }
}
for (const rows of routesBySettlement.values()) rows.sort((a, b) => a.id.localeCompare(b.id));

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function nonNegativeInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(`${label} must be a non-negative safe integer`);
  return value;
}

function validWorldMs(value) {
  if (Number.isSafeInteger(value)) return value >= 0;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return false;
  try { return BigInt(value) <= MAX_INT64; } catch { return false; }
}

function validateDemandRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new TypeError('each Demand row must be an object');
  for (const key of ['version', 'sourceRevision', 'eventId', 'districtId', 'period']) {
    if (!isText(row[key])) throw new TypeError(`Demand.${key} must be non-empty text`);
  }
  if (!validWorldMs(row.worldMs)) throw new TypeError('Demand.worldMs must be a non-negative integer or decimal int64 string');
  for (const key of ['residents', 'urban', 'rural', 'core', 'jobs', 'units', 'ruralHouseholds']) {
    nonNegativeInteger(row[key], `Demand.${key}`);
  }
  if (row.urban + row.rural !== row.residents) throw new RangeError('Demand residents must equal urban + rural');
  if (row.core > row.urban) throw new RangeError('Demand core cannot exceed urban residents');
  if (row.ruralHouseholds > row.rural) throw new RangeError('ruralHouseholds cannot exceed rural residents');
  if (!districtIds.has(row.districtId)) throw new RangeError(`unknown Demand district ${row.districtId}`);
  const ruralSource = ruralByDistrict.get(row.districtId) ?? [];
  if (!ruralSource.length && (row.rural > 0 || row.ruralHouseholds > 0)) {
    throw new RangeError(`no rural GEO settlements for ${row.districtId}`);
  }
  if (row.rural > 0 && row.ruralHouseholds > 0 && !ruralSource.some(q => q.population > 0)) {
    throw new RangeError(`cannot allocate rural households in ${row.districtId}: no positive GEO population weights`);
  }
}

// Deterministic largest-remainder allocation. Stable GEO IDs break ties.
function allocate(total, rows, weightOf) {
  if (total === 0) return rows.map(row => [row.id, 0]);
  const weights = rows.map(row => ({id: row.id, weight: weightOf(row)}));
  const weightTotal = weights.reduce((sum, row) => sum + row.weight, 0);
  if (!(weightTotal > 0)) throw new RangeError('cannot allocate demand over zero source population');
  const shares = weights.map(({id, weight}) => {
    const exact = total * weight / weightTotal;
    const floor = Math.floor(exact);
    return {id, count: floor, remainder: exact - floor};
  });
  let remaining = total - shares.reduce((sum, row) => sum + row.count, 0);
  shares.sort((a, b) => b.remainder - a.remainder || a.id.localeCompare(b.id));
  for (let i = 0; i < remaining; i++) shares[i].count++;
  return shares.sort((a, b) => a.id.localeCompare(b.id)).map(({id, count}) => [id, count]);
}

function buildingDemand(settlement, requiredHousingUnits) {
  if (!requiredHousingUnits) return {requiredHousingUnits: 0, plannedHousingUnits: 0, plannedBuildings: [], totalBuildings: 0};
  const homes = settlement.homes;
  const floors = settlement.floors;
  const perFloor = settlement.perFloor;
  if (![homes, floors, perFloor].every(Array.isArray) || homes.length !== floors.length || homes.length !== perFloor.length) {
    throw new TypeError(`incomplete GEO housing mix for ${settlement.id}`);
  }
  const types = ['detached', 'lowRise', 'highRise'];
  const sourceUnits = homes.map((count, index) => count * floors[index] * perFloor[index]);
  const unitClasses = homes.map((count, index) => ({id: `${index}`, count, units: sourceUnits[index]}));
  const targetUnits = allocate(requiredHousingUnits, unitClasses, row => row.units);
  const targetByIndex = new Map(targetUnits.map(([id, count]) => [Number(id), count]));
  const plannedBuildings = homes.map((sourceCount, index) => {
    const unitsPerBuilding = floors[index] * perFloor[index];
    const assignedUnits = targetByIndex.get(index) ?? 0;
    const buildingCount = assignedUnits ? Math.ceil(assignedUnits / unitsPerBuilding) : 0;
    return {
      type: types[index] ?? `type${index + 1}`,
      storeys: floors[index],
      dwellingsPerStorey: perFloor[index],
      sourceBuildingCount: sourceCount,
      buildingDemand: buildingCount,
      dwellingCapacity: buildingCount * unitsPerBuilding,
    };
  });
  return {
    requiredHousingUnits,
    plannedHousingUnits: plannedBuildings.reduce((sum, row) => sum + row.dwellingCapacity, 0),
    plannedBuildings,
    totalBuildings: plannedBuildings.reduce((sum, row) => sum + row.buildingDemand, 0),
  };
}

export const ruralCapacityMetadata = Object.freeze({
  version: scale.version,
  status: 'candidate',
  frame: scale.frame,
  areaKm2: scale.areaKm2,
  population: scale.population,
  unitsPerKm: scale.unitsPerKm,
  clockRate: scale.clockRate,
  coordinateUnit: 'km',
  sourceDemandField: 'Demand.ruralHouseholds',
});

/**
 * Summarize the offline GEO sources and their rural access coverage.
 * All returned positions and paths stay in XL-KM-SE-1 kilometres.
 */
export function auditRuralSources() {
  const geoPopulation = ruralSettlements.reduce((sum, row) => sum + row.population, 0);
  const outlineCount = ruralSettlements.filter(row => outlineById.has(row.id)).length;
  const roadAccess = ruralSettlements.filter(row => (routesBySettlement.get(row.id) ?? []).some(route => route.mode === '乡村道路')).length;
  const linked = ruralSettlements.filter(row => (routesBySettlement.get(row.id) ?? []).length > 0).length;
  const districtRows = regions.filter(row => row.tier === 'district');
  const nationalStructure = populationStructure.find(row => row.id === 'YD');
  const expectedRural = nationalStructure?.rural;
  return {
    metadata: ruralCapacityMetadata,
    national: {
      administrativeAreaKm2: scale.areaKm2,
      population: scale.population,
      populationStructureTotal: nationalStructure?.population,
      districtCount: districtRows.length,
    },
    rural: {
      settlementCount: ruralSettlements.length,
      villageCount: ruralSettlements.filter(row => row.kind === 'village').length,
      farmsteadOrOtherCount: ruralSettlements.filter(row => row.kind === 'hamlet').length,
      dispersedGroupCount: ruralSettlements.filter(row => row.kind === 'dispersed').length,
      sourceResidents: geoPopulation,
      populationStructureResidents: expectedRural,
      outlineCount,
      linkedCount: linked,
      ruralRoadAccessCount: roadAccess,
      nonRoadOnlyCount: linked - roadAccess,
      housingUnitsReference: ruralSettlements.reduce((sum, row) => sum + row.housingUnits, 0),
      capacityReferencePeople: ruralSettlements.reduce((sum, row) => sum + row.capacity, 0),
    },
  };
}

/**
 * Return three real GEO examples from a sparse administrative city, each
 * joined to its source outline and an existing rural-links.json route.
 */
export function representativeRuralSamples(cityId = 'YD-QL-04') {
  const city = read(`cities/${cityId}.json`);
  assert.equal(city.status, 'candidate');
  assert.equal(city.version, scale.version);
  assert.equal(city.frame, scale.frame);
  const wanted = ['village', 'hamlet', 'dispersed'];
  return wanted.map(kind => {
    const settlement = ruralSettlements.find(row => row.cityId === cityId && row.kind === kind);
    if (!settlement) throw new RangeError(`no ${kind} sample in ${cityId}`);
    const outline = outlineById.get(settlement.id);
    const accessRoutes = routesBySettlement.get(settlement.id) ?? [];
    if (!outline || !accessRoutes.length) throw new RangeError(`missing outline or rural link for ${settlement.id}`);
    return {
      settlementId: settlement.id,
      name: settlement.name,
      kind,
      kindLabel: KIND_LABEL[kind],
      districtId: settlement.districtId,
      centerKm: settlement.center,
      sourcePopulation: settlement.population,
      outline: {areaKm2: outline.properties.areaKm2, geometry: outline.geometry},
      accessRoutes: accessRoutes.map(route => ({
        routeId: route.id,
        origin: route.origin,
        destination: route.destination,
        mode: route.mode,
        pathKm: route.path,
        lengthKm: route.km,
      })),
      geoHousingReference: {
        requiredUnits: settlement.requiredUnits,
        housingUnits: settlement.housingUnits,
        capacityPeople: settlement.capacity,
        buildings: settlement.residentialBuildings,
      },
    };
  });
}

/**
 * Turn candidate MACRO Demand rows into per-settlement residential capacity
 * proposals. Each row uses the Demand contract and its optional
 * ruralHouseholds extension. Demand is allocated by source resident shares;
 * building counts are proposals only and never Place instances.
 */
export function planRuralCapacity(demandRows) {
  if (!Array.isArray(demandRows) || demandRows.length === 0) throw new TypeError('demandRows must be a non-empty array');
  const seen = new Set();
  for (const row of demandRows) {
    validateDemandRow(row);
    const key = `${row.period}\0${row.districtId}`;
    if (seen.has(key)) throw new RangeError(`duplicate rural Demand for ${row.districtId} in ${row.period}`);
    seen.add(key);
  }
  const output = [];
  for (const demand of demandRows) {
    const sourceRows = ruralByDistrict.get(demand.districtId) ?? [];
    const householdAllocation = new Map(allocate(demand.ruralHouseholds, sourceRows, row => row.population));
    const residentAllocation = new Map(allocate(demand.rural, sourceRows, row => row.population));
    for (const settlement of sourceRows) {
      const households = householdAllocation.get(settlement.id) ?? 0;
      const residents = residentAllocation.get(settlement.id) ?? 0;
      const requiredHousingUnits = households ? Math.ceil(households / settlement.occupancy) : 0;
      const mix = buildingDemand(settlement, requiredHousingUnits);
      const householdSlots = Math.floor(mix.plannedHousingUnits * settlement.occupancy);
      const residentCapacity = Math.floor(householdSlots * settlement.household);
      const outline = outlineById.get(settlement.id);
      const accessRoutes = routesBySettlement.get(settlement.id) ?? [];
      if (!outline) throw new RangeError(`missing candidate outline for ${settlement.id}`);
      if (!accessRoutes.length) throw new RangeError(`missing candidate rural link for ${settlement.id}`);
      output.push({
        version: demand.version,
        status: 'candidate',
        sourceRevision: demand.sourceRevision,
        sourceEventId: demand.eventId,
        worldMs: demand.worldMs,
        period: demand.period,
        districtId: settlement.districtId,
        settlementId: settlement.id,
        kind: settlement.kind,
        kindLabel: KIND_LABEL[settlement.kind],
        centerKm: settlement.center,
        outline: {areaKm2: outline.properties.areaKm2, geometry: outline.geometry},
        sourceDemand: {
          sourceField: 'Demand.ruralHouseholds',
          residents,
          households,
        },
        geoReference: {
          residents: settlement.population,
          householdSize: settlement.household,
          occupancy: settlement.occupancy,
          housingUnits: settlement.housingUnits,
          capacityPeople: settlement.capacity,
        },
        residentialCapacity: {
          requiredHousingUnits: mix.requiredHousingUnits,
          plannedHousingUnits: mix.plannedHousingUnits,
          householdSlots,
          residentCapacity,
          householdSlotSurplus: householdSlots - households,
          residentCapacityGap: residentCapacity - residents,
          buildingDemand: mix.plannedBuildings,
          totalBuildingsDemand: mix.totalBuildings,
        },
        // No buildingId or doorXY is fabricated. Place entities must come
        // from a later approved CITY placement flow.
        instantiatedBuildings: [],
        accessRoutes: accessRoutes.map(route => ({
          routeId: route.id,
          origin: route.origin,
          destination: route.destination,
          mode: route.mode,
          pathKm: route.path,
          lengthKm: route.km,
        })),
      });
    }
  }
  return {
    version: ruralCapacityMetadata.version,
    status: 'candidate',
    frame: ruralCapacityMetadata.frame,
    unitsPerKm: ruralCapacityMetadata.unitsPerKm,
    clockRate: ruralCapacityMetadata.clockRate,
    sourceDemandField: ruralCapacityMetadata.sourceDemandField,
    demandTotals: {
      residents: demandRows.reduce((sum, row) => sum + row.rural, 0),
      households: demandRows.reduce((sum, row) => sum + row.ruralHouseholds, 0),
    },
    settlements: output,
  };
}

if (import.meta.main) {
  const audit = auditRuralSources();
  assert.equal(audit.national.administrativeAreaKm2, 350000);
  assert.equal(audit.national.population, 25000000);
  assert.equal(audit.national.populationStructureTotal, 25000000);
  assert.equal(audit.rural.sourceResidents, 5710871);
  assert.equal(audit.rural.sourceResidents, audit.rural.populationStructureResidents);
  assert.equal(audit.rural.settlementCount, 16575);
  assert.equal(audit.rural.outlineCount, 16575);
  assert.equal(audit.rural.linkedCount, 16575);
  assert.equal(ruralCapacityMetadata.unitsPerKm, 24000);
  assert.equal(ruralCapacityMetadata.clockRate, 50);
  console.log(JSON.stringify({audit, samples: representativeRuralSamples()}, null, 2));
}
