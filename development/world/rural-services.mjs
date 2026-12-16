// Candidate rural service access planner. It links MACRO rural resident
// Demand to GEO settlement and road candidates; it never creates live Places.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL(`../../design/world/${name}`, import.meta.url), 'utf8'));
const scale = read('city-scale-rules.json');
const settlements = read('settlements.json');
const links = read('rural-links.json');
const regions = read('regions.json');

const RURAL_KINDS = new Set(['village', 'hamlet', 'dispersed']);
const SERVICE_KINDS = Object.freeze(['school', 'clinic', 'busStop']);
const MAX_INT64 = 9223372036854775807n;
const settlementById = new Map(settlements.map(row => [row.id, row]));
const districtIds = new Set(regions.filter(row => row.tier === 'district').map(row => row.id));
const ruralByDistrict = new Map();
for (const row of settlements) {
  if (!RURAL_KINDS.has(row.kind)) continue;
  const list = ruralByDistrict.get(row.districtId) ?? [];
  list.push(row);
  ruralByDistrict.set(row.districtId, list);
}
for (const rows of ruralByDistrict.values()) rows.sort((a, b) => a.id.localeCompare(b.id));

assert.equal(scale.status, 'candidate');
assert.equal(links.every(row => row.status === undefined || row.status === 'candidate'), true);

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

function validateDemand(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new TypeError('each Demand row must be an object');
  for (const key of ['version', 'sourceRevision', 'eventId', 'districtId', 'period']) {
    if (!isText(row[key])) throw new TypeError(`Demand.${key} must be non-empty text`);
  }
  if (!validWorldMs(row.worldMs)) throw new TypeError('Demand.worldMs must be a non-negative integer or decimal int64 string');
  for (const key of ['residents', 'urban', 'rural', 'core', 'jobs', 'units']) {
    nonNegativeInteger(row[key], `Demand.${key}`);
  }
  if (row.urban + row.rural !== row.residents) throw new RangeError('Demand residents must equal urban + rural');
  if (row.core > row.urban) throw new RangeError('Demand core cannot exceed urban residents');
  if (!districtIds.has(row.districtId)) throw new RangeError(`unknown Demand district ${row.districtId}`);
  const sourceRows = ruralByDistrict.get(row.districtId) ?? [];
  if (!sourceRows.length && row.rural > 0) throw new RangeError(`no rural GEO settlements for ${row.districtId}`);
  if (row.rural > 0 && !sourceRows.some(settlement => settlement.population > 0)) {
    throw new RangeError(`cannot allocate rural residents in ${row.districtId}: no positive GEO population weights`);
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
    const count = Math.floor(exact);
    return {id, count, remainder: exact - count};
  });
  const remaining = total - shares.reduce((sum, row) => sum + row.count, 0);
  shares.sort((a, b) => b.remainder - a.remainder || a.id.localeCompare(b.id));
  for (let i = 0; i < remaining; i++) shares[i].count++;
  return shares.sort((a, b) => a.id.localeCompare(b.id)).map(({id, count}) => [id, count]);
}

class MinHeap {
  rows = [];

  static before(a, b) {
    return a.distance < b.distance || a.distance === b.distance &&
      (a.providerId < b.providerId || a.providerId === b.providerId && a.settlementId < b.settlementId);
  }

  push(row) {
    let index = this.rows.push(row) - 1;
    while (index) {
      const parent = (index - 1) >> 1;
      if (!MinHeap.before(row, this.rows[parent])) break;
      this.rows[index] = this.rows[parent];
      index = parent;
    }
    this.rows[index] = row;
  }

  pop() {
    if (!this.rows.length) return null;
    const root = this.rows[0];
    const last = this.rows.pop();
    if (this.rows.length) {
      let index = 0;
      while (true) {
        let child = index * 2 + 1;
        if (child >= this.rows.length) break;
        if (child + 1 < this.rows.length && MinHeap.before(this.rows[child + 1], this.rows[child])) child++;
        if (!MinHeap.before(this.rows[child], last)) break;
        this.rows[index] = this.rows[child];
        index = child;
      }
      this.rows[index] = last;
    }
    return root;
  }
}

const roadGraph = new Map();
let ruralRoadCount = 0;
for (const route of links) {
  if (route.mode !== '乡村道路') continue;
  const from = settlementById.get(route.origin), to = settlementById.get(route.destination);
  if (!from || !to || !Number.isFinite(route.km) || route.km <= 0) {
    throw new TypeError(`invalid rural road candidate ${route.id}`);
  }
  const forward = roadGraph.get(route.origin) ?? [];
  const reverse = roadGraph.get(route.destination) ?? [];
  forward.push({settlementId: route.destination, routeId: route.id, km: route.km});
  reverse.push({settlementId: route.origin, routeId: route.id, km: route.km});
  roadGraph.set(route.origin, forward);
  roadGraph.set(route.destination, reverse);
  ruralRoadCount++;
}
for (const edges of roadGraph.values()) edges.sort((a, b) => a.settlementId.localeCompare(b.settlementId) || a.routeId.localeCompare(b.routeId));

function nearestCandidateService(serviceKind) {
  const providers = settlements.filter(row => Number.isSafeInteger(row.facilities?.[serviceKind]) && row.facilities[serviceKind] > 0);
  const distanceBySettlement = new Map();
  const providerBySettlement = new Map();
  const heap = new MinHeap();
  for (const provider of providers) {
    distanceBySettlement.set(provider.id, 0);
    providerBySettlement.set(provider.id, provider.id);
    heap.push({settlementId: provider.id, providerId: provider.id, distance: 0});
  }
  while (heap.rows.length) {
    const current = heap.pop();
    if (current.distance !== distanceBySettlement.get(current.settlementId) ||
        current.providerId !== providerBySettlement.get(current.settlementId)) continue;
    for (const edge of roadGraph.get(current.settlementId) ?? []) {
      const candidateDistance = current.distance + edge.km;
      const existingDistance = distanceBySettlement.get(edge.settlementId) ?? Infinity;
      const existingProvider = providerBySettlement.get(edge.settlementId) ?? '\uffff';
      if (candidateDistance < existingDistance - 1e-9 ||
          Math.abs(candidateDistance - existingDistance) <= 1e-9 && current.providerId < existingProvider) {
        distanceBySettlement.set(edge.settlementId, candidateDistance);
        providerBySettlement.set(edge.settlementId, current.providerId);
        heap.push({settlementId: edge.settlementId, providerId: current.providerId, distance: candidateDistance});
      }
    }
  }
  return {providers, distanceBySettlement, providerBySettlement};
}

const services = Object.fromEntries(SERVICE_KINDS.map(kind => [kind, nearestCandidateService(kind)]));

export const ruralServiceMetadata = Object.freeze({
  version: scale.version,
  status: 'candidate',
  frame: scale.frame,
  areaKm2: scale.areaKm2,
  population: scale.population,
  unitsPerKm: scale.unitsPerKm,
  clockRate: scale.clockRate,
  distanceUnit: 'km',
  sourceDemandField: 'Demand.rural',
  roadSource: 'design/world/rural-links.json · mode=乡村道路',
  roadDirection: 'undirected geometry distance',
  serviceSearchScope: 'all connected candidate settlements; district boundaries not enforced',
  serviceSource: 'design/world/settlements.json · candidate facilities counts',
  capacityKnown: false,
  placeInstancesCreated: false,
});

function summarizeService(service, settlementPlans) {
  const reachable = settlementPlans.filter(row => row.services[service] !== null);
  const unreachable = settlementPlans.filter(row => row.services[service] === null);
  const distances = reachable.map(row => row.services[service].roadDistanceKm).sort((a, b) => a - b);
  const weightedResidentsReachable = reachable.reduce((sum, row) => sum + row.demandResidents, 0);
  const weightedResidentsUnreachable = unreachable.reduce((sum, row) => sum + row.demandResidents, 0);
  const farthest = [...reachable].sort((a, b) =>
    b.services[service].roadDistanceKm - a.services[service].roadDistanceKm || a.settlementId.localeCompare(b.settlementId))
    .slice(0, 10).map(row => ({
      settlementId: row.settlementId,
      providerSettlementId: row.services[service].providerSettlementId,
      roadDistanceKm: row.services[service].roadDistanceKm,
      demandResidents: row.demandResidents,
    }));
  return {
    candidateProviderSettlementCount: services[service].providers.length,
    candidateProviderFacilityCount: services[service].providers.reduce((sum, row) => sum + row.facilities[service], 0),
    districtLocalProviderSettlementCount: settlementPlans.filter(row => row.sourceFacilityCounts[service] > 0).length,
    districtLocalFacilityCount: settlementPlans.reduce((sum, row) => sum + row.sourceFacilityCounts[service], 0),
    ruralSettlementCount: settlementPlans.length,
    reachableSettlementCount: reachable.length,
    noRoadPathSettlementCount: unreachable.length,
    reachableResidents: weightedResidentsReachable,
    residentsWithoutRoadPath: weightedResidentsUnreachable,
    p50SettlementDistanceKm: distances.length ? distances[Math.floor((distances.length - 1) * 0.50)] : null,
    p90SettlementDistanceKm: distances.length ? distances[Math.floor((distances.length - 1) * 0.90)] : null,
    maxSettlementDistanceKm: distances.at(-1) ?? null,
    farthestSettlements: farthest,
    noRoadPathSampleIds: unreachable.slice(0, 10).map(row => row.settlementId),
    capacityKnown: false,
  };
}

/**
 * Allocate MACRO rural residents across GEO settlement population weights and
 * report distance to the nearest candidate service site over candidate rural
 * roads. This is not a travel-time, capacity, built-Place, or accessibility
 * guarantee; no service-radius threshold is inferred here.
 */
export function planRuralServiceAccess(demandRows) {
  if (!Array.isArray(demandRows) || demandRows.length === 0) throw new TypeError('demandRows must be a non-empty array');
  const seen = new Set();
  const source = demandRows[0];
  for (const row of demandRows) {
    validateDemand(row);
    for (const key of ['version', 'sourceRevision', 'period', 'worldMs']) {
      if (row[key] !== source[key]) throw new RangeError(`Demand rows must share ${key}`);
    }
    const key = `${row.period}\0${row.districtId}`;
    if (seen.has(key)) throw new RangeError(`duplicate rural Demand for ${row.districtId} in ${row.period}`);
    seen.add(key);
  }
  const orderedRows = [...demandRows].sort((a, b) => a.districtId.localeCompare(b.districtId));
  const districts = orderedRows.map(demand => {
    const sourceRows = ruralByDistrict.get(demand.districtId) ?? [];
    const residentAllocation = new Map(allocate(demand.rural, sourceRows, row => row.population));
    const settlementPlans = sourceRows.map(settlement => {
      const servicesForSettlement = Object.fromEntries(SERVICE_KINDS.map(kind => {
        const service = services[kind];
        const providerSettlementId = service.providerBySettlement.get(settlement.id) ?? null;
        const roadDistanceKm = service.distanceBySettlement.get(settlement.id) ?? null;
        return [kind, providerSettlementId === null ? null : {providerSettlementId, roadDistanceKm}];
      }));
      return {
        settlementId: settlement.id,
        kind: settlement.kind,
        sourcePopulationWeight: settlement.population,
        demandResidents: residentAllocation.get(settlement.id) ?? 0,
        sourceFacilityCounts: Object.fromEntries(SERVICE_KINDS.map(kind => [kind, settlement.facilities?.[kind] ?? 0])),
        services: servicesForSettlement,
        serviceCapacityKnown: false,
        placeCreated: false,
      };
    });
    return {
      version: demand.version,
      status: 'candidate',
      sourceRevision: demand.sourceRevision,
      sourceEventId: demand.eventId,
      worldMs: demand.worldMs,
      period: demand.period,
      districtId: demand.districtId,
      demandResidents: demand.rural,
      settlementCount: settlementPlans.length,
      services: Object.fromEntries(SERVICE_KINDS.map(kind => [kind, summarizeService(kind, settlementPlans)])),
      settlements: settlementPlans,
    };
  });
  return {
    version: source.version,
    status: 'candidate',
    sourceRevision: source.sourceRevision,
    sourceEventIds: orderedRows.map(row => row.eventId),
    period: source.period,
    metadata: ruralServiceMetadata,
    roadCandidateCount: ruralRoadCount,
    demandTotals: {
      districts: districts.length,
      ruralResidents: districts.reduce((sum, row) => sum + row.demandResidents, 0),
      ruralSettlements: districts.reduce((sum, row) => sum + row.settlementCount, 0),
    },
    districts,
  };
}
