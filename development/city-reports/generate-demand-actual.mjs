// Rebuild the CITY-01 review tables from the candidate dossiers and the
// downstream urban-core lab sample. Writes only inside this report directory.
import assert from 'node:assert/strict';
import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {cityPlan, districtBaseline, labSample} from '../world/planning.mjs';
import {territories} from '../../site/city2d-territories.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const read = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
const rules = read('design/world/city-scale-rules.json');
const population = read('design/world/population.json');
const structure = read('design/world/population-structure.json');
const files = readdirSync(join(root, 'design/world/cities')).filter(x => x.endsWith('.json')).sort();
const dossiers = files.map(file => read(`design/world/cities/${file}`));
const baseline = districtBaseline();
const cityOrder = territories.filter(t => t.tier === 'city').map(t => t.id);
const legacy10 = new Set(cityOrder.slice(0, 10));
const cityById = new Map(dossiers.map(d => [d.city.id, d]));
const districtRows = [];
const cityRows = [];
const sampleRows = [];
const add = (map, key, value) => map.set(key, (map.get(key) || 0) + value);
const sum = (rows, get) => rows.reduce((n, row) => n + get(row), 0);
const round = (value, digits = 6) => Number(value.toFixed(digits));
const csv = rows => {
  if (!rows.length) return '';
  const columns = Object.keys(rows[0]);
  const cell = value => {
    const text = value == null ? '' : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [columns.join(','), ...rows.map(row => columns.map(key => cell(row[key])).join(','))].join('\n') + '\n';
};

assert.equal(rules.status, 'candidate');
assert.equal(rules.areaKm2, 350000);
assert.equal(rules.population, 25000000);
assert.equal(rules.clockRate, 50);
assert.equal(rules.unitsPerKm, 24000);
assert.equal(population.filter(row => row.tier === 'state').length, 12);
assert.equal(population.filter(row => row.tier === 'city').length, 63);
assert.equal(population.filter(row => row.tier === 'district').length, 296);
assert.equal(sum(population.filter(row => row.tier === 'state'), row => row.population), 25000000);
assert.equal(files.length, 63);
assert.equal(cityOrder.length, 63);
assert.equal(baseline.length, 296);
assert.equal(baseline.reduce((n, row) => n + row.population, 0), 25000000);
assert.equal(population.find(row => row.id === 'YD').population, 25000000);
assert.ok(Math.abs(population.find(row => row.id === 'YD').areaKm2 - 350000) < 0.001);
assert.equal(729 * rules.unitsPerKm, 17496000);
assert.equal(687 * rules.unitsPerKm, 16488000);
assert.equal(Object.values(rules.targetsKm2).reduce((n, area) => n + area, 0), 350000);

const nodeStats = new Map();
const allSettlements = [];
for (const dossier of dossiers) {
  const {city, districts, settlementColumns, settlements} = dossier;
  assert.equal(cityPlan(city.id).city.population, city.population, `${city.id}: planner profile`);
  assert.equal(city.id, cityById.get(city.id).city.id);
  for (const row of settlements) {
    const node = Object.fromEntries(row.map((value, index) => [settlementColumns[index], value]));
    assert.ok(node.population > 0 && node.districtId, `${node.id}: valid settlement row`);
    const requiredUnits = Math.ceil(node.population / node.household / node.occupancy);
    add(nodeStats, node.districtId, requiredUnits);
    allSettlements.push(node);
  }
  for (const district of districts) {
    const plannedDemandUnits = nodeStats.get(district.id) || 0;
    const actual = {
      actual_national_buildings: 'unknown',
      actual_national_housing_units: 'unknown',
      actual_national_capacity_people: 'unknown',
      actual_minus_demand_buildings: 'unknown',
      actual_minus_required_dwellings: 'unknown',
      actual_minus_population_capacity: 'unknown'
    };
    districtRows.push({
      district_id: district.id,
      district_name: district.name,
      city_id: city.id,
      city_name: city.name,
      legacy10_city2d_block: legacy10.has(city.id),
      planned_population: district.population,
      planned_main_population: district.main,
      planned_satellite_population: district.satellite,
      planned_town_population: district.town,
      planned_village_population: district.village,
      planned_hamlet_population: district.hamlet,
      planned_dispersed_population: district.dispersed,
      planned_required_dwellings: plannedDemandUnits,
      planned_housing_units: district.housingUnits,
      planned_unit_surplus: district.housingUnits - plannedDemandUnits,
      planned_residential_buildings: district.residentialBuildings,
      planned_facility_building_demand_excluding_parks_bus_stops_metro: district.buildings,
      planned_building_demand_excluding_parks_bus_stops_metro: district.residentialBuildings + district.buildings,
      planned_housing_capacity_people: district.capacity,
      planned_capacity_surplus_people: district.capacity - district.population,
      planned_jobs: district.jobs,
      planned_employed: district.employed,
      ...actual
    });
  }
}

for (const id of cityOrder) {
  const dossier = cityById.get(id);
  assert.ok(dossier, `${id}: city dossier missing`);
  const {city, districts, settlementColumns, settlements} = dossier;
  const plan = cityPlan(id);
  const nodes = settlements.map(row => Object.fromEntries(row.map((value, index) => [settlementColumns[index], value])));
  const plannedRequiredDwellings = sum(nodes, node => Math.ceil(node.population / node.household / node.occupancy));
  const main = plan.main;
  assert.ok(main && main.population > 0 && main.density > 0, `${id}: main settlement missing`);
  // This is deliberately the only main-city area formula used in this report.
  const mainAreaKm2 = main.population / main.density;
  const sample = labSample(id).sample;
  const sampleUnits = sum(sample.buildings, building => building.units || 0);
  const sampleJobs = sum(sample.buildings, building => building.jobs || 0);
  const legacy10City2dBlock = legacy10.has(id);
  const actual = {
    actual_national_buildings: 'unknown',
    actual_national_housing_units: 'unknown',
    actual_national_capacity_people: 'unknown',
    actual_minus_demand_buildings: 'unknown',
    actual_minus_required_dwellings: 'unknown',
    actual_minus_population_capacity: 'unknown'
  };
  cityRows.push({
    city_id: id,
    city_name: city.name,
    legacy10_city2d_block: legacy10City2dBlock,
    planned_population: city.population,
    planned_main_population: main.population,
    main_density_people_per_km2: main.density,
    main_area_km2_population_div_density: round(mainAreaKm2, 9),
    planned_required_dwellings: plannedRequiredDwellings,
    planned_housing_units: city.housingUnits,
    planned_unit_surplus: city.housingUnits - plannedRequiredDwellings,
    planned_residential_buildings: city.residentialBuildings,
    planned_facility_building_demand_excluding_parks_bus_stops_metro: city.buildings,
    planned_building_demand_excluding_parks_bus_stops_metro: city.residentialBuildings + city.buildings,
    planned_housing_capacity_people: city.capacity,
    planned_capacity_surplus_people: city.capacity - city.population,
    planned_jobs: city.jobs,
    planned_employed: city.employed,
    ...actual
  });
  sampleRows.push({
    city_id: id,
    city_name: city.name,
    legacy10_city2d_block: legacy10City2dBlock,
    actual_scope: sample.scope,
    actual_sample_population_parameter: sample.metrics.population,
    actual_sample_plots: sample.plots.length,
    actual_sample_instantiated_buildings: sample.buildings.length,
    actual_sample_residential_dwellings: sampleUnits,
    actual_sample_jobs: sampleJobs,
    sample_housing_bias: sample.scenario.housingBias,
    sample_housing_bias_finite: Number.isFinite(sample.scenario.housingBias),
    actual_sample_projects: sample.projects.length,
    national_stock_included: false
  });
  assert.equal(sample.cityId, id);
  assert.equal(sample.scope, 'urban-core');
  assert.ok(sample.buildings.length > 0, `${id}: lab sample did not instantiate buildings`);
  assert.equal(districts.reduce((n, district) => n + district.population, 0), city.population, `${id}: district population conservation`);
}

const districtPopulation = sum(districtRows, row => row.planned_population);
const cityPopulation = sum(cityRows, row => row.planned_population);
const samplePopulationParameters = [...new Set(sampleRows.map(row => row.actual_sample_population_parameter))];
const sampleBuildingRange = [Math.min(...sampleRows.map(row => row.actual_sample_instantiated_buildings)), Math.max(...sampleRows.map(row => row.actual_sample_instantiated_buildings))];
const sampleUnitRange = [Math.min(...sampleRows.map(row => row.actual_sample_residential_dwellings)), Math.max(...sampleRows.map(row => row.actual_sample_residential_dwellings))];
const sampleJobRange = [Math.min(...sampleRows.map(row => row.actual_sample_jobs)), Math.max(...sampleRows.map(row => row.actual_sample_jobs))];
const finiteHousingBiasSamples = sampleRows.filter(row => row.sample_housing_bias_finite).length;
const requiredDwellings = sum(allSettlements, node => Math.ceil(node.population / node.household / node.occupancy));
const plannedUnits = sum(cityRows, row => row.planned_housing_units);
const plannedCapacity = sum(cityRows, row => row.planned_housing_capacity_people);
const plannedResidentialBuildings = sum(cityRows, row => row.planned_residential_buildings);
const plannedFacilityBuildings = sum(cityRows, row => row.planned_facility_building_demand_excluding_parks_bus_stops_metro);
const totalMainArea = sum(cityRows, row => row.main_area_km2_population_div_density);
const structureNational = structure.find(row => row.id === 'YD');
assert.equal(cityPopulation, 25000000);
assert.equal(districtPopulation, 25000000);
assert.equal(sum(allSettlements, node => node.population), 25000000);
assert.equal(allSettlements.length, 18138);
assert.equal(sampleRows.length, 63);
assert.deepEqual(samplePopulationParameters, [240000]);
assert.equal(finiteHousingBiasSamples, 63);
assert.ok(sampleRows.every(row => row.sample_housing_bias > 0));
assert.deepEqual(Object.fromEntries(['main','satellite','town','village','hamlet','dispersed'].map(kind => [kind, allSettlements.filter(node => node.kind === kind).length])), {
  main: 63, satellite: 49, town: 1451, village: 12000, hamlet: 3458, dispersed: 1117
});
assert.equal(plannedUnits, 10879469);
assert.equal(plannedCapacity, 25293445);
assert.equal(plannedResidentialBuildings, 3260072);
assert.equal(plannedFacilityBuildings, 3374342);
assert.equal(structureNational.population, 25000000);
assert.ok(Math.abs(totalMainArea - 2946.39553) < 0.0001);

const totals = [
  ['Total city rows', cityRows.length],
  ['Total district rows', districtRows.length],
  ['Candidate design area km²', rules.areaKm2],
  ['Land-use budget Σ km²', Object.values(rules.targetsKm2).reduce((n, area) => n + area, 0)],
  ['Administrative populations checked', `states=${population.filter(row => row.tier === 'state').length}; cities=${population.filter(row => row.tier === 'city').length}; districts=${population.filter(row => row.tier === 'district').length}`],
  ['National planned population', cityPopulation],
  ['Average design density, residents/km²', round(cityPopulation / rules.areaKm2, 6)],
  ['Main-city area Σ(population ÷ density), km²', round(totalMainArea, 6)],
  ['Planned required dwellings, reconstructed from each settlement', requiredDwellings],
  ['Planned housing units', plannedUnits],
  ['Planned unit surplus', plannedUnits - requiredDwellings],
  ['Planned capacity, people', plannedCapacity],
  ['Planned capacity surplus, people', plannedCapacity - cityPopulation],
  ['Planned residential buildings', plannedResidentialBuildings],
  ['Planned facility building demand, excluding parks/bus stops/metro', plannedFacilityBuildings],
  ['Planned building demand, same scope', plannedResidentialBuildings + plannedFacilityBuildings],
  ['World clock rate', `${rules.clockRate}x`],
  ['Map units per km', rules.unitsPerKm],
  ['National actual building and capacity totals', 'unknown: no national actual stock ledger']
];

const report = `# CITY-01: demand versus actual generation\n\n` +
  `**Status:** candidate design audit, not a production census.\n\n` +
  `This report reads all 63 files in \`design/world/cities/\`, their 296 district rows and settlement arrays, the population ledgers, the current \`development/world/planning.mjs\` adapter, and its downstream \`labSample()\` generator. The machine-readable tables are [city-demand-vs-actual.csv](city-demand-vs-actual.csv), [district-demand-vs-actual.csv](district-demand-vs-actual.csv), and [city-lab-samples.csv](city-lab-samples.csv).\n\n` +
  `## National totals checked\n\n| Measure | Result |\n|---|---:|\n${totals.map(([name, value]) => `| ${name} | ${value} |`).join('\n')}\n\n` +
  `The area check is the sum of each city’s main settlement population divided by that same settlement’s density. Stored footprint area is not used to compute any main-city area in this report. At six-decimal presentation precision, the total is ${totalMainArea.toFixed(6)} km² (design reference: 2,946.40 km²). The candidate scale metadata confirms a 350,000 km² land-use budget, 12 states, 63 cities, 296 districts, 25,000,000 residents, an average ${(cityPopulation / rules.areaKm2).toFixed(6)} residents/km², a 50x clock and 24,000 map units/km; 729×24,000 = 17,496,000 and 687×24,000 = 16,488,000.\n\n` +
  `## Demand-side deltas\n\n` +
  `The CSVs keep planned demand distinct from planned supply. \`planned_required_dwellings\` is reconstructed as Σ ceil(population ÷ household ÷ occupancy) over settlement rows because the published \`settlementColumns\` omits its intermediate \`requiredUnits\` field. \`planned_unit_surplus\` is planned housing units minus that required-dwelling demand. \`planned_capacity_surplus_people\` is planned resident capacity minus planned population. These are design buffers, not built inventory.\n\n` +
  `At city level, the reconstructed requirement is ${requiredDwellings.toLocaleString('en-US')} dwellings, the candidate plan supplies ${plannedUnits.toLocaleString('en-US')} housing units, and the plan carries ${ (plannedUnits-requiredDwellings).toLocaleString('en-US') } additional units. Planned capacity is ${plannedCapacity.toLocaleString('en-US')} people, ${ (plannedCapacity-cityPopulation).toLocaleString('en-US') } above the 25,000,000 design population. Candidate residential building demand is ${plannedResidentialBuildings.toLocaleString('en-US')} buildings; facility building demand is ${plannedFacilityBuildings.toLocaleString('en-US')} more under the ledger definition, which excludes parks, bus stops and metro from its building count.\n\n` +
  `## Actual generated entities and the national gap\n\n` +
  `All national actual building, housing-unit and resident-capacity cells in both demand tables are explicitly \`unknown\`, and their actual-minus-demand deltas are \`unknown\`. They are not zero: the current code does not expose a completed national built-stock census. The 63-row lab file records real entities returned by one isolated urban-core sample per city, but it is explicitly scoped to \`urban-core\` and \`national_stock_included=false\`; those samples have no district address crosswalk and cannot be summed into national stock. Each sample has a fixed population parameter of ${samplePopulationParameters[0].toLocaleString('en-US')}, ${sampleBuildingRange[0]}–${sampleBuildingRange[1]} instantiated buildings, ${sampleUnitRange[0].toLocaleString('en-US')}–${sampleUnitRange[1].toLocaleString('en-US')} residential dwellings and ${sampleJobRange[0].toLocaleString('en-US')}–${sampleJobRange[1].toLocaleString('en-US')} modeled jobs. The population parameter is not the city population in the dossier.\n\n` +
  `Evidence trail:\n\n` +
  `- \`development/world/planning.mjs:20-33\` reads district baselines and city dossiers as plans. At lines 35-46, \`labSample()\` calls \`generateCity()\` once with \`scope: 'urban-core'\`; its own comment says sample parcel counts do not enter the national census. The published \`settlementColumns\` omits \`requiredUnits\`, so the adapter now reconstructs it as ceil(population ÷ household ÷ occupancy) before calculating housing bias. All ${sampleRows.length} emitted samples now have finite, positive housing bias (${finiteHousingBiasSamples} finite). The sample remains one isolated preview per city rather than a national city build.\n` +
  `- \`site/city-lab-engine.mjs:188-228, 231-281\` creates actual sample building records from developed sample plots; residential unit counts and modeled jobs are per-building fields. These are the only directly countable generated building entities tied to the planner adapter.\n` +
  `- \`site/city2d-grid.js:4-6\` switches national dimensions, and \`site/city2d-cities.js:5-8\` selects 10 legacy cities or 63 national map cities. \`site/city2d-roam.js:75-87, 144-155\` makes procedural plots, while its \`expand()\` path caches only generated blocks on demand; the visible national map has no traversal-backed national entity ledger.\n` +
  `- \`site/city2d-nation.js\` uses seat geometry and area envelopes for urban footprints, not the candidate per-city housing or facility totals. There is no keyed join from its generated lots to the 63 dossiers’ district demand rows.\n\n` +
  `## Legacy 10-city and Ginkgo scope\n\n` +
  `The 63-city table flags the first 10 entries in \`site/city2d-cities.js\` as \`legacy10_city2d_block=true\`: ${cityOrder.slice(0, 10).map(id => `${id} ${cityById.get(id).city.name}`).join(', ')}. The Ginkgo district and the established ten-city block catalogue remain in scope for comparison; this report changes no map, building generator, layout, coordinates, identities, saves or candidate world data. The lab samples retain the warm Ginkgo generator identity through the existing \`building-ginkgo-*\` IDs.\n\n` +
  `## Limits and next evidence needed\n\n` +
  `A valid national actual delta requires a stable settlement/district-to-Place address join plus a complete snapshot of instantiated or persistently registered building entities, unit capacity, lifecycle state and sampling boundary. The current 10-city renderer and 63-city national mode render procedural blocks lazily, while the lab’s 63 sample calls are one bounded sample per city. Until that crosswalk and snapshot exist, district actuals and district actual deltas remain unknown.\n`;

mkdirSync(here, {recursive: true});
writeFileSync(join(here, 'city-demand-vs-actual.csv'), csv(cityRows));
writeFileSync(join(here, 'district-demand-vs-actual.csv'), csv(districtRows));
writeFileSync(join(here, 'city-lab-samples.csv'), csv(sampleRows));
writeFileSync(join(here, 'demand-versus-actual.md'), report);
console.log(`Wrote ${cityRows.length} city rows, ${districtRows.length} district rows, and ${sampleRows.length} isolated lab samples.`);
console.log(`Planned units ${plannedUnits}; reconstructed required dwellings ${requiredDwellings}; main area ${round(totalMainArea, 6)} km²; national actual stock unknown.`);
