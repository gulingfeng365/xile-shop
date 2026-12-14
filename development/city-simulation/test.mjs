import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RATE, WORLD_DAY_MS, advanceByRealSeconds, advanceCity, generateCity,
  lifecycleStages, requestConstruction, restoreCity, serializeCity, validateCity
} from './engine.mjs';

const day = days => days * WORLD_DAY_MS;

function snapshot(state, worldMs) {
  return advanceCity(state, { worldMs, serverMs: Math.floor(worldMs / RATE), rate: RATE }).state;
}

test('generates a deterministic, valid city with stable identifiers', () => {
  const a = generateCity({ seed: 'ginkgo-test', startWorldMs: 1_700_000_000_000 });
  const b = generateCity({ seed: 'ginkgo-test', startWorldMs: 1_700_000_000_000 });
  assert.deepEqual(a, b);
  assert.equal(validateCity(a).ok, true);
  assert.equal(new Set(a.plots.map(plot => plot.plotId)).size, a.plots.length);
  assert.equal(new Set(a.buildings.map(building => building.buildingId)).size, a.buildings.length);
  assert.equal(a.roads.find(road => road.roadId === 'road-ginkgo').points.length, 2);
});

test('regional profile expands the urban core into a 500x deterministic territory', async () => {
  const { generateCity: generateRegionalCity } = await import('../../site/city-lab-engine.mjs');
  const city = generateRegionalCity({ seed: 'regional-profile', scope: 'region' });
  assert.equal(city.plots.length, 6000);
  assert.equal(city.roads.length >= 250, true);
  assert.equal(city.region.scale, 500);
  assert.equal(city.buildings.length >= 8, true);
  const terrains = new Set(city.plots.map(plot => plot.terrain));
  for (const terrain of ['urban', 'suburban', 'village', 'farmland', 'forest', 'wetland', 'hill', 'waterfront']) assert.equal(terrains.has(terrain), true, terrain);
  assert.deepEqual(city, generateRegionalCity({ seed: 'regional-profile', scope: 'region' }));
});

test('mega profile expands the regional world tenfold without changing the seed layout', async () => {
  const { generateCity: generateRegionalCity, validateCity: validateRegionalCity } = await import('../../site/city-lab-engine.mjs');
  const city = generateRegionalCity({ seed: 'mega-profile', scope: 'mega' });
  assert.equal(city.plots.length, 60000);
  assert.equal(city.region.scale, 5000);
  assert.equal(city.region.rows * city.region.columns, 60000);
  assert.equal(city.roads.length >= 1200, true);
  assert.equal(city.metrics.population, 24000000);
  assert.equal(validateRegionalCity(city).ok, true);
  assert.deepEqual(city, generateRegionalCity({ seed: 'mega-profile', scope: 'mega' }));
});

test('initial plot footprints do not overlap', () => {
  const state = generateCity();
  const intersects = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.z < b.z + b.depth && a.z + a.depth > b.z;
  for (let i = 0; i < state.plots.length; i += 1) for (let j = i + 1; j < state.plots.length; j += 1) {
    assert.equal(intersects(state.plots[i].bounds, state.plots[j].bounds), false, `${state.plots[i].plotId} overlaps ${state.plots[j].plotId}`);
  }
});

test('construction requests are idempotent and use stable plot/building IDs', () => {
  const state = generateCity();
  const first = requestConstruction(state, { requestId: 'request-1', plotId: 'plot-ginkgo-010', use: 'residential', ownerId: 'player-test', worldMs: 0, budget: 10_000_000 });
  const replay = requestConstruction(first.state, { requestId: 'request-1', plotId: 'plot-ginkgo-010', use: 'office', ownerId: 'other', worldMs: 0, budget: 10_000_000 });
  assert.equal(first.project.projectId, replay.project.projectId);
  assert.equal(replay.replayed, true);
  assert.equal(replay.state.projects.length, 1);
  assert.equal(replay.project.buildingId, 'building-ginkgo-009');
});

test('construction progresses through the visible lifecycle at world time', () => {
  let state = generateCity();
  const result = requestConstruction(state, { requestId: 'request-lifecycle', plotId: 'plot-ginkgo-010', use: 'residential', worldMs: 0, budget: 10_000_000 });
  state = result.state;
  assert.equal(result.project.stage, 'planned');
  state = snapshot(state, day(20));
  assert.equal(state.projects[0].stage, 'entitled');
  state = snapshot(state, day(40));
  assert.equal(state.projects[0].stage, 'site-prep');
  state = snapshot(state, day(100));
  assert.equal(state.projects[0].stage, 'structure');
  state = snapshot(state, day(150));
  assert.equal(state.projects[0].stage, 'fitout');
  state = snapshot(state, day(260));
  assert.equal(state.projects[0].stage, 'completed');
  assert.equal(state.buildings.some(building => building.buildingId === result.project.buildingId && building.status === 'completed'), true);
  assert.ok(lifecycleStages.includes('maintenance'));
});

test('one offline catch-up equals several smaller settlements', () => {
  const initial = generateCity({ seed: 'catch-up' });
  const one = snapshot(initial, day(300));
  let many = initial;
  for (const days of [30, 90, 180, 300]) many = snapshot(many, day(days));
  assert.deepEqual(one.metrics, many.metrics);
  assert.deepEqual(one.projects.map(project => [project.projectId, project.stage]), many.projects.map(project => [project.projectId, project.stage]));
  assert.equal(one.lastWorldMs, many.lastWorldMs);
});

test('clock regression and duplicate settlement do not mutate state', () => {
  const initial = generateCity();
  const advanced = snapshot(initial, day(1));
  const duplicate = advanceCity(advanced, { worldMs: day(1), rate: RATE });
  const regression = advanceCity(advanced, { worldMs: 0, rate: RATE });
  assert.equal(duplicate.advanced, false);
  assert.equal(regression.advanced, false);
  assert.deepEqual(duplicate.state, advanced);
  assert.deepEqual(regression.state, advanced);
});

test('JSON snapshot restores without losing world state', () => {
  let state = generateCity({ seed: 'restore' });
  state = advanceByRealSeconds(state, 28 * 60).state;
  const restored = restoreCity(serializeCity(state));
  assert.deepEqual(restored, state);
  assert.equal(validateCity(restored).ok, true);
});

test('rejects non-unified clocks and zoning mismatches without side effects', () => {
  const initial = generateCity();
  assert.throws(() => advanceCity(initial, { worldMs: WORLD_DAY_MS, rate: 1 }), /50x/);
  const rejected = requestConstruction(initial, { requestId: 'bad-zoning', plotId: 'plot-ginkgo-010', use: 'office', worldMs: 0, budget: 10_000_000 });
  assert.equal(rejected.project, null);
  assert.equal(rejected.state.requests['bad-zoning'].reason, 'land-use-mismatch');
  assert.equal(rejected.state.projects.length, 0);
});

test('normalizes authoritative clock snapshots and preserves 50x progression', async () => {
  const { clockFromDbRow, worldClockAtServerMs } = await import('./clock.mjs');
  const row = { world_ms: 1_800_000_000_000, server_ms: 1_700_000_000_000, rate: 50, revision: 4, anchor_world_ms: 1_800_000_000_000, anchor_server_ms: 1_700_000_000_000 };
  const clock = clockFromDbRow(row);
  const next = worldClockAtServerMs(clock, row.server_ms + 1000);
  assert.equal(next.worldMs, row.world_ms + 50_000);
  assert.equal(next.rate, RATE);
  assert.throws(() => worldClockAtServerMs(clock, row.server_ms - 1), /monotone/);
  assert.throws(() => clockFromDbRow({ ...row, rate: 1 }), /unified/);
});

test('traffic demand can trigger deterministic road expansion during offline catch-up', () => {
  const one = advanceCity(generateCity({ seed: 'roads' }), { worldMs: 6 * 365 * WORLD_DAY_MS, rate: RATE }).state;
  let split = generateCity({ seed: 'roads' });
  split = advanceCity(split, { worldMs: 3 * 365 * WORLD_DAY_MS, rate: RATE }).state;
  split = advanceCity(split, { worldMs: 6 * 365 * WORLD_DAY_MS, rate: RATE }).state;
  assert.deepEqual(one.roads.map(road => road.roadId), split.roads.map(road => road.roadId));
  assert.deepEqual(one.events.filter(event => event.type === 'road-opened').map(event => event.roadId), ['road-ginkgo-west-extension', 'road-ginkgo-east-extension']);
  assert.equal(one.metrics.trafficCapacity, split.metrics.trafficCapacity);
});
