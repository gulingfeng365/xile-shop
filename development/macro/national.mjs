/**
 * Xile national macro orchestrator.
 *
 * This module is the single period boundary for aggregate population, economy,
 * fiscal, human-capital, city and statistics kernels. It consumes an
 * authoritative world-clock sample supplied by the caller. The fixed 50x
 * multiplier is an invariant here, while calendar conversion follows the
 * existing UTC+08 world-clock rule.
 */
import { createPopulationState, advancePopulation, populationSummary, assertPopulationInvariant, AGE_BANDS } from './population.mjs';
import { createEconomy, advanceMonth, recordTransaction, validateEconomy } from './economy.mjs';
import { createFiscalState, applyFiscalPeriod, validateFiscalState, summarizeFiscalState } from './fiscal.mjs';
import { createHumanCapitalState, advanceHumanCapital, validateHumanCapitalState, summarizeHumanCapital } from './human-capital.mjs';
import { createCityState, advanceCityPeriod, nationalSummary as citySummary, validateCityState, microSnapshot } from './city.mjs';
import { createEnvironmentState, advanceEnvironmentPeriod, summaryEnvironment, validateState as validateEnvironmentState } from './environment.mjs';
import { createPublicSafetyState, advancePublicSafety, publicSafetySummary, validatePublicSafetyState } from './public-safety.mjs';
import { createFoodSystem, advanceFoodMonth, foodSummary, validateFoodSystem } from './food-system.mjs';
import { createHouseholdState, advanceHouseholdMonth, householdSummary, validateHouseholdState } from './households.mjs';
import { createHousingMarket, advanceHousingMonth, housingSummary, validateHousingMarket } from './housing-market.mjs';
import { createTransportState, advanceTransportMonth, transportSummary, validateTransportState } from './transport-logistics.mjs';
import { createGovernanceState, advanceGovernancePeriod, governanceSummary, validateGovernanceState } from './governance.mjs';
import { periodFor, stableHash, consistencyReport, validateState as validateStatisticsState } from './statistics.mjs';

export const NATIONAL_SCHEMA = 'xile-national-macro/1';
export const WORLD_RATE = 50;
export const WORLD_OFFSET_MS = 8 * 60 * 60 * 1000;
export const WORLD_DAY_MS = 86_400_000;
const MAX_PERIODS_PER_CALL = 240;
const INDUSTRIES = Object.freeze([
  ['agriculture', '农业'], ['manufacturing', '制造业'], ['services', '服务业'], ['construction', '建筑业']
]);
const clone = value => structuredClone(value);
const integer = (value, fallback = 0) => Number.isSafeInteger(value) ? value : fallback;
const round = value => Math.round(Number.isFinite(value) ? value : 0);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const sum = values => values.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
const nonNegative = value => Math.max(0, Number.isFinite(value) ? value : 0);
function assert(condition, message) { if (!condition) throw new TypeError(message); }

function parseMonth(key) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(key));
  if (!match) throw new RangeError(`invalid month period: ${key}`);
  return { year: Number(match[1]), month: Number(match[2]) };
}
function monthKey(year, month) {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
function nextMonth(key, offset = 1) {
  const { year, month } = parseMonth(key);
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return monthKey(date.getUTCFullYear(), date.getUTCMonth() + 1);
}
function monthEndWorldMs(key) {
  const { year, month } = parseMonth(key);
  return Date.UTC(year, month, 1) - WORLD_OFFSET_MS - 1;
}
function monthStartWorldMs(key) {
  const { year, month } = parseMonth(key);
  return Date.UTC(year, month - 1, 1) - WORLD_OFFSET_MS;
}
function monthsBetween(from, to) {
  const a = parseMonth(from), b = parseMonth(to);
  return (b.year - a.year) * 12 + b.month - a.month;
}
function ageGroupsFor(population) {
  const total = Math.max(0, round(population));
  const shares = [0.08, 0.14, 0.14, 0.34, 0.20, 0.07, 0.03];
  const groups = {};
  let allocated = 0;
  AGE_BANDS.forEach((band, index) => {
    const value = index === AGE_BANDS.length - 1 ? total - allocated : round(total * shares[index]);
    groups[band.id] = Math.max(0, value);
    allocated += groups[band.id];
  });
  return groups;
}
function defaultRegions(config) {
  const rows = Array.isArray(config?.regions) && config.regions.length ? config.regions : [
    { id: 'central', name: '中央区', population: 120000, housingUnits: 47000, jobs: 72000, employed: 67000, medianRent: 920 },
    { id: 'harbor', name: '南湾区', population: 76000, housingUnits: 29000, jobs: 41000, employed: 37000, medianRent: 720 },
    { id: 'ridge', name: '北岭区', population: 48000, housingUnits: 20500, jobs: 21000, employed: 19000, medianRent: 560 }
  ];
  const ids = new Set();
  return rows.map((row, index) => {
    const id = String(row.id ?? `region-${index + 1}`);
    assert(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(id), 'invalid region id');
    assert(!ids.has(id), `duplicate region ${id}`); ids.add(id);
    const population = Math.max(0, round(row.population ?? 0));
    const jobs = Math.max(0, round(row.jobs ?? population * 0.5));
    const employed = clamp(round(row.employed ?? Math.min(jobs, population * 0.56)), 0, Math.min(jobs, population));
    return { ...clone(row), id, name: String(row.name ?? id), population, jobs, employed,
      housingUnits: Math.max(0, round(row.housingUnits ?? population / 2.7)),
      medianRent: nonNegative(row.medianRent ?? 0), wageIndex: nonNegative(row.wageIndex ?? 100),
      costOfLivingIndex: nonNegative(row.costOfLivingIndex ?? 100), ageGroups: row.ageGroups ? clone(row.ageGroups) : ageGroupsFor(population) };
  });
}
function buildPopulation(regions, startWorldMs, seed) {
  return createPopulationState({ seed, worldMs: startWorldMs, regions: regions.map(row => ({
    id: row.id, name: row.name, population: row.population, ageGroups: row.ageGroups,
    householdSize: row.avgHouseholdSize ?? 2.7, rates: row.populationRates,
    education: { attainment: row.educationAttainment ?? 0.55 },
    labour: { participation: row.labourParticipation ?? 0.63, employment: row.employmentRate ?? 0.94 }
  })) });
}
function buildCity(regions, startWorldMs, country) {
  return createCityState({ worldMs: startWorldMs, country, regions: regions.map(row => ({ ...row,
    facilities: row.facilities ?? { schools: { capacity: Math.max(1, round(row.population * 0.16)) }, hospitals: { beds: Math.max(1, round(row.population * 0.012)) }, care: { capacity: Math.max(1, round(row.population * 0.035)) } },
    utilities: row.utilities ?? { waterCapacity: Math.max(1, round(row.population * 1.2)), energyCapacity: Math.max(1, round(row.population * 1.4)), communicationsCapacity: Math.max(1, round(row.population * 0.8)) },
    infrastructure: row.infrastructure ?? { roadKm: Math.max(1, round(row.population / 250)), railKm: Math.max(0, round(row.population / 1800)), transitCapacity: Math.max(1, round(row.population * 0.35)), transitDemand: Math.max(1, round(row.population * 0.30)) }
  })) });
}
function buildEconomy(regions, startPeriod) {
  const enterprises = [];
  for (const row of regions) for (const [industry, name] of INDUSTRIES) {
    const employees = Math.max(1, round(row.employed / INDUSTRIES.length));
    enterprises.push({ id: `${row.id}-${industry}`, name: `${row.name}${name}企业`, industry, region: row.id,
      employees, wage: 12, productivity: 1.1, capacity: employees * 1.1, price: 1, unitCost: 0.45, cash: 10_000_000, fixedAssets: 5_000_000 });
  }
  const households = { population: sum(regions.map(row => row.population)), laborForce: sum(regions.map(row => Math.round(row.population * 0.63))),
    employed: sum(regions.map(row => row.employed)), avgWage: 12, consumption: sum(regions.map(row => row.employed * 12 * 0.65)), disposableIncome: sum(regions.map(row => row.employed * 12)) };
  return createEconomy({ currency: '联邦币', periodKey: startPeriod, households, enterprises });
}
function humanPopulationFrom(regions) {
  const groups = regions.reduce((acc, row) => { const a = row.ageGroups;
    acc.children += (a['0-4'] ?? 0) + (a['5-14'] ?? 0); acc.workingAge += (a['15-24'] ?? 0) + (a['25-44'] ?? 0) + (a['45-64'] ?? 0); acc.olderAdults += (a['65-79'] ?? 0) + (a['80+'] ?? 0); return acc;
  }, { children: 0, workingAge: 0, olderAdults: 0 });
  return { ...groups, primaryAge: Math.round(groups.children * 0.58), secondaryAge: Math.round(groups.children * 0.42), tertiaryAge: Math.round(groups.workingAge * 0.18), total: groups.children + groups.workingAge + groups.olderAdults, lifeExpectancy: 75 };
}
function humanFacilities(city) {
  const rows = city.regions, schoolCapacity = sum(rows.map(row => row.facilities.schools.capacity)), beds = sum(rows.map(row => row.facilities.hospitals.beds));
  return { schools: { primary: Math.max(1, round(schoolCapacity * 0.58 / 25)), secondary: Math.max(1, round(schoolCapacity * 0.42 / 22)), tertiary: Math.max(1, round(schoolCapacity * 0.18 / 18)) },
    teachers: { primary: Math.max(1, round(schoolCapacity * 0.58 / 25)), secondary: Math.max(1, round(schoolCapacity * 0.42 / 22)), tertiary: Math.max(1, round(schoolCapacity * 0.18 / 18)) },
    hospitals: Math.max(1, beds / 12), beds: Math.max(1, beds), clinicians: Math.max(1, beds / 8), researchInstitutes: Math.max(1, Math.round(rows.length * 2)) };
}
function buildFiscal(startWorldMs) { return createFiscalState({ currency: '联邦币', treasuryCash: 1_000_000_000, worldMs: startWorldMs }); }

function reportState(state, periodKey, worldMs, flows, fiscalReceipt) {
  const pop = populationSummary(state.population), city = citySummary(state.city), econ = state.economy.indicators;
  const fiscal = summarizeFiscalState(state.fiscal), publicSpending = fiscalReceipt?.expenditure ?? 0;
  const environment = summaryEnvironment(state.environment), safety = publicSafetySummary(state.publicSafety);
  const food = foodSummary(state.food), households = householdSummary(state.households);
  const housing = housingSummary(state.housing), transport = transportSummary(state.transport), governance = governanceSummary(state.governance);
  const investment = econ.investment ?? 0, exports = econ.exports ?? 0, imports = econ.imports ?? 0;
  const gdp = round((econ.consumption ?? 0) + investment + publicSpending + exports - imports);
  const regions = state.city.regions.map(row => ({ id: row.id, name: row.name, total: row.population, population: row.population, employment: row.employed, unemployed: row.unemployed, housingStock: row.housingUnits, averageWage: row.wageIndex, priceIndex: row.costOfLivingIndex }));
  const laborForce = pop.labourForce;
  const employment = Math.min(laborForce, Math.max(0, round(econ.employment ?? pop.employed)));
  return { schema: 'xile-national-state/1', periodKey, worldMs, revision: state.revision,
    population: { total: city.population, population: city.population, births: flows?.births ?? 0, deaths: flows?.deaths ?? 0, inMigration: flows?.inMigration ?? 0, outMigration: flows?.outMigration ?? 0, laborForce: pop.labourForce, employment: pop.employed, regions },
    economy: { gdp, nominalGdp: econ.nominalGdp ?? gdp, realGdp: econ.realGdp ?? gdp, consumption: econ.consumption ?? 0, investment, publicSpending, exports, imports, employment, laborForce, unemployment: Math.max(0, laborForce - employment), wages: econ.averageWage ?? 0, priceIndex: econ.cpi ?? 100, taxRevenue: econ.taxRevenue ?? 0 },
    fiscal: { revenue: fiscalReceipt?.revenue ?? 0, spending: publicSpending, publicSpending, balance: (fiscalReceipt?.revenue ?? 0) - publicSpending, taxRevenue: fiscalReceipt?.taxRevenue ?? 0, publicDebt: fiscal.debtPrincipal, cashBalance: fiscal.treasuryCash, publicInvestment: fiscalReceipt?.publicInvestment ?? 0 },
    education: { students: sum(Object.values(state.humanCapital.education.enrollment)), graduates: sum(Object.values(state.humanCapital.education.graduates)), averageYears: state.humanCapital.education.averageYears, technologyLevel: state.humanCapital.research.technologyLevel },
    health: { patients: state.humanCapital.health.treated, lifeExpectancy: state.humanCapital.health.lifeExpectancy, quality: state.humanCapital.health.index, untreated: state.humanCapital.health.untreated },
    infrastructure: { housingStock: city.housingUnits, schoolCapacity: city.schoolCapacity, hospitalBeds: city.hospitalBeds, energyCapacity: city.energyCapacity, waterCapacity: city.waterCapacity, infrastructureCondition: city.infrastructureCondition },
    development: { qualityOfLife: clamp(round(state.humanCapital.health.index * 40 + (1 - city.housingPressure) * 20 + city.infrastructureCondition * 40), 0, 100), technologyLevel: state.humanCapital.research.technologyLevel, urbanisation: city.population ? 1 : 0 },
    environment,
    publicSafety: safety,
    food,
    households,
    housing,
    transport,
    governance,
    events: state.events.slice(-20) };
}
function fiscalInputs(state, regions, options) {
  const cityById = new Map(state.city.regions.map(row => [row.id, row])), econ = state.economy.indicators;
  return regions.map(row => { const city = cityById.get(row.id);
    const wageBase = round((city?.employed ?? row.employed) * (econ.averageWage || 12));
    const corporateProfit = round(sum(Object.values(state.economy.enterprises).filter(e => e.region === row.id).map(e => Math.max(0, e.lastProfit))));
    const totalPopulation = Math.max(1, state.city.regions.reduce((n, x) => n + x.population, 0));
    const consumption = round((city?.population ?? row.population) * (econ.consumption || 0) / totalPopulation);
    const projects = options.projectsByRegion?.[row.id] ?? [];
    return { regionId: row.id, population: city?.population ?? row.population, wageBase, corporateProfit, consumption, propertyValue: round((city?.housingUnits ?? 0) * (city?.medianRent ?? 0) * 12), unemployed: city?.unemployed ?? 0, pension: round((city?.population ?? 0) * 0.12), disability: round((city?.population ?? 0) * 0.02), hardship: round((city?.population ?? 0) * 0.01), projects: projects.map(project => ({ projectId: String(project.projectId), cost: round(project.cost) })) };
  });
}
function humanInput(state, periodKey, city, fiscalReceipt, popSummaryValue, options) {
  const total = popSummaryValue.population, perCapita = state.fiscal.config.perCapitaSpending;
  const funding = { education: round(options.humanFunding?.education ?? total * perCapita.education), health: round(options.humanFunding?.health ?? total * perCapita.health), research: round(options.humanFunding?.research ?? total * 2), socialProtection: round(options.humanFunding?.socialProtection ?? total * 4), infrastructure: round(options.humanFunding?.infrastructure ?? fiscalReceipt?.publicInvestment ?? 0) };
  const population = humanPopulationFrom(state.city.regions.map(row => ({ ...row, ageGroups: state.population.regions.find(p => p.id === row.id)?.ageGroups ?? ageGroupsFor(row.population) })));
  return { periodKey, population, fiscal: funding, facilities: humanFacilities(city), labor: { laborDemand: state.economy.indicators.employment, averageSkillDemand: state.humanCapital.employment.averageSkill || 0.5, employed: state.economy.indicators.employment, trainingCapacity: funding.education }, healthShock: options.healthShock };
}
function periodSnapshot(state, periodKey, worldMs, flows, fiscalReceipt) {
  const snapshot = reportState(state, periodKey, worldMs, flows, fiscalReceipt);
  const previous = state.history.at(-1)?.state ?? null;
  const check = consistencyReport(snapshot, { previous, ledger: state.fiscal.ledger.map(entry => ({ ...entry, id: entry.entryId })) });
  if (!check.ok) throw new Error(`macro consistency failed: ${check.errors.join('; ')}`);
  return snapshot;
}
function validateNationalState(state) {
  assert(state?.schema === NATIONAL_SCHEMA, 'invalid national schema'); assert(state.worldRate === WORLD_RATE, 'world rate must remain 50x');
  assert(Number.isSafeInteger(state.lastWorldMs) && state.lastWorldMs >= 0, 'invalid national world time'); assert(typeof state.lastPeriodKey === 'string', 'missing national period'); parseMonth(state.lastPeriodKey);
  assert(Number.isSafeInteger(state.revision) && state.revision >= 1, 'invalid national revision'); assert(Array.isArray(state.history) && state.history.length <= 240, 'invalid macro history');
  assertPopulationInvariant(state.population); validateEconomy(state.economy); validateFiscalState(state.fiscal); validateHumanCapitalState(state.humanCapital); validateCityState(state.city); validateEnvironmentState(state.environment); validatePublicSafetyState(state.publicSafety); validateFoodSystem(state.food); validateHouseholdState(state.households); validateHousingMarket(state.housing); validateTransportState(state.transport); validateGovernanceState(state.governance); if (state.latest) validateStatisticsState(state.latest); return true;
}
export { validateNationalState };

export function createNationalState(options = {}) {
  const startWorldMs = integer(options.worldMs, monthStartWorldMs(options.startPeriod ?? '2026-01')); assert(startWorldMs >= 0, 'worldMs must be non-negative');
  const startPeriod = options.startPeriod ?? periodFor(startWorldMs, 'month'); parseMonth(startPeriod); const regions = defaultRegions(options); const country = String(options.country ?? 'xile');
  const population = buildPopulation(regions, startWorldMs, options.seed ?? 'xile-national-v1'), city = buildCity(regions, startWorldMs, country), economy = buildEconomy(regions, startPeriod), fiscal = buildFiscal(startWorldMs);
  const populationBaseline = populationSummary(population);
  const environment = createEnvironmentState({ worldMs: startWorldMs, startPeriod, country, energy: options.energy, resources: options.resources, environment: options.environment, policy: options.environmentPolicy });
  const publicSafety = createPublicSafetyState({ worldMs: startWorldMs, periodKey: startPeriod, population: populationBaseline.population, policeCapacity: options.policeCapacity, emergencyCapacity: options.emergencyCapacity });
  const cityBaseline = citySummary(city);
  const food = createFoodSystem({ periodKey: startPeriod, currency: '联邦币', regions: regions.map(row => ({
    id: row.id, name: `${row.name}农业带`, population: row.population,
    arableLand: Math.max(100, row.population * 0.05), cultivatedLand: Math.max(70, row.population * 0.036),
    yieldPerHectare: 3.8, storageCapacity: Math.max(100, row.population * 0.03), importCapacity: Math.max(50, row.population * 0.004)
  })) });
  const households = createHouseholdState({ periodKey: startPeriod, currency: '联邦币', population: populationBaseline.population,
    households: cityBaseline.households, laborForce: populationBaseline.labourForce, employed: economy.indicators.employment,
    avgWage: economy.households.avgWage, housingCostPerHousehold: cityBaseline.medianRent, cpiIndex: economy.indicators.cpi,
    povertyLinePerPerson: economy.households.avgWage * 0.48 });
  const housing = createHousingMarket({ periodKey: startPeriod, currency: '联邦币', policy: options.housingPolicy, regions: city.regions.map(row => ({
    id: row.id, name: row.name, population: row.population, households: row.households,
    housingUnits: row.housingUnits, occupiedUnits: row.occupiedHousingUnits, medianRent: row.medianRent,
    averageIncome: Math.max(1, economy.households.avgWage * 200), constructionCapacity: Math.max(1, Math.round(row.population * 0.004))
  })) });
  const transport = createTransportState({ periodKey: startPeriod, currency: '联邦币', policy: options.transportPolicy, regions: city.regions.map(row => ({
    id: row.id, name: row.name, population: row.population, jobs: row.jobs,
    roadKm: row.infrastructure.roadKm, railKm: row.infrastructure.railKm,
    transitCapacity: row.infrastructure.transitCapacity,
    freightCapacity: Math.max(1, row.infrastructure.roadKm * 18 + row.infrastructure.railKm * 90),
    roadCondition: row.infrastructure.condition, railCondition: row.infrastructure.condition,
    transitCondition: row.utilities.reliability
  })) });
  const governance = createGovernanceState({ worldMs: startWorldMs, periodKey: startPeriod, population: populationBaseline.population, targets: options.governanceTargets, policyLagMonths: options.policyLagMonths ?? 4 });
  const humanCapital = createHumanCapitalState({ startPeriod, population: humanPopulationFrom(regions), facilities: humanFacilities(city), labor: { laborDemand: economy.indicators.employment, employed: economy.indicators.employment } });
  const state = { schema: NATIONAL_SCHEMA, version: 1, country, seed: String(options.seed ?? 'xile-national-v1'), worldRate: WORLD_RATE, lastWorldMs: startWorldMs, lastPeriodKey: startPeriod, revision: 1, population, economy, fiscal, humanCapital, city, environment, publicSafety, food, households, housing, transport, governance, history: [], receipts: {}, events: [], pendingInvestment: {}, latest: null };
  state.latest = reportState(state, startPeriod, startWorldMs, populationSummary(population).lastFlows, null); validateStatisticsState(state.latest); validateNationalState(state); return state;
}
function periodDrivers(options, periodKey) { const byPeriod = options.periods?.[periodKey] ?? {}; return { ...options, ...byPeriod }; }

/** Advance all aggregate systems over closed monthly periods. */
export function advanceNationalState(previous, targetWorldMs, options = {}) {
  validateNationalState(previous); assert(Number.isSafeInteger(targetWorldMs) && targetWorldMs >= previous.lastWorldMs, 'world time must be monotone');
  const targetPeriod = periodFor(targetWorldMs, 'month');
  const initialBaseline = previous.history.length === 0 && Object.keys(previous.receipts).length === 0;
  let periods = monthsBetween(previous.lastPeriodKey, targetPeriod) + (initialBaseline ? 1 : 0);
  if (!options.includeCurrent && targetWorldMs < monthEndWorldMs(targetPeriod)) periods -= 1;
  if (periods <= 0) return { state: clone(previous), periods: [], replayed: true }; if (periods > (options.maxPeriods ?? MAX_PERIODS_PER_CALL)) throw new RangeError('macro catch-up exceeds configured limit');
  let state = clone(previous); const applied = [];
  for (let i = 1; i <= periods; i += 1) {
    const periodKey = nextMonth(previous.lastPeriodKey, initialBaseline ? i - 1 : i), input = periodDrivers(options, periodKey), worldMs = periodKey === targetPeriod ? targetWorldMs : monthEndWorldMs(periodKey);
    const popResult = advancePopulation(state.population, 1, input.populationDrivers ?? {}, { historyLimit: 240 }); popResult.state.worldMs = worldMs; const popSummaryValue = populationSummary(popResult.state); state.population = popResult.state;
    let economy = state.economy; for (const event of input.transactions ?? []) economy = recordTransaction(economy, { ...event, periodKey, worldMs });
    if (periodKey !== state.food.periodKey) {
      const weatherIndex = input.foodDrivers?.weatherIndex ?? clamp(1 - state.environment.environment.climateRisk * 0.35, 0.55, 1.1);
      const foodInput = { ...(input.foodDrivers ?? {}), weatherIndex, policy: input.foodPolicy, regions: Object.fromEntries(state.city.regions.map(row => [row.id, {
        population: row.population,
        farmInvestment: input.foodDrivers?.regions?.[row.id]?.farmInvestment ?? input.farmInvestmentByRegion?.[row.id] ?? 0,
        irrigationIndex: input.foodDrivers?.regions?.[row.id]?.irrigationIndex,
        fertilizerIndex: input.foodDrivers?.regions?.[row.id]?.fertilizerIndex,
        technologyIndex: state.humanCapital.research.technologyLevel / 100 + 0.5
      }])) };
      state.food = advanceFoodMonth(state.food, periodKey, foodInput).state;
    }
    const cityBefore = citySummary(state.city); economy = advanceMonth(economy, { periodKey, households: { population: popSummaryValue.population, laborForce: popSummaryValue.labourForce, employed: popSummaryValue.employed, avgWage: economy.households.avgWage, consumption: round(cityBefore.population * (economy.households.avgWage || 12) * 0.65), disposableIncome: round(popSummaryValue.employed * (economy.households.avgWage || 12)) }, demandByIndustry: input.demandByIndustry, governmentDemand: sum(Object.values(state.pendingInvestment)), policy: input.economicPolicy }); state.economy = economy;
    const fiscalResult = applyFiscalPeriod(state.fiscal, { periodKey, startWorldMs: state.fiscal.lastWorldMs, worldMs, regions: fiscalInputs(state, state.city.regions, input), config: input.fiscalPolicy }); state.fiscal = fiscalResult.state;
    const popFlows = popResult.periods.at(-1)?.regions ?? [], cityRegions = Object.fromEntries(popFlows.map(flow => [flow.regionId, { flows: { births: flow.births, deaths: flow.deaths, inMigration: flow.inMigration, outMigration: flow.outMigration } }]));
    const totalPopulation = Math.max(1, popSummaryValue.population); const investments = Object.fromEntries(state.city.regions.map(row => { const share = row.population / totalPopulation, amount = round((fiscalResult.receipt.publicInvestment + (state.pendingInvestment[row.id] ?? 0)) * share); return [row.id, { housing: amount * 0.30, roads: amount * 0.25, transit: amount * 0.15, water: amount * 0.10, energy: amount * 0.10, schools: amount * 0.05, hospitals: amount * 0.05 }]; }));
    const growth = Number.isFinite(state.economy.indicators.growthRate) ? state.economy.indicators.growthRate : 0; const employmentRate = state.economy.indicators.laborForce ? state.economy.indicators.employment / state.economy.indicators.laborForce : 0.6;
    state.city = advanceCityPeriod(state.city, { periodKey, worldMs, months: 1, regions: cityRegions, economy: { gdpGrowthRate: growth, employmentRate }, investment: investments }).state; state.pendingInvestment = {};
    state.humanCapital = advanceHumanCapital(state.humanCapital, humanInput(state, periodKey, state.city, fiscalResult.receipt, popSummaryValue, input));
    if (periodKey !== state.housing.periodKey) {
      const housingInput = { policy: input.housingPolicy, regions: Object.fromEntries(state.city.regions.map(row => [row.id, {
        population: row.population, households: row.households, averageIncome: Math.max(1, economy.households.avgWage * 200),
        developmentInvestment: investments[row.id]?.housing ?? 0,
        incomeGrowth: growth, demandShock: input.housingDemandShockByRegion?.[row.id] ?? input.housingDemandShock ?? 0,
        mortgageRate: input.housingMortgageRateByRegion?.[row.id] ?? input.housingMortgageRate
      }])) };
      state.housing = advanceHousingMonth(state.housing, periodKey, housingInput).state;
    }
    if (periodKey !== state.transport.periodKey) {
      const transportInput = { policy: input.transportPolicy, regions: Object.fromEntries(state.city.regions.map(row => [row.id, {
        population: row.population, jobs: row.jobs, economicOutput: (economy.indicators.output ?? economy.indicators.realGdp ?? 0) * row.population / Math.max(1, popSummaryValue.population),
        passengerDemand: row.infrastructure.transitDemand, freightDemand: input.freightDemandByRegion?.[row.id],
        investment: (investments[row.id]?.roads ?? 0) + (investments[row.id]?.transit ?? 0),
        construction: { roadKm: (investments[row.id]?.roads ?? 0) / 1_000_000 * 10, railKm: (investments[row.id]?.transit ?? 0) / 2_000_000, transitCapacity: (investments[row.id]?.transit ?? 0) / 20_000 }
      }])) };
      state.transport = advanceTransportMonth(state.transport, periodKey, transportInput).state;
    }
    const cityAfter = citySummary(state.city);
    if (periodKey !== state.households.periodKey) {
      state.households = advanceHouseholdMonth(state.households, {
        periodKey, worldMs, population: popSummaryValue.population, households: cityAfter.households,
        laborForce: popSummaryValue.labourForce, employed: economy.indicators.employment,
        avgWage: economy.households.avgWage, housingCostPerHousehold: state.housing.national.medianRent || cityAfter.medianRent,
        cpiIndex: economy.indicators.cpi * (state.food.national.priceIndex / 100),
        transfers: fiscalResult.receipt.transfers, educationInvestment: fiscalResult.receipt.publicInvestment,
        wageGrowth: economy.indicators.averageWage && state.households.drivers.avgWage
          ? economy.indicators.averageWage / state.households.drivers.avgWage - 1 : 0,
        unemploymentShock: economy.indicators.unemploymentRate ?? 0
      }).state;
    }
    const utilityDemand = state.city.regions.reduce((total, row) => total + (row.utilities.waterDemand ?? 0) + (row.utilities.energyDemand ?? 0), 0);
    const environmentPolicy = { ...(input.environmentPolicy ?? {}) };
    const publicInvestment = fiscalResult.receipt.publicInvestment ?? 0;
    if (environmentPolicy.renewableInvestment === undefined) environmentPolicy.renewableInvestment = publicInvestment * 0.18;
    if (environmentPolicy.gridInvestment === undefined) environmentPolicy.gridInvestment = publicInvestment * 0.12;
    if (environmentPolicy.conservationInvestment === undefined) environmentPolicy.conservationInvestment = publicInvestment * 0.06;
    const environmentResult = advanceEnvironmentPeriod(state.environment, { periodKey, worldMs, drivers: {
      population: popSummaryValue.population,
      economicOutput: economy.indicators.realGdp ?? economy.indicators.nominalGdp ?? 0,
      industrialOutput: economy.indicators.output ?? 0,
      transportEnergy: state.city.regions.reduce((total, row) => total + (row.infrastructure.transitDemand ?? 0) * 0.25, 0),
      energyDemand: input.energyDemand ?? 0,
      waterDemand: utilityDemand,
      policy: environmentPolicy,
      disasters: input.environmentDisasters,
      climateRisk: input.climateRisk,
      environment: input.environment
    } });
    state.environment = environmentResult.state;
    const safetyPolicy = input.publicSafetyPolicy ?? {};
    const disasterShock = environmentResult.receipt.disasters.reduce((total, item) => total + (item.severity ?? 0), 0);
    const serviceQuality = clamp((state.humanCapital.health.index + cityAfter.infrastructureCondition) / 2, 0, 1);
    const safetyResult = advancePublicSafety(state.publicSafety, {
      periodKey, worldMs, population: popSummaryValue.population,
      unemploymentRate: economy.indicators.unemploymentRate ?? 0,
      inequalityIndex: input.inequalityIndex ?? 0.35,
      serviceQuality,
      infrastructureCondition: cityAfter.infrastructureCondition,
      healthShock: input.healthShock ?? 0,
      climateRisk: state.environment.environment.climateRisk,
      disasterShock,
      policeSpending: safetyPolicy.policeSpending ?? round(fiscalResult.receipt.expenditure * 0.03),
      emergencySpending: safetyPolicy.emergencySpending ?? round(fiscalResult.receipt.expenditure * 0.02),
      policeCapacity: safetyPolicy.policeCapacity,
      emergencyCapacity: safetyPolicy.emergencyCapacity
    });
    state.publicSafety = safetyResult.state;
    const governanceInput = input.governance ?? {};
    const environmentQuality = clamp(((state.environment.environment.airQualityIndex / 100) + (state.environment.environment.waterQualityIndex / 100)) / 2, 0, 1);
    const educationQuality = clamp(state.humanCapital.education.averageYears / 15, 0, 1);
    const governanceResult = advanceGovernancePeriod(state.governance, {
      periodKey, worldMs, months: 1, population: popSummaryValue.population,
      adminInvestment: governanceInput.adminInvestment ?? round(fiscalResult.receipt.expenditure * 0.02),
      publicSpending: governanceInput.publicSpending ?? round(fiscalResult.receipt.expenditure),
      publicInvestment,
      transparencyInvestment: governanceInput.transparencyInvestment ?? round(fiscalResult.receipt.expenditure * 0.01),
      digitalInvestment: governanceInput.digitalInvestment ?? round(fiscalResult.receipt.expenditure * 0.015),
      complianceEnforcement: governanceInput.complianceEnforcement,
      policyComplexity: governanceInput.policyComplexity,
      corruptionShock: governanceInput.corruptionShock,
      serviceQuality: governanceInput.serviceQuality ?? serviceQuality,
      educationQuality: governanceInput.educationQuality ?? educationQuality,
      healthQuality: governanceInput.healthQuality ?? state.humanCapital.health.index,
      environmentQuality: governanceInput.environmentQuality ?? environmentQuality,
      infrastructureCondition: governanceInput.infrastructureCondition ?? cityAfter.infrastructureCondition,
      employmentRate: governanceInput.employmentRate ?? employmentRate,
      growthRate: governanceInput.growthRate ?? growth,
      civilServiceCapacity: governanceInput.civilServiceCapacity,
      procurementCompetition: governanceInput.procurementCompetition,
      publicLedgerCoverage: governanceInput.publicLedgerCoverage,
      complaints: governanceInput.complaints,
      targetObservations: governanceInput.targetObservations ?? {
        growthRate: growth, employmentRate, educationQuality, healthQuality: state.humanCapital.health.index,
        environmentQuality, infrastructureCondition: cityAfter.infrastructureCondition
      }
    });
    state.governance = governanceResult.state;
    const flows = popResult.periods.at(-1)?.totals ?? {}, report = periodSnapshot(state, periodKey, worldMs, flows, fiscalResult.receipt);
    report.revision = state.revision + 1;
    const stateHash = stableHash(report); const receipt = Object.freeze({ periodKey, worldMs, revision: state.revision + 1, stateHash, fiscal: fiscalResult.receipt, replayed: false });
    state.revision += 1; state.lastWorldMs = worldMs; state.lastPeriodKey = periodKey; state.latest = report; state.history.push({ periodKey, worldMs, state: report, stateHash }); state.history = state.history.slice(-240); state.receipts[periodKey] = receipt; state.events.push({ type: 'macro-period-closed', periodKey, worldMs, stateHash, flows }); state.events = state.events.slice(-240); applied.push(receipt);
  }
  validateNationalState(state); return { state, periods: applied, replayed: false };
}
export function nationalSummary(state) {
  validateNationalState(state); const report = state.latest; return { schema: NATIONAL_SCHEMA, worldRate: WORLD_RATE, worldMs: state.lastWorldMs, periodKey: state.lastPeriodKey, revision: state.revision, population: report?.population?.total ?? 0, gdp: report?.economy?.gdp ?? 0, realGdp: report?.economy?.realGdp ?? 0, growthRate: state.economy.indicators.growthRate ?? 0, cpi: state.economy.indicators.cpi ?? 100, unemploymentRate: report?.economy?.laborForce ? report.economy.unemployment / report.economy.laborForce : 0, averageWage: report?.economy?.wages ?? 0, publicDebt: report?.fiscal?.publicDebt ?? 0, treasuryCash: report?.fiscal?.cashBalance ?? 0, housingStock: report?.infrastructure?.housingStock ?? 0, lifeExpectancy: report?.health?.lifeExpectancy ?? 0, technologyLevel: report?.development?.technologyLevel ?? 0, safetyIndex: report?.publicSafety?.safetyIndex ?? 0, foodSecurity: report?.food?.foodSecurity ?? 0, foodPriceIndex: report?.food?.priceIndex ?? 100, incomeGini: report?.households?.incomeGini ?? 0, povertyRate: report?.households?.povertyRate ?? 0, carbonPpm: report?.environment?.environment?.carbonPpm ?? 0, renewableShare: report?.environment?.energy?.renewableShare ?? 0, housingMarket: report?.housing ?? housingSummary(state.housing), transport: report?.transport ?? transportSummary(state.transport), governance: report?.governance ?? governanceSummary(state.governance), historyPeriods: state.history.length };
}
export { microSnapshot };
