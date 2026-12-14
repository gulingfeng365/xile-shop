import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCity } from './engine.mjs';
import { generateInterior, getBuildingFunction, loadInteriorFloor, restoreInterior, serializeInterior, validateInterior } from './interiors.mjs';

function building(use = 'residential') {
  return {
    buildingId: `building-test-${use}`,
    use,
    floors: use === 'park' ? 0 : 4,
    units: use === 'residential' ? 16 : 0,
    footprint: { x: -10, z: -12, width: 16, depth: 20 },
    entrances: [{ entranceId: `building-test-${use}-main`, x: -2, z: 8, access: 'public' }]
  };
}

test('generates deterministic residential interiors with matching units and floors', () => {
  const source = building();
  const first = generateInterior(source);
  const second = generateInterior(source);
  assert.deepEqual(first, second);
  assert.equal(first.floors.length, source.floors);
  assert.equal(first.floors.reduce((sum, floor) => sum + floor.rooms.filter(room => room.type === 'living-room').length, 0), source.units);
  assert.equal(validateInterior(first, source).ok, true);
});

test('generates vertical circulation and navigable room edges', () => {
  const interior = generateInterior(building('office'));
  for (const floor of interior.floors) {
    assert.ok(floor.verticalCirculation.elevatorNodeId);
    assert.ok(floor.verticalCirculation.stairsNodeId);
    const nodes = new Set(floor.nodes.map(node => node.nodeId));
    for (const edge of floor.edges) {
      assert.equal(nodes.has(edge.from) || edge.from.includes('-F'), true);
      assert.equal(nodes.has(edge.to) || edge.to.includes('-F'), true);
    }
  }
  assert.ok(interior.floors[0].edges.some(edge => edge.kind === 'building-entry'));
});

test('loads a single floor with the same deterministic layout as a full interior', () => {
  const source = building('retail');
  const interior = generateInterior(source, { seed: 'interior-seed' });
  const floor = loadInteriorFloor(source, 3, { seed: 'interior-seed' });
  assert.deepEqual(floor, interior.floors[2]);
  assert.throws(() => loadInteriorFloor(source, 0), /outside/);
});

test('supports office, retail, education, healthcare and civic room vocabularies', () => {
  for (const use of ['office', 'retail', 'education', 'healthcare', 'industrial', 'civic']) {
    const source = building(use);
    const interior = generateInterior(source);
    assert.equal(validateInterior(interior, source).ok, true, use);
    assert.ok(interior.generated.rooms > 0);
  }
});

test('serializes and restores an interior against its building contract', () => {
  const source = building('education');
  const interior = generateInterior(source);
  const restored = restoreInterior(serializeInterior(interior), source);
  assert.deepEqual(restored, interior);
});

test('matches a generated city building footprint and floor count', () => {
  const city = generateCity({ seed: 'interior-city' });
  const source = city.buildings.find(item => item.use === 'residential');
  const interior = generateInterior(source);
  assert.equal(validateInterior(interior, source).ok, true);
  assert.equal(interior.floors.length, source.floors);
});


test('generates stable building functions and interaction points for high-speed stations', () => {
  const source = building('high-speed-station');
  source.floors = 2;
  source.footprint = { x: -18, z: -20, width: 30, depth: 36 };
  const first = generateInterior(source, { seed: 'station-seed' });
  const second = generateInterior(source, { seed: 'station-seed' });
  assert.deepEqual(first, second);
  assert.deepEqual(first.buildingFunction, {
    category: 'high-speed-station',
    label: '高铁站',
    entryPolicy: 'ticketed-public',
    publicAccess: true
  });
  assert.deepEqual(getBuildingFunction(source), first.buildingFunction);
  assert.ok(first.interactions.some(point => point.action === 'enter-building'));
  assert.ok(first.interactions.some(point => point.action === 'use-elevator'));
  assert.ok(first.interactions.some(point => point.action === 'use-stairs'));
  for (const action of ['buy-ticket', 'security-check', 'wait-for-departure', 'board-train']) {
    assert.ok(first.interactions.some(point => point.action === action), action);
  }
  assert.equal(first.generated.interactions, first.interactions.length);
  assert.equal(validateInterior(first, source).ok, true);
});

test('supports station, transport and hotel interiors with function-specific interactions', () => {
  for (const [use, actions] of [
    ['station', ['buy-ticket', 'board-train']],
    ['transport', ['buy-ticket', 'board-bus']],
    ['hotel', ['check-in-hotel', 'enter-room', 'dine']]
  ]) {
    const source = building(use);
    const interior = generateInterior(source);
    assert.equal(validateInterior(interior, source).ok, true, use);
    for (const action of actions) assert.ok(interior.interactions.some(point => point.action === action), `${use}:${action}`);
  }
});

test('keeps pre-interaction interior snapshots restorable', () => {
  const source = building('retail');
  const generated = generateInterior(source);
  const legacy = { ...generated };
  delete legacy.buildingFunction;
  delete legacy.interactions;
  const restored = restoreInterior(legacy, source);
  assert.equal(validateInterior(restored, source).ok, true);
  assert.equal(restored.buildingFunction, undefined);
  assert.equal(restored.interactions, undefined);
});
