import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceCity, generateCity, requestConstruction } from './engine.mjs';
import { assertCityQuality, validateCityQuality } from './validator.mjs';

const day = days => days * 86_400_000;

test('generated city passes road, plot, building and entry quality gates', () => {
  const city = generateCity({ scope: 'region' });
  const result = assertCityQuality(city);
  assert.equal(result.stats.roads >= 250, true);
  assert.equal(result.stats.plots, 6000);
  assert.equal(result.stats.buildings >= 8, true);
  assert.equal(result.stats.projects, 0);
});

test('quality validator follows a project through reservation and completion', () => {
  let city = generateCity();
  const requested = requestConstruction(city, {
    requestId: 'quality-project', plotId: 'plot-ginkgo-010', use: 'residential',
    ownerId: 'quality-test', worldMs: 0, budget: 10_000_000
  });
  city = requested.state;
  assert.equal(validateCityQuality(city).ok, true);
  city = advanceCity(city, { worldMs: day(260), rate: 50 }).state;
  assert.equal(validateCityQuality(city).ok, true);
  assert.equal(city.buildings.some(building => building.buildingId === requested.project.buildingId), true);
});

test('quality validator reports geometric and lifecycle defects', () => {
  const city = generateCity();
  city.plots[1].bounds.x = city.plots[0].bounds.x;
  city.buildings[0].footprint.x = city.plots[0].bounds.x - 5;
  city.buildings[0].entrances[0].x = 5000;
  const result = validateCityQuality(city);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => error.startsWith('plot-overlap:')));
  assert.ok(result.errors.some(error => error.startsWith('building-outside-plot:')));
  assert.ok(result.errors.some(error => error.startsWith('building-entry-outside:')));
  assert.ok(result.errors.some(error => error.startsWith('building-entry-unconnected:')));
});

test('quality validator catches a disconnected road network', () => {
  const city = generateCity();
  city.roads.push({ roadId: 'road-island', kind: 'local', width: 6, points: [[5000, 5000], [5020, 5000]] });
  const result = validateCityQuality(city);
  assert.equal(result.ok, false);
  assert.ok(result.errors.includes('road-network-island:road-island'));
});

test('quality gates hold across 50-year offline growth and every policy branch', async () => {
  const { runScenario, SCENARIOS } = await import('./scenario.mjs');
  for (const policy of Object.keys(SCENARIOS)) {
    const result = runScenario({ seed: `quality-${policy}`, years: 50, policy });
    assert.equal(result.history.snapshots.length, 51);
    for (const snapshot of result.history.snapshots) {
      const quality = validateCityQuality(snapshot.state);
      assert.equal(quality.ok, true, `${policy} ${snapshot.snapshotId}: ${quality.errors.join(',')}`);
    }
    const finalQuality = assertCityQuality(result.city);
    assert.ok(finalQuality.stats.roads >= 5);
    assert.ok(finalQuality.stats.buildings >= 8);
  }
});

test('quality gates accept deterministic road extensions after traffic growth', async () => {
  const { WORLD_YEAR_MS } = await import('./engine.mjs');
  let city = generateCity({ seed: 'quality-roads' });
  city = advanceCity(city, { worldMs: WORLD_YEAR_MS * 6, rate: 50 }).state;
  const quality = assertCityQuality(city);
  assert.equal(city.roads.some(road => road.roadId === 'road-ginkgo-west-extension'), true);
  assert.equal(city.roads.some(road => road.roadId === 'road-ginkgo-east-extension'), true);
  assert.equal(city.roads.length >= 139, true);
  assert.equal(quality.ok, true);
});
