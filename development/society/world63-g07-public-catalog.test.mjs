import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {expand} from '../../site/city2d-roam.js';
import {region, simulate} from '../../site/city2d-region.js';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {
  buildPublicFacilityCatalog, makePublicDistrictLocator, resolvePublicServiceEntrance
} from './world63-g07-public-catalog.mjs';

const read = name => JSON.parse(readFileSync(new URL('../../' + name, import.meta.url), 'utf8'));
const geography = read('design/world/administrative-boundaries.geojson');
const locateDistrict = makePublicDistrictLocator(geography.features);
const folder = 'site/city2d-g07-public-assets/';
const index = read(folder + 'index.json');
const records = index.shards.flatMap(row => read(folder + row.path));

test('12 state shards contain unique map doors and mapped floors across 63 cities', () => {
  assert.equal(index.shards.length, 12);
  assert.equal(index.mappedFacilities, 1387);
  assert.equal(index.mappedFloors, 4035);
  assert.equal(index.kinds.hospital, 63);
  assert.equal(index.kinds['fire-station'], 63);
  assert.equal(index.kinds['police-station'], 63);
  assert.equal(index.kinds['primary-school'], 189);
  assert.equal(index.kinds['lower-secondary-school'], 190);
  assert.equal(new Set(records.map(row => row.cityId)).size, 63);
  assert.equal(new Set(records.map(row => row.id)).size, records.length);
  assert.equal(new Set(records.map(row => row.door.join('/'))).size, records.length);
  const allFloors = records.flatMap(row => row.floors);
  assert.equal(new Set(allFloors.map(row => row.room)).size, index.mappedFloors);
  assert.equal(allFloors.filter(row => row.counterRouteVerified).length, index.verifiedCounterRoutes);
  assert.equal(records.filter(row => !row.planningDistrict).length, index.withoutPlanningDistrict);
  assert.ok(records.every(row => row.effectiveCapacity === null && row.staffing === null && row.operatingHours === null));
});

test('original finder handoff refuses a moved door and keeps planning boundary distinct from city coverage', () => {
  const map = pilotSceneMap();
  const hospital = records.find(row => row.id === 'district-0-4');
  const school = records.find(row => row.id === 'road-964043736');
  assert.equal(locateDistrict('YD-XL-XLC', hospital.door), 'YD-XL-XLC-YX');
  assert.equal(locateDistrict('YD-XL-02', hospital.door), null);
  assert.deepEqual(hospital.planningCatchment, {scale: 'city', id: 'YD-XL-XLC'});
  assert.equal(school.planningCatchment.scale, 'district');
  assert.equal(school.floors[0].workstations, 2);
  assert.equal(school.floors[0].visitorPositions, 3);
  for (const row of records) {
    assert.ok(row.floors.length);
    for (const [i, floor] of row.floors.entries()) {
      assert.equal(floor.floor, i + 1);
      assert.equal(floor.counterRouteVerified, true);
      assert.equal(floor.stairRouteVerified, i + 1 < row.floors.length ? true : null);
    }
  }
  assert.equal(resolvePublicServiceEntrance(map, {...hospital, approach: [...hospital.approach, 0]}), null);
  assert.deepEqual(resolvePublicServiceEntrance(map, hospital), {
    id: hospital.id, name: hospital.name, city: 0, room: 'district-0-4:1',
    point: [7893688, 8350736], footApproach: [7893688, 8350760]
  });
  assert.equal(resolvePublicServiceEntrance(map, {...hospital, door: [7893688, 8350778]}), null);
});

test('only a verified built and open community facility enters the dynamic catalog', () => {
  const map = expand(region(simulate(0)), 0, () => {});
  const clinic = 'road-1041035586';
  const classroom = 'road-1041035587';
  const active = {[clinic]: {kind: 2, phase: 'open'}, [classroom]: {kind: 3, phase: 'building'}};
  const before = buildPublicFacilityCatalog(map, {locateDistrict, developments: active});
  assert.equal(before.records.length, 1387);
  assert.deepEqual(before.rejected.map(row => row.id), [clinic]);
  map.syncSites(active);
  const after = buildPublicFacilityCatalog(map, {locateDistrict, developments: active});
  assert.deepEqual(after.rejected, []);
  const school = after.records.find(row => row.id === 'road-964043736');
  assert.deepEqual(school.floors, records.find(row => row.id === school.id).floors);
  const only = after.records.filter(row => row.mapSource === 'open-existing-development');
  assert.equal(only.length, 1);
  assert.equal(only[0].id, clinic);
  assert.equal(only[0].kind, 'community-clinic');
  assert.ok(resolvePublicServiceEntrance(map, only[0]));
  map.syncSites({});
  assert.equal(resolvePublicServiceEntrance(map, only[0]), null);
});
