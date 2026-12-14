import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceCity, generateCity, requestConstruction } from './engine.mjs';
import { assertCityQuality, validateCityQuality } from './validator.mjs';

const day = days => days * 86_400_000;

test('generated city passes road, plot, building and entry quality gates', () => {
  const city = generateCity();
  const result = assertCityQuality(city);
  assert.deepEqual(result.stats, { roads: 5, plots: 12, buildings: 8, projects: 0 });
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
  city.buildings[0].entrances[0].x = 999;
  const result = validateCityQuality(city);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => error.startsWith('plot-overlap:')));
  assert.ok(result.errors.some(error => error.startsWith('building-outside-plot:')));
  assert.ok(result.errors.some(error => error.startsWith('building-entry-outside:')));
  assert.ok(result.errors.some(error => error.startsWith('building-entry-unconnected:')));
});

test('quality validator catches a disconnected road network', () => {
  const city = generateCity();
  city.roads.push({ roadId: 'road-island', kind: 'local', width: 6, points: [[120, 120], [140, 120]] });
  const result = validateCityQuality(city);
  assert.equal(result.ok, false);
  assert.ok(result.errors.includes('road-network-island:road-island'));
});
