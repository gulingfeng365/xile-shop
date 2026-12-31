// Planning only. Keep the shared census, occupations, budget review and
// roster shifts. No CID, hiring, appropriation or attendance originates here.
import {address} from '../../site/city2d-jobs.js';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {post} from '../../site/city2d-service.js';
import {originY, width} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {occupationRole} from './world63-occupation-roster.mjs';
import {policeCapacityPlan, policeShiftWindow} from './world63-police-roster-plan.mjs';
import {proposeOccupationStaffing} from './world63-occupation-economy-planning.mjs';

const catalog = roleCatalogForSector(1);
const whole = (n, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const key = s => typeof s === 'string' && s.length > 0 && s.length <= 120 && s.trim() === s;
const total = (rows, field) => rows.reduce((n, r) => n + r[field], 0);

// A rescue post is a branch, not a hospital or a second police desk.
export function safetyStation(map, city, kind) {
  if (!whole(city, 0, 62) || !['police', 'fire'].includes(kind)) return null;
  const police = kind === 'police';
  const venue = police ? address(city, 1) : post(city, 2);
  const t = map?.at(venue.i * width, originY(venue.j));
  const lot = t?.lots?.find(l => l.plotId === venue.id && l.city === city &&
    (police ? l.sector === 1 && l.levels >= 1 : l.branch === 2));
  const door = t?.stops?.[venue.id]?.slice(0, 2);
  if (!lot || lot.closed || lot.site || !door || door.length !== 2 || !door.every(Number.isFinite)) return null;
  const landing = map.at(...door);
  if ((landing?.place?.area?.city ?? landing?.place?.city ?? landing?.urbanCity) !== city ||
      blocker('street', ...door, map, true) || pedestrianRoadPlace(landing, ...door) === 'road') return null;
  const room = venue.id + ':1';
  if (blocker(room, 420, 490, map, true) || blocker(room, 420, 250, map, true)) return null;
  return {city, kind, plotId: venue.id, name: lot.name, room, door, facing: lot.facing};
}

// Design weights for unfilled reference seats. Reserve a single director
// and the four other legacy seats per city before allocating any more.
const policeMix = [
  ['base:0', 28], ['base:1', 28], ['base:2', 12], ['base:3', 5],
  ['extra:traffic-officer', 14], ['extra:dispatch-operator', 7], ['extra:community-officer', 6]
];
const fireMix = [['extra:firefighter', 55], ['extra:rescue-worker', 35], ['extra:fire-inspector', 10]];
const guardMix = [['extra:security-guard', 90], ['extra:guard-supervisor', 10]];
function split(count, weights) {
  const rows = weights.map(([key, w]) => ({key, n: Math.floor(count * w / 100), rest: count * w % 100}));
  const spare = count - total(rows, 'n');
  for (const r of [...rows].sort((a, b) => b.rest - a.rest).slice(0, spare)) r.n++;
  return Object.fromEntries(rows.map(r => [r.key, r.n]));
}
export function safetyRole(key) {
  return occupationRole({sector: 1}, key, catalog);
}

// One budget line belongs to one unit and catchment. The finance owner
// apportions city money BEFORE submitting a district observation.
function reviewsFor(base, observations) {
  if (!Array.isArray(observations) || observations.length > 296 * 3) throw TypeError('invalid safety observations');
  // The same actual unit may not be counted as a different employer merely
  // by giving it another catchment or finance source. Separate units retain
  // separate IDs; shared physical sites do not make them the same unit.
  const seen = new Set(), employers = new Set(), byDistrict = new Map();
  for (const obs of observations) {
    const {city, districtId, kind, employer, finance} = obs ?? {};
    const district = base.cities[city]?.districts.find(d => d.id === districtId);
    const id = districtId + '/' + kind, guard = kind === 'security';
    if (!whole(city, 0, 62) || !district || !['police', 'fire', 'security'].includes(kind) ||
        !key(employer?.id) || employer.city !== city || employer.districtId !== districtId ||
        employer.sector !== 1 || employer.kind !== (guard ? 'enterprise' : 'public') ||
        !key(finance?.sourceRef) || finance.employerId !== employer.id || !key(employer.plotId) ||
        byDistrict.has(id) || seen.has(finance.sourceRef) || employers.has(employer.id) ||
        (!guard && (obs.service?.catchmentPopulation !== district.population ||
          obs.service.employerId !== employer.id)) ||
        (guard && obs.market?.employerId !== employer.id)) {
      throw TypeError('unscoped or duplicate safety observation');
    }
    seen.add(finance.sourceRef);
    employers.add(employer.id);
    byDistrict.set(id, obs);
  }
  return byDistrict;
}
function review(obs, venue, ceiling) {
  if (!obs) return null;
  if (!venue || venue.plotId !== obs.employer.plotId ||
      !whole(obs.employer.capacity, 0, ceiling)) throw RangeError('invalid station or occupied capacity');
  return proposeOccupationStaffing(obs);
}

// One row per district, never one loop per person. No funded proposal until
// verified demand, unit capacity and appropriation come from the owners.
export function publicSafetyPlan({map, per100k = 200, minimumDistrict = 10,
  firePer100k = 40, observations = [], worldMs} = {}) {
  if (!whole(firePer100k, 1, 100000) || !whole(worldMs) || !map?.at) throw TypeError('map and sample clock required');
  const base = policeCapacityPlan({per100k, minimumDistrict});
  const evidence = reviewsFor(base, observations);
  const cities = base.cities.map(c => {
    const stations = {police: safetyStation(map, c.city, 'police'), fire: safetyStation(map, c.city, 'fire')};
    const districts = c.districts.map((d, index) => {
      // The first catchment accounts for (but does not move) the city HQ seats.
      const reserved = index === 0 ? c.reservedExistingFixed : 0;
      const ceiling = Math.min(d.modeledPublicSafetyJobs, d.modeledPublicSafetyWorkers);
      const at = kind => evidence.get(d.id + '/' + kind);
      const police = review(at('police'), stations.police, ceiling);
      const fire = review(at('fire'), stations.fire, ceiling);
      const contract = at('security');
      // A guard is requested by the actual workplace, never by the police desk.
      let security = null;
      if (contract) {
        const {i, j, plotId} = contract.employer;
        if (!whole(i) || !whole(j)) throw TypeError('guarded premises required');
        const lot = map.at(i * width, originY(j))?.lots?.find(l =>
          l.plotId === plotId && l.city === c.city && !l.closed && !l.site && l.branch == null && l.sector !== 1);
        security = review(contract, lot, ceiling);
      }
      const policeTarget = Math.max(reserved, Math.min(ceiling, police?.desiredByDemand ?? d.target));
      const fireTarget = Math.min(ceiling - policeTarget,
        fire?.desiredByDemand ?? Math.ceil(d.population * firePer100k / 100000));
      const guardTarget = Math.min(ceiling - policeTarget - fireTarget, security?.desiredByDemand ?? 0);
      const seats = {police: policeTarget, fire: fireTarget, security: guardTarget};
      const allocated = {};
      for (const [kind, q] of Object.entries({police, fire, security})) {
        if (q?.proposedStaff == null) continue;
        allocated[kind] = {
          fundedPlan: Math.min(seats[kind], q.proposedStaff),
          unmetDemand: q.desiredByDemand - Math.min(seats[kind], q.proposedStaff),
          source: at(kind).finance.sourceRef, reason: q.reason
        };
      }
      const roles = {...split(policeTarget - reserved, policeMix), ...split(fireTarget, fireMix),
        ...split(guardTarget, guardMix)};
      const additional = policeTarget - reserved + fireTarget + guardTarget;
      const shifts = [0, 1, 2].map(group => ({
        count: Math.floor((additional + (group + index) % 3) / 3),
        ...policeShiftWindow(group, worldMs)
      }));
      return {districtId: d.id, name: d.name, population: d.population, ceiling,
        policeReference: d.target, seats, allocated, reserved, candidateRoles: roles, shifts};
    });
    const counts = districts.map(d => d.seats);
    return {city: c.city, name: c.name, population: c.population, stations, districts,
      reservedRoles: ['base:0', 'base:1', 'base:2', 'base:3', 'base:4'].map(safetyRole),
      reserved: c.reservedExistingFixed,
      police: total(counts, 'police'), fire: total(counts, 'fire'), security: total(counts, 'security')};
  });
  return {formal: false, proposalOnly: true, source: 'shared-occupation-model-reference-v1', cities, population: base.totalPopulation,
    policeReference: base.target, per100k, firePer100k,
    reserved: total(cities, 'reserved'), police: total(cities, 'police'),
    fire: total(cities, 'fire'), security: total(cities, 'security'),
    newRosterRecords: 0, actualFormalRegistered: null, actualAttendance: null, actualServiceThroughput: null,
    visibleEntities: 0, authorizesEmployment: false, authorizesPay: false, authorizesDispatch: false, writes: 0};
}
