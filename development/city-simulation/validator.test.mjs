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
  assert.ok(city.roads.length >= 74);
  assert.equal(quality.ok, true);
});

test('quality gates validate parks and landscape footprints without allowing construction overlap', () => {
  const city = generateCity({ seed: 'landscape-quality' });
  const park = city.plots.find(plot => plot.landUse === 'park');
  city.landscapes = [{
    landscapeId: 'landscape-ginkgo-park',
    kind: 'park',
    plotId: park.plotId,
    bounds: { x: park.bounds.x + 1, z: park.bounds.z + 1, width: park.bounds.width - 2, depth: park.bounds.depth - 2 },
    access: 'public'
  }];
  const quality = assertCityQuality(city);
  assert.equal(quality.stats.landscapes, 1);
  city.landscapes[0].bounds.x = park.bounds.x - 10;
  const invalid = validateCityQuality(city);
  assert.ok(invalid.errors.includes('landscape-outside-plot:landscape-ginkgo-park'));
});

test('quality gates validate high-speed stations, track reciprocity and trains', () => {
  const city = generateCity({ seed: 'transit-quality' });
  city.transit = {
    stations: [{
      stationId: 'station-ginkgo-hsr',
      kind: 'high-speed',
      position: [0, 0],
      accessRoadId: 'road-qingshui',
      trackIds: ['track-national-east-west'],
      entrances: [{ entranceId: 'station-ginkgo-main', position: [0, 0], access: 'public' }]
    }],
    tracks: [{
      trackId: 'track-national-east-west',
      kind: 'high-speed',
      points: [[-60, 0], [60, 0]],
      stationIds: ['station-ginkgo-hsr']
    }],
    trains: [{ trainId: 'train-ginkgo-001', trackId: 'track-national-east-west', position: [18, 0], status: 'in-service' }]
  };
  const quality = assertCityQuality(city);
  assert.equal(quality.stats.stations, 1);
  assert.equal(quality.stats.rails, 1);
  assert.equal(quality.stats.trains, 1);
  city.transit.stations[0].trackIds = ['track-missing'];
  const invalid = validateCityQuality(city);
  assert.ok(invalid.errors.includes('station-track-unknown:station-ginkgo-hsr:track-missing'));
});

test('quality gates verify every generated building has an enterable interior contract', async () => {
  const { generateInterior, validateInterior } = await import('./interiors.mjs');
  const city = generateCity({ seed: 'interior-quality' });
  for (const building of city.buildings) {
    const interior = generateInterior(building, { seed: city.seed });
    assert.equal(validateInterior(interior, building).ok, true, building.buildingId);
    assert.ok(interior.entrances.length > 0, building.buildingId);
    assert.ok(interior.floors[0].edges.some(edge => edge.kind === 'building-entry'), building.buildingId);
  }
});

test('quality validation scales with spatially separated parcel grids', () => {
  const city = generateCity({ seed: 'spatial-quality' });
  const initialPlots = city.plots.length;
  const extra = [];
  for (let index = 0; index < 2000; index += 1) extra.push({
    plotId: `plot-scale-${String(index).padStart(4, '0')}`,
    bounds: { x: 1000 + (index % 50) * 22, z: 1000 + Math.floor(index / 50) * 32, width: 17, depth: 23 },
    landUse: 'residential',
    zoning: 'residential-mixed',
    ownerId: null,
    developmentState: 'available',
    landValue: 400,
    baseLandValue: 400,
    accessRoadId: 'road-ginkgo'
  });
  city.plots.push(...extra);
  const quality = assertCityQuality(city);
  assert.equal(quality.stats.plots, initialPlots + extra.length);
});


test('quality validation handles the mega regional grid without pairwise parcel scans', () => {
  const city = generateCity({ seed: 'mega-quality', scope: 'mega' });
  const quality = assertCityQuality(city);
  assert.equal(quality.stats.plots, 60000);
  assert.ok(quality.stats.roads > 1000);
  assert.equal(quality.ok, true);
});
