import assert from 'node:assert/strict';
import {test} from 'node:test';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {expand} from '../../site/city2d-roam.js';
import {region, simulate} from '../../site/city2d-region.js';
import {urbanModelHomeLayout} from '../../site/city2d-urban-model-home-layout.js';
import {makeUrbanModelHomeView, readUrbanModelHome, restoreUrbanModelHome, urbanModelHomeDoor, urbanModelHomePose}
  from '../../site/city2d-urban-model-home.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';

const building = 'road-301700409';
const homes = [`${building}#101`, `${building}#201`];
const world = () => expand(region(simulate(0)), 0, () => {});
const map = world();
const doc = {createElement: () => ({getContext: () => ({fillRect() {}, fillText() {}})})};

test('two physically distinct flats fit the three-dimensional extent of one existing model building', () => {
  const units = homes.map(id => readUrbanModelHome(map, id));
  assert.deepEqual(units.map(u => [u.buildingId, u.floor, u.room, u.bedPlaces, u.category, u.access]), [
    [building, 1, '101', 1, 'ordinary-apartment', 'lobby'],
    [building, 2, '201', 2, 'family-apartment', 'stairs'],
  ]);
  const [first, upper] = units;
  assert.equal(new Set(units.flatMap(u => u.rooms.map(r => r.id))).size, 10);
  assert.notDeepEqual(first.rooms.map(r => r.kind), upper.rooms.map(r => r.kind));
  assert.equal(first.areaM2, upper.areaM2);
  assert.ok(first.areaM2 < 188 * 180 / 576);
  assert.equal([...residentialUnits(map.venues.get(building))].length, 0);
  assert.equal(readUrbanModelHome(map, `${building}#102`), null);
});

test('all physical portals, furniture and room points are reachable along the game walking grid', () => {
  for (const floor of [1, 2]) {
    for (const space of ['landing', 'flat']) {
      const layout = urbanModelHomeLayout(floor, space);
      assert.ok(layout.canWalk(...layout.entry));
      for (const [id, stop] of Object.entries(layout.stops)) {
        const feet = stop.slice(0, 2);
        if (feet.every((coordinate, i) => coordinate === layout.entry[i])) continue;
        const path = findFootPath(layout.entry, feet, {width: 840, passable: layout.canWalk});
        assert.deepEqual(path.at(-1), feet, id);
      }
    }
    const flat = urbanModelHomeLayout(floor, 'flat');
    const landing = urbanModelHomeLayout(floor, 'landing');
    assert.ok(!flat.canWalk(...landing.stops['model-home-door'].slice(0, 2)));
    assert.ok(!landing.canWalk(...flat.stops['model-home-hall'].slice(0, 2)));
    assert.ok(!flat.canWalk(370, 170));
  }
});

test('the actual apartment door and stairs affect the current floor and preserve separate interior state', () => {
  const hallway = makeUrbanModelHomeView(1, 'landing', doc);
  const first = makeUrbanModelHomeView(1, 'flat', doc);
  const upper = makeUrbanModelHomeView(2, 'flat', doc);
  const use = (view, id) => view.use(id, ...view.stops[id].slice(0, 2));
  assert.equal(hallway.use('model-home-door', ...hallway.entry), null);
  assert.deepEqual(use(hallway, 'model-home-door'), {floor: 1, space: 'flat'});
  assert.deepEqual(use(hallway, 'model-home-stairs'), {floor: 2, space: 'landing', returnTo: 'model-home-stairs'});
  assert.deepEqual(use(upper, 'model-home-hall'), {floor: 2, space: 'landing', returnTo: 'model-home-door'});
  assert.equal(use(first, 'model-fixture-tv').message, '电视已打开');
  assert.equal(use(upper, 'model-fixture-tv').message, '电视已打开');
  assert.equal(use(first, 'model-fixture-tv').message, '电视已关闭');
  assert.ok(!Object.hasOwn(first.stops, 'model-room-second-bedroom'));
  assert.ok(Object.hasOwn(upper.stops, 'model-room-second-bedroom'));
});

test('cold interior restore verifies the still unregistered model, exact exterior and walkable feet', () => {
  const home = readUrbanModelHome(map, homes[1]);
  const entry = urbanModelHomeDoor(map, building, home.approach);
  assert.ok(entry);
  const pose = urbanModelHomePose({...entry, floor: 2, space: 'flat', feet: [540, 220]});
  const cold = world();
  const restored = restoreUrbanModelHome(cold, pose);
  assert.deepEqual([restored.floor, restored.space, restored.feet], [2, 'flat', [540, 220]]);
  for (const altered of [{...pose, floor: '2'}, {...pose, floor: 3}, {...pose, x: 369, y: 120},
    {...pose, locationId: pose.locationId.replace('flat', 'landing')}, {...pose, streetY: pose.streetY + 200}]) {
    assert.equal(restoreUrbanModelHome(cold, altered), null);
  }
  const lot = cold.venues.get(building);
  lot.units = 1;
  assert.equal(restoreUrbanModelHome(cold, pose), null);
  assert.equal(readUrbanModelHome(cold, homes[1]), null);
});
