import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCity } from './engine.mjs';
import { createSceneryCatalog, selectScenery, validateSceneryCatalog } from './scenery.mjs';

test('scenery is deterministic and covers the regional terrain types', () => {
  const city = generateCity({ scope: 'region', seed: 'scenery' });
  const first = createSceneryCatalog(city);
  assert.deepEqual(first, createSceneryCatalog(city));
  assert.equal(validateSceneryCatalog(first, city).ok, true);
  const kinds = new Set(first.landscapes.map(item => item.kind));
  for (const kind of ['tree-cluster', 'reed-bed', 'rock', 'viewpoint', 'pier', 'crop-row', 'boardwalk']) assert.equal(kinds.has(kind), true, kind);
});

test('scenery selection stays inside a deterministic render budget', () => {
  const city = generateCity({ scope: 'mega', seed: 'scenery-budget' });
  const catalog = createSceneryCatalog(city);
  const selection = selectScenery(catalog, { maxItems: 120, maxDistance: 300 });
  assert.equal(selection.items.length <= 120, true);
  assert.equal(selection.items.length > 0, true);
});
