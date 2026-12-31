// CITY_NATIONAL=1 node --test tools/city2d-rebuilt-entrances.test.mjs
import assert from 'node:assert/strict';
import { test as run } from 'node:test';
import { act, create, advance } from '../development/society/model.mjs';
import { frontLayout } from '../site/city2d-art.js';
import { capitals } from '../site/city2d-cities.js';
import { blocker } from '../site/city2d-geometry.js';
import { national, streetTop, coreX, coreY } from '../site/city2d-grid.js';
import { expand } from '../site/city2d-roam.js';
import { region, simulate } from '../site/city2d-region.js';
import { residentialUnits } from '../site/city2d-residential-units.js';
import { pedestrianRoadPlace } from '../site/city2d-streets.js';
import { options, workId } from '../site/city2d-works.js';

const test = national ? run : run.skip;
const createMap = () => expand(region(simulate(0)), 0, () => {});
const directions = [[0, 1], [0, -1], [1, 0], [-1, 0]];

// Walk to the first road boundary. Check every unit of each segment, never
// cross a collision or assume that a nearby road is reachable through a wall.
function roadAccess(world, tile, x, y) {
  const probe = (u, v) => {
    if (world.at(u, v)?.key !== tile.key || blocker('street', u, v, world, true)) return 'blocked';
    return pedestrianRoadPlace(tile, u, v) ? 'edge' : 'clear';
  };
  if (probe(x, y) !== 'clear') return false;
  for (const [dx, dy] of directions) {
    for (let step = 1; step <= 160; step++) {
      const result = probe(x + dx * step, y + dy * step);
      if (result === 'edge') return true;
      if (result === 'blocked') break;
    }
  }
  // A corner, sign or lamp may require a turn before reaching the shoulder.
  const queue = [[x, y]], seen = new Set([x + y * 10000]);
  for (let head = 0; head < queue.length && head < 1200; head++) {
    const [u, v] = queue[head];
    for (const [dx, dy] of directions) {
      const next = [u + dx * 4, v + dy * 4], id = next[0] + next[1] * 10000;
      if (seen.has(id)) continue;
      for (let step = 1; step <= 4; step++) {
        const result = probe(u + dx * step, v + dy * step);
        if (result === 'edge') return true;
        if (result === 'blocked') break;
        if (step === 4) { seen.add(id); queue.push(next); }
      }
    }
  }
  return false;
}

function checkDoor(world, tile, lot) {
  const id = lot.plotId, stop = tile.stops[id], layout = frontLayout(lot);
  assert.ok(stop, id);
  assert.equal(world.venues.get(id), lot, id);
  for (const feature of [layout.door, layout.facade, layout.sign]) assert.equal(feature.side, lot.facing, id);
  assert.ok(Math.hypot(stop[0] - tile.x - layout.door.x, stop[1] - tile.y - layout.door.y) < 48, id);
  assert.equal(pedestrianRoadPlace(tile, stop[0], stop[1]), null, id);
  assert.ok(roadAccess(world, tile, stop[0], stop[1]), id + ' has no verified walk to the road');
  return stop;
}

test('one legal demolition and rebuild keeps the address and adds only the net four rooms', () => {
  const world = createMap(), state = create(0);
  const spot = { room: 'street', x: coreX + 160, y: coreY + 200 };
  const i = 9397, j = 11597, slot = 2, id = 'road-966293242';
  const layout = map => {
    map.syncWorks(state.works);
    const tile = map.at(i * 840, streetTop(j)), lot = tile.lots[slot];
    assert.equal(lot.plotId, id);
    return { tile, lot, rooms: [...residentialUnits(lot)].map(unit => unit.home) };
  };
  const before = layout(world);
  checkDoor(world, before.tile, before.lot);
  assert.equal(before.rooms.length, 8);
  const action = { type: 'works', op: 'apply', i, j, slot, kind: 'remove', revision: 0 };
  assert.equal(act(state, 'fixture', action, null, spot), -60);
  advance(state, 900000);
  const removed = layout(world);
  assert.deepEqual(removed.rooms, []);
  assert.equal(removed.tile.stops[id], undefined);
  assert.equal(act(state, 'fixture', { ...action, kind: 'residential', revision: 1 }, null, spot), -360);
  advance(state, 1200000);
  assert.deepEqual(layout(world).rooms, []);
  advance(state, 3000000);
  let finished;
  for (const map of [world, world, createMap()]) {
    const { tile, lot, rooms } = layout(map);
    const stop = checkDoor(map, tile, lot);
    assert.equal(new Set(rooms).size, 12);
    assert.equal(rooms.length - before.rooms.length, 4);
    assert.ok(before.rooms.every(key => rooms.includes(key)));
    finished ??= { stop, rooms };
    assert.deepEqual({ stop, rooms }, finished);
  }
});

test('all advertised construction lots in 63 city samples have a reachable rebuilt residence', t => {
  // Geometry stress fixture only. It does not grant permissions, submit
  // orders, spend money, issue titles or alter any running game.
  const world = createMap(), jobs = {}, cities = new Set();
  for (const { i, j, city } of capitals) {
    const candidates = options(world, i * 840 + 300, j * 720 + 200, city);
    for (const block of candidates) for (const { slot, lot } of block.lots) {
      const { key, i, j } = block;
      jobs[workId(key, slot)] = { key, i, j, city, slot, door: lot.plotId, kind: 'residential', phase: 'done', number: 1 };
      cities.add(city);
    }
  }
  assert.equal(cities.size, 63);
  world.syncWorks(jobs);
  const doors = new Set(), faces = new Set();
  for (const { i, j, slot, door } of Object.values(jobs)) {
    const tile = world.at(i * 840, streetTop(j)), lot = tile.lots[slot];
    assert.ok(lot.rebuilt);
    assert.equal(lot.plotId, door);
    assert.equal(lot.use, 'residential');
    assert.equal([...residentialUnits(lot)].length, 12);
    checkDoor(world, tile, lot);
    assert.ok(!doors.has(door));
    doors.add(door);
    faces.add(lot.facing);
  }
  assert.ok(faces.size > 1);
  assert.ok(doors.size > 2000);
  t.diagnostic('checked ' + doors.size + ' distinct plots in ' + cities.size + ' cities');
});
