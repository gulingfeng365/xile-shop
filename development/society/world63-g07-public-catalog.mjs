import {byDoor} from '../../site/city2d-development.js';
import {national, pixelsPerKm} from '../../site/city2d-grid.js';
import {address, cities} from '../../site/city2d-jobs.js';
import {schools} from '../../site/city2d-schools.js';
import {post} from '../../site/city2d-service.js';
import {workplaceRoute, workplaceSpace} from './world63-workplace-space.mjs';

export const publicCatalogVersion = 'world63-public-facilities-map-v1';
const schoolKinds = [
  'primary-school', 'lower-secondary-school', 'upper-secondary-school',
  'university', 'graduate-school', 'doctoral-school'
];

function insideRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j];
    const [bx, by] = ring[i];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

function insidePolygon(point, [outer, ...holes]) {
  return insideRing(point, outer) && !holes.some(hole => insideRing(point, hole));
}

export function makePublicDistrictLocator(features) {
  const cities = new Map();
  for (const {properties, geometry} of features) {
    if (properties.tier !== 'district') continue;
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] :
      geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    const neighbors = cities.get(properties.parentId) ?? [];
    neighbors.push({id: properties.id, polygons});
    cities.set(properties.parentId, neighbors);
  }
  return (cityId, streetPosition) => {
    const point = streetPosition.map(value => value / pixelsPerKm);
    const matches = (cities.get(cityId) ?? []).filter(district =>
      district.polygons.some(polygon => insidePolygon(point, polygon)));
    return matches.length === 1 ? matches[0].id : null;
  };
}

function* facilities(developments) {
  for (const [city] of cities.entries()) {
    yield {city, id: address(city, 4).id, kind: 'hospital', coverageScale: 'city'};
    yield {city, id: address(city, 5).id, kind: 'public-university', coverageScale: 'city'};
    yield {city, id: address(city, 1).id, kind: 'police-station', coverageScale: 'city'};
    yield {city, id: post(city, 2).id, kind: 'fire-station', coverageScale: 'city'};
  }
  for (const {city, id, stage} of schools) {
    yield {city, id, kind: schoolKinds[stage], coverageScale: stage < 3 ? 'district' : 'city'};
  }
  yield {city: 0, id: 'school', kind: 'lower-secondary-school', coverageScale: 'district'};
  for (const [id, row] of Object.entries(developments)) {
    if (row?.phase !== 'open' || (row.kind !== 2 && row.kind !== 3)) continue;
    const parcel = byDoor.get(id);
    if (parcel) {
      yield {city: parcel.city, id, kind: row.kind === 2 ? 'community-clinic' : 'community-classroom',
        coverageScale: 'district', development: true};
    }
  }
}

function floorRecord(map, space) {
  const from = {room: space.room, position: space.landing};
  const route = target => workplaceRoute(map, {
    plotId: space.plotId, floor: space.floor, from, target, others: []
  });
  return {
    floor: space.floor, room: space.room,
    workstations: space.stations.filter(station => station.roles.length > 0).length,
    visitorPositions: space.stations.filter(station => station.kind === 'visitor').length,
    counterRouteVerified: Boolean(route(space.room + '/service')),
    stairRouteVerified: space.stairs ? Boolean(route('stairs')) : null
  };
}

export function buildPublicFacilityCatalog(map, {locateDistrict, developments = {}}) {
  if (!national || typeof locateDistrict !== 'function') {
    throw new TypeError('公共设施目录需要 63 城地图和原分区几何');
  }
  const records = [];
  const rejected = [];
  const seen = new Set();
  for (const entry of facilities(developments)) {
    if (seen.has(entry.id)) throw new Error('公共设施门牌重复：' + entry.id);
    seen.add(entry.id);
    const space = workplaceSpace(map, entry.id, 1);
    if (!space || space.city !== entry.city || (entry.development && (
      space.type !== 'development' ||
      space.sector !== (entry.kind === 'community-clinic' ? 4 : 5)
    ))) {
      rejected.push({id: entry.id, city: entry.city, kind: entry.kind, reason: 'facility-geometry-unverified'});
      continue;
    }
    const city = cities[entry.city];
    const district = locateDistrict(city.id, space.entrance.position);
    const floors = [floorRecord(map, space)];
    for (let floor = 2; floor <= space.top; floor++) {
      const upperRoom = workplaceSpace(map, space.plotId, floor);
      if (!upperRoom || upperRoom.top !== space.top || upperRoom.city !== space.city) break;
      floors.push(floorRecord(map, upperRoom));
    }
    if (floors.length !== space.top || floors.some((row, i) =>
      row.floor !== i + 1 || !row.counterRouteVerified ||
      row.stairRouteVerified !== (row.floor < space.top ? true : null))) {
      rejected.push({id: entry.id, city: entry.city, kind: entry.kind, reason: 'facility-floor-route-unverified'});
      continue;
    }
    records.push({
      id: entry.id, name: space.name, kind: entry.kind,
      city: entry.city, cityId: city.id, stateId: city.parentId,
      planningDistrict: district,
      planningCatchment: {scale: entry.coverageScale, id: entry.coverageScale === 'city' ? city.id : district},
      door: [...space.entrance.position], approach: [...space.entrance.approach], facing: space.entrance.facing,
      floors, mapSource: entry.development ? 'open-existing-development' : 'existing-world63-map',
      operatingHours: null, staffing: null, effectiveCapacity: null
    });
  }
  return {version: publicCatalogVersion, records, rejected};
}

export function resolvePublicServiceEntrance(map, record) {
  if (!Array.isArray(record?.door) || record.door.length !== 2 ||
      !Array.isArray(record.approach) || record.approach.length !== 2) return null;
  const current = workplaceSpace(map, record.id, 1);
  if (!current || record.name !== current.name || record.city !== current.city ||
      record.facing !== current.entrance.facing ||
      !current.entrance.position.every((value, i) => value === record.door?.[i]) ||
      !current.entrance.approach.every((value, i) => value === record.approach?.[i])) return null;
  return {
    id: current.plotId, name: current.name, city: current.city, room: current.room,
    point: [...current.entrance.position], footApproach: [...current.entrance.approach]
  };
}
