/**
 * Candidate-only adapter from the offline GEO population tables to the
 * national macro district baseline. These rows are planning inputs, not an
 * approved production census and never use voter, station, or identity data.
 */
import { readFileSync } from 'node:fs';
import { APPROVED_TERRITORY_ROWS, TERRITORY_COUNTS, validateApprovedTerritoryRows } from './territories/registry.mjs';

export const CANDIDATE_DISTRICT_INPUT_SCHEMA = 'xile-macro-candidate-district-input/1';
export const CANDIDATE_DISTRICT_INPUT_STATUS = 'candidate';
export const CANDIDATE_DEMAND_FIXTURE_SCHEMA = 'xile-macro-candidate-demand-fixture/1';
export const GEO_DESIGN_VERSION = 'XL-GEO-1.0-rc1';
export const INITIAL_POPULATION = 25_000_000;
export const CANDIDATE_DEMAND_FIELD_UNITS = Object.freeze({
  residents: 'persons',
  urban: 'persons',
  rural: 'persons',
  core: 'persons',
  jobs: 'positions',
  units: 'dwelling-units',
  ruralHouseholds: 'households'
});

const STRUCTURE_FIELDS = Object.freeze(['urban', 'rural', 'main', 'satellite', 'town', 'village', 'hamlet', 'dispersed']);
const AGE_SHARES = Object.freeze({ '0-4': 0.08, '5-14': 0.14, '15-24': 0.14, '25-44': 0.34, '45-64': 0.20, '65-79': 0.07, '80+': 0.03 });
const freezeDeep = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freezeDeep(child);
  }
  return value;
};

let cachedSources;
function loadDefaultSources() {
  if (cachedSources) return cachedSources;
  const read = name => JSON.parse(readFileSync(new URL(`../../design/world/${name}.json`, import.meta.url), 'utf8'));
  cachedSources = {
    territories: read('territories'),
    population: read('population'),
    structure: read('population-structure'),
    macroRegions: read('regions')
  };
  return cachedSources;
}

function fail(message) {
  throw new TypeError(message);
}

function nonNegativeInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) fail(`${label} must be a non-negative safe integer`);
  return value;
}

function indexRows(rows, label, expectedCount) {
  if (!Array.isArray(rows)) fail(`${label} rows must be an array`);
  if (rows.length !== expectedCount) fail(`${label} row count mismatch`);
  const indexed = new Map();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id) fail(`${label} row is invalid`);
    if (indexed.has(row.id)) {
      const tier = row.tier ?? APPROVED_TERRITORY_ROWS.find(item => item.id === row.id)?.tier;
      fail(`duplicate ${tier === 'district' ? 'district' : 'territory'} in ${label}: ${row.id}`);
    }
    indexed.set(row.id, row);
  }
  return indexed;
}

function requireEveryTerritory(indexed, label) {
  for (const territory of APPROVED_TERRITORY_ROWS) {
    if (!indexed.has(territory.id)) fail(`${label} is missing territory ${territory.id}`);
  }
  for (const id of indexed.keys()) {
    if (!APPROVED_TERRITORY_ROWS.some(territory => territory.id === id)) fail(`${label} contains unknown territory ${id}`);
  }
}

function validateTerritorySource(rows) {
  validateApprovedTerritoryRows();
  const supplied = indexRows(rows, 'GEO territory', TERRITORY_COUNTS.total);
  requireEveryTerritory(supplied, 'GEO territory table');
  for (const expected of APPROVED_TERRITORY_ROWS) {
    const actual = supplied.get(expected.id);
    if (actual.parentId !== expected.parentId || actual.tier !== expected.tier || actual.name !== expected.name) {
      fail(`GEO territory lineage mismatch: ${expected.id}`);
    }
  }
  const counts = { federal: 0, state: 0, city: 0, district: 0 };
  for (const row of rows) counts[row.tier] += 1;
  for (const tier of Object.keys(counts)) {
    if (counts[tier] !== TERRITORY_COUNTS[tier]) fail(`GEO territory count mismatch: ${tier}`);
  }
  return supplied;
}

/** Deterministically allocate whole residents to the candidate age cohorts. */
function ageGroupsFor(population) {
  const entries = Object.entries(AGE_SHARES).map(([id, share], index) => {
    const exact = population * share;
    const count = Math.floor(exact);
    return { id, index, count, remainder: exact - count };
  });
  let remaining = population - entries.reduce((sum, entry) => sum + entry.count, 0);
  const order = [...entries].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let index = 0; index < remaining; index += 1) order[index].count += 1;
  return Object.fromEntries(entries.map(({ id, count }) => [id, count]));
}

function readStructureRow(row, id) {
  const result = {};
  for (const key of ['population', ...STRUCTURE_FIELDS]) result[key] = nonNegativeInteger(row[key], `${id}.${key}`);
  if (result.urban + result.rural !== result.population) fail(`administrative population does not equal urban + rural: ${id}`);
  if (result.main + result.satellite + result.town !== result.urban) fail(`urban settlement total mismatch: ${id}`);
  if (result.village + result.hamlet + result.dispersed !== result.rural) fail(`rural settlement total mismatch: ${id}`);
  const urbanRate = row.urbanRate;
  if (!Number.isFinite(urbanRate) || urbanRate < 0 || urbanRate > 1) fail(`${id}.urbanRate is invalid`);
  if (result.population > 0 && Math.abs(urbanRate - result.urban / result.population) > 1e-8) fail(`${id}.urbanRate mismatch`);
  return { ...result, urbanRate };
}

function sumRows(rows, fields) {
  return Object.fromEntries(fields.map(field => [field, rows.reduce((sum, row) => sum + row[field], 0)]));
}

/**
 * Read the 372-row GEO territory, population, and structure tables; validate
 * every administrative parent against its children; and emit the 296 leaf
 * rows expected by the macro population and territory adapters.
 * `sources` is injectable for focused validation tests; production callers
 * should use the checked-in offline candidate data with no arguments.
 */
export function buildCandidateDistrictPopulationInput(sources = {}) {
  const defaults = loadDefaultSources();
  const territoryRows = sources.territories ?? defaults.territories;
  const populationRows = sources.population ?? defaults.population;
  const structureRows = sources.structure ?? defaults.structure;
  const macroRows = sources.macroRegions ?? defaults.macroRegions;

  validateTerritorySource(territoryRows);
  const populationById = indexRows(populationRows, 'GEO population', TERRITORY_COUNTS.total);
  const structureById = indexRows(structureRows, 'GEO population structure', TERRITORY_COUNTS.total);
  const macroById = indexRows(macroRows, 'GEO macro region', TERRITORY_COUNTS.total);
  requireEveryTerritory(populationById, 'GEO population table');
  requireEveryTerritory(structureById, 'GEO population structure table');
  requireEveryTerritory(macroById, 'GEO macro region table');

  const sourceRows = new Map();
  for (const territory of APPROVED_TERRITORY_ROWS) {
    const census = populationById.get(territory.id);
    const structure = structureById.get(territory.id);
    const macro = macroById.get(territory.id);
    if (census.parentId !== territory.parentId || census.tier !== territory.tier || census.name !== territory.name) {
      fail(`GEO population lineage mismatch: ${territory.id}`);
    }
    if (macro.parentId !== territory.parentId || macro.tier !== territory.tier || macro.name !== territory.name) {
      fail(`GEO macro lineage mismatch: ${territory.id}`);
    }
    const population = nonNegativeInteger(census.population, `${territory.id}.population`);
    const shape = readStructureRow(structure, territory.id);
    if (shape.population !== population) fail(`population structure total mismatch: ${territory.id}`);
    if (macro.population !== population) fail(`GEO macro population mismatch: ${territory.id}`);
    for (const field of STRUCTURE_FIELDS) {
      if (macro[field] !== shape[field]) fail(`GEO macro population structure mismatch: ${territory.id}.${field}`);
    }

    const row = {
      id: territory.id,
      parentId: territory.parentId,
      tier: territory.tier,
      name: territory.name,
      population,
      ...Object.fromEntries(STRUCTURE_FIELDS.map(field => [field, shape[field]])),
      urbanRate: shape.urbanRate,
      ageGroups: territory.tier === 'district' ? ageGroupsFor(population) : null,
      baselineStatus: CANDIDATE_DISTRICT_INPUT_STATUS
    };
    if (Number.isFinite(census.areaKm2)) row.areaKm2 = census.areaKm2;
    if (territory.tier === 'district') {
      row.housingUnits = nonNegativeInteger(macro.housingUnits, `${territory.id}.housingUnits`);
      row.jobs = nonNegativeInteger(macro.jobs, `${territory.id}.jobs`);
      row.employed = nonNegativeInteger(macro.employed, `${territory.id}.employed`);
      if (row.employed > row.jobs || row.employed > row.population) fail(`employment exceeds capacity: ${territory.id}`);
      if (!Number.isFinite(macro.medianRent) || macro.medianRent < 0) fail(`${territory.id}.medianRent is invalid`);
      row.medianRent = macro.medianRent;
      // The GEO files do not specify migration. The isolated starting point is
      // deliberately stationary; migrations require explicit later events.
      row.populationRates = { annualMigrationRate: 0, annualOutMigrationRate: 0 };
    }
    sourceRows.set(row.id, row);
  }

  const childrenByParent = new Map();
  for (const row of sourceRows.values()) {
    if (row.parentId === null) continue;
    if (!childrenByParent.has(row.parentId)) childrenByParent.set(row.parentId, []);
    childrenByParent.get(row.parentId).push(row);
  }
  const calculated = new Map([...sourceRows].map(([id, row]) => [id, { ...row, ageGroups: row.ageGroups ? { ...row.ageGroups } : null }]));
  for (const territory of [...APPROVED_TERRITORY_ROWS].reverse()) {
    const row = calculated.get(territory.id);
    if (row.tier === 'district') continue;
    const children = childrenByParent.get(row.id) ?? [];
    if (children.length === 0) fail(`administrative territory has no children: ${row.id}`);
    const childRows = children.map(child => calculated.get(child.id));
    for (const field of ['population', ...STRUCTURE_FIELDS]) {
      const total = childRows.reduce((sum, child) => sum + child[field], 0);
      if (total !== row[field]) fail(`parent population total mismatch: ${row.id}.${field}`);
      row[field] = total;
    }
    row.ageGroups = Object.fromEntries(Object.keys(AGE_SHARES).map(id => [id,
      childRows.reduce((sum, child) => sum + child.ageGroups[id], 0)]));
    row.urbanRate = row.population === 0 ? 0 : row.urban / row.population;
  }

  const hierarchy = APPROVED_TERRITORY_ROWS.map(({ id }) => calculated.get(id));
  const districts = hierarchy.filter(row => row.tier === 'district').map(row => ({
    ...row,
    // Include the macro scale values only on actual districts. Parent rows are
    // derived population aggregates rather than duplicated economic baselines.
    housingUnits: sourceRows.get(row.id).housingUnits,
    jobs: sourceRows.get(row.id).jobs,
    employed: sourceRows.get(row.id).employed,
    medianRent: sourceRows.get(row.id).medianRent,
    populationRates: { ...sourceRows.get(row.id).populationRates }
  }));
  const federal = hierarchy.find(row => row.tier === 'federal');
  if (federal.population !== INITIAL_POPULATION) fail(`national population must equal ${INITIAL_POPULATION}`);
  if (districts.length !== TERRITORY_COUNTS.district) fail('district population queue must contain 296 districts');
  const summary = {
    territories: hierarchy.length,
    states: hierarchy.filter(row => row.tier === 'state').length,
    cities: hierarchy.filter(row => row.tier === 'city').length,
    districts: districts.length,
    population: federal.population,
    urban: federal.urban,
    rural: federal.rural,
    main: federal.main,
    satellite: federal.satellite,
    town: federal.town,
    village: federal.village,
    hamlet: federal.hamlet,
    dispersed: federal.dispersed,
    migration: { inMigration: 0, outMigration: 0, netMigration: 0 }
  };
  if (summary.urban + summary.rural !== INITIAL_POPULATION) fail('national urban/rural population mismatch');
  const leafTotals = sumRows(districts, ['population', ...STRUCTURE_FIELDS]);
  for (const field of ['population', ...STRUCTURE_FIELDS]) {
    if (leafTotals[field] !== federal[field]) fail(`district population total mismatch: ${field}`);
  }

  return freezeDeep({
    schema: CANDIDATE_DISTRICT_INPUT_SCHEMA,
    status: CANDIDATE_DISTRICT_INPUT_STATUS,
    productionApproved: false,
    worldDesignVersion: GEO_DESIGN_VERSION,
    sources: {
      territories: 'design/world/territories.json',
      population: 'design/world/population.json',
      structure: 'design/world/population-structure.json',
      macroRegions: 'design/world/regions.json'
    },
    summary,
    hierarchy,
    districts
  });
}

/**
 * Emit the isolated Demand contract rows from the GEO candidate baseline.
 * `ruralHouseholds` is a household count, not people or housing units. The
 * checked-in candidate sources do not contain a measured household count, so
 * its value remains null and is never inferred from voters, population, or
 * required dwelling units.
 */
export function buildCandidateDemandFixture(sources = {}, { period = '2026-01' } = {}) {
  if (typeof period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
    fail('candidate Demand period must use YYYY-MM');
  }
  const input = buildCandidateDistrictPopulationInput(sources);
  const districts = input.districts.map(row => ({
    districtId: row.id,
    period,
    residents: row.population,
    urban: row.urban,
    rural: row.rural,
    core: row.main,
    jobs: row.jobs,
    units: row.housingUnits,
    ruralHouseholds: null,
    ruralHouseholdsStatus: 'unknown',
    baselineStatus: CANDIDATE_DISTRICT_INPUT_STATUS
  }));
  const summary = {
    districts: districts.length,
    residents: districts.reduce((total, row) => total + row.residents, 0),
    urban: districts.reduce((total, row) => total + row.urban, 0),
    rural: districts.reduce((total, row) => total + row.rural, 0),
    core: districts.reduce((total, row) => total + row.core, 0),
    ruralHouseholds: null,
    ruralHouseholdsStatus: 'unknown'
  };
  if (summary.residents !== INITIAL_POPULATION || summary.residents !== summary.urban + summary.rural) {
    fail('candidate Demand population does not conserve the 25,000,000-person baseline');
  }
  return freezeDeep({
    schema: CANDIDATE_DEMAND_FIXTURE_SCHEMA,
    version: 1,
    sourceRevision: input.worldDesignVersion,
    period,
    status: CANDIDATE_DISTRICT_INPUT_STATUS,
    productionApproved: false,
    fieldUnits: CANDIDATE_DEMAND_FIELD_UNITS,
    fieldDefinitions: {
      core: 'Main-settlement residents, measured in persons.',
      units: 'Candidate dwelling units; this is not a household count.',
      ruralHouseholds: 'Count of rural resident households; null means no household-count source was provided.'
    },
    sources: {
      population: input.sources.population,
      structure: input.sources.structure,
      housingUnits: input.sources.macroRegions,
      ruralHouseholds: null
    },
    summary,
    districts
  });
}
