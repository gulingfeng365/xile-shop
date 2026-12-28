import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {pilotSceneMap} from '../development/society/world63-occupation-pilot-scene.mjs';
import {
  buildPublicFacilityCatalog, makePublicDistrictLocator
} from '../development/society/world63-g07-public-catalog.mjs';

const output = new URL('../site/city2d-g07-public-assets/', import.meta.url);
const geometry = new URL('../design/world/administrative-boundaries.geojson', import.meta.url);
const boundaries = JSON.parse(await readFile(geometry, 'utf8'));
const catalog = buildPublicFacilityCatalog(pilotSceneMap(), {
  locateDistrict: makePublicDistrictLocator(boundaries.features)
});
assert.deepEqual(catalog.rejected, []);
const states = new Map();
const kinds = {};
let floors = 0;
let verifiedCounterRoutes = 0;
let verifiedStairRoutes = 0;
let withoutPlanningDistrict = 0;
for (const record of catalog.records) {
  const state = states.get(record.stateId) ?? [];
  state.push(record);
  states.set(record.stateId, state);
  kinds[record.kind] = (kinds[record.kind] ?? 0) + 1;
  floors += record.floors.length;
  verifiedCounterRoutes += record.floors.filter(floor => floor.counterRouteVerified).length;
  verifiedStairRoutes += record.floors.filter(floor => floor.stairRouteVerified).length;
  if (!record.planningDistrict) withoutPlanningDistrict++;
}
const files = new Map();
const index = {
  version: catalog.version, geometry: 'XL-GEO-1.0-rc1', scope: 'existing-map-geometry',
  cities: new Set(catalog.records.map(record => record.cityId)).size,
  mappedFacilities: catalog.records.length, mappedFloors: floors, verifiedCounterRoutes, verifiedStairRoutes,
  withoutPlanningDistrict,
  kinds, shards: []
};
const loc = new Intl.Collator('en');
for (const [state, rows] of [...states].sort(([a], [b]) => loc.compare(a, b))) {
  const path = state.toLowerCase() + '.json';
  index.shards.push({state, path, count: rows.length});
  const ordered = rows.slice().sort((a, b) => a.city - b.city || loc.compare(a.id, b.id));
  files.set(path, '[\n' + ordered.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n');
}
files.set('index.json', JSON.stringify(index, null, 2) + '\n');
if (process.argv.includes('--check')) {
  for (const [path, expected] of files) assert.equal(await readFile(new URL(path, output), 'utf8'), expected, path);
} else {
  await mkdir(output, {recursive: true});
  for (const [path, contents] of files) await writeFile(new URL(path, output), contents);
}
console.log(JSON.stringify(index, null, 2));
