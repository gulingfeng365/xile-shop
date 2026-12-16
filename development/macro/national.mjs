/**
 * Xile national macro orchestrator.
 *
 * This module is the single period boundary for aggregate population, economy,
 * fiscal, human-capital, city and statistics kernels. It consumes an
 * authoritative world-clock sample supplied by the caller. The fixed 50x
 * multiplier is an invariant here, while calendar conversion follows the
 * existing UTC+08 world-clock rule.
 */
import { createPopulationState, advancePopulation, applyPopulationMigrationEvents, populationSummary, assertPopulationInvariant, AGE_BANDS } from './population.mjs';
import { createEconomy, advanceMonth, recordTransaction, validateEconomy, economySummaryTables } from './economy.mjs';
import { adaptLifeWorkforceAggregate } from './commerce-adapter.mjs';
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
import { createSocialProtectionState, advanceSocialProtectionMonth, socialProtectionSummary, validateSocialProtectionState } from './social-protection.mjs';
import { createCreditMarket, advanceCreditMonth, creditSummary, validateCreditMarket } from './credit-market.mjs';
import { createFiscalRiskState, advanceFiscalRiskPeriod, fiscalRiskSummary, validateFiscalRiskState } from './fiscal-risk.mjs';
import { createPublicPolicyState, advancePublicPolicyPeriod, publicPolicySummary, validatePublicPolicyState } from './public-policy.mjs';
import { createResilienceState, advanceResiliencePeriod, resilienceSummary, validateResilienceState } from './resilience.mjs';
import { periodFor, stableHash, consistencyReport, validateState as validateStatisticsState } from './statistics.mjs';
import { APPROVED_TERRITORY_ROWS, TERRITORY_COUNTS, TERRITORY_APPROVAL_DIGEST, TERRITORY_PLAN_VERSION, TERRITORY_APPROVAL_STATUS, createDistrictRegions, aggregateTerritoryMetrics, validateApprovedTerritoryRows } from './territories/registry.mjs';

export const NATIONAL_SCHEMA = 'xile-national-macro/1';
export const WORLD_RATE = 50;
export const WORLD_OFFSET_MS = 8 * 60 * 60 * 1000;
export const WORLD_DAY_MS = 86_400_000;
export const NATIONAL_CHECKPOINT_SCHEMA = 'xile-national-checkpoint/1';
const MAX_PERIODS_PER_CALL = 240;
const DEFAULT_INPUT_ASSEMBLY_BATCH_SIZE = 32;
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
// This only groups driver-object construction. Downstream kernels still receive
// complete region maps, so it is not a bound on national-state memory use.
function mapInBatches(rows, mapper, batchSize) {
  const result = [];
  for (let start = 0; start < rows.length; start += batchSize) {
    const end = Math.min(rows.length, start + batchSize);
    for (let index = start; index < end; index += 1) result.push(mapper(rows[index], index));
  }
  return result;
}
function inputAssemblyConfig(options, districtCount) {
  const batchSize = options.inputAssemblyBatchSize ?? DEFAULT_INPUT_ASSEMBLY_BATCH_SIZE;
  if (!Number.isSafeInteger(batchSize) || batchSize < 1 || batchSize > 296) {
    throw new RangeError('inputAssemblyBatchSize must be an integer between 1 and 296');
  }
  return { batchSize, batchCount: Math.ceil(districtCount / batchSize) };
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
function configuredRegions(options) {
  if (options.territoryMode === 'approved-district') {
    if (options.districtBaseline == null) throw new TypeError('approved district baseline is required');
    return defaultRegions({ regions: createDistrictRegions({ rows: APPROVED_TERRITORY_ROWS, baseline: options.districtBaseline }) });
  }
  return defaultRegions(options);
}
function buildPopulation(regions, startWorldMs, seed) {
  const candidateBaseline = regions.length === TERRITORY_COUNTS.district && regions.every(row => row.baselineStatus === 'candidate');
  return createPopulationState({ seed, worldMs: startWorldMs, ...(candidateBaseline ? { baselineStatus: 'candidate' } : {}), regions: regions.map(row => ({
    id: row.id, name: row.name, population: row.population, ageGroups: row.ageGroups,
    urban: row.urban, rural: row.rural,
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
function householdDistrictInputs({ city, population, economy, housing = null, transfers = 0, cpiIndex = null, povertyLinePerPerson = null, previousHouseholds = null }) {
  const populationById = new Map((population?.regions ?? []).map(row => [row.id, row]));
  const priorDistricts = previousHouseholds?.districts ?? {};
  const totalPopulation = Math.max(1, sum(city.regions.map(row => row.population)));
  const transferTotal = nonNegative(transfers);
  let allocatedTransfers = 0;
  const districts = mapInBatches(city.regions, (row, index) => {
    const cohort = populationById.get(row.id);
    const age = cohort?.ageGroups ?? {};
    const workingAge = (age['15-24'] ?? 0) + (age['25-44'] ?? 0) + (age['45-64'] ?? 0);
    const laborForce = Number.isSafeInteger(cohort?.labourForce)
      ? cohort.labourForce
      : Math.round(workingAge * (cohort?.labour?.participation ?? 0.63));
    const avgWage = Math.max(0, (economy?.households?.avgWage ?? 0) * (Number(row.wageIndex) > 0 ? row.wageIndex / 100 : 1));
    const regionTransfers = index === city.regions.length - 1
      ? transferTotal - allocatedTransfers
      : round(transferTotal * row.population / totalPopulation);
    allocatedTransfers += regionTransfers;
    const medianRent = housing?.regions?.[row.id]?.medianRent ?? row.medianRent ?? 0;
    const prior = priorDistricts[row.id];
    const previousWage = Number(prior?.drivers?.avgWage ?? prior?.avgWage);
    const wageGrowth = Number.isFinite(previousWage) && previousWage > 0 ? avgWage / previousWage - 1 : 0;
    return {
      id: row.id, districtId: row.id, name: row.name,
      ...(row.tier || city.regions.length === 296 ? { tier: row.tier ?? 'district' } : {}),
      population: row.population,
      ...(Number.isSafeInteger(cohort?.urban) ? { urban: cohort.urban } : {}),
      ...(Number.isSafeInteger(cohort?.rural) ? { rural: cohort.rural } : {}),
      households: row.households,
      householdSize: row.population / Math.max(1, row.households),
      laborForce,
      employed: row.employed,
      avgWage,
      monthlyWage: avgWage,
      grossIncome: row.employed * avgWage,
      medianRent,
      housingCostPerHousehold: medianRent,
      transfers: regionTransfers,
      cpiIndex: cpiIndex ?? economy?.indicators?.cpi ?? 100,
      povertyLinePerPerson: povertyLinePerPerson ?? avgWage * 0.48,
      wageGrowth
    };
  }, DEFAULT_INPUT_ASSEMBLY_BATCH_SIZE);
  const totalHouseholds = sum(districts.map(row => row.households));
  const totalLaborForce = sum(districts.map(row => row.laborForce));
  const totalEmployed = sum(districts.map(row => row.employed));
  const rentWeight = Math.max(1, totalHouseholds);
  return {
    districts,
    population: sum(districts.map(row => row.population)),
    households: totalHouseholds,
    laborForce: totalLaborForce,
    employed: totalEmployed,
    avgWage: totalEmployed > 0 ? sum(districts.map(row => row.avgWage * row.employed)) / totalEmployed : (economy?.households?.avgWage ?? 0),
    housingCostPerHousehold: sum(districts.map(row => row.medianRent * row.households)) / rentWeight,
    cpiIndex: cpiIndex ?? economy?.indicators?.cpi ?? 100,
    transfers: sum(districts.map(row => row.transfers)),
    povertyLinePerPerson: povertyLinePerPerson ?? (economy?.households?.avgWage ?? 0) * 0.48
  };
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
function nationalIndicators(state, economy, fiscal, population) {
  const regions = Array.isArray(state.city?.regions) ? state.city.regions : [];
  const popRegions = Array.isArray(state.population?.regions) ? state.population.regions : [];
  const totalPopulation = Math.max(1, sum(regions.map(row => row.population)));
  const workingAge = sum(popRegions.map(row => { const age = row.ageGroups ?? {}; return (age['15-24'] ?? 0) + (age['25-44'] ?? 0) + (age['45-64'] ?? 0); }));
  const dependents = Math.max(0, totalPopulation - workingAge);
  const housingUnits = sum(regions.map(row => row.housingUnits));
  const occupiedUnits = sum(regions.map(row => row.occupiedHousingUnits ?? row.housingUnits));
  const jobs = sum(regions.map(row => row.jobs));
  const wages = regions.map(row => Number(row.wageIndex) || 0).filter(value => value > 0);
  const averageWageIndex = wages.length ? sum(wages) / wages.length : 0;
  const wageSpread = wages.length && averageWageIndex > 0 ? (Math.max(...wages) - Math.min(...wages)) / averageWageIndex : 0;
  const regionalPopulationHhi = regions.reduce((value, row) => { const share = Math.max(0, Number(row.population) || 0) / totalPopulation; return value + share * share; }, 0);
  const city = citySummary(state.city);
  const gdp = Math.max(0, Number(economy?.indicators?.nominalGdp ?? economy?.indicators?.gdp) || 0);
  const debt = Math.max(0, Number(fiscal?.debtPrincipal) || 0);
  return { districtCount: regions.length, dependencyRatio: workingAge > 0 ? dependents / workingAge : 0, laborParticipationRate: population?.labourForce > 0 ? population.labourForce / totalPopulation : 0, jobCoverageRate: totalPopulation > 0 ? jobs / totalPopulation : 0, housingVacancyRate: housingUnits > 0 ? Math.max(0, housingUnits - occupiedUnits) / housingUnits : 0, regionalPopulationHhi, regionalWageSpread: Math.max(0, wageSpread), debtToGdp: gdp > 0 ? debt / gdp : 0, publicDebtPerCapita: debt / totalPopulation, hospitalBedsPerThousand: totalPopulation > 0 ? (Number(city.hospitalBeds) || 0) / totalPopulation * 1000 : 0, schoolCapacityPerChild: totalPopulation > 0 ? (Number(city.schoolCapacity) || 0) / Math.max(1, dependents * 0.35) : 0 };
}

function buildFiscal(startWorldMs, options = {}) {
  return createFiscalState({
    currency: '联邦币', treasuryCash: 1_000_000_000, worldMs: startWorldMs,
    config: {
      ...(options.fiscalPolicy ?? {}),
      ...(options.policyVersion === undefined ? {} : { policyVersion: options.policyVersion }),
      ...(options.treasuryPartyId === undefined ? {} : { treasuryPartyId: options.treasuryPartyId })
    }
  });
}

function reportState(state, periodKey, worldMs, flows, fiscalReceipt, workforceObservation = null) {
  const pop = populationSummary(state.population), city = citySummary(state.city), econ = state.economy.indicators;
  const fiscal = summarizeFiscalState(state.fiscal), publicSpending = fiscalReceipt?.expenditure ?? 0;
  const environment = summaryEnvironment(state.environment), safety = publicSafetySummary(state.publicSafety);
  const food = foodSummary(state.food), households = householdSummary(state.households);
  const housing = housingSummary(state.housing), transport = transportSummary(state.transport), governance = governanceSummary(state.governance);
  const socialProtection = socialProtectionSummary(state.socialProtection), credit = creditSummary(state.credit);
  const fiscalRisk = fiscalRiskSummary(state.fiscalRisk), publicPolicy = publicPolicySummary(state.publicPolicy), resilience = resilienceSummary(state.resilience);
  const investment = econ.investment ?? 0, exports = econ.exports ?? 0, imports = econ.imports ?? 0;
  const gdp = round((econ.consumption ?? 0) + investment + publicSpending + exports - imports);
  const populationRegions = new Map((state.population.regions ?? []).map(row => [row.id, row]));
  const regions = state.city.regions.map(row => {
    const regionalPopulation = populationRegions.get(row.id);
    const result = { id: row.id, name: row.name, total: row.population, population: row.population, employment: row.employed, unemployed: row.unemployed, housingStock: row.housingUnits, averageWage: row.wageIndex, priceIndex: row.costOfLivingIndex };
    if (Number.isSafeInteger(regionalPopulation?.urban) && Number.isSafeInteger(regionalPopulation?.rural)) {
      result.urban = regionalPopulation.urban;
      result.rural = regionalPopulation.rural;
    }
    return result;
  });
  const populationReport = { total: city.population, population: city.population, births: flows?.births ?? 0, deaths: flows?.deaths ?? 0, inMigration: flows?.inMigration ?? 0, outMigration: flows?.outMigration ?? 0, laborForce: pop.labourForce, employment: pop.employed, regions };
  if (state.population.baselineStatus) populationReport.baselineStatus = state.population.baselineStatus;
  if (Number.isSafeInteger(pop.urban) && Number.isSafeInteger(pop.rural)) {
    populationReport.urban = pop.urban;
    populationReport.rural = pop.rural;
  }
  if (state.territory?.mode === 'approved-district') {
    populationReport.territories = aggregateTerritoryMetrics(
      state.population.regions.map(({ id, population, urban = 0, rural = 0 }) => ({ id, population, urban, rural })),
      ['population', 'urban', 'rural']
    ).map(row => ({ ...row, ...(state.population.baselineStatus === 'candidate' ? { baselineStatus: 'candidate' } : {}) }));
  }
  const laborForce = pop.labourForce;
  const employment = Math.min(laborForce, Math.max(0, round(econ.employment ?? pop.employed)));
  const indicators = nationalIndicators(state, state.economy, state.fiscal, pop);
  const urbanisation = Number.isSafeInteger(pop.urban) && Number.isSafeInteger(pop.population)
    ? (pop.population > 0 ? pop.urban / pop.population : 0)
    : (city.population ? 1 : 0);
  const workforceSource = workforceObservation?.source ?? 'candidate-model';
  const observedWorkforce = workforceObservation?.national ?? null;
  const workforceTables = workforceObservation?.tables ?? null;
  return { schema: 'xile-national-state/1', periodKey, worldMs, revision: state.revision, indicators,
    population: populationReport,
    economy: { gdp, nominalGdp: econ.nominalGdp ?? gdp, realGdp: econ.realGdp ?? gdp, consumption: econ.consumption ?? 0, investment, publicSpending, exports, imports, employment, laborForce, unemployment: Math.max(0, laborForce - employment), wages: econ.averageWage ?? 0, priceIndex: econ.cpi ?? 100, taxRevenue: econ.taxRevenue ?? 0, workforceSource, observedWorkforce, tables: workforceTables },
    workforceSource,
    observedWorkforce,
    workforceTables,
    fiscal: { revenue: fiscalReceipt?.revenue ?? 0, spending: publicSpending, publicSpending, balance: (fiscalReceipt?.revenue ?? 0) - publicSpending, taxRevenue: fiscalReceipt?.taxRevenue ?? 0, publicDebt: fiscal.debtPrincipal, cashBalance: fiscal.treasuryCash, publicInvestment: fiscalReceipt?.publicInvestment ?? 0, inputStatus: fiscalReceipt?.aggregateReceiptCount > 0 ? 'receipt-backed' : 'candidate-model', aggregateReceiptCount: fiscalReceipt?.aggregateReceiptCount ?? 0, policyVersion: state.fiscal.config.policyVersion ?? null },
    education: { students: sum(Object.values(state.humanCapital.education.enrollment)), graduates: sum(Object.values(state.humanCapital.education.graduates)), averageYears: state.humanCapital.education.averageYears, technologyLevel: state.humanCapital.research.technologyLevel },
    health: { patients: state.humanCapital.health.treated, lifeExpectancy: state.humanCapital.health.lifeExpectancy, quality: state.humanCapital.health.index, untreated: state.humanCapital.health.untreated },
    infrastructure: { housingStock: city.housingUnits, schoolCapacity: city.schoolCapacity, hospitalBeds: city.hospitalBeds, energyCapacity: city.energyCapacity, waterCapacity: city.waterCapacity, infrastructureCondition: city.infrastructureCondition },
    development: { qualityOfLife: clamp(round(state.humanCapital.health.index * 40 + (1 - city.housingPressure) * 20 + city.infrastructureCondition * 40), 0, 100), technologyLevel: state.humanCapital.research.technologyLevel, urbanisation },
    environment,
    publicSafety: safety,
    food,
    households,
    housing,
    transport,
    governance,
    socialProtection,
    credit,
    fiscalRisk,
    publicPolicy,
    resilience,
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
  const healthShock = options.healthShock == null ? null : typeof options.healthShock === 'object'
    ? options.healthShock : { severity: clamp(Number(options.healthShock), 0, 1), monthsRemaining: 1 };
  return { periodKey, population, fiscal: funding, facilities: humanFacilities(city), labor: { laborDemand: state.economy.indicators.employment, averageSkillDemand: state.humanCapital.employment.averageSkill || 0.5, employed: state.economy.indicators.employment, trainingCapacity: funding.education }, healthShock };
}
function periodSnapshot(state, periodKey, worldMs, flows, fiscalReceipt, workforceObservation = null) {
  const snapshot = reportState(state, periodKey, worldMs, flows, fiscalReceipt, workforceObservation);
  const previous = state.history.at(-1)?.state ?? null;
  const check = consistencyReport(snapshot, { previous, ledger: state.fiscal.ledger.map(entry => ({ ...entry, id: entry.entryId })) });
  if (!check.ok) throw new Error(`macro consistency failed: ${check.errors.join('; ')}`);
  return snapshot;
}
function validateNationalState(state) {
  assert(state?.schema === NATIONAL_SCHEMA, 'invalid national schema'); assert(state.worldRate === WORLD_RATE, 'world rate must remain 50x');
  assert(Number.isSafeInteger(state.lastWorldMs) && state.lastWorldMs >= 0, 'invalid national world time'); assert(typeof state.lastPeriodKey === 'string', 'missing national period'); parseMonth(state.lastPeriodKey);
  assert(Number.isSafeInteger(state.revision) && state.revision >= 1, 'invalid national revision'); assert(Array.isArray(state.history) && state.history.length <= 240, 'invalid macro history');
  if (state.lastClockRevision !== undefined) assert(Number.isSafeInteger(state.lastClockRevision) && state.lastClockRevision >= 0, 'invalid world clock revision');
  assertPopulationInvariant(state.population); validateEconomy(state.economy); validateFiscalState(state.fiscal); validateHumanCapitalState(state.humanCapital); validateCityState(state.city); validateEnvironmentState(state.environment); validatePublicSafetyState(state.publicSafety); validateFoodSystem(state.food); validateHouseholdState(state.households); validateHousingMarket(state.housing); validateTransportState(state.transport); validateGovernanceState(state.governance); validateSocialProtectionState(state.socialProtection); validateCreditMarket(state.credit); validateFiscalRiskState(state.fiscalRisk); validatePublicPolicyState(state.publicPolicy); validateResilienceState(state.resilience);
  if (state.territory) {
    assert(state.territory.schema === 'xile-national-territory/1', 'invalid territory schema');
    assert(state.territory.mode === 'approved-district', 'invalid territory mode');
    assert(state.territory.planningVersion === TERRITORY_PLAN_VERSION && state.territory.approvalStatus === TERRITORY_APPROVAL_STATUS, 'invalid territory approval status');
    assert(state.territory.approvalDigest === TERRITORY_APPROVAL_DIGEST, 'invalid territory approval digest');
    assert(state.territory.electoralUseActivated === false && state.territory.territoryActivation === null, 'territory electoral activation is forbidden');
    assert(state.city.regions.length === TERRITORY_COUNTS.district, 'approved district count mismatch');
    validateApprovedTerritoryRows(APPROVED_TERRITORY_ROWS);
  }
  if (state.latest) {
    validateStatisticsState(state.latest);
    validateUrbanRuralSplit(state.latest.population, 'latest.population');
  }
  for (const [index, entry] of (state.history ?? []).entries()) {
    if (entry?.state?.population) validateUrbanRuralSplit(entry.state.population, `history[${index}].population`);
  }
  return true;
}
function validateUrbanRuralSplit(population, name) {
  if (!population || typeof population !== 'object') return;
  const hasUrban = population.urban !== undefined && population.urban !== null;
  const hasRural = population.rural !== undefined && population.rural !== null;
  assert(hasUrban === hasRural, `${name} must provide urban and rural together`);
  if (!hasUrban) return; // Legacy reports remain valid until rebuilt by the population module.
  assert(Number.isSafeInteger(population.total) && population.total >= 0, `${name}.total is invalid`);
  assert(Number.isSafeInteger(population.urban) && population.urban >= 0, `${name}.urban is invalid`);
  assert(Number.isSafeInteger(population.rural) && population.rural >= 0, `${name}.rural is invalid`);
  assert(population.total === population.urban + population.rural, `${name} urban/rural population does not close`);
  const rows = Array.isArray(population.regions) ? population.regions : [];
  let urban = 0, rural = 0;
  for (const row of rows) {
    assert(Number.isSafeInteger(row?.urban) && row.urban >= 0, `${name} district urban is invalid`);
    assert(Number.isSafeInteger(row?.rural) && row.rural >= 0, `${name} district rural is invalid`);
    assert(Number.isSafeInteger(row?.population) && row.population === row.urban + row.rural, `${name} district urban/rural population does not close`);
    urban += row.urban;
    rural += row.rural;
  }
  assert(urban === population.urban && rural === population.rural, `${name} district urban/rural totals do not match national totals`);
}
export { validateNationalState };

export function createNationalState(options = {}) {
  const startWorldMs = integer(options.worldMs, monthStartWorldMs(options.startPeriod ?? '2026-01')); assert(startWorldMs >= 0, 'worldMs must be non-negative');
  const startPeriod = options.startPeriod ?? periodFor(startWorldMs, 'month'); parseMonth(startPeriod); const regions = configuredRegions(options); const country = String(options.country ?? 'xile');
  const population = buildPopulation(regions, startWorldMs, options.seed ?? 'xile-national-v1'), city = buildCity(regions, startWorldMs, country), economy = buildEconomy(regions, startPeriod), fiscal = buildFiscal(startWorldMs, options);
  const populationBaseline = populationSummary(population);
  const environment = createEnvironmentState({ worldMs: startWorldMs, startPeriod, country, energy: options.energy, resources: options.resources, environment: options.environment, policy: options.environmentPolicy, geoInput: options.geoInput });
  const publicSafety = createPublicSafetyState({ worldMs: startWorldMs, periodKey: startPeriod, population: populationBaseline.population, policeCapacity: options.policeCapacity, emergencyCapacity: options.emergencyCapacity });
  const cityBaseline = citySummary(city);
  const populationById = new Map(population.regions.map(row => [row.id, row]));
  const food = createFoodSystem({ periodKey: startPeriod, currency: '联邦币', regions: regions.map(row => ({
    id: row.id, name: `${row.name}农业带`, population: row.population,
    arableLand: Math.max(100, row.population * 0.05), cultivatedLand: Math.max(70, row.population * 0.036),
    yieldPerHectare: 3.8, storageCapacity: Math.max(100, row.population * 0.03), importCapacity: Math.max(50, row.population * 0.004)
  })), geoInput: options.geoInput });
  const householdBaseline = householdDistrictInputs({ city, population, economy });
  const households = createHouseholdState({ periodKey: startPeriod, currency: '联邦币', ...householdBaseline,
    regions: householdBaseline.districts });
  const housing = createHousingMarket({ periodKey: startPeriod, currency: '联邦币', policy: options.housingPolicy, regions: city.regions.map(row => ({
    id: row.id, name: row.name, population: row.population, households: row.households,
    urban: populationById.get(row.id)?.urban, rural: populationById.get(row.id)?.rural,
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
  const baselineLaborForce = populationBaseline.labourForce || round(populationBaseline.population * 0.63);
  const baselineEmployed = populationBaseline.employed || round(baselineLaborForce * 0.94);
  const baselineRetirees = (populationBaseline.ageGroups?.['65-79'] ?? 0) + (populationBaseline.ageGroups?.['80+'] ?? 0) || round(populationBaseline.population * 0.12);
  const socialProtection = createSocialProtectionState({ periodKey: startPeriod, currency: '联邦币', policy: options.socialProtectionPolicy,
    population: populationBaseline.population, laborForce: baselineLaborForce, employed: baselineEmployed,
    retirees: baselineRetirees });
  const credit = createCreditMarket({ periodKey: startPeriod, currency: '联邦币', policy: options.creditPolicy, regions: city.regions.map(row => ({
    id: row.id, name: `${row.name}金融市场`, population: row.population,
    deposits: row.population * 10_000, loanPrincipal: row.population * 5_000,
    collateralValue: row.housingUnits * Math.max(1, row.medianRent) * 12,
    income: row.employed * Math.max(1, economy.households.avgWage) * 12,
    output: economy.indicators.output * row.population / Math.max(1, populationBaseline.population)
  })) });
  const fiscalRisk = createFiscalRiskState({ currency: '联邦币', worldMs: startWorldMs, periodKey: startPeriod, policy: options.fiscalRiskPolicy });
  const publicPolicy = createPublicPolicyState({ worldMs: startWorldMs, periodKey: startPeriod, population: populationBaseline.population, agenda: options.policyAgenda ?? [] });
  const resilience = createResilienceState({ worldMs: startWorldMs, periodKey: startPeriod, reserveTargets: options.reserveTargets, reserves: options.reserves, policy: options.resiliencePolicy });
  const humanCapital = createHumanCapitalState({ startPeriod, population: humanPopulationFrom(regions), facilities: humanFacilities(city), labor: { laborDemand: economy.indicators.employment, employed: economy.indicators.employment } });
  const territory = options.territoryMode === 'approved-district' ? Object.freeze({ schema: 'xile-national-territory/1', mode: 'approved-district', planningVersion: TERRITORY_PLAN_VERSION, approvalStatus: TERRITORY_APPROVAL_STATUS, counts: Object.freeze({ ...TERRITORY_COUNTS }), approvalDigest: TERRITORY_APPROVAL_DIGEST, territoryActivation: null, electoralUseActivated: false }) : null;
  const state = { schema: NATIONAL_SCHEMA, version: 1, country, seed: String(options.seed ?? 'xile-national-v1'), worldRate: WORLD_RATE, lastWorldMs: startWorldMs, lastPeriodKey: startPeriod, revision: 1, population, economy, fiscal, humanCapital, city, environment, publicSafety, food, households, housing, transport, governance, socialProtection, credit, fiscalRisk, publicPolicy, resilience, territory, history: [], receipts: {}, events: [], pendingInvestment: {}, latest: null };
  state.latest = reportState(state, startPeriod, startWorldMs, populationSummary(population).lastFlows, null); validateStatisticsState(state.latest); validateNationalState(state); return state;
}

/** Create a portable, integrity-checked checkpoint for an in-memory state. */
export function createNationalCheckpoint(input) {
  const state = upgradeNationalState(input);
  validateNationalState(state);
  let stateJson;
  try { stateJson = JSON.stringify(state); } catch { throw new TypeError('national state is not JSON serializable'); }
  if (typeof stateJson !== 'string') throw new TypeError('national state is not JSON serializable');
  return {
    schema: NATIONAL_CHECKPOINT_SCHEMA,
    periodKey: state.lastPeriodKey,
    worldMs: state.lastWorldMs,
    revision: state.revision,
    stateHash: stableHash(stateJson),
    stateJson
  };
}

/** Restore a checkpoint after verifying its content and cursor metadata. */
export function restoreNationalCheckpoint(checkpoint) {
  if (!checkpoint || typeof checkpoint !== 'object' || checkpoint.schema !== NATIONAL_CHECKPOINT_SCHEMA) {
    throw new TypeError('unsupported national checkpoint');
  }
  parseMonth(checkpoint.periodKey);
  if (!Number.isSafeInteger(checkpoint.worldMs) || checkpoint.worldMs < 0
      || !Number.isSafeInteger(checkpoint.revision) || checkpoint.revision < 1
      || typeof checkpoint.stateHash !== 'string') {
    throw new TypeError('national checkpoint metadata is invalid');
  }
  if (typeof checkpoint.stateJson !== 'string' || stableHash(checkpoint.stateJson) !== checkpoint.stateHash) {
    throw new TypeError('national checkpoint hash mismatch');
  }
  let storedState;
  try { storedState = JSON.parse(checkpoint.stateJson); } catch { throw new TypeError('national checkpoint state is corrupt'); }
  if (storedState.lastPeriodKey !== checkpoint.periodKey
      || storedState.lastWorldMs !== checkpoint.worldMs
      || storedState.revision !== checkpoint.revision) {
    throw new TypeError('national checkpoint cursor mismatch');
  }
  const state = upgradeNationalState(storedState);
  validateNationalState(state);
  return state;
}

/** Upgrade additive macro modules on a snapshot created by an earlier PR revision. */
export function upgradeNationalState(input) {
  if (!input || typeof input !== 'object') throw new TypeError('national state is required');
  if (input.schema !== NATIONAL_SCHEMA || input.worldRate !== WORLD_RATE) throw new TypeError('unsupported national state version');
  const additiveModules = ['environment', 'publicSafety', 'food', 'households', 'housing', 'transport', 'governance', 'socialProtection', 'credit', 'fiscalRisk', 'publicPolicy', 'resilience'];
  if (additiveModules.every(key => input[key])) return input;
  const state = clone(input);
  const regions = state.city?.regions;
  if (!Array.isArray(regions) || !state.population || !state.economy || !state.fiscal || !state.humanCapital) throw new TypeError('national state lacks upgrade anchors');
  const startPeriod = state.lastPeriodKey;
  const worldMs = state.lastWorldMs;
  const pop = populationSummary(state.population);
  const city = citySummary(state.city);
  const country = String(state.country ?? 'xile');
  const environment = state.environment ?? createEnvironmentState({ worldMs, startPeriod, country });
  const publicSafety = state.publicSafety ?? createPublicSafetyState({ worldMs, periodKey: startPeriod, population: pop.population });
  const food = state.food ?? createFoodSystem({ periodKey: startPeriod, currency: '联邦币', regions: regions.map(row => ({
    id: row.id, name: `${row.name}农业带`, population: row.population, arableLand: Math.max(100, row.population * 0.05), cultivatedLand: Math.max(70, row.population * 0.036),
    yieldPerHectare: 3.8, storageCapacity: Math.max(100, row.population * 0.03), importCapacity: Math.max(50, row.population * 0.004)
  })) });
  const households = state.households ?? createHouseholdState({ periodKey: startPeriod, currency: '联邦币', population: pop.population,
    households: city.households, laborForce: pop.labourForce, employed: pop.employed, avgWage: state.economy.households.avgWage,
    housingCostPerHousehold: city.medianRent, cpiIndex: state.economy.indicators.cpi, povertyLinePerPerson: state.economy.households.avgWage * 0.48 });
  const housing = state.housing ?? createHousingMarket({ periodKey: startPeriod, currency: '联邦币', regions: regions.map(row => ({
    id: row.id, name: row.name, population: row.population, households: row.households, housingUnits: row.housingUnits,
    occupiedUnits: row.occupiedHousingUnits, medianRent: row.medianRent, averageIncome: Math.max(1, state.economy.households.avgWage * 200), constructionCapacity: Math.max(1, Math.round(row.population * 0.004))
  })) });
  const transport = state.transport ?? createTransportState({ periodKey: startPeriod, currency: '联邦币', regions: regions.map(row => ({
    id: row.id, name: row.name, population: row.population, jobs: row.jobs, roadKm: row.infrastructure.roadKm, railKm: row.infrastructure.railKm,
    transitCapacity: row.infrastructure.transitCapacity, freightCapacity: Math.max(1, row.infrastructure.roadKm * 18 + row.infrastructure.railKm * 90),
    roadCondition: row.infrastructure.condition, railCondition: row.infrastructure.condition, transitCondition: row.utilities.reliability
  })) });
  const governance = state.governance ?? createGovernanceState({ worldMs, periodKey: startPeriod, population: pop.population });
  const upgradeLaborForce = pop.labourForce || round(pop.population * 0.63);
  const upgradeEmployed = pop.employed || round(upgradeLaborForce * 0.94);
  const upgradeRetirees = (pop.ageGroups?.['65-79'] ?? 0) + (pop.ageGroups?.['80+'] ?? 0) || round(pop.population * 0.12);
  const socialProtection = state.socialProtection ?? createSocialProtectionState({ periodKey: startPeriod, currency: '联邦币', population: pop.population, laborForce: upgradeLaborForce, employed: upgradeEmployed, retirees: upgradeRetirees });
  const credit = state.credit ?? createCreditMarket({ periodKey: startPeriod, currency: '联邦币', regions: regions.map(row => ({
    id: row.id, name: `${row.name}金融市场`, population: row.population, deposits: row.population * 10_000, loanPrincipal: row.population * 5_000,
    collateralValue: row.housingUnits * Math.max(1, row.medianRent) * 12, income: row.employed * Math.max(1, state.economy.households.avgWage) * 12,
    output: (state.economy.indicators.output ?? state.economy.indicators.realGdp ?? 0) * row.population / Math.max(1, pop.population)
  })) });
  const fiscalRisk = state.fiscalRisk ?? createFiscalRiskState({ currency: '联邦币', worldMs, periodKey: startPeriod });
  const publicPolicy = state.publicPolicy ?? createPublicPolicyState({ worldMs, periodKey: startPeriod, population: pop.population });
  const resilience = state.resilience ?? createResilienceState({ worldMs, periodKey: startPeriod });
  Object.assign(state, { environment, publicSafety, food, households, housing, transport, governance, socialProtection, credit, fiscalRisk, publicPolicy, resilience,
    events: Array.isArray(state.events) ? state.events : [], history: Array.isArray(state.history) ? state.history : [], receipts: state.receipts ?? {}, pendingInvestment: state.pendingInvestment ?? {} });
  state.latest = reportState(state, state.lastPeriodKey, state.lastWorldMs, state.population.lastFlows ?? null, null);
  return state;
}
function periodDrivers(options, periodKey) { const byPeriod = options.periods?.[periodKey] ?? {}; return { ...options, ...byPeriod }; }

function observedWorkforceFor(economy, periodKey, worldMs, input) {
  if (input.lifeWorkforce === undefined) return null;
  const aggregate = adaptLifeWorkforceAggregate(input.lifeWorkforce, { currency: economy.currency });
  if (aggregate.periodKey !== periodKey || aggregate.worldMs !== worldMs) {
    throw new TypeError('LIFE workforce periodKey and worldMs must match the authoritative national period');
  }
  const tables = economySummaryTables(economy, { lifeWorkforce: aggregate });
  const employment = tables.employment.filter(row => row.level === 'life-observed' || row.level === 'life-industry');
  return {
    source: 'life-observed',
    national: aggregate,
    tables: { source: 'LIFE observed', employment }
  };
}

/** Advance aggregate systems against an authoritative SHARK world-clock sample.
 * Numeric targetWorldMs remains supported for older callers. */
export function advanceNationalState(previous, clockSample, options = {}) {
  previous = upgradeNationalState(previous); validateNationalState(previous);
  const sample = clockSample && typeof clockSample === 'object'
    ? clockSample
    : { worldMs: clockSample, periodKey: options.periodKey, paused: options.paused, revision: options.clockRevision };
  const targetWorldMs = sample.worldMs;
  if (!Number.isSafeInteger(targetWorldMs) || targetWorldMs < 0) throw new TypeError('worldMs must be a non-negative safe integer');
  if (sample.paused !== undefined && typeof sample.paused !== 'boolean') throw new TypeError('paused must be a boolean');
  if (sample.revision !== undefined && (!Number.isSafeInteger(sample.revision) || sample.revision < 0)) throw new TypeError('clock revision must be a non-negative safe integer');
  if (sample.rate !== undefined && (!Number.isFinite(sample.rate) || ![0, WORLD_RATE].includes(sample.rate))) throw new RangeError(`clock rate must be 0 or ${WORLD_RATE}`);
  if (sample.periodKey !== undefined) {
    parseMonth(sample.periodKey);
    if (sample.periodKey !== periodFor(targetWorldMs, 'month')) throw new RangeError('periodKey does not match authoritative worldMs');
  }
  if (targetWorldMs < previous.lastWorldMs) throw new RangeError('world time rollback is rejected');
  if (sample.revision !== undefined && previous.lastClockRevision !== undefined && sample.revision < previous.lastClockRevision) {
    throw new RangeError('stale world clock revision is rejected');
  }
  const paused = sample.paused === true || sample.rate === 0;
  if (paused) {
    const state = clone(previous);
    if (sample.revision !== undefined) state.lastClockRevision = sample.revision;
    return { state, periods: [], replayed: true, paused: true, limited: false };
  }
  const targetPeriod = sample.periodKey ?? periodFor(targetWorldMs, 'month');
  const initialBaseline = previous.history.length === 0 && Object.keys(previous.receipts).length === 0;
  let periods = monthsBetween(previous.lastPeriodKey, targetPeriod) + (initialBaseline ? 1 : 0);
  if (!options.includeCurrent && targetWorldMs < monthEndWorldMs(targetPeriod)) periods -= 1;
  if (periods <= 0) {
    const state = clone(previous);
    if (sample.revision !== undefined) state.lastClockRevision = sample.revision;
    return { state, periods: [], replayed: true, paused: false, limited: false };
  }
  const { batchSize: inputAssemblyBatchSize, batchCount: inputAssemblyBatchCount } = inputAssemblyConfig(options, previous.city.regions.length);
  const requestedMaxPeriods = options.maxPeriods ?? (previous.territory?.mode === 'approved-district' ? 1 : MAX_PERIODS_PER_CALL);
  if (!Number.isSafeInteger(requestedMaxPeriods) || requestedMaxPeriods < 1 || requestedMaxPeriods > MAX_PERIODS_PER_CALL) throw new RangeError(`maxPeriods must be an integer between 1 and ${MAX_PERIODS_PER_CALL}`);
  const periodLimit = previous.territory?.mode === 'approved-district'
    ? Math.min(1, requestedMaxPeriods)
    : requestedMaxPeriods;
  const limited = periods > periodLimit;
  periods = Math.min(periods, periodLimit);
  let state = clone(previous); const applied = [];
  for (let i = 1; i <= periods; i += 1) {
    const periodKey = nextMonth(previous.lastPeriodKey, initialBaseline ? i - 1 : i), input = periodDrivers(options, periodKey), worldMs = periodKey === targetPeriod ? targetWorldMs : monthEndWorldMs(periodKey);
    const popResult = advancePopulation(state.population, 1, input.populationDrivers ?? {}, { historyLimit: 240 });
    popResult.state.worldMs = worldMs;
    if (popResult.state.lastFlows) {
      const alignedFlows = Object.freeze({ ...popResult.state.lastFlows, worldMs });
      popResult.state.lastFlows = alignedFlows;
      const lastHistoryIndex = popResult.state.history.length - 1;
      if (lastHistoryIndex >= 0 && popResult.state.history[lastHistoryIndex].monthIndex === popResult.state.monthIndex) {
        popResult.state.history = popResult.state.history.slice();
        popResult.state.history[lastHistoryIndex] = alignedFlows;
      }
      popResult.periods[popResult.periods.length - 1] = alignedFlows;
    }
    if (input.populationMigrationEvents !== undefined) {
      const migrationResult = applyPopulationMigrationEvents(popResult.state, input.populationMigrationEvents);
      popResult.state = migrationResult.state;
      if (popResult.periods.length > 0) popResult.periods[popResult.periods.length - 1] = popResult.state.lastFlows;
    }
    const popSummaryValue = populationSummary(popResult.state);
    state.population = popResult.state;
    let economy = state.economy; for (const event of input.transactions ?? []) economy = recordTransaction(economy, { ...event, periodKey, worldMs });
    if (periodKey !== state.food.periodKey) {
      const weatherIndex = input.foodDrivers?.weatherIndex ?? clamp(1 - state.environment.environment.climateRisk * 0.35, 0.55, 1.1);
      const foodInput = { ...(input.foodDrivers ?? {}), weatherIndex, policy: input.foodPolicy, lifeTransport: input.lifeTransport, regions: Object.fromEntries(mapInBatches(state.city.regions, row => [row.id, {
        population: row.population,
        farmInvestment: input.foodDrivers?.regions?.[row.id]?.farmInvestment ?? input.farmInvestmentByRegion?.[row.id] ?? 0,
        irrigationIndex: input.foodDrivers?.regions?.[row.id]?.irrigationIndex,
        fertilizerIndex: input.foodDrivers?.regions?.[row.id]?.fertilizerIndex,
        technologyIndex: state.humanCapital.research.technologyLevel / 100 + 0.5
      }], inputAssemblyBatchSize)) };
      state.food = advanceFoodMonth(state.food, periodKey, foodInput).state;
    }
    const cityBefore = citySummary(state.city); economy = advanceMonth(economy, { periodKey, households: { population: popSummaryValue.population, laborForce: popSummaryValue.labourForce, employed: popSummaryValue.employed, avgWage: economy.households.avgWage, consumption: round(cityBefore.population * (economy.households.avgWage || 12) * 0.65), disposableIncome: round(popSummaryValue.employed * (economy.households.avgWage || 12)) }, demandByIndustry: input.demandByIndustry, governmentDemand: sum(Object.values(state.pendingInvestment)), policy: input.economicPolicy }); state.economy = economy;
    const fiscalConfig = { ...(input.fiscalPolicy ?? {}) };
    if (input.policyVersion !== undefined) fiscalConfig.policyVersion = input.policyVersion;
    if (input.treasuryPartyId !== undefined) fiscalConfig.treasuryPartyId = input.treasuryPartyId;
    const fiscalResult = applyFiscalPeriod(state.fiscal, {
      periodKey, startWorldMs: state.fiscal.lastWorldMs, worldMs,
      regions: fiscalInputs(state, state.city.regions, input), config: fiscalConfig,
      ...(input.policyVersion === undefined ? {} : { policyVersion: input.policyVersion }),
      ...(input.aggregateFiscalReceipts === undefined ? {} : { aggregateReceipts: input.aggregateFiscalReceipts })
    }); state.fiscal = fiscalResult.state;
    const popFlows = popResult.periods.at(-1)?.regions ?? [], cityRegions = Object.fromEntries(popFlows.map(flow => [flow.regionId, { flows: { births: flow.births, deaths: flow.deaths, inMigration: flow.inMigration, outMigration: flow.outMigration } }]));
    const totalPopulation = Math.max(1, popSummaryValue.population); const investments = Object.fromEntries(mapInBatches(state.city.regions, row => { const share = row.population / totalPopulation, amount = round((fiscalResult.receipt.publicInvestment + (state.pendingInvestment[row.id] ?? 0)) * share); return [row.id, { housing: amount * 0.30, roads: amount * 0.25, transit: amount * 0.15, water: amount * 0.10, energy: amount * 0.10, schools: amount * 0.05, hospitals: amount * 0.05 }]; }, inputAssemblyBatchSize));
    const growth = Number.isFinite(state.economy.indicators.growthRate) ? state.economy.indicators.growthRate : 0; const employmentRate = state.economy.indicators.laborForce ? state.economy.indicators.employment / state.economy.indicators.laborForce : 0.6;
    state.city = advanceCityPeriod(state.city, { periodKey, worldMs, months: 1, regions: cityRegions, economy: { gdpGrowthRate: growth, employmentRate }, investment: investments }).state; state.pendingInvestment = {};
    state.humanCapital = advanceHumanCapital(state.humanCapital, humanInput(state, periodKey, state.city, fiscalResult.receipt, popSummaryValue, input));
    if (periodKey !== state.housing.periodKey) {
      const populationByDistrict = new Map(state.population.regions.map(row => [row.id, row]));
      const housingInput = { policy: input.housingPolicy, regions: Object.fromEntries(mapInBatches(state.city.regions, row => {
        const cohort = populationByDistrict.get(row.id);
        return [row.id, {
          population: row.population, households: row.households, averageIncome: Math.max(1, economy.households.avgWage * 200),
          ...(Number.isSafeInteger(cohort?.urban) ? { urban: cohort.urban } : {}),
          ...(Number.isSafeInteger(cohort?.rural) ? { rural: cohort.rural } : {}),
          developmentInvestment: investments[row.id]?.housing ?? 0,
          incomeGrowth: growth, demandShock: input.housingDemandShockByRegion?.[row.id] ?? input.housingDemandShock ?? 0,
          mortgageRate: input.housingMortgageRateByRegion?.[row.id] ?? input.housingMortgageRate
        }];
      }, inputAssemblyBatchSize)) };
      state.housing = advanceHousingMonth(state.housing, periodKey, housingInput).state;
    }
    if (periodKey !== state.transport.periodKey) {
      const transportInput = { policy: input.transportPolicy, regions: Object.fromEntries(mapInBatches(state.city.regions, row => [row.id, {
        population: row.population, jobs: row.jobs, economicOutput: (economy.indicators.output ?? economy.indicators.realGdp ?? 0) * row.population / Math.max(1, popSummaryValue.population),
        passengerDemand: row.infrastructure.transitDemand, freightDemand: input.freightDemandByRegion?.[row.id],
        investment: (investments[row.id]?.roads ?? 0) + (investments[row.id]?.transit ?? 0),
        construction: { roadKm: (investments[row.id]?.roads ?? 0) / 1_000_000 * 10, railKm: (investments[row.id]?.transit ?? 0) / 2_000_000, transitCapacity: (investments[row.id]?.transit ?? 0) / 20_000 }
      }], inputAssemblyBatchSize)) };
      state.transport = advanceTransportMonth(state.transport, periodKey, transportInput).state;
    }
    const cityAfter = citySummary(state.city);
    if (periodKey !== state.credit.periodKey) {
      const creditInput = { policy: input.creditPolicy, regions: Object.fromEntries(mapInBatches(state.city.regions, row => [row.id, {
        population: row.population, households: row.households,
        income: row.employed * Math.max(1, economy.households.avgWage) * 12,
        output: (economy.indicators.output ?? economy.indicators.realGdp ?? 0) * row.population / Math.max(1, popSummaryValue.population),
        avgWage: Math.max(1, economy.households.avgWage), employmentRate: row.employed / Math.max(1, row.employed + row.unemployed),
        propertyValue: row.housingUnits * Math.max(1, row.medianRent) * 12,
        financialStress: state.credit.national.financialStress
      }], inputAssemblyBatchSize)) };
      state.credit = advanceCreditMonth(state.credit, periodKey, creditInput).state;
    }
    if (periodKey !== state.households.periodKey) {
      const householdInputs = householdDistrictInputs({
        city: state.city, population: state.population, economy, housing: state.housing,
        transfers: fiscalResult.receipt.transfers,
        cpiIndex: economy.indicators.cpi * (state.food.national.priceIndex / 100),
        povertyLinePerPerson: state.households.drivers?.povertyLinePerPerson ?? economy.households.avgWage * 0.48,
        previousHouseholds: state.households
      });
      state.households = advanceHouseholdMonth(state.households, {
        periodKey, worldMs, population: householdInputs.population, households: householdInputs.households,
        laborForce: householdInputs.laborForce, employed: householdInputs.employed,
        avgWage: householdInputs.avgWage, housingCostPerHousehold: householdInputs.housingCostPerHousehold,
        cpiIndex: householdInputs.cpiIndex,
        transfers: householdInputs.transfers, educationInvestment: fiscalResult.receipt.publicInvestment,
        regions: Object.fromEntries(householdInputs.districts.map(row => [row.id, row])),
        wageGrowth: economy.indicators.averageWage && state.households.drivers.avgWage
          ? economy.indicators.averageWage / state.households.drivers.avgWage - 1 : 0,
        unemploymentShock: economy.indicators.unemploymentRate ?? 0
      }).state;
    }
    if (periodKey !== state.socialProtection.periodKey) {
      state.socialProtection = advanceSocialProtectionMonth(state.socialProtection, periodKey, {
        population: popSummaryValue.population, laborForce: popSummaryValue.labourForce,
        employed: economy.indicators.employment, unemployed: economy.indicators.unemployment,
        retirees: popSummaryValue.olderAdults, disabled: round(popSummaryValue.population * 0.02),
        hardshipHouseholds: round(popSummaryValue.population * (state.households.indicators.povertyRate ?? 0.1) / 2.7),
        averageWage: economy.households.avgWage, healthSpending: round(fiscalResult.receipt.expenditure * 0.12),
        publicSpending: fiscalResult.receipt.expenditure, fiscalTransfer: fiscalResult.receipt.transfers,
        healthIndex: state.humanCapital.health.index, healthcareAccess: state.humanCapital.health.index,
        lifeExpectancy: state.humanCapital.health.lifeExpectancy,
        povertyLinePerPerson: state.households.drivers?.povertyLinePerPerson ?? economy.households.avgWage * 0.48,
        policy: input.socialProtectionPolicy
      }).state;
    }
    const fiscalRiskRegions = fiscalInputs(state, state.city.regions, input).map(row => ({
      id: row.regionId, population: row.population,
      revenue: round(row.wageBase * 0.08 + row.corporateProfit * 0.18 + row.consumption * 0.04),
      expenditure: round(row.pension + row.disability + row.hardship),
      transferReceived: 0, transferPaid: 0,
      publicInvestment: round(investments[row.regionId]?.roads + investments[row.regionId]?.transit + investments[row.regionId]?.schools + investments[row.regionId]?.hospitals)
    }));
    const fiscalRiskResult = advanceFiscalRiskPeriod(state.fiscalRisk, {
      periodKey, worldMs,
      fiscal: { ...fiscalResult.receipt, periodDays: fiscalResult.receipt.days ?? 30 },
      economy: {
        nominalGdp: economy.indicators.nominalGdp, realGdp: economy.indicators.realGdp,
        growthRate: economy.indicators.growthRate, unemploymentRate: economy.indicators.unemploymentRate,
        inflationRate: economy.indicators.cpi / 100 - 1, potentialGdp: round((economy.indicators.realGdp ?? 0) * 1.02),
        laborForce: popSummaryValue.labourForce, population: popSummaryValue.population
      },
      regions: fiscalRiskRegions, policy: input.fiscalRiskPolicy
    });
    state.fiscalRisk = fiscalRiskResult.state;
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
      resourceImports: input.resourceImports,
      climateRisk: input.climateRisk,
      environment: input.environment
    }, lifeTransport: input.lifeTransport });
    state.environment = environmentResult.state;
    const healthShockSeverity = typeof input.healthShock === 'object' && input.healthShock !== null
      ? Number(input.healthShock.severity ?? 0) : Number(input.healthShock ?? 0);
    const safetyPolicy = input.publicSafetyPolicy ?? {};
    const disasterShock = environmentResult.receipt.disasters.reduce((total, item) => total + (item.severity ?? 0), 0);
    const serviceQuality = clamp((state.humanCapital.health.index + cityAfter.infrastructureCondition) / 2, 0, 1);
    const safetyResult = advancePublicSafety(state.publicSafety, {
      periodKey, worldMs, population: popSummaryValue.population,
      unemploymentRate: economy.indicators.unemploymentRate ?? 0,
      inequalityIndex: input.inequalityIndex ?? 0.35,
      serviceQuality,
      infrastructureCondition: cityAfter.infrastructureCondition,
      healthShock: Number.isFinite(healthShockSeverity) ? healthShockSeverity : 0,
      climateRisk: state.environment.environment.climateRisk,
      disasterShock,
      policeSpending: safetyPolicy.policeSpending ?? round(fiscalResult.receipt.expenditure * 0.03),
      emergencySpending: safetyPolicy.emergencySpending ?? round(fiscalResult.receipt.expenditure * 0.02),
      policeCapacity: safetyPolicy.policeCapacity,
      emergencyCapacity: safetyPolicy.emergencyCapacity
    });
    state.publicSafety = safetyResult.state;
    const environmentSnapshot = summaryEnvironment(state.environment);
    if (periodKey !== state.resilience.periodKey) {
      const energy = environmentSnapshot.energy ?? {};
      const foodSnapshot = foodSummary(state.food);
      const transportSnapshot = transportSummary(state.transport);
      const resilienceResult = advanceResiliencePeriod(state.resilience, {
        periodKey, worldMs, population: popSummaryValue.population, months: 1,
        externalTradeShock: input.externalTradeShock ?? 0,
        tradeExposure: input.tradeExposure,
        importDiversification: input.importDiversification,
        climateShock: state.environment.environment.climateRisk,
        fiscalStress: state.fiscalRisk.national.overallRisk,
        healthShock: Number.isFinite(healthShockSeverity) ? healthShockSeverity : 0,
        emergencyInvestment: input.emergencyInvestment ?? publicInvestment * 0.10,
        reserveReplenishment: input.reserveReplenishment ?? 0,
        publicTrust: state.governance.publicTrust,
        energy: { ...energy, unmetDemand: Math.max(0, (energy.consumption ?? 0) - (energy.production ?? 0)) },
        food: foodSnapshot,
        transport: { ...transportSnapshot, reliability: (transportSnapshot.roadCondition + transportSnapshot.railCondition) / 2 },
        environment: { waterStress: utilityDemand / Math.max(1, cityAfter.waterCapacity), disasterSeverity: disasterShock },
        health: { serviceQuality, capacity: state.humanCapital.health.capacity, unmetDemand: state.humanCapital.health.untreated },
        disruptions: input.resilienceDisruptions,
        policy: input.resiliencePolicy
      });
      state.resilience = resilienceResult.state;
    }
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
    const policyInput = input.publicPolicy ?? {};
    const policyResult = advancePublicPolicyPeriod(state.publicPolicy, {
      periodKey, worldMs, months: 1, population: popSummaryValue.population,
      institutions: policyInput.institutions,
      opinion: {
        serviceSatisfaction: policyInput.serviceSatisfaction ?? serviceQuality,
        economicConfidence: policyInput.economicConfidence ?? clamp(0.55 + growth * 2, 0, 1),
        publicTrust: policyInput.publicTrust ?? state.governance.publicTrust,
        participationRate: policyInput.participationRate,
        polarization: policyInput.polarization,
        issueSupport: policyInput.issueSupport
      },
      agenda: policyInput.agenda ?? input.policyAgenda,
      targetObservations: policyInput.targetObservations ?? {
        growthRate: growth, employmentRate, educationQuality, healthQuality: state.humanCapital.health.index,
        environmentQuality, infrastructureCondition: cityAfter.infrastructureCondition
      },
      policyShock: policyInput.policyShock,
      protestPressure: policyInput.protestPressure
    });
    state.publicPolicy = policyResult.state;
    const flows = popResult.periods.at(-1)?.totals ?? {};
    const workforceObservation = observedWorkforceFor(economy, periodKey, worldMs, input);
    const report = periodSnapshot(state, periodKey, worldMs, flows, fiscalResult.receipt, workforceObservation);
    report.revision = state.revision + 1;
    const stateHash = stableHash(report); const receipt = Object.freeze({ periodKey, worldMs, revision: state.revision + 1, stateHash, fiscal: fiscalResult.receipt, replayed: false });
    state.revision += 1; state.lastWorldMs = worldMs; state.lastPeriodKey = periodKey; state.latest = report; state.history.push({ periodKey, worldMs, state: report, stateHash }); state.history = state.history.slice(-240); state.receipts[periodKey] = { ...receipt, regionsProcessed: state.city.regions.length, inputAssemblyBatchSize, inputAssemblyBatchCount }; state.events.push({ type: 'macro-period-closed', periodKey, worldMs, stateHash, flows, regionsProcessed: state.city.regions.length, inputAssemblyBatchSize, inputAssemblyBatchCount }); state.events = state.events.slice(-240); applied.push({ ...receipt, regionsProcessed: state.city.regions.length, inputAssemblyBatchSize, inputAssemblyBatchCount });
  }
  if (sample.revision !== undefined) state.lastClockRevision = sample.revision;
  validateNationalState(state); return { state, periods: applied, replayed: false, paused: false, limited };
}
export function nationalSummary(state) {
  validateNationalState(state); const report = state.latest; return { schema: NATIONAL_SCHEMA, worldRate: WORLD_RATE, worldMs: state.lastWorldMs, periodKey: state.lastPeriodKey, revision: state.revision, population: report?.population?.total ?? 0, ...(report?.population?.urban === undefined ? {} : { urban: report.population.urban, rural: report.population.rural }), urbanisation: report?.development?.urbanisation ?? 0, workforceSource: report?.workforceSource ?? 'candidate-model', observedWorkforce: report?.observedWorkforce ?? null, workforceTables: report?.workforceTables ?? null, gdp: report?.economy?.gdp ?? 0, realGdp: report?.economy?.realGdp ?? 0, growthRate: state.economy.indicators.growthRate ?? 0, cpi: state.economy.indicators.cpi ?? 100, unemploymentRate: report?.economy?.laborForce ? report.economy.unemployment / report.economy.laborForce : 0, averageWage: report?.economy?.wages ?? 0, publicDebt: report?.fiscal?.publicDebt ?? 0, treasuryCash: report?.fiscal?.cashBalance ?? 0, housingStock: report?.infrastructure?.housingStock ?? 0, lifeExpectancy: report?.health?.lifeExpectancy ?? 0, technologyLevel: report?.development?.technologyLevel ?? 0, safetyIndex: report?.publicSafety?.safetyIndex ?? 0, foodSecurity: report?.food?.foodSecurity ?? 0, foodPriceIndex: report?.food?.priceIndex ?? 100, indicators: report?.indicators ?? {}, incomeGini: report?.households?.incomeGini ?? 0, povertyRate: report?.households?.povertyRate ?? 0, carbonPpm: report?.environment?.environment?.carbonPpm ?? 0, renewableShare: report?.environment?.energy?.renewableShare ?? 0, housingMarket: report?.housing ?? housingSummary(state.housing), transport: report?.transport ?? transportSummary(state.transport), governance: report?.governance ?? governanceSummary(state.governance), socialProtection: report?.socialProtection ?? socialProtectionSummary(state.socialProtection), credit: report?.credit ?? creditSummary(state.credit), fiscalRisk: report?.fiscalRisk ?? fiscalRiskSummary(state.fiscalRisk), publicPolicy: report?.publicPolicy ?? publicPolicySummary(state.publicPolicy), resilience: report?.resilience ?? resilienceSummary(state.resilience), historyPeriods: state.history.length };
}
export { microSnapshot };
