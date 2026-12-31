/**
 * Macro-to-micro bridge for the nearby simulation.
 *
 * The bridge exposes aggregate, fictional inputs for a city region. It never
 * returns resident identities, enterprise identifiers, account data or other
 * player records. A caller can cache the payload by its period and revision.
 */

export const MICRO_BRIDGE_SCHEMA = 'xile-macro-micro-bridge/1';
export const MICRO_BRIDGE_VERSION = 1;

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = (value, fallback = 0) => Math.max(0, finite(value, fallback));
const integer = (value, fallback = 0) => Number.isSafeInteger(value) ? value : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const round = value => Math.round(nonNegative(value));
const clone = value => structuredClone(value);

function assertSource(source) {
  if (!source || typeof source !== 'object') throw new TypeError('macro state is required');
  const city = source.city?.regions ? source.city : source.regions ? source : null;
  if (!city || !Array.isArray(city.regions)) throw new TypeError('macro city state is required');
  return city;
}

function sourceWorldMs(source, city, options) {
  return integer(options.worldMs, integer(source.lastWorldMs, integer(city.lastWorldMs, 0)));
}

function sourcePeriod(source, city, worldMs, options) {
  if (typeof options.periodKey === 'string' && options.periodKey) return options.periodKey;
  if (typeof source.lastPeriodKey === 'string' && source.lastPeriodKey) return source.lastPeriodKey;
  if (typeof city.lastPeriodKey === 'string' && city.lastPeriodKey) return city.lastPeriodKey;
  return null;
}

function sourceRevision(source, options) {
  return integer(options.sourceRevision, integer(source.revision, 0));
}

function normaliseRegion(city, regionId) {
  const row = city.regions.find(region => String(region.id) === String(regionId));
  if (!row) return null;
  return row;
}

function normaliseIndustryName(state, industryId) {
  const item = state.economy?.industries?.[industryId];
  return typeof item?.name === 'string' && item.name.trim() ? item.name.trim() : industryId;
}

function industryRows(state, region, jobs, averageWage) {
  const byIndustry = new Map();
  const enterprises = state.economy?.enterprises && typeof state.economy.enterprises === 'object'
    ? Object.values(state.economy.enterprises) : [];
  for (const enterprise of enterprises) {
    if (String(enterprise.region ?? 'national') !== String(region.id)) continue;
    if (enterprise.status === 'bankrupt') continue;
    const industryId = String(enterprise.industry ?? 'unclassified');
    const row = byIndustry.get(industryId) ?? { industryId, employees: 0, payroll: 0, enterpriseCount: 0 };
    row.employees += round(enterprise.employees);
    row.payroll += nonNegative(enterprise.employees) * nonNegative(enterprise.wage, averageWage);
    row.enterpriseCount += 1;
    byIndustry.set(industryId, row);
  }

  const employed = round(region.employed);
  let accounted = 0;
  const rows = [...byIndustry.values()].sort((a, b) => a.industryId.localeCompare(b.industryId));
  const observed = rows.reduce((total, row) => total + row.employees, 0);
  const scale = observed > employed && observed > 0 ? employed / observed : 1;
  for (const row of rows) {
    row.employees = Math.min(employed - accounted, round(row.employees * scale));
    row.averageWage = row.employees > 0 ? row.payroll / Math.max(1, row.employees / scale) : averageWage;
    row.averageWage = nonNegative(row.averageWage, averageWage);
    accounted += row.employees;
  }
  if (accounted < employed) {
    rows.push({
      industryId: 'unallocated',
      employees: employed - accounted,
      payroll: (employed - accounted) * averageWage,
      enterpriseCount: 0,
      averageWage
    });
    accounted = employed;
  }
  const observedEmployees = Math.min(employed, rows.reduce((total, row) => total + row.employees, 0));
  const denominator = Math.max(1, employed);
  return { rows: rows.map(row => ({
    industryId: row.industryId,
    name: row.industryId === 'unallocated' ? '未分配就业' : normaliseIndustryName(state, row.industryId),
    employees: row.employees,
    share: row.employees / denominator,
    averageWage: nonNegative(row.averageWage, averageWage),
    enterpriseCount: row.enterpriseCount
  })), observedEmployees, denominator };
}

function industryPrices(state) {
  const industries = state.economy?.industries && typeof state.economy.industries === 'object'
    ? state.economy.industries : {};
  return Object.keys(industries).sort().map(industryId => ({
    industryId,
    name: normaliseIndustryName(state, industryId),
    priceIndex: nonNegative(industries[industryId]?.priceIndex, 100),
    supply: nonNegative(industries[industryId]?.supply),
    demand: nonNegative(industries[industryId]?.demand)
  }));
}

function facilityPayload(region) {
  const schools = region.facilities?.schools ?? {};
  const hospitals = region.facilities?.hospitals ?? {};
  const care = region.facilities?.care ?? {};
  const schoolCapacity = round(schools.capacity);
  const schoolEnrolled = round(schools.enrolled);
  const hospitalBeds = round(hospitals.beds);
  const occupiedBeds = round(hospitals.occupiedBeds);
  const careCapacity = round(care.capacity);
  const careUsers = round(care.users);
  return {
    schools: {
      capacity: schoolCapacity,
      enrolled: Math.min(schoolCapacity, schoolEnrolled),
      available: Math.max(0, schoolCapacity - schoolEnrolled),
      utilisation: schoolEnrolled / Math.max(1, schoolCapacity),
      quality: clamp(nonNegative(schools.quality, 0), 0, 1)
    },
    medical: {
      beds: hospitalBeds,
      occupiedBeds: Math.min(hospitalBeds, occupiedBeds),
      availableBeds: Math.max(0, hospitalBeds - occupiedBeds),
      utilisation: occupiedBeds / Math.max(1, hospitalBeds),
      quality: clamp(nonNegative(hospitals.quality, 0), 0, 1)
    },
    care: {
      capacity: careCapacity,
      users: Math.min(careCapacity, careUsers),
      available: Math.max(0, careCapacity - careUsers),
      utilisation: careUsers / Math.max(1, careCapacity),
      quality: clamp(nonNegative(care.quality, 0), 0, 1)
    }
  };
}

function trafficPayload(region) {
  const infrastructure = region.infrastructure ?? {};
  const capacity = round(infrastructure.transitCapacity);
  const demand = round(infrastructure.transitDemand);
  return {
    transitCapacity: capacity,
    transitDemand: demand,
    transitPressure: demand / Math.max(1, capacity),
    roadKm: nonNegative(infrastructure.roadKm),
    railKm: nonNegative(infrastructure.railKm),
    condition: clamp(nonNegative(infrastructure.condition, 0), 0, 1),
    maintenanceBacklog: nonNegative(infrastructure.maintenanceBacklog)
  };
}

/** Build one region's stable aggregate payload for nearby/micro simulation. */
export function buildMicroBridgeSnapshot(source, regionId, options = {}) {
  const city = assertSource(source);
  const region = normaliseRegion(city, regionId);
  if (!region) return null;
  const worldMs = sourceWorldMs(source, city, options);
  const periodKey = sourcePeriod(source, city, worldMs, options);
  const averageWage = nonNegative(source.economy?.indicators?.averageWage, nonNegative(region.wageIndex, 100));
  const population = round(region.population);
  const jobs = round(region.jobs);
  const employed = Math.min(jobs, round(region.employed));
  const households = round(region.households);
  const housingUnits = round(region.housingUnits);
  const occupiedHousingUnits = Math.min(housingUnits, round(region.occupiedHousingUnits ?? households));
  const facilities = facilityPayload(region);
  const traffic = trafficPayload(region);
  const cityPrices = industryPrices(source);
  const rent = nonNegative(region.medianRent);
  const wageIndex = nonNegative(region.wageIndex, 100);
  const cityAverageWage = averageWage * wageIndex / 100;
  const occupationRows = industryRows(source, region, jobs, cityAverageWage);
  const housingPressure = households / Math.max(1, housingUnits);
  const utility = region.utilities ?? {};
  const environmentState = source.environment ?? {};
  const environmentQuality = environmentState.environment ?? {};
  const environmentEnergy = environmentState.energy ?? {};
  const environmentResources = environmentState.resources ?? {};
  const foodState = source.food?.national ? source.food.national : source.food ?? {};
  const householdState = source.households?.indicators ? source.households : {};
  const householdTotals = source.households?.totals ?? {};
  const safetyState = source.publicSafety ?? {};
  const housingMarketState = source.housing?.national ? source.housing.national : source.housing ?? {};
  const transportState = source.transport?.national ? source.transport.national : source.transport ?? {};
  const governanceState = source.governance ?? {};
  const socialProtectionState = source.socialProtection?.national ? source.socialProtection.national : source.socialProtection ?? {};
  const creditState = source.credit?.national ? source.credit.national : source.credit ?? {};
  const fiscalRiskState = source.fiscalRisk?.national ? source.fiscalRisk.national : source.fiscalRisk ?? {};
  const publicPolicyState = source.publicPolicy?.opinion ? source.publicPolicy : {};
  const policyRows = Object.values(publicPolicyState.agenda ?? {});
  const activePolicyCount = policyRows.filter(policy => policy.stage !== 'closed').length;
  const enactedPolicyCount = policyRows.filter(policy => ['enacted', 'implementation', 'evaluating', 'closed'].includes(policy.stage)).length;
  const resilienceState = source.resilience?.national ? source.resilience.national : source.resilience ?? {};

  return {
    schema: MICRO_BRIDGE_SCHEMA,
    version: MICRO_BRIDGE_VERSION,
    country: typeof source.country === 'string' ? source.country : (typeof city.country === 'string' ? city.country : 'xile'),
    regionId: String(region.id),
    regionName: String(region.name ?? region.id),
    worldMs,
    periodKey,
    sourceRevision: sourceRevision(source, options),
    generatedAtWorldMs: worldMs,
    population: {
      total: population,
      households,
      householdSize: population / Math.max(1, households),
      employment: employed,
      unemployed: Math.max(0, round(region.unemployed ?? (jobs - employed))),
      workingAgeEmploymentRate: employed / Math.max(1, employed + round(region.unemployed ?? 0))
    },
    occupations: {
      employed,
      coverage: employed > 0 ? occupationRows.observedEmployees / employed : 1,
      byIndustry: occupationRows.rows
    },
    jobs: {
      total: jobs,
      filled: employed,
      open: Math.max(0, jobs - employed),
      averageWage: cityAverageWage,
      wageIndex,
      employmentRate: employed / Math.max(1, jobs)
    },
    prices: {
      medianRent: rent,
      costOfLivingIndex: nonNegative(region.costOfLivingIndex, 100),
      wageIndex,
      industry: cityPrices
    },
    housing: {
      units: housingUnits,
      occupiedUnits: occupiedHousingUnits,
      availableUnits: Math.max(0, housingUnits - occupiedHousingUnits),
      occupancyRate: occupiedHousingUnits / Math.max(1, housingUnits),
      pressure: housingPressure,
      medianRent: rent,
      rentToWageRatio: rent / Math.max(1, cityAverageWage),
      market: {
        shortage: nonNegative(housingMarketState.shortage),
        vacancyRate: clamp(nonNegative(housingMarketState.vacancyRate), 0, 1),
        medianPrice: nonNegative(housingMarketState.medianPrice),
        rentGrowth: finite(housingMarketState.rentGrowth),
        priceGrowth: finite(housingMarketState.priceGrowth),
        mortgageDebt: nonNegative(housingMarketState.mortgageDebt)
      }
    },
    education: facilities.schools,
    healthcare: facilities.medical,
    care: facilities.care,
    traffic,
    logistics: {
      passengerShortage: nonNegative(transportState.passengerShortage),
      freightShortage: nonNegative(transportState.freightShortage),
      congestion: nonNegative(transportState.congestion),
      travelTimeIndex: nonNegative(transportState.travelTimeIndex, 1),
      logisticsCostIndex: nonNegative(transportState.logisticsCostIndex, 100),
      reliability: clamp(nonNegative(transportState.reliability), 0, 1),
      maintenanceBacklog: nonNegative(transportState.maintenanceBacklog)
    },
    utilities: {
      waterCapacity: nonNegative(utility.waterCapacity),
      waterDemand: nonNegative(utility.waterDemand),
      energyCapacity: nonNegative(utility.energyCapacity),
      energyDemand: nonNegative(utility.energyDemand),
      communicationsCapacity: nonNegative(utility.communicationsCapacity),
      reliability: clamp(nonNegative(utility.reliability, 0), 0, 1)
    },
    environment: {
      energy: {
        production: nonNegative(environmentEnergy.production),
        consumption: nonNegative(environmentEnergy.consumption),
        renewableShare: clamp(nonNegative(environmentEnergy.renewableShare), 0, 1),
        priceIndex: nonNegative(environmentEnergy.priceIndex, 100),
        gridReliability: clamp(nonNegative(environmentEnergy.gridReliability, 0), 0, 1)
      },
      airQualityIndex: nonNegative(environmentQuality.airQualityIndex, 100),
      waterQualityIndex: nonNegative(environmentQuality.waterQualityIndex, 100),
      carbonPpm: nonNegative(environmentQuality.carbonPpm, 420),
      climateRisk: clamp(nonNegative(environmentQuality.climateRisk), 0, 1),
      waterStock: nonNegative(environmentResources.waterStock),
      fuelStock: nonNegative(environmentResources.fuelStock)
    },
    food: {
      security: clamp(nonNegative(foodState.foodSecurity, 1), 0, 1),
      priceIndex: nonNegative(foodState.priceIndex, 100),
      shortage: nonNegative(foodState.shortage),
      importDependency: clamp(nonNegative(foodState.importDependency), 0, 1)
    },
    households: {
      disposableIncome: nonNegative(householdTotals.disposableIncome),
      consumption: nonNegative(householdTotals.consumption),
      povertyRate: clamp(nonNegative(householdState.indicators?.povertyRate), 0, 1),
      incomeGini: clamp(nonNegative(householdState.indicators?.incomeGini), 0, 1),
      wealthGini: clamp(nonNegative(householdState.indicators?.wealthGini), 0, 1),
      housingBurden: clamp(nonNegative(householdState.indicators?.housingBurden), 0, 10)
    },
    publicSafety: {
      safetyIndex: clamp(nonNegative(safetyState.safetyIndex, 0), 0, 1),
      crimeRate: nonNegative(safetyState.crimeRate),
      responseTimeMinutes: nonNegative(safetyState.responseTimeMinutes),
      publicTrust: clamp(nonNegative(safetyState.publicTrust, 0), 0, 1)
    },
    governance: {
      publicTrust: clamp(nonNegative(governanceState.publicTrust), 0, 1),
      serviceSatisfaction: clamp(nonNegative(governanceState.serviceSatisfaction), 0, 1),
      policyExecutionRate: clamp(nonNegative(governanceState.policyExecutionRate), 0, 1),
      fiscalTransparency: clamp(nonNegative(governanceState.fiscalTransparency), 0, 1),
      corruptionRisk: clamp(nonNegative(governanceState.corruptionRisk), 0, 1),
      serviceBacklog: nonNegative(governanceState.serviceBacklog)
    },
    socialProtection: {
      dependencyRatio: nonNegative(socialProtectionState.dependencyRatio),
      pensionAdequacy: clamp(nonNegative(socialProtectionState.pensionAdequacy), 0, 1),
      povertyAlleviation: clamp(nonNegative(socialProtectionState.povertyAlleviation), 0, 1),
      healthBudgetPressure: nonNegative(socialProtectionState.healthBudgetPressure),
      fundingGap: nonNegative(socialProtectionState.fundingGap),
      lifeExpectancy: nonNegative(socialProtectionState.lifeExpectancy)
    },
    credit: {
      deposits: nonNegative(creditState.deposits),
      loanPrincipal: nonNegative(creditState.loanPrincipal),
      creditGap: nonNegative(creditState.creditGap),
      nplRatio: clamp(nonNegative(creditState.nplRatio), 0, 1),
      financialStress: clamp(nonNegative(creditState.financialStress), 0, 1),
      liquidityRatio: clamp(nonNegative(creditState.liquidityRatio), 0, 1)
    },
    fiscalRisk: {
      debtToGdp: nonNegative(fiscalRiskState.debtToGdp),
      fiscalSpace: clamp(nonNegative(fiscalRiskState.fiscalSpace), 0, 1),
      overallRisk: clamp(nonNegative(fiscalRiskState.overallRisk), 0, 1),
      status: typeof fiscalRiskState.status === 'string' ? fiscalRiskState.status : 'stable',
      automaticStabilizerNeed: nonNegative(fiscalRiskState.automaticStabilizerNeed)
    },
    publicPolicy: {
      approval: clamp(nonNegative(publicPolicyState.opinion?.approval), 0, 1),
      publicTrust: clamp(nonNegative(publicPolicyState.opinion?.publicTrust), 0, 1),
      participationRate: clamp(nonNegative(publicPolicyState.opinion?.participationRate), 0, 1),
      polarization: clamp(nonNegative(publicPolicyState.opinion?.polarization), 0, 1),
      activePolicies: activePolicyCount,
      enactedPolicies: enactedPolicyCount
    },
    resilience: {
      resilienceIndex: clamp(nonNegative(resilienceState.resilienceIndex), 0, 1.4),
      systemicRisk: clamp(nonNegative(resilienceState.systemicRisk), 0, 1),
      criticalShortage: nonNegative(resilienceState.criticalShortage),
      recoveryMonths: nonNegative(resilienceState.recoveryMonths),
      riskFlags: Array.isArray(resilienceState.riskFlags) ? resilienceState.riskFlags.slice(0, 16) : []
    },
    serviceQuality: (facilities.schools.quality + facilities.medical.quality + facilities.care.quality) / 3
  };
}

/** Build stable payloads for every region in the source's current city state. */
export function buildMicroBridgeSnapshots(source, options = {}) {
  const city = assertSource(source);
  return city.regions
    .map(region => buildMicroBridgeSnapshot(source, region.id, options))
    .filter(Boolean);
}

export function validateMicroBridgeSnapshot(snapshot) {
  if (!snapshot || snapshot.schema !== MICRO_BRIDGE_SCHEMA || snapshot.version !== MICRO_BRIDGE_VERSION) throw new TypeError('invalid micro bridge schema');
  if (typeof snapshot.regionId !== 'string' || !Number.isSafeInteger(snapshot.worldMs) || snapshot.worldMs < 0) throw new TypeError('invalid micro bridge identity');
  if (!Number.isSafeInteger(snapshot.sourceRevision) || snapshot.sourceRevision < 0 || snapshot.generatedAtWorldMs !== snapshot.worldMs) throw new TypeError('invalid micro bridge timestamp');
  if (!snapshot.population || !snapshot.jobs || !snapshot.housing || !snapshot.education || !snapshot.healthcare || !snapshot.traffic) throw new TypeError('micro bridge sections missing');
  if (!Array.isArray(snapshot.occupations?.byIndustry) || !Array.isArray(snapshot.prices?.industry)) throw new TypeError('micro bridge arrays missing');
  if (snapshot.housing.availableUnits < 0 || snapshot.jobs.open < 0) throw new TypeError('micro bridge capacity underflow');
  return true;
}

export function cloneMicroBridgeSnapshot(snapshot) {
  validateMicroBridgeSnapshot(snapshot);
  return clone(snapshot);
}
