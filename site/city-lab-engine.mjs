/**
 * Deterministic city evolution sandbox.
 *
 * This module is deliberately independent from the production account, bank,
 * election and map interfaces. A production adapter can inject the same
 * world-clock snapshot later without changing the state model.
 */

export const SCHEMA = 'xile-city-simulation-v1';
export const RATE = 50;
export const WORLD_DAY_MS = 86_400_000;
export const WORLD_YEAR_MS = WORLD_DAY_MS * 365;
export const CITY_SCALE = 50;
export const REGION_SCALE = 500;
export const MEGA_SCALE = 5000;
export const CITY_GRID = Object.freeze({ rows: 50, columns: 120, plotSpacingX: 22, plotSpacingZ: 32, plotWidth: 17, plotDepth: 23, plotCount: 6000, urbanRows: 15, urbanColumns: 40, suburbanRows: 30, suburbanColumns: 90, ruralTrackCount: 75 });
export const URBAN_GRID = Object.freeze({ rows: 15, columns: 40, plotSpacingX: 22, plotSpacingZ: 32, plotWidth: 17, plotDepth: 23, plotCount: 600, urbanRows: 15, urbanColumns: 40, suburbanRows: 15, suburbanColumns: 40, ruralTrackCount: 12 });
export const MEGA_GRID = Object.freeze({ rows: 150, columns: 400, plotSpacingX: 22, plotSpacingZ: 32, plotWidth: 17, plotDepth: 23, plotCount: 60000, urbanRows: 15, urbanColumns: 40, suburbanRows: 60, suburbanColumns: 240, ruralTrackCount: 750 });
const gridForScope = scope => scope === 'urban-core' ? URBAN_GRID : scope === 'mega' ? MEGA_GRID : CITY_GRID;
const scaleForScope = scope => scope === 'urban-core' ? CITY_SCALE : scope === 'mega' ? MEGA_SCALE : REGION_SCALE;
export const DEFAULT_SCENARIO = Object.freeze({ name: 'baseline', populationGrowth: 0.012, jobGrowth: 0.009, housingBias: 1, officeBias: 1, transitInvestment: 1 });

const STAGES = Object.freeze([
  'planned', 'entitled', 'site-prep', 'structure', 'fitout',
  'completed', 'active', 'maintenance', 'conversion', 'retired', 'demolition'
]);
const STAGE_ORDER = new Map(STAGES.map((stage, index) => [stage, index]));
const BUILT_STATUSES = new Set(['completed', 'active', 'maintenance']);
const VALID_USES = new Set(['residential', 'retail', 'office', 'education', 'healthcare', 'industrial', 'civic', 'park']);
const WORLD_MIN = 0;
const MAX_EVENTS = 20_000;
const MAX_PROJECTS = 3_000;
const MAX_BUILDINGS = 12_000;
const MAX_PLOTS = 100_000;
const BASE_POPULATION = 4_800 * CITY_SCALE;
const BASE_JOBS = 2_650 * CITY_SCALE;
const BASE_BUDGET = 48_000_000 * CITY_SCALE;
// The XLC main-settlement candidate uses a 2.319-person household and 94%
// occupancy. Keep these as explicit sandbox assumptions until Demand supplies
// an authoritative per-settlement household profile.
const HOUSEHOLD_SIZE = 2.319;
const TARGET_HOUSING_OCCUPANCY = 0.94;
const TARGET_JOB_OCCUPANCY = 0.86;
const APARTMENT_UNITS_PER_FLOOR = 4;
const JOBS_PER_COMMERCIAL_FLOOR = 6;

const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const int = (value, fallback = 0) => Number.isSafeInteger(value) ? value : fallback;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function hashSeed(seed) {
  let h = 2166136261;
  for (const char of String(seed)) {
    h ^= char.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function random(seed) {
  let state = hashSeed(seed) || 1;
  return () => {
    state = Math.imul(state ^ state >>> 16, 2246822519);
    state = Math.imul(state ^ state >>> 13, 3266489917);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}

function id(prefix, index) {
  return `${prefix}-${String(index).padStart(3, '0')}`;
}

function event(state, type, worldMs, details = {}) {
  const sequence = (state.eventSequence || 0) + 1;
  state.eventSequence = sequence;
  state.events.push({
    eventId: `event-${String(sequence).padStart(5, '0')}`,
    sequence,
    type,
    worldMs,
    ...details
  });
  if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
}

function initialRoads(grid = CITY_GRID) {
  const minX = -44;
  const minZ = -42;
  const maxX = minX + (grid.columns - 1) * grid.plotSpacingX + grid.plotWidth;
  const maxZ = minZ + (grid.rows - 1) * grid.plotSpacingZ + grid.plotDepth;
  const roads = [
    { roadId: 'road-ginkgo', kind: 'arterial', name: '银杏路', width: 14, points: [[0, -48], [0, 48]] },
    { roadId: 'road-qingshui', kind: 'collector', name: '晴水街', width: 9, points: [[-48, 0], [48, 0]] },
    { roadId: 'road-songying', kind: 'collector', name: '松影街', width: 8, points: [[-48, 30], [48, 30]] },
    { roadId: 'road-lane-north', kind: 'local', name: '银杏北巷', width: 6, points: [[-30, -48], [-30, 48]] },
    { roadId: 'road-lane-south', kind: 'local', name: '银杏南巷', width: 6, points: [[30, -48], [30, 48]] }
  ];
  for (let column = 0; column <= grid.columns; column += 1) {
    const x = minX - 2.5 + column * grid.plotSpacingX;
    roads.push({ roadId: `road-grid-v-${String(column).padStart(3, '0')}`, kind: column % 5 === 0 ? 'collector' : 'local', name: `区域纵路 ${column + 1}`, width: column % 5 === 0 ? 8 : 4, points: [[x, minZ - 18], [x, maxZ + 18]] });
  }
  for (let row = 0; row <= grid.rows; row += 1) {
    const z = minZ - 4.5 + row * grid.plotSpacingZ;
    roads.push({ roadId: `road-grid-h-${String(row).padStart(3, '0')}`, kind: row % 5 === 0 ? 'collector' : 'local', name: `区域横路 ${row + 1}`, width: row % 5 === 0 ? 8 : 4, points: [[minX - 18, z], [maxX + 18, z]] });
  }
  for (let index = 0; index < (grid.ruralTrackCount || 75); index += 1) {
    const row = index % (grid.rows - 1);
    const column = (index * 7) % (grid.columns - 1);
    const x0 = minX - 2.5 + column * grid.plotSpacingX;
    const x1 = minX - 2.5 + (column + 1) * grid.plotSpacingX;
    const z0 = minZ - 4.5 + row * grid.plotSpacingZ;
    const z1 = minZ - 4.5 + (row + 1) * grid.plotSpacingZ;
    roads.push({ roadId: `road-rural-track-${String(index + 1).padStart(3, '0')}`, kind: 'rural', name: `乡村连接线 ${index + 1}`, width: 3, points: [[x0, z0], [x1, z1]] });
  }
  return roads;
}

function terrainFor(row, column, rand, grid = CITY_GRID) {
  if (row < grid.urbanRows && column < grid.urbanColumns) return 'urban';
  if (row < grid.suburbanRows && column < grid.suburbanColumns) return rand() < .12 ? 'waterfront' : 'suburban';
  const selector = (row * 13 + column * 7) % 17;
  if (selector === 0 || selector === 1) return 'forest';
  if (selector === 2) return 'wetland';
  if (selector === 3 || selector === 4) return 'hill';
  if (selector === 5 || selector === 6) return 'waterfront';
  if (selector === 7 || selector === 8 || selector === 9) return 'farmland';
  return 'village';
}

function landUseFor(index, district, terrain, rand) {
  const originalUses = ['retail', 'office', 'residential', 'education', 'residential', 'civic', 'residential', 'healthcare', 'park', 'residential', 'office', 'retail'];
  if (index < originalUses.length) return originalUses[index];
  if (terrain === 'forest' || terrain === 'wetland' || terrain === 'hill' || terrain === 'waterfront') return 'park';
  if (district === 'urban-core') return originalUses[index % originalUses.length];
  if (district === 'suburban') {
    const options = ['residential', 'residential', 'residential', 'retail', 'education', 'park', 'civic'];
    return options[Math.floor(rand() * options.length)];
  }
  if (district === 'village') {
    const options = ['residential', 'residential', 'retail', 'civic', 'park'];
    return options[Math.floor(rand() * options.length)];
  }
  return terrain === 'farmland' ? 'park' : 'residential';
}

function initialPlots(seed, roads, grid = CITY_GRID) {
  const rand = random(`${seed}:plots`);
  const plots = [];
  const verticalRoads = roads.filter(road => road.roadId.startsWith('road-grid-v-'));
  let developedCount = 0;
  let number = 1;
  for (let row = 0; row < grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      const index = plots.length;
      const x = -44 + column * grid.plotSpacingX;
      const z = -42 + row * grid.plotSpacingZ;
      const district = row < grid.urbanRows && column < grid.urbanColumns ? 'urban-core' : row < grid.suburbanRows && column < grid.suburbanColumns ? 'suburban' : ((row * 13 + column * 7) % 17 < 10 ? 'rural' : 'village');
      const terrain = terrainFor(row, column, rand, grid);
      const landUse = landUseFor(index, district, terrain, rand);
      const originalFixture = index < 12;
      const developed = index < 8 || (!originalFixture && district === 'urban-core' && landUse !== 'park' && developedCount < 400) || (!originalFixture && district === 'suburban' && landUse !== 'park' && rand() < .18) || (!originalFixture && district === 'village' && landUse === 'residential' && rand() < .06);
      if (developed && landUse !== 'park') developedCount += 1;
      const nearest = verticalRoads.reduce((best, road) => {
        const distance = Math.abs(road.points[0][0] - (x + grid.plotWidth / 2));
        return !best || distance < best.distance ? { road, distance } : best;
      }, null);
      const accessRoadId = originalFixture ? (column % 4 < 2 ? 'road-lane-north' : 'road-lane-south') : nearest?.road.roadId || 'road-ginkgo';
      const zoning = landUse === 'park' ? (terrain === 'farmland' ? 'agricultural-protection' : `${terrain}-protection`) : district === 'urban-core' ? `${landUse}-mixed` : `${district}-${landUse}`;
      plots.push({
        plotId: id('plot-ginkgo', number++),
        bounds: { x, z, width: grid.plotWidth, depth: grid.plotDepth },
        landUse,
        terrain,
        district,
        area: grid.plotWidth * grid.plotDepth,
        zoning,
        ownerId: developed ? 'city-holdings' : null,
        developmentState: developed ? 'developed' : 'available',
        landValue: Math.round((district === 'urban-core' ? 320 : district === 'suburban' ? 210 : 90) + rand() * (district === 'urban-core' ? 480 : district === 'suburban' ? 260 : 120)),
        baseLandValue: 0,
        accessRoadId
      });
    }
  }
  plots.forEach(plot => { plot.baseLandValue = plot.landValue; });
  return plots;
}

function buildingOrdinal(plots, plotId) {
  const index = plots.findIndex(plot => plot.plotId === plotId);
  if (index < 0) return plots.length + 1;
  return plots.slice(0, index + 1).filter(plot => plot.landUse !== 'park').length;
}

function isDetachedResidential(plot) {
  return plot.landUse === 'residential' && ['rural', 'village'].includes(plot.district);
}

function buildingFor(plot, number, worldMs, rand, status = 'active', floorOverride = null) {
  const residentialFloorRoll = plot.landUse === 'residential' ? rand() : null;
  const generatedFloors = plot.landUse === 'park' ? 0 : plot.landUse === 'residential' ? (isDetachedResidential(plot) ? 2 : 4 + Math.floor(residentialFloorRoll * 5)) : plot.landUse === 'office' ? 5 + Math.floor(rand() * 7) : 2 + Math.floor(rand() * 3);
  const floors = Number.isSafeInteger(floorOverride) && floorOverride >= 0 ? floorOverride : generatedFloors;
  const detached = isDetachedResidential(plot);
  const mixedUse = plot.landUse === 'residential' && plot.zoning === 'residential-mixed';
  const hasCommercialUse = ['retail', 'office', 'education', 'healthcare', 'industrial'].includes(plot.landUse);
  const commercialFloors = hasCommercialUse ? floors : mixedUse ? 1 : 0;
  const residentialFloors = plot.landUse === 'residential' ? (mixedUse ? Math.max(0, floors - commercialFloors) : floors) : 0;
  const unitsPerFloor = plot.landUse === 'residential' ? (detached ? 1 : APARTMENT_UNITS_PER_FLOOR) : 0;
  // A detached home is one dwelling across the whole structure. Apartment
  // counts use dwelling floors only, so a mixed-use ground floor adds jobs.
  const units = detached ? 1 : residentialFloors * unitsPerFloor;
  const jobsPerFloor = commercialFloors > 0 ? JOBS_PER_COMMERCIAL_FLOOR : 0;
  const jobCapacity = commercialFloors * jobsPerFloor;
  const footprint = { x: plot.bounds.x + 1, z: plot.bounds.z + 1, width: plot.bounds.width - 2, depth: plot.bounds.depth - 2 };
  return {
    buildingId: id('building-ginkgo', number),
    plotId: plot.plotId,
    use: plot.landUse,
    status,
    stage: status,
    stageIndex: STAGE_ORDER.get(status),
    stageStartedWorldMs: worldMs,
    floors,
    height: floors ? 3.2 * floors : 0,
    footprint,
    entrances: floors ? [{ entranceId: `${id('building-ginkgo', number)}-main`, x: footprint.x + footprint.width / 2, z: footprint.z + footprint.depth, access: 'public' }] : [],
    dwellingType: plot.landUse === 'residential' ? detached ? 'detached' : mixedUse ? 'mixed-use-apartment' : 'apartment' : null,
    residentialFloors,
    unitsPerFloor,
    units,
    commercialFloors,
    jobsPerFloor,
    jobCapacity,
    jobs: jobCapacity,
    quality: Math.round((0.72 + rand() * 0.25) * 100) / 100,
    constructionCost: Math.round((plot.area * (floors || 1) * 480) / 100) * 100,
    ownerId: plot.ownerId,
    lastMaintainedWorldMs: worldMs,
    render: { lod: ['park', 'civic'].includes(plot.landUse) ? 'landmark' : 'procedural', materialVariant: Math.floor(rand() * 4) }
  };
}

function initialBuildings(seed, plots, startWorldMs) {
  const rand = random(`${seed}:buildings`);
  const buildings = [];
  plots.forEach(plot => {
    if (plot.developmentState !== 'developed' || plot.landUse === 'park') return;
    buildings.push(buildingFor(plot, buildingOrdinal(plots, plot.plotId), startWorldMs, rand));
  });
  return buildings;
}

function metricSnapshot(state) {
  const residential = state.buildings.filter(b => b.use === 'residential' && BUILT_STATUSES.has(b.status));
  const housingUnits = residential.reduce((sum, b) => sum + b.units, 0);
  // Capacity is counted from active, built entities only. Projects and reserved
  // plots are deliberately excluded until their buildings enter the stock.
  const jobCapacity = state.buildings.reduce((sum, b) => sum + (BUILT_STATUSES.has(b.status) ? (b.jobCapacity ?? b.jobs ?? 0) : 0), 0);
  return { housingUnits, jobCapacity };
}

function reconcileDemandCapacity(state) {
  const totals = metricSnapshot(state);
  const households = Math.max(0, int(state.metrics.households, 0));
  const jobs = Math.max(0, int(state.metrics.jobs, 0));
  const requiredHousingUnits = households ? Math.ceil(households / TARGET_HOUSING_OCCUPANCY) : 0;
  const occupiedHousingUnits = Math.min(totals.housingUnits, households);
  const vacantHousingUnits = Math.max(0, totals.housingUnits - households);
  const housingShortfall = Math.max(0, requiredHousingUnits - totals.housingUnits);
  const unhousedHouseholds = Math.max(0, households - totals.housingUnits);
  const vacantJobs = Math.max(0, totals.jobCapacity - jobs);
  const jobShortfall = Math.max(0, jobs - totals.jobCapacity);

  state.metrics.housingUnits = totals.housingUnits;
  state.metrics.requiredHousingUnits = requiredHousingUnits;
  state.metrics.occupiedHousingUnits = occupiedHousingUnits;
  state.metrics.vacantHousingUnits = vacantHousingUnits;
  state.metrics.housingShortfall = housingShortfall;
  state.metrics.unhousedHouseholds = unhousedHouseholds;
  state.metrics.residentCapacity = Math.round(totals.housingUnits * HOUSEHOLD_SIZE);
  state.metrics.targetResidentCapacity = Math.round(totals.housingUnits * TARGET_HOUSING_OCCUPANCY * HOUSEHOLD_SIZE);
  state.metrics.householdSize = HOUSEHOLD_SIZE;
  state.metrics.targetHousingOccupancy = TARGET_HOUSING_OCCUPANCY;
  state.metrics.occupancyRate = totals.housingUnits ? occupiedHousingUnits / totals.housingUnits : 0;
  state.metrics.housingVacancyRate = totals.housingUnits ? vacantHousingUnits / totals.housingUnits : 1;
  state.metrics.jobCapacity = totals.jobCapacity;
  state.metrics.vacantJobs = vacantJobs;
  state.metrics.jobShortfall = jobShortfall;
  state.metrics.jobVacancyRate = totals.jobCapacity ? vacantJobs / totals.jobCapacity : 0;
  state.metrics.housingDemand = clamp((households - totals.housingUnits * TARGET_HOUSING_OCCUPANCY) / Math.max(1, households), 0, 0.95);
  state.metrics.officeDemand = clamp((jobs - totals.jobCapacity * TARGET_JOB_OCCUPANCY) / Math.max(1, jobs), 0, 0.95);
  state.metrics.employmentRate = state.metrics.population > 0 ? clamp(jobs / state.metrics.population, 0, 0.98) : 0;
  return totals;
}

function createState({ seed = 'ginkgo-road-v1', cityId = 'ginkgo-lab', startWorldMs = 0, scenario = {}, scope = 'region' } = {}) {
  if (!Number.isSafeInteger(startWorldMs) || startWorldMs < WORLD_MIN) throw new RangeError('startWorldMs must be a non-negative integer');
  const grid = gridForScope(scope);
  const scale = scaleForScope(scope);
  const roads = initialRoads(grid);
  const plots = initialPlots(seed, roads, grid);
  const activeScenario = { ...DEFAULT_SCENARIO, ...scenario };
  const buildings = initialBuildings(seed, plots, startWorldMs);
  const state = {
    schema: SCHEMA,
    schemaVersion: 1,
    cityId,
    seed: String(seed),
    scope,
    scenario: activeScenario,
    lastWorldMs: startWorldMs,
    roads,
    plots,
    region: { scale, cityScale: CITY_SCALE, rows: grid.rows, columns: grid.columns, plotCount: grid.plotCount, urbanRows: grid.urbanRows, urbanColumns: grid.urbanColumns, suburbanRows: grid.suburbanRows, suburbanColumns: grid.suburbanColumns },
    buildings,
    projects: [],
    requests: {},
    events: [],
    eventSequence: 0,
    metrics: {
      population: 4_800 * scale,
      households: Math.round((4_800 * scale) / HOUSEHOLD_SIZE),
      jobs: 2_650 * scale,
      basePopulation: 4_800 * scale,
      baseJobs: 2_650 * scale,
      simulationStartWorldMs: startWorldMs,
      occupancyRate: TARGET_HOUSING_OCCUPANCY,
      housingDemand: 0,
      officeDemand: 0,
      publicBudget: 48_000_000 * scale,
      basePublicBudget: 48_000_000 * scale,
      taxRevenue: 0,
      constructionSpend: 0,
      infrastructureSpend: 0,
      employmentRate: 2_650 / 4_800,
      trafficDemand: 0,
      lastUpdatedWorldMs: startWorldMs
    }
  };
  reconcileDemandCapacity(state);
  event(state, 'city-created', startWorldMs, { cityId, seed: state.seed, roads: state.roads.length, plots: state.plots.length });
  buildings.forEach(building => event(state, 'building-active', startWorldMs, { buildingId: building.buildingId, plotId: building.plotId, use: building.use }));
  return state;
}

export function generateCity(options = {}) {
  return createState(options);
}

function assertClock(clock) {
  if (!clock || !Number.isSafeInteger(clock.worldMs) || clock.worldMs < WORLD_MIN) throw new TypeError('A valid world clock snapshot is required');
  if (clock.rate !== RATE) throw new RangeError(`city simulation requires the unified ${RATE}x world clock`);
  return clock;
}

function projectDuration(use, floors) {
  const base = { residential: 95, retail: 65, office: 120, education: 150, healthcare: 175, industrial: 85, civic: 135 }[use] || 100;
  return Math.round((base + floors * 10) * WORLD_DAY_MS);
}

function stageAt(project, worldMs) {
  const elapsed = Math.max(0, worldMs - project.startWorldMs);
  const total = project.durationWorldMs;
  const thresholds = [0, .08, .18, .62, .88, 1];
  const stageNames = ['planned', 'entitled', 'site-prep', 'structure', 'fitout', 'completed'];
  let index = 0;
  for (let i = 1; i < thresholds.length; i += 1) if (elapsed >= total * thresholds[i]) index = i;
  return { stage: stageNames[index], stageIndex: index, elapsed, complete: index === stageNames.length - 1 };
}

function availablePlot(state, requestedPlotId, use = null) {
  if (requestedPlotId) return state.plots.find(plot => plot.plotId === requestedPlotId && plot.developmentState === 'available' && (!use || plot.landUse === use));
  return state.plots.find(plot => plot.developmentState === 'available' && plot.landUse !== 'park' && (!use || plot.landUse === use));
}

function demandUse(state) {
  const households = Math.max(0, int(state.metrics.households, 0));
  const jobs = Math.max(0, int(state.metrics.jobs, 0));
  const housing = clamp((households - (state.metrics.housingUnits || 0) * TARGET_HOUSING_OCCUPANCY) / Math.max(1, households), 0, 1) * (state.scenario?.housingBias ?? 1);
  const office = clamp((jobs - (state.metrics.jobCapacity || 0) * TARGET_JOB_OCCUPANCY) / Math.max(1, jobs), 0, 1) * (state.scenario?.officeBias ?? 1);
  if (housing >= office && housing >= .12) return 'residential';
  if (office > housing && office >= .10) return 'office';
  return null;
}

function createProject(state, { requestId, plot, use, ownerId, worldMs, budget }) {
  const number = buildingOrdinal(state.plots, plot.plotId);
  const rand = random(`${state.seed}:${plot.plotId}:${number}`);
  const floors = use === 'residential' ? (isDetachedResidential(plot) ? 2 : 5 + Math.floor(rand() * 3)) : 6 + Math.floor(rand() * 4);
  const projectId = `project-${state.cityId}-${String(number).padStart(3, '0')}`;
  const cost = Math.round(plot.area * floors * (use === 'office' ? 720 : 560));
  if (budget < cost) return null;
  const project = {
    projectId,
    requestId,
    plotId: plot.plotId,
    use,
    ownerId: ownerId || 'city-development-fund',
    status: 'planned',
    stage: 'planned',
    stageIndex: 0,
    startWorldMs: worldMs,
    durationWorldMs: projectDuration(use, floors),
    budget: cost,
    floors,
    designQuality: Math.round((.7 + rand() * .25) * 100) / 100,
    buildingId: id('building-ginkgo', number),
    lastStageWorldMs: worldMs
  };
  state.projects.push(project);
  const plotIndex = state.plots.findIndex(item => item.plotId === plot.plotId);
  state.plots[plotIndex] = { ...plot, developmentState: 'reserved', reservedByProjectId: projectId, ownerId: project.ownerId };
  state.metrics.constructionSpend += cost;
  state.metrics.publicBudget = Math.max(0, state.metrics.basePublicBudget + state.metrics.taxRevenue - state.metrics.constructionSpend - state.metrics.infrastructureSpend);
  state.requests[requestId] = { requestId, projectId, accepted: true, receivedWorldMs: worldMs };
  event(state, 'construction-planned', worldMs, { projectId, buildingId: project.buildingId, plotId: project.plotId, use, budget: cost });
  return project;
}

export function requestConstruction(inputState, input = {}) {
  const state = clone(inputState);
  const requestId = typeof input.requestId === 'string' ? input.requestId.trim() : '';
  if (!requestId) throw new TypeError('requestId is required for idempotent construction requests');
  if (state.requests[requestId]) return { state, project: state.projects.find(project => project.projectId === state.requests[requestId].projectId) || null, replayed: true };
  const clock = assertClock({ worldMs: input.worldMs, rate: RATE });
  if (clock.worldMs < state.lastWorldMs) throw new RangeError('construction time cannot precede the saved city clock');
  const use = VALID_USES.has(input.use) ? input.use : null;
  if (!use || use === 'park') throw new RangeError('A developable building use is required');
  if (state.projects.length >= MAX_PROJECTS || state.buildings.length >= MAX_BUILDINGS) throw new Error('city capacity reached');
  const plot = availablePlot(state, input.plotId, use);
  if (!plot) {
    const requestedPlot = input.plotId ? state.plots.find(item => item.plotId === input.plotId) : null;
    const reason = requestedPlot?.developmentState === 'available' && requestedPlot.landUse !== use ? 'land-use-mismatch' : 'plot-unavailable';
    state.requests[requestId] = { requestId, accepted: false, receivedWorldMs: clock.worldMs, reason };
    event(state, 'construction-rejected', clock.worldMs, { requestId, reason });
    return { state, project: null, replayed: false };
  }
  const project = createProject(state, { requestId, plot, use, ownerId: input.ownerId, worldMs: clock.worldMs, budget: int(input.budget, state.metrics.publicBudget) });
  if (!project) {
    state.requests[requestId] = { requestId, accepted: false, receivedWorldMs: clock.worldMs, reason: 'budget-insufficient' };
    event(state, 'construction-rejected', clock.worldMs, { requestId, reason: 'budget-insufficient' });
  }
  return { state, project, replayed: false };
}

function recalculateTransport(state) {
  const capacity = state.roads.reduce((total, road) => total + road.width * road.points.slice(1).reduce((length, end, index) => {
    const start = road.points[index];
    return length + Math.hypot(end[0] - start[0], end[1] - start[1]);
  }, 0) * 2.5, 0);
  state.metrics.trafficCapacity = Math.round(capacity);
  // Regional roads serve a broad area, while congestion tracks the denser
  // urban service area where most demand is concentrated.
  state.metrics.effectiveTrafficCapacity = Math.max(1, Math.round(capacity / Math.max(1, REGION_SCALE / CITY_SCALE)));
  state.metrics.congestion = clamp(state.metrics.trafficDemand / state.metrics.effectiveTrafficCapacity, 0, 1.5);
}

function autonomousInfrastructure(state, fromWorldMs, toWorldMs) {
  const origin = state.metrics.simulationStartWorldMs;
  const plans = [
    { year: 3, roadId: 'road-ginkgo-west-extension', name: '银杏西延路', points: [[-48, 15], [-10, 15]], width: 7, cost: 1_200_000 },
    { year: 6, roadId: 'road-ginkgo-east-extension', name: '银杏东延路', points: [[10, 15], [60, 15]], width: 7, cost: 1_500_000 },
    { year: 9, roadId: 'road-suburban-north-connector', name: '北部郊区连接线', points: [[0, 48], [0, 320]], width: 8, cost: 2_400_000 },
    { year: 12, roadId: 'road-suburban-south-connector', name: '南部郊区连接线', points: [[0, -320], [0, -48]], width: 8, cost: 2_400_000 },
    { year: 18, roadId: 'road-rural-west-connector', name: '西部乡村干线', points: [[-600, 0], [-48, 0]], width: 6, cost: 3_200_000 },
    { year: 24, roadId: 'road-rural-east-connector', name: '东部乡村干线', points: [[48, 0], [2_600, 0]], width: 6, cost: 3_600_000 }
  ];
  plans.forEach(plan => {
    const due = origin + plan.year * WORLD_YEAR_MS;
    const cost = Math.round(plan.cost * (state.scenario?.transitInvestment ?? 1));
    if (fromWorldMs < due && toWorldMs >= due && state.metrics.congestion >= .3 && !state.roads.some(road => road.roadId === plan.roadId) && state.metrics.publicBudget >= cost) {
      state.roads.push({ roadId: plan.roadId, kind: 'collector', name: plan.name, width: plan.width, points: plan.points });
      state.metrics.infrastructureSpend += cost;
      state.metrics.publicBudget = Math.max(0, state.metrics.basePublicBudget + state.metrics.taxRevenue - state.metrics.constructionSpend - state.metrics.infrastructureSpend);
      recalculateTransport(state);
      event(state, 'road-opened', due, { roadId: plan.roadId, name: plan.name, cost, trafficCapacity: state.metrics.trafficCapacity });
    }
  });
}

function updateDemand(state, worldMs) {
  const years = Math.max(0, worldMs - state.metrics.simulationStartWorldMs) / WORLD_YEAR_MS;
  const growth = Math.min(0.18, years * (state.scenario?.populationGrowth ?? DEFAULT_SCENARIO.populationGrowth));
  state.metrics.population = Math.round(state.metrics.basePopulation * (1 + growth));
  state.metrics.households = Math.round(state.metrics.population / HOUSEHOLD_SIZE);
  state.metrics.jobs = Math.round(state.metrics.baseJobs * (1 + Math.min(.12, years * (state.scenario?.jobGrowth ?? DEFAULT_SCENARIO.jobGrowth))));
  reconcileDemandCapacity(state);
  state.metrics.trafficDemand = Math.round(state.metrics.population * .55 + state.metrics.jobs * .35);
  recalculateTransport(state);
  state.metrics.taxRevenue = Math.round(years * (state.metrics.population * 150 + state.metrics.jobs * 250));
  state.metrics.publicBudget = Math.max(0, state.metrics.basePublicBudget + state.metrics.taxRevenue - state.metrics.constructionSpend - state.metrics.infrastructureSpend);
  const demand = Math.max(state.metrics.housingDemand, state.metrics.officeDemand);
  state.plots.forEach(plot => {
    const roadAccess = plot.accessRoadId === 'road-ginkgo' ? 1.14 : plot.accessRoadId?.includes('lane') ? 1.04 : 1;
    plot.landValue = Math.round(plot.baseLandValue * (1 + Math.min(.2, years * .015) + demand * .18) * roadAccess);
  });
}

function evolveProject(state, project, worldMs) {
  const next = stageAt(project, worldMs);
  if (next.stage === project.stage) return;
  project.stage = next.stage;
  project.status = next.stage === 'completed' ? 'completed' : next.stage;
  project.stageIndex = next.stageIndex;
  project.lastStageWorldMs = worldMs;
  event(state, `project-${next.stage}`, worldMs, { projectId: project.projectId, buildingId: project.buildingId, plotId: project.plotId });
  if (next.complete) {
    const plot = state.plots.find(item => item.plotId === project.plotId);
    const building = {
      ...buildingFor(plot, Number(project.buildingId.slice(-3)), worldMs, random(`${state.seed}:${project.projectId}:building`), 'completed', project.floors),
      buildingId: project.buildingId,
      use: project.use,
      ownerId: project.ownerId,
      floors: project.floors,
      height: project.floors * 3.2,
      quality: project.designQuality,
      constructionCost: project.budget,
      stageStartedWorldMs: worldMs,
      entrances: [{ entranceId: `${project.buildingId}-main`, x: plot.bounds.x + plot.bounds.width / 2, z: plot.bounds.z + plot.bounds.depth - 1, access: project.use === 'office' ? 'permissioned' : 'public' }]
    };
    state.buildings.push(building);
    state.metrics.lastUpdatedWorldMs = worldMs;
    state.plots[state.plots.findIndex(item => item.plotId === plot.plotId)] = { ...plot, developmentState: 'developed', reservedByProjectId: null };
    event(state, 'building-completed', worldMs, { buildingId: building.buildingId, projectId: project.projectId, plotId: project.plotId, use: building.use });
  }
}

function autonomousProjects(state, fromWorldMs, toWorldMs) {
  const origin = state.metrics.simulationStartWorldMs;
  const firstYear = Math.max(1, Math.floor(Math.max(0, fromWorldMs - origin) / WORLD_YEAR_MS) + 1);
  const lastYear = Math.floor(Math.max(0, toWorldMs - origin) / WORLD_YEAR_MS);
  for (let year = firstYear; year <= lastYear; year += 1) {
    const requestId = `autonomous-${state.cityId}-${year}`;
    if (state.requests[requestId] || state.metrics.publicBudget < 2_000_000) continue;
    const use = demandUse(state);
    const plot = use ? availablePlot(state, null, use) : null;
    if (!use || !plot) continue;
    createProject(state, {
      requestId,
      plot,
      use,
      ownerId: 'city-development-fund',
      worldMs: origin + year * WORLD_YEAR_MS,
      budget: state.metrics.publicBudget
    });
  }
}

export function advanceCity(inputState, clock) {
  const state = clone(inputState);
  const snapshot = assertClock(clock);
  if (snapshot.worldMs < state.lastWorldMs) return { state, advanced: false, reason: 'clock-regressed' };
  if (snapshot.worldMs === state.lastWorldMs) return { state, advanced: false, reason: 'already-settled' };
  const elapsed = snapshot.worldMs - state.lastWorldMs;
  updateDemand(state, snapshot.worldMs);
  autonomousInfrastructure(state, state.lastWorldMs, snapshot.worldMs);
  recalculateTransport(state);
  autonomousProjects(state, state.lastWorldMs, snapshot.worldMs);
  state.projects.forEach(project => evolveProject(state, project, snapshot.worldMs));
  state.lastWorldMs = snapshot.worldMs;
  state.metrics.lastUpdatedWorldMs = snapshot.worldMs;
  state.buildings.forEach(building => {
    if (building.status === 'completed' && snapshot.worldMs > building.stageStartedWorldMs) {
      building.status = 'active';
      building.stage = 'active';
      building.stageIndex = STAGE_ORDER.get('active');
      event(state, 'building-in-use', snapshot.worldMs, { buildingId: building.buildingId, plotId: building.plotId });
    } else if (building.status === 'active' && snapshot.worldMs - building.lastMaintainedWorldMs >= WORLD_YEAR_MS * 5) {
      building.status = 'maintenance';
      building.stage = 'maintenance';
      building.stageIndex = STAGE_ORDER.get('maintenance');
      event(state, 'building-maintenance', snapshot.worldMs, { buildingId: building.buildingId, plotId: building.plotId });
    }
  });
  reconcileDemandCapacity(state);
  event(state, 'city-settled', snapshot.worldMs, { elapsedWorldMs: elapsed, population: state.metrics.population, housingDemand: state.metrics.housingDemand, officeDemand: state.metrics.officeDemand });
  return { state, advanced: true, elapsedWorldMs: elapsed };
}

export function advanceByRealSeconds(inputState, realSeconds) {
  if (!Number.isFinite(realSeconds) || realSeconds < 0) throw new RangeError('realSeconds must be non-negative');
  const worldMs = inputState.lastWorldMs + Math.round(realSeconds * RATE * 1000);
  return advanceCity(inputState, { worldMs, rate: RATE });
}

export function renderSnapshot(state) {
  return {
    schema: state.schema,
    cityId: state.cityId,
    scope: state.scope || 'region',
    region: clone(state.region || null),
    worldMs: state.lastWorldMs,
    roads: clone(state.roads),
    plots: clone(state.plots),
    buildings: clone(state.buildings),
    projects: clone(state.projects),
    metrics: clone(state.metrics)
  };
}

export function validateCity(input) {
  const errors = [];
  if (!input || input.schema !== SCHEMA) errors.push('schema');
  if (!input?.seed || !input?.cityId) errors.push('identity');
  if (!Number.isSafeInteger(input?.lastWorldMs) || input.lastWorldMs < 0) errors.push('lastWorldMs');
  if (!Array.isArray(input?.roads) || input.roads.length < 1) errors.push('roads');
  if (!Array.isArray(input?.plots) || input.plots.length < 1) errors.push('plots');
  if (!Array.isArray(input?.buildings) || !Array.isArray(input?.projects)) errors.push('entities');
  for (const road of input?.roads || []) {
    if (!road.roadId || !Array.isArray(road.points) || road.points.length < 2 || road.points.some(point => !Array.isArray(point) || point.length < 2 || !point.slice(0, 2).every(Number.isFinite))) errors.push(`road:${road.roadId}`);
  }
  if (input?.plots?.length > MAX_PLOTS || input?.buildings?.length > MAX_BUILDINGS || input?.projects?.length > MAX_PROJECTS) errors.push('capacity');
  const plotIds = new Set();
  for (const plot of input?.plots || []) {
    if (!plot.plotId || plotIds.has(plot.plotId)) errors.push(`plot-id:${plot.plotId}`);
    plotIds.add(plot.plotId);
    if (!VALID_USES.has(plot.landUse)) errors.push(`plot-use:${plot.plotId}`);
    const b = plot.bounds;
    if (!b || ![b.x, b.z, b.width, b.depth].every(Number.isFinite) || b.width <= 0 || b.depth <= 0) errors.push(`plot-bounds:${plot.plotId}`);
  }
  const buildingIds = new Set();
  for (const building of input?.buildings || []) {
    if (!building.buildingId || buildingIds.has(building.buildingId)) errors.push(`building-id:${building.buildingId}`);
    buildingIds.add(building.buildingId);
    if (!STAGE_ORDER.has(building.status) || !STAGE_ORDER.has(building.stage)) errors.push(`building-stage:${building.buildingId}`);
    if (!plotIds.has(building.plotId)) errors.push(`building-plot:${building.buildingId}`);
    const footprint = building.footprint;
    if (!footprint || ![footprint.x, footprint.z, footprint.width, footprint.depth].every(Number.isFinite)) errors.push(`building-footprint:${building.buildingId}`);
  }
  return { ok: errors.length === 0, errors };
}

export function serializeCity(state) {
  const checked = validateCity(state);
  if (!checked.ok) throw new Error(`invalid city state: ${checked.errors.join(',')}`);
  return JSON.stringify(state);
}

export function restoreCity(serialized) {
  const state = typeof serialized === 'string' ? JSON.parse(serialized) : clone(serialized);
  if (!state.scope) state.scope = state.region?.scale === CITY_SCALE ? 'urban-core' : state.region?.scale >= MEGA_SCALE ? 'mega' : 'region';
  if (!state.scenario) state.scenario = { ...DEFAULT_SCENARIO };
  else state.scenario = { ...DEFAULT_SCENARIO, ...state.scenario };
  if (!Number.isSafeInteger(state.eventSequence)) state.eventSequence = Math.max(0, ...(state.events || []).map(item => item.sequence || 0));
  const checked = validateCity(state);
  if (!checked.ok) throw new Error(`invalid city snapshot: ${checked.errors.join(',')}`);
  return state;
}

export const lifecycleStages = STAGES;
export const constants = Object.freeze({ SCHEMA, RATE, WORLD_DAY_MS, WORLD_YEAR_MS, CITY_SCALE, REGION_SCALE, MEGA_SCALE });
