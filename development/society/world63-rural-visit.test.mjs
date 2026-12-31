import assert from 'node:assert/strict';
import {test} from 'node:test';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {expand} from '../../site/city2d-roam.js';
import {region, simulate} from '../../site/city2d-region.js';
import {ruralVisitLayout} from '../../site/city2d-rural-visit-layout.js';
import {makeRuralVisitView, readRuralVisitResidence, restoreRuralVisit, ruralVisitDoor, ruralVisitPose}
  from '../../site/city2d-rural-visit.js';

const homes = ['road-203880457#101', 'road-597308753#101'];
const singleStorey = [
  ['road-128954805#101', 'rural-family', 4, 192 * 160 / 576],
  ['road-1433848788#101', 'rural-compact', 1, 33],
  ['road-1433848789#101', 'rural-compact', 2, 33],
];
const map = expand(region(simulate(0)), 0, () => {});

test('published feeder geometry resolves two distinct addresses and eleven rooms per dwelling', () => {
  const roomIds = new Set();
  for (const home of homes) {
    const unit = readRuralVisitResidence(map, home);
    assert.equal(unit?.home, home);
    assert.equal(unit.buildingId + '#101', home);
    assert.equal(unit.physicalOnly, true);
    assert.equal(unit.bedPlaces, 6);
    assert.equal(unit.grossAreaM2, 192 * 160 / 576 * 2);
    assert.deepEqual(unit.floors.map(f => [f.floor, f.access, f.rooms.length, f.bedPlaces]),
      [[1, 'exterior-entrance', 6, 2], [2, 'stairs', 5, 4]]);
    for (const room of unit.floors.flatMap(f => f.rooms)) {
      assert.ok(!roomIds.has(room.id));
      roomIds.add(room.id);
    }
    assert.equal(ruralVisitDoor(map, home, unit.entrance.approach)?.lot.plotId, unit.buildingId);
  }
  assert.equal(roomIds.size, 22);
  assert.equal(readRuralVisitResidence(map, 'road-203880457#201'), null);
  assert.equal(readRuralVisitResidence(map, 'road-1035194921#101'), null);
});

test('normal walking path reaches every room and fixture while walls and furniture block feet', () => {
  const plans = [ruralVisitLayout('spacious', 1, 6), ruralVisitLayout('spacious', 2, 6),
    ruralVisitLayout('family', 1, 4), ruralVisitLayout('compact', 1, 1), ruralVisitLayout('compact', 1, 2)];
  for (const plan of plans) {
    assert.ok(plan.canWalk(...plan.entry));
    for (const feature of [...plan.fixtures, ...plan.zones]) {
      if (feature.point === plan.entry) continue;
      const path = findFootPath(plan.entry, feature.point, {width: 840, passable: plan.canWalk});
      assert.deepEqual(path.at(-1), feature.point, feature.id);
    }
    for (const [x, y, w, h] of [...plan.walls, ...plan.fixtures.map(f => f.bounds)]) {
      assert.ok(!plan.canWalk(x + w / 2, y + h / 2));
    }
    assert.ok(!plan.canWalk(120, 80));
  }
  const stairs = plans.slice(0, 2).map(p => p.fixtures.find(f => f.id === p.stairId));
  assert.deepEqual(stairs[0].bounds, stairs[1].bounds);
  assert.deepEqual(stairs[0].point, stairs[1].point);
});

test('cold restore requires the same live entrance, walkable floor and original address', () => {
  const home = homes[0];
  const unit = readRuralVisitResidence(map, home);
  const {point} = ruralVisitLayout('spacious', 2, 6).zones.find(z => z.kind === 'balcony');
  const pose = ruralVisitPose(home, 2, point, unit.entrance.approach);
  const cold = expand(region(simulate(0)), 0, () => {});
  const saved = restoreRuralVisit(cold, JSON.parse(JSON.stringify(pose)));
  assert.equal(saved?.lot.plotId, unit.buildingId);
  assert.equal(saved.floor, 2);
  assert.deepEqual(saved.feet, point);
  assert.deepEqual(saved.streetFoot, unit.entrance.approach);

  const wrongDoor = readRuralVisitResidence(map, homes[1]).entrance.approach;
  for (const invalid of [
    {...pose, floor: 3}, {...pose, floor: '2'}, {...pose, x: Infinity}, {...pose, x: 370, y: 100},
    {...pose, locationId: unit.buildingId}, {...pose, streetX: wrongDoor[0], streetY: wrongDoor[1]},
  ]) assert.equal(restoreRuralVisit(cold, invalid), null);
  assert.equal(restoreRuralVisit(cold, pose, () => false), null);

  // Losing the live map receipt invalidates even an otherwise correct save.
  const tile = cold.at(...unit.entrance.door);
  const altered = {...tile, ruralHousingCandidate: {receipts: []}};
  const stale = {venues: cold.venues, at: () => altered};
  assert.equal(restoreRuralVisit(stale, pose), null);
});

test('family and compact homes each reconcile room areas and beds to one actual ground-floor address', () => {
  for (const [home, profile, beds, area] of singleStorey) {
    const unit = readRuralVisitResidence(map, home);
    assert.equal(unit?.profile, profile);
    assert.equal(unit.grossAreaM2, area);
    assert.equal(unit.bedPlaces, beds);
    assert.equal(unit.floors.length, 1);
    const {floor, rooms} = unit.floors[0];
    assert.equal(floor, 1);
    assert.equal(rooms.length, 6);
    assert.ok(rooms.some(r => r.kind === 'kitchen') && rooms.some(r => r.kind === 'bath'));
    assert.equal(rooms.reduce((sum, room) => sum + room.bedPlaces, 0), beds);
    assert.ok(Math.abs(rooms.reduce((sum, room) => sum + room.grossAreaM2, 0) - area) < 1e-8);
    const cottage = ruralVisitDoor(map, home, unit.entrance.approach);
    assert.equal(cottage?.lot.plotId, unit.buildingId);
    assert.ok(!restoreRuralVisit(map, ruralVisitPose(home, 2, [420, 490], unit.entrance.approach)));
  }
  const near = readRuralVisitResidence(map, singleStorey[1][0]);
  const next = readRuralVisitResidence(map, singleStorey[2][0]);
  assert.notDeepEqual(near.entrance.door, next.entrance.door);
  assert.equal(ruralVisitDoor(map, near.home, next.entrance.approach), null);
  assert.equal(ruralVisitDoor(map, next.home, near.entrance.approach), null);
  assert.equal(near.floors[0].rooms[0].id.includes(next.home), false);
});

test('interactive state belongs to one rendered interior and cannot be used at a distance', () => {
  const doc = {createElement: () => ({getContext: () => ({fillRect() {}, fillText() {}})})};
  const views = homes.map(home => {
    const unit = readRuralVisitResidence(map, home);
    return makeRuralVisitView(map.venues.get(unit.buildingId), 1, doc);
  });
  const tv = 'rural-fixture-tv';
  const feet = views[0].stops[tv].slice(0, 2);
  assert.equal(views[0].use(tv, ...views[0].entry), undefined);
  assert.equal(views[0].use(tv, ...feet), '电视已打开');
  assert.equal(views[1].use(tv, ...feet), '电视已打开');
  assert.equal(views[0].use(tv, ...feet), '电视已关闭');
  assert.notEqual(views[0].art, views[1].art);
});
