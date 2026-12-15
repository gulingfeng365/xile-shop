import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { generateCity } from './engine.mjs';
import { createSceneryCatalog } from './scenery.mjs';
import { selectCityRenderables } from '../../site/city-lab-three.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const readSite = name => readFile(resolve(root, 'site', name), 'utf8');

test('the 2D Ginkgo Road reference keeps its drawing contract', async () => {
  const [art, map, css, html] = await Promise.all(['city2d-art.js', 'city2d.js', 'city2d.css', 'city2d.html'].map(readSite));
  assert.match(art, /export function background\s*\(/);
  assert.match(art, /export function figure\s*\(/);
  assert.match(art, /export const drawCity2dFigure\s*=\s*figure/);
  assert.match(art, /export const trees\s*=/);
  assert.match(art, /export const shelves\s*=/);
  assert.match(map, /ctx\.drawImage\(back\[\+inStore\(\)\]/);
  assert.match(map, /ctx\.scale\(scale,scale\)/);
  assert.match(map, /figure\(ctx,x,y/);
  assert.match(css, /#f7f5ea/);
  assert.match(css, /#15473e/);
  assert.match(html, /银杏路/);
  assert.match(html, /city2d\.js/);
});

test('the dynamic city canvas retains the 2D isometric and interaction primitives', async () => {
  const [source, art] = await Promise.all([readSite('city-lab.js'), readSite('city2d-art.js')]);
  assert.match(source, /function project\(x, z, width, height\)/);
  assert.match(source, /function projectionUnit\(\)/);
  assert.match(source, /\(x - z\)/);
  assert.match(source, /\(x \+ z\)/);
  assert.match(source, /function drawRoads\(/);
  assert.match(source, /function drawBuilding\(/);
  assert.match(source, /function drawLandscapes\(/);
  assert.match(source, /function draw\(\)/);
  assert.match(source, /city2dPalette/);
  assert.match(source, /drawCity2dFigure\(/);
  assert.match(source, /drawCity2d(?:House|Tower)\(/);
  assert.match(source, /drawCity2dTree\(/);
  assert.match(source, /function drawCity2dPeople\(/);
  assert.match(source, /if \(unit < \.45\) return/);
  const warmReference = `${source}\n${art}`;
  for (const color of ['#b2ce75', '#e8e3d7', '#737e76', '#b95936', '#ffdf9a']) assert.match(warmReference, new RegExp(color, 'i'), color);
  assert.match(art, /drawCity2dTree[\s\S]*seed=/);
  assert.doesNotMatch(source, /['"]#4c7d7e['"]/i);
});

test('generated buildings preserve 2D plot proportions and readable stage contrast', () => {
  const city = generateCity({ scope: 'region', seed: 'city2d-proportion-contract' });
  const plots = new Map(city.plots.map(plot => [plot.plotId, plot]));
  assert.equal(city.buildings.length > 0, true);
  for (const building of city.buildings.slice(0, 300)) {
    const plot = plots.get(building.plotId);
    assert.ok(plot, building.buildingId);
    assert.equal(building.footprint.x >= plot.bounds.x + 1, true, building.buildingId);
    assert.equal(building.footprint.z >= plot.bounds.z + 1, true, building.buildingId);
    assert.equal(building.footprint.width <= plot.bounds.width - 2, true, building.buildingId);
    assert.equal(building.footprint.depth <= plot.bounds.depth - 2, true, building.buildingId);
    assert.equal(Math.abs(building.height - building.floors * 3.2) < 1e-9, true, building.buildingId);
  }
});

test('generated trees and landscape details remain deterministic and terrain-specific', () => {
  const city = generateCity({ scope: 'region', seed: 'city2d-landscape-contract' });
  const first = createSceneryCatalog(city);
  const second = createSceneryCatalog(city);
  assert.deepEqual(first, second);
  const byTerrain = new Map();
  first.landscapes.forEach(item => {
    const list = byTerrain.get(item.terrain) || [];
    list.push(item.kind);
    byTerrain.set(item.terrain, list);
  });
  for (const [terrain, required] of Object.entries({ forest: 'tree-cluster', wetland: 'reed-bed', hill: 'viewpoint', waterfront: 'pier', farmland: 'crop-row' })) {
    assert.equal(byTerrain.get(terrain)?.includes(required), true, `${terrain}:${required}`);
  }
  assert.equal(first.landscapes.some(item => item.interactive && item.interaction), true);
});

test('the fine Ginkgo Road block remains visible through the render selection layer', () => {
  const city = generateCity({ scope: 'urban-core', seed: 'city2d-fine-block-contract' });
  const ginkgo = city.roads.find(road => road.roadId === 'road-ginkgo');
  const qingshui = city.roads.find(road => road.roadId === 'road-qingshui');
  assert.deepEqual(ginkgo?.points, [[0, -48], [0, 48]]);
  assert.deepEqual(qingshui?.points, [[-48, 0], [48, 0]]);
  const firstPlot = city.plots[0];
  assert.deepEqual(firstPlot.bounds, { x: -44, z: -42, width: 17, depth: 23 });
  assert.equal(firstPlot.district, 'urban-core');
  const renderables = selectCityRenderables(city, { focusX: 0, focusZ: 0, maxDistance: 145, maxPlots: 320, maxBuildings: 220, maxRoads: 96 });
  assert.equal(renderables.roads.items.some(road => road.roadId === 'road-ginkgo'), true);
  assert.equal(renderables.plots.items.some(plot => plot.plotId === firstPlot.plotId), true);
  assert.equal(renderables.buildings.items.length > 0, true);
  assert.equal(renderables.plots.visible <= 320, true);
  assert.equal(renderables.buildings.visible <= 220, true);
});

test('the fine block exposes keyboard walking and building entry controls', async () => {
  const [source, html] = await Promise.all([readSite('city-lab.js'), readSite('city-lab.html')]);
  assert.match(source, /let player = \{ x: 0, z: 0/);
  assert.match(source, /function movePlayerBy\(/);
  assert.match(source, /function interactNearestBuilding\(/);
  assert.match(source, /event\.code === 'KeyE'/);
  assert.match(source, /player\.x = nextX/);
  assert.match(source, /drawFinePlayer\(current\)/);
  assert.match(html, /tabindex="0"/);
  assert.match(html, /data-move="up"/);
  assert.match(html, /WASD/);
  assert.match(html, /按 E/);
});

