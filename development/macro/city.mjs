/**
 * Xile macro city and regional simulation.
 *
 * This module is a deterministic, aggregate model. A region is represented by
 * statistical stocks and flows, never by a per-resident loop. Callers supply
 * the authoritative world period key and any cross-system flows. Replaying a
 * period key returns the same receipt and does not apply a second settlement.
 */

export const CITY_SCHEMA = 'xile-city/1';
export const CITY_DAY_MS = 86_400_000;
export const YEAR_DAYS = 365;

const finite = (value) => typeof value === 'number' && Number.isFinite(value);
const integer = (value) => Number.isSafeInteger(value);
const nonNegative = (value) => finite(value) && value >= 0;
const nonNegativeInt = (value) => integer(value) && value >= 0;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const round = (value) => Math.max(0, Math.round(value));
const floor = (value) => Math.max(0, Math.floor(value));
const clone = (value) => structuredClone(value);

const DEFAULT_FLOWS = Object.freeze({
  birthsPerThousandYear: 10,
  deathsPerThousandYear: 7,
  inMigrationPerThousandYear: 2,
  outMigrationPerThousandYear: 1
});

const DEFAULT_FACILITIES = Object.freeze({
  schools: { capacity: 0, enrolled: 0, quality: 0.75 },
  hospitals: { beds: 0, occupiedBeds: 0, quality: 0.75 },
  care: { capacity: 0, users: 0, quality: 0.7 }
});

const DEFAULT_UTILITIES = Object.freeze({
  waterCapacity: 0,
  waterDemand: 0,
  energyCapacity: 0,
  energyDemand: 0,
  communicationsCapacity: 0,
  reliability: 0.95
});

const DEFAULT_INFRASTRUCTURE = Object.freeze({
  roadKm: 0,
  railKm: 0,
  transitCapacity: 0,
  transitDemand: 0,
  condition: 0.8,
  maintenanceBacklog: 0
});

function asNonNegative(value, fallback = 0) {
  return nonNegative(value) ? value : fallback;
}

function asInt(value, fallback = 0) {
  return nonNegativeInt(value) ? value : fallback;
}

function normaliseFacilities(value, population) {
  const source = value && typeof value === 'object' ? value : {};
  const schools = source.schools || {};
  const hospitals = source.hospitals || {};
  const care = source.care || {};
  return {
    schools: {
      capacity: asInt(schools.capacity),
      enrolled: asInt(schools.enrolled),
      quality: clamp(asNonNegative(schools.quality, 0.75), 0, 1)
    },
    hospitals: {
      beds: asInt(hospitals.beds),
      occupiedBeds: asInt(hospitals.occupiedBeds),
      quality: clamp(asNonNegative(hospitals.quality, 0.75), 0, 1)
    },
    care: {
      capacity: asInt(care.capacity),
      users: asInt(care.users),
      quality: clamp(asNonNegative(care.quality, 0.7), 0, 1)
    }
  };
}

function normaliseRegion(input, index) {
  if (!input || typeof input !== 'object') throw new TypeError('region must be an object');
  const id = typeof input.id === 'string' && /^[a-z0-9][a-z0-9_-]{1,63}$/i.test(input.id)
    ? input.id : `region-${index + 1}`;
  const population = asInt(input.population);
  const avgHouseholdSize = clamp(asNonNegative(input.avgHouseholdSize, 2.7), 1, 8);
  const households = asInt(input.households, round(population / avgHouseholdSize));
  const housingUnits = asInt(input.housingUnits, Math.max(households, population ? round(population / 2.7) : 0));
  const jobs = asInt(input.jobs);
  const employed = clamp(asInt(input.employed, Math.min(jobs, round(population * 0.58))), 0, Math.max(jobs, population));
  const facilities = normaliseFacilities(input.facilities, population);
  const utilities = { ...DEFAULT_UTILITIES, ...(input.utilities || {}) };
  for (const key of Object.keys(DEFAULT_UTILITIES)) utilities[key] = asNonNegative(utilities[key], DEFAULT_UTILITIES[key]);
  utilities.reliability = clamp(utilities.reliability, 0, 1);
  const infrastructure = { ...DEFAULT_INFRASTRUCTURE, ...(input.infrastructure || {}) };
  for (const key of Object.keys(DEFAULT_INFRASTRUCTURE)) infrastructure[key] = asNonNegative(infrastructure[key], DEFAULT_INFRASTRUCTURE[key]);
  infrastructure.condition = clamp(infrastructure.condition, 0, 1);
  return {
    id,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : id,
    population,
    households,
    avgHouseholdSize,
    housingUnits,
    occupiedHousingUnits: clamp(asInt(input.occupiedHousingUnits, households), 0, housingUnits),
    jobs,
    employed,
    unemployed: Math.max(0, Math.min(population, jobs - employed)),
    medianRent: asNonNegative(input.medianRent, 0),
    wageIndex: asNonNegative(input.wageIndex, 100),
    costOfLivingIndex: asNonNegative(input.costOfLivingIndex, 100),
    facilities,
    utilities,
    infrastructure,
    lastFlows: { births: 0, deaths: 0, inMigration: 0, outMigration: 0 },
    lastInvestment: { housing: 0, roads: 0, transit: 0, water: 0, energy: 0, schools: 0, hospitals: 0 },
    lastService: { housingPressure: 0, schoolUtilisation: 0, hospitalUtilisation: 0, utilityPressure: 0 }
  };
}

function defaultRegions() {
  return [
    { id: 'central', name: '中央区', population: 120000, housingUnits: 47000, jobs: 72000, employed: 67000,
      medianRent: 920, facilities: { schools: { capacity: 20000 }, hospitals: { beds: 1800 }, care: { capacity: 5000 } },
      utilities: { waterCapacity: 145000, energyCapacity: 180000, communicationsCapacity: 160000 },
      infrastructure: { roadKm: 480, railKm: 68, transitCapacity: 80000, transitDemand: 70000 } },
    { id: 'harbor', name: '南湾区', population: 76000, housingUnits: 29000, jobs: 41000, employed: 37000,
      medianRent: 720, facilities: { schools: { capacity: 13000 }, hospitals: { beds: 900 }, care: { capacity: 3200 } },
      utilities: { waterCapacity: 95000, energyCapacity: 110000, communicationsCapacity: 100000 },
      infrastructure: { roadKm: 350, railKm: 30, transitCapacity: 42000, transitDemand: 35000 } },
    { id: 'ridge', name: '北岭区', population: 48000, housingUnits: 20500, jobs: 21000, employed: 19000,
      medianRent: 560, facilities: { schools: { capacity: 9000 }, hospitals: { beds: 500 }, care: { capacity: 1900 } },
      utilities: { waterCapacity: 64000, energyCapacity: 70000, communicationsCapacity: 68000 },
      infrastructure: { roadKm: 290, railKm: 12, transitCapacity: 18000, transitDemand: 15000 } }
  ];
}

export function createCityState({ regions = defaultRegions(), worldMs = 0, country = 'xile' } = {}) {
  if (!Array.isArray(regions) || regions.length === 0 || regions.length > 10000) throw new RangeError('regions required');
  if (!integer(worldMs) || worldMs < 0) throw new RangeError('worldMs must be a non-negative integer');
  const rows = regions.map(normaliseRegion);
  const ids = new Set();
  for (const row of rows) {
    if (ids.has(row.id)) throw new RangeError('duplicate region id');
    ids.add(row.id);
  }
  return {
    schema: CITY_SCHEMA,
    country: typeof country === 'string' && country ? country : 'xile',
    lastWorldMs: worldMs,
    lastPeriodKey: null,
    regions: rows,
    history: [],
    receipts: {}
  };
}

function flowFor(region, source, months) {
  const explicit = source?.flows || source?.demography || {};
  const rates = { ...DEFAULT_FLOWS, ...(source?.rates || {}) };
  const annualScale = months / 12;
  const value = (name, rateName) => {
    if (integer(explicit[name]) && explicit[name] >= 0) return explicit[name];
    return round(region.population * clamp(asNonNegative(rates[rateName], DEFAULT_FLOWS[rateName]), 0, 1000) / 1000 * annualScale);
  };
  const births = value('births', 'birthsPerThousandYear');
  const deaths = value('deaths', 'deathsPerThousandYear');
  const inMigration = value('inMigration', 'inMigrationPerThousandYear');
  const outMigration = value('outMigration', 'outMigrationPerThousandYear');
  return { births, deaths: Math.min(deaths, region.population + births), inMigration, outMigration: Math.min(outMigration, region.population + births + inMigration) };
}

function investmentFor(source) {
  const investment = source?.investment || {};
  const names = ['housing', 'roads', 'transit', 'water', 'energy', 'schools', 'hospitals'];
  return Object.fromEntries(names.map((name) => [name, asNonNegative(investment[name], 0)]));
}

function applyRegion(region, source = {}, months = 1) {
  const flows = flowFor(region, source, months);
  const investment = investmentFor(source);
  const economy = source?.economy || {};
  const gdpGrowth = finite(economy.gdpGrowthRate) ? clamp(economy.gdpGrowthRate, -0.25, 0.25) : 0;
  const jobGrowth = finite(economy.jobGrowthRate) ? clamp(economy.jobGrowthRate, -0.25, 0.25) : gdpGrowth * 0.55;
  const wageGrowth = finite(economy.wageGrowthRate) ? clamp(economy.wageGrowthRate, -0.25, 0.25) : gdpGrowth * 0.4;
  const newPopulation = region.population + flows.births + flows.inMigration - flows.deaths - flows.outMigration;
  const householdTarget = round(newPopulation / region.avgHouseholdSize);
  const newHousingUnits = floor(investment.housing / 100_000);
  const housingRemoval = floor(Math.max(0, region.infrastructure.maintenanceBacklog - investment.roads) / 1_000_000);
  const housingUnits = Math.max(0, region.housingUnits + newHousingUnits - housingRemoval);
  const households = Math.max(0, householdTarget);
  const occupiedHousingUnits = Math.min(housingUnits, households);
  const housingPressure = households > 0 ? clamp(households / Math.max(1, housingUnits), 0, 3) : 0;
  const rentGrowth = clamp((housingPressure - 0.88) * 0.08 - newHousingUnits / Math.max(1, housingUnits) * 0.04, -0.04, 0.08);
  const jobsFromGrowth = round(region.jobs * jobGrowth * months / 12);
  const jobsFromInvestment = floor(investment.housing / 250_000) + floor(investment.roads / 500_000) + floor(investment.transit / 400_000);
  const jobs = Math.max(0, region.jobs + jobsFromGrowth + jobsFromInvestment);
  const workingPopulation = round(newPopulation * clamp(asNonNegative(economy.workingAgeRate, 0.64), 0.35, 0.85));
  const targetEmploymentRate = clamp(asNonNegative(economy.employmentRate, region.employed / Math.max(1, region.population * 0.64)), 0.1, 0.98);
  const employed = Math.min(jobs, workingPopulation, Math.max(0, round(workingPopulation * targetEmploymentRate)));
  const unemployed = Math.max(0, workingPopulation - employed);
  const medianRent = Math.max(0, region.medianRent * (1 + rentGrowth));
  const wageIndex = Math.max(0, region.wageIndex * (1 + wageGrowth * months / 12));
  const costOfLivingIndex = Math.max(0, region.costOfLivingIndex * (1 + (gdpGrowth * 0.45 + rentGrowth * 0.55) * months / 12));

  const schoolCapacity = region.facilities.schools.capacity + floor(investment.schools / 50_000);
  const hospitalBeds = region.facilities.hospitals.beds + floor(investment.hospitals / 100_000);
  const careCapacity = region.facilities.care.capacity + floor(investment.hospitals / 150_000);
  const schoolDemand = round(newPopulation * clamp(asNonNegative(economy.schoolAgeRate, 0.17), 0, 0.4));
  const hospitalDemand = round(newPopulation * clamp(asNonNegative(economy.hospitalUseRate, 0.012), 0, 0.2));
  const careDemand = round(newPopulation * clamp(asNonNegative(economy.careUseRate, 0.035), 0, 0.25));
  const schoolUtilisation = schoolDemand / Math.max(1, schoolCapacity);
  const hospitalUtilisation = hospitalDemand / Math.max(1, hospitalBeds);
  const serviceStrain = clamp((schoolUtilisation + hospitalUtilisation) / 2, 0, 2);
  const qualityDelta = clamp((investment.schools + investment.hospitals) / 2_000_000 - Math.max(0, serviceStrain - 1) * 0.02, -0.08, 0.08);
  const facilities = {
    schools: { capacity: schoolCapacity, enrolled: Math.min(schoolCapacity, schoolDemand), quality: clamp(region.facilities.schools.quality + qualityDelta, 0, 1) },
    hospitals: { beds: hospitalBeds, occupiedBeds: Math.min(hospitalBeds, hospitalDemand), quality: clamp(region.facilities.hospitals.quality + qualityDelta, 0, 1) },
    care: { capacity: careCapacity, users: Math.min(careCapacity, careDemand), quality: clamp(region.facilities.care.quality + qualityDelta * 0.7, 0, 1) }
  };

  const utilityDemandFactor = newPopulation / Math.max(1, region.population);
  const utilities = {
    waterCapacity: region.utilities.waterCapacity + floor(investment.water / 20_000),
    waterDemand: round(Math.max(region.utilities.waterDemand, newPopulation * 0.18) * utilityDemandFactor),
    energyCapacity: region.utilities.energyCapacity + floor(investment.energy / 30_000),
    energyDemand: round(Math.max(region.utilities.energyDemand, newPopulation * 0.55) * utilityDemandFactor),
    communicationsCapacity: Math.max(region.utilities.communicationsCapacity, round(newPopulation * 0.8)),
    reliability: clamp(region.utilities.reliability + (investment.water + investment.energy) / 3_000_000 - Math.max(0, utilityDemandFactor - 1) * 0.02, 0, 1)
  };
  const utilityPressure = (utilities.waterDemand / Math.max(1, utilities.waterCapacity) + utilities.energyDemand / Math.max(1, utilities.energyCapacity)) / 2;

  const maintenanceCost = Math.round((region.infrastructure.roadKm * 850 + region.infrastructure.railKm * 8_000) * months);
  const maintenanceSpend = Math.min(investment.roads, maintenanceCost + region.infrastructure.maintenanceBacklog);
  const deterioration = clamp((maintenanceCost - maintenanceSpend) / Math.max(1, maintenanceCost) * 0.025, -0.03, 0.025);
  const infrastructure = {
    roadKm: region.infrastructure.roadKm + investment.roads / 1_000_000 * 10,
    railKm: region.infrastructure.railKm + investment.transit / 2_000_000,
    transitCapacity: region.infrastructure.transitCapacity + floor(investment.transit / 20_000),
    transitDemand: round(newPopulation * 0.42),
    condition: clamp(region.infrastructure.condition - deterioration + maintenanceSpend / Math.max(1, maintenanceCost) * 0.01, 0, 1),
    maintenanceBacklog: Math.max(0, region.infrastructure.maintenanceBacklog + maintenanceCost - maintenanceSpend)
  };

  return {
    ...region,
    population: newPopulation,
    households,
    housingUnits,
    occupiedHousingUnits,
    jobs,
    employed,
    unemployed,
    medianRent,
    wageIndex,
    costOfLivingIndex,
    facilities,
    utilities,
    infrastructure,
    lastFlows: flows,
    lastInvestment: investment,
    lastService: {
      housingPressure,
      schoolUtilisation,
      hospitalUtilisation,
      utilityPressure
    }
  };
}

function validateRegion(region) {
  const required = ['population', 'households', 'housingUnits', 'occupiedHousingUnits', 'jobs', 'employed', 'unemployed'];
  if (!region || typeof region !== 'object' || typeof region.id !== 'string' || required.some((key) => !nonNegativeInt(region[key]))) throw new Error('invalid city region stock');
  if (region.occupiedHousingUnits > region.housingUnits || region.employed > region.jobs || region.unemployed > region.population) throw new Error('invalid city capacity');
  const f = region.facilities;
  if (!f || f.schools.enrolled > f.schools.capacity || f.hospitals.occupiedBeds > f.hospitals.beds || f.care.users > f.care.capacity) throw new Error('invalid facility capacity');
  if (!region.utilities || !region.infrastructure || !finite(region.infrastructure.condition)) throw new Error('invalid utility or infrastructure state');
}

export function validateCityState(state) {
  if (!state || state.schema !== CITY_SCHEMA || !integer(state.lastWorldMs) || state.lastWorldMs < 0 || !Array.isArray(state.regions)) throw new Error('invalid city state');
  const ids = new Set();
  for (const region of state.regions) {
    if (ids.has(region.id)) throw new Error('duplicate city region');
    ids.add(region.id);
    validateRegion(region);
  }
  if (!Array.isArray(state.history) || typeof state.receipts !== 'object') throw new Error('invalid city history');
  return true;
}

export function advanceCityPeriod(previous, { periodKey, worldMs, months = 1, regions = {}, economy = {}, investment = {} } = {}) {
  validateCityState(previous);
  if (typeof periodKey !== 'string' || !periodKey || periodKey.length > 80) throw new RangeError('periodKey required');
  if (!integer(worldMs) || worldMs < previous.lastWorldMs) throw new RangeError('worldMs must be monotone');
  if (!finite(months) || months <= 0 || months > 12) throw new RangeError('months out of range');
  const oldReceipt = previous.receipts[periodKey];
  if (oldReceipt) return { state: clone(previous), applied: false, receipt: clone(oldReceipt) };
  const next = clone(previous);
  next.lastWorldMs = worldMs;
  next.lastPeriodKey = periodKey;
  next.regions = next.regions.map((region) => applyRegion(region, {
    ...(regions[region.id] || {}),
    economy: { ...economy, ...(regions[region.id]?.economy || {}) },
    investment: { ...investment, ...(regions[region.id]?.investment || {}) }
  }, months));
  const national = nationalSummary(next);
  const receipt = Object.freeze({ periodKey, worldMs, months, regionCount: next.regions.length, population: national.population, jobs: national.jobs, employed: national.employed });
  next.receipts[periodKey] = receipt;
  next.history.push({ periodKey, worldMs, population: national.population, households: national.households, jobs: national.jobs, employed: national.employed, housingUnits: national.housingUnits, gdpGrowthRate: finite(economy.gdpGrowthRate) ? clamp(economy.gdpGrowthRate, -0.25, 0.25) : 0 });
  if (next.history.length > 240) next.history.splice(0, next.history.length - 240);
  validateCityState(next);
  return { state: next, applied: true, receipt: clone(receipt) };
}

function sumRows(rows, key) { return rows.reduce((total, row) => total + asNonNegative(row[key], 0), 0); }

export function nationalSummary(state) {
  validateCityState(state);
  const rows = state.regions;
  const population = sumRows(rows, 'population');
  const households = sumRows(rows, 'households');
  const housingUnits = sumRows(rows, 'housingUnits');
  const jobs = sumRows(rows, 'jobs');
  const employed = sumRows(rows, 'employed');
  const unemployed = sumRows(rows, 'unemployed');
  const weighted = (key, denominator = population) => denominator ? rows.reduce((sum, row) => sum + row[key] * row.population, 0) / denominator : 0;
  return {
    country: state.country,
    worldMs: state.lastWorldMs,
    population,
    households,
    housingUnits,
    occupiedHousingUnits: sumRows(rows, 'occupiedHousingUnits'),
    jobs,
    employed,
    unemployed,
    employmentRate: employed / Math.max(1, employed + unemployed),
    unemploymentRate: unemployed / Math.max(1, employed + unemployed),
    housingPressure: households / Math.max(1, housingUnits),
    medianRent: weighted('medianRent'),
    wageIndex: weighted('wageIndex'),
    costOfLivingIndex: weighted('costOfLivingIndex'),
    schoolCapacity: rows.reduce((sum, row) => sum + row.facilities.schools.capacity, 0),
    schoolEnrolled: rows.reduce((sum, row) => sum + row.facilities.schools.enrolled, 0),
    hospitalBeds: rows.reduce((sum, row) => sum + row.facilities.hospitals.beds, 0),
    hospitalOccupiedBeds: rows.reduce((sum, row) => sum + row.facilities.hospitals.occupiedBeds, 0),
    waterCapacity: sumRows(rows.map((r) => ({ waterCapacity: r.utilities.waterCapacity })), 'waterCapacity'),
    waterDemand: sumRows(rows.map((r) => ({ waterDemand: r.utilities.waterDemand })), 'waterDemand'),
    energyCapacity: sumRows(rows.map((r) => ({ energyCapacity: r.utilities.energyCapacity })), 'energyCapacity'),
    energyDemand: sumRows(rows.map((r) => ({ energyDemand: r.utilities.energyDemand })), 'energyDemand'),
    infrastructureCondition: population ? rows.reduce((sum, row) => sum + row.infrastructure.condition * row.population, 0) / population : 0
  };
}

export function regionSummary(state, regionId) {
  validateCityState(state);
  const row = state.regions.find((region) => region.id === regionId);
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    population: row.population,
    households: row.households,
    jobs: row.jobs,
    employed: row.employed,
    unemployed: row.unemployed,
    housingUnits: row.housingUnits,
    occupiedHousingUnits: row.occupiedHousingUnits,
    housingPressure: row.lastService.housingPressure,
    medianRent: row.medianRent,
    wageIndex: row.wageIndex,
    costOfLivingIndex: row.costOfLivingIndex,
    school: { ...row.facilities.schools },
    hospital: { ...row.facilities.hospitals },
    utilities: { ...row.utilities },
    infrastructure: { ...row.infrastructure }
  };
}

export function microSnapshot(state, regionId) {
  const row = state.regions.find((region) => region.id === regionId);
  if (!row) return null;
  return {
    schema: 'xile-city-micro-snapshot/1',
    worldMs: state.lastWorldMs,
    regionId: row.id,
    population: row.population,
    jobs: row.jobs,
    employmentRate: row.employed / Math.max(1, row.employed + row.unemployed),
    medianRent: row.medianRent,
    costOfLivingIndex: row.costOfLivingIndex,
    housingAvailability: Math.max(0, row.housingUnits - row.occupiedHousingUnits),
    schoolCapacity: row.facilities.schools.capacity,
    hospitalBeds: row.facilities.hospitals.beds,
    transitCapacity: row.infrastructure.transitCapacity,
    transitDemand: row.infrastructure.transitDemand,
    utilityReliability: row.utilities.reliability,
    publicServiceQuality: (row.facilities.schools.quality + row.facilities.hospitals.quality + row.facilities.care.quality) / 3
  };
}
