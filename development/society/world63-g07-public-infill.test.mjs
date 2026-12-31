import assert from 'node:assert/strict';
import {test} from 'node:test';
import {expand} from '../../site/city2d-roam.js';
import {region, simulate, originY, width} from '../../site/city2d-region.js';
import {blocker, furniture} from '../../site/city2d-geometry.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {publicInfillCandidates} from '../../site/city2d-g07-public-infill-assets.js';
import {
  mountPublicInfill, preparePublicInfill, publicInfillFixtures,
  publicInfillObstructs, publicInfillVenue, restorePublicInfillRoom
} from '../../site/city2d-g07-public-infill.js';
import {pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {streetEntry} from './world63-workplace-door.mjs';

const chart = () => expand(region(simulate(0)), 0, () => {});
const getTile = (map, {i, j}) => map.at(i * width, originY(j));
const areasOverlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] &&
  a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

test('all nine candidate plots reuse a clear footprint, actual sidewalk and enclosed room', () => {
  const reference = chart();
  const map = chart();
  const stops = new Map();
  mountPublicInfill(map, {streetEntry, register(tile, adding) {
    for (const [id, door] of Object.entries(tile.stops)) if (adding) stops.set(id, door);
  }});
  assert.equal(new Set(publicInfillCandidates.map(row => row.id)).size, 9);
  const items = [];
  for (const candidate of publicInfillCandidates) {
    const base = getTile(reference, candidate);
    const tile = getTile(map, candidate);
    const lot = publicInfillVenue(map, candidate.id);
    assert.ok(lot, candidate.id);
    assert.equal(lot.levels, 1);
    assert.equal(base.lots[candidate.slot].use, undefined);
    assert.equal(base.stops[candidate.id], undefined);
    assert.deepEqual(tile.lots.filter((_, i) => i !== candidate.slot), base.lots.filter((_, i) => i !== candidate.slot));
    assert.strictEqual(tile.stops[candidate.id], stops.get(candidate.id));
    const {room, entrance, landing} = workplaceSpace(map, candidate.id, 1);
    assert.equal(room, candidate.id + ':1');
    assert.equal(entrance.facing, lot.facing);
    assert.deepEqual(entrance.position, tile.stops[candidate.id].slice(0, 2));
    const face = {S: [0, 30], N: [0, -lot.footprint - 30],
      W: [-lot.w / 2 - 30, -lot.footprint / 2], E: [lot.w / 2 + 30, -lot.footprint / 2]}[lot.facing];
    assert.deepEqual(entrance.position, [tile.x + lot.u + face[0], tile.y + lot.v + face[1]]);
    assert.equal(workplaceSpace(map, candidate.id, 2), null);
    assert.equal(blocker('street', tile.x + lot.u, tile.y + lot.v - 50, map, true), 'stone');
    const start = [
      [Math.round(entrance.approach[0] - 160), entrance.approach[1]],
      [Math.round(entrance.approach[0] + 160), entrance.approach[1]]
    ].find(point => pilotScenePath(map, 'street', candidate.city, point, entrance.position));
    assert.ok(start, candidate.id + ' 室外通路');

    const safe = (x, y) => !blocker(room, x, y, map, true) && !publicInfillObstructs(candidate.id, x, y);
    const edgePassable = (x, y, u, v) => {
      const steps = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / 3));
      return Array.from({length: steps + 1}, (_, i) => i / steps)
        .every(p => safe(x + (u - x) * p, y + (v - y) * p));
    };
    const path = target => findFootPath(landing, target, {width: 840, cell: 8, passable: safe, edgePassable});
    assert.ok(path([420, 250])?.length);
    for (const [index, {box}] of candidate.fixtures.entries()) {
      const [x, y, w, h] = box;
      assert.ok(!furniture.some(original => areasOverlap(original, box)));
      assert.ok(candidate.fixtures.slice(0, index).every(other => !areasOverlap(other.box, box)));
      assert.ok(!safe(x + w / 2, y + h / 2));
      assert.ok([[x - 13, y + h / 2], [x + w + 13, y + h / 2], [x + w / 2, y - 13], [x + w / 2, y + h + 13]]
        .some(target => path(target)?.length), candidate.id + ' 摆设通路');
    }
    items.push({id: candidate.id, start, capacity: publicInfillFixtures(candidate.id)});
  }
  console.log(items);
});

test('an occupied or reserved parcel fails closed and the saved pose belongs to the original entrance', () => {
  const map = chart();
  const candidate = publicInfillCandidates[0];
  const tile = getTile(map, candidate);
  const existing = tile.lots[candidate.slot];
  const withLot = patch => ({...tile, lots: tile.lots.map((lot, i) => i === candidate.slot ? {...existing, ...patch} : lot)});
  assert.equal(preparePublicInfill(withLot({name: '合法既有住宅', use: 'residential'}), candidate), null);
  assert.equal(preparePublicInfill(withLot({site: 'building'}), candidate), null);
  assert.equal(preparePublicInfill(withLot({terrain: 'wetland'}), candidate), null);
  assert.equal(preparePublicInfill({...tile, scenery: '公园'}, candidate), null);
  assert.equal(preparePublicInfill({...tile, stops: {...tile.stops, [candidate.id]: [1, 2]}}, candidate), null);
  mountPublicInfill(map, {streetEntry, register() {}});
  const space = workplaceSpace(map, candidate.id);
  const [streetX, streetY] = space.entrance.position;
  const walkable = (x, y) => !blocker('street', x, y, map, true);
  const saved = {locationId: candidate.id, floor: 1, x: 420, y: 250, streetX, streetY};
  assert.ok(restorePublicInfillRoom(map, saved, walkable));
  assert.equal(restorePublicInfillRoom(map, {...saved, x: -1}, walkable), null);
  assert.equal(restorePublicInfillRoom(map, {...saved, streetY: streetY + 40}, walkable), null);
  assert.equal(restorePublicInfillRoom(map, {...saved, floor: 2}, walkable), null);
});

test('returning to a previously visited tile restores the correct venue and door', () => {
  const map = chart(), candidate = publicInfillCandidates[0];
  const original = getTile(map, candidate), at = map.at;
  let active = original;
  map.at = (x, y) => {
    const tile = at(x, y);
    return tile?.key === original.key ? active : tile;
  };
  mountPublicInfill(map, {streetEntry, register() {}});
  assert.ok(publicInfillVenue(map, candidate.id));
  active = {...original, lots: original.lots.map((lot, i) =>
    i === candidate.slot ? {...lot, site: 'building'} : lot)};
  assert.equal(publicInfillVenue(map, candidate.id), null);
  active = original;
  assert.ok(publicInfillVenue(map, candidate.id));
});
