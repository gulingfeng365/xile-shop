import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCity } from './engine.mjs';
import { CITY_RENDER_BUDGET, selectCityRenderables } from '../../site/city-lab-three.js';

test('city render selection keeps the lab inside deterministic spatial budgets', () => {
  const city = generateCity();
  const selection = selectCityRenderables(city);
  assert.ok(selection.plots.visible <= CITY_RENDER_BUDGET.maxPlots);
  assert.ok(selection.buildings.visible <= CITY_RENDER_BUDGET.maxBuildings);
  assert.ok(selection.plots.visible > 0);
  assert.ok(selection.buildings.visible > 0);
  assert.equal(selection.projects.visible, 0);
  assert.equal(selection.budget.maxDistance, CITY_RENDER_BUDGET.maxDistance);
});

test('large city selection culls distant entities and enforces object caps', () => {
  const plots = [];
  const buildings = [];
  const projects = [];
  for (let index = 0; index < 1000; index += 1) {
    const x = (index % 50) * 12 - 300;
    const z = Math.floor(index / 50) * 12 - 120;
    const plotId = `plot-${index}`;
    plots.push({ plotId, bounds: { x, z, width: 9, depth: 9 }, landUse: 'office' });
    buildings.push({ buildingId: `building-${index}`, plotId, footprint: { x: x + 1, z: z + 1, width: 7, depth: 7 }, height: 12, status: 'active', stage: 'active' });
    projects.push({ projectId: `project-${index}`, buildingId: `building-${index}`, plotId, stage: 'structure', status: 'structure', stageIndex: 3, floors: 5 });
  }
  const city = { cityId: 'large', lastWorldMs: 0, eventSequence: 1, roads: [], plots, buildings, projects };
  const selection = selectCityRenderables(city, { maxDistance: 90, maxPlots: 24, maxBuildings: 18, maxProjects: 12 });
  assert.equal(selection.plots.visible, 24);
  assert.equal(selection.buildings.visible, 18);
  assert.equal(selection.projects.visible, 12);
  assert.equal(selection.plots.culled, plots.length - 24);
  assert.equal(selection.buildings.culled, buildings.length - 18);
  assert.equal(selection.projects.culled, projects.length - 12);
  assert.ok(selection.plots.items.every(plot => Math.hypot(plot.bounds.x + 4.5, plot.bounds.z + 4.5) <= 90));
  const again = selectCityRenderables(city, { maxDistance: 90, maxPlots: 24, maxBuildings: 18, maxProjects: 12 });
  assert.deepEqual(again.plots.items.map(plot => plot.plotId), selection.plots.items.map(plot => plot.plotId));
});

test('transit selection budgets visible stations, rail tracks and high-speed trains', () => {
  const city = {
    roads: [], plots: [], buildings: [], projects: [],
    transit: {
      stations: [
        { stationId: 'station-central', kind: 'high-speed', position: { x: 0, z: 0 } },
        { stationId: 'station-far', kind: 'rail', position: { x: 600, z: 600 } }
      ],
      tracks: [
        { trackId: 'track-high-speed', kind: 'high-speed', points: [[-90, 0], [90, 0]] },
        { trackId: 'track-far', kind: 'rail', points: [[500, 500], [550, 550]] }
      ],
      trains: [
        { trainId: 'train-1', kind: 'high-speed', trackId: 'track-high-speed', progress: .5 },
        { trainId: 'train-far', kind: 'high-speed', trackId: 'track-far', progress: .5 }
      ]
    }
  };
  const selected = selectCityRenderables(city, { maxDistance: 145, maxStations: 1, maxTracks: 1, maxTrains: 1 });
  assert.deepEqual(selected.stations.items.map(item => item.stationId), ['station-central']);
  assert.deepEqual(selected.tracks.items.map(item => item.trackId), ['track-high-speed']);
  assert.deepEqual(selected.trains.items.map(item => item.trainId), ['train-1']);
  assert.equal(selected.stations.culled, 1);
  assert.equal(selected.tracks.culled, 1);
  assert.equal(selected.trains.culled, 1);
});
