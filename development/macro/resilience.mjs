/**
 * Deterministic national resilience and supply-chain stress simulator.
 *
 * This aggregate kernel consumes verified summaries from the environment,
 * food and transport modules. It models reserve drawdown, external trade
 * exposure, correlated critical-infrastructure failures, recovery time and
 * risk warnings without creating residents, accounts or political records.
 */

export const RESILIENCE_SCHEMA = 'xile-macro/resilience-1';
export const RESILIENCE_VERSION = 1;

const MAX_HISTORY = 240;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const SECTORS = Object.freeze(['energy', 'food', 'logistics', 'water', 'health']);
const DEFAULT_TARGET_DAYS = Object.freeze({ energy: 30, food: 45, logistics: 14, water: 30, health: 30 });
const clone = value => structuredClone(value);
const finite = (value, fallback = 0) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const nonNegative = (value, fallback = 0) => Math.max(0, finite(value, fallback));
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = (value, places = 6) => {
  const p = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * p) / p;
};
const integer = (value, name, min = 0) => {
  if (!Number.isSafeInteger(value) || value < min || value > MAX_SAFE) throw new TypeError(`${name} must be a safe integer`);
  return value;
};
const text = (value, name, max = 120) => {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) throw new TypeError(`${name} must be text`);
  return value;
};
const ratio = (numerator, denominator, fallback = 0) => denominator > 0 ? numerator / denominator : fallback;
const average = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

function stable(value) {
  if (value === undefined) return 'undefined';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
}

function digest(value) {
  let hash = 2166136261;
  for (const char of stable(value)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

function requirePeriod(periodKey) {
  text(periodKey, 'periodKey');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey)) throw new TypeError('periodKey must be YYYY-MM');
  return periodKey;
}

function objectOrEmpty(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function normaliseTargets(targets = {}) {
  const source = objectOrEmpty(targets);
  return Object.fromEntries(SECTORS.map(sector => [sector, clamp(nonNegative(source[sector], DEFAULT_TARGET_DAYS[sector]), 1, 365)]));
}

function normalisePolicy(policy = {}) {
  const source = objectOrEmpty(policy);
  return {
    reserveReplenishmentRate: clamp(nonNegative(source.reserveReplenishmentRate, 0.12), 0, 1),
    emergencyCapacityPerPerson: clamp(nonNegative(source.emergencyCapacityPerPerson, 0.00002), 0.000001, 0.01),
    reserveDrawFactor: clamp(nonNegative(source.reserveDrawFactor, 1), 0.1, 3)
  };
}

function normaliseReserves(reserves = {}, targets) {
  const source = objectOrEmpty(reserves);
  return Object.fromEntries(SECTORS.map(sector => [sector, clamp(nonNegative(source[sector], targets[sector]), 0, targets[sector] * 2)]));
}

function sectorScores(input) {
  const energy = objectOrEmpty(input.energy);
  const food = objectOrEmpty(input.food);
  const transport = objectOrEmpty(input.transport);
  const environment = objectOrEmpty(input.environment);
  const health = objectOrEmpty(input.health);
  const waterStress = nonNegative(environment.waterStress, nonNegative(input.waterStress));
  const disasterSeverity = clamp(nonNegative(input.disasterSeverity, nonNegative(environment.disasterSeverity)), 0, 1);
  const energyGap = clamp(
    ratio(nonNegative(energy.unmetDemand), Math.max(1, nonNegative(energy.consumption))) * 0.62 +
      (1 - clamp(nonNegative(energy.gridReliability, 1), 0, 1)) * 0.32 +
      clamp((nonNegative(energy.priceIndex, 100) - 100) / 150, 0, 1) * 0.06 + disasterSeverity * 0.10,
    0, 1
  );
  const foodGap = clamp(
    (1 - clamp(nonNegative(food.foodSecurity, 1), 0, 1)) * 0.58 +
      ratio(nonNegative(food.shortage), Math.max(1, nonNegative(food.demand))) * 0.24 +
      clamp(nonNegative(food.importDependency), 0, 1) * input.externalTradeShock * 0.18 + disasterSeverity * 0.12,
    0, 1
  );
  const logisticsGap = clamp(
    ratio(nonNegative(transport.freightShortage), Math.max(1, nonNegative(transport.freightDemand))) * 0.42 +
      ratio(nonNegative(transport.passengerShortage), Math.max(1, nonNegative(transport.passengerDemand))) * 0.12 +
      (1 - clamp(nonNegative(transport.reliability, 1), 0, 1)) * 0.28 +
      clamp((nonNegative(transport.logisticsCostIndex, 100) - 100) / 300, 0, 1) * 0.18,
    0, 1
  );
  const waterGap = clamp(waterStress * 0.76 + disasterSeverity * 0.18 + input.climateShock * 0.12, 0, 1);
  const healthGap = clamp(
    input.healthShock * 0.62 + (1 - clamp(nonNegative(health.serviceQuality, 1), 0, 1)) * 0.23 +
      nonNegative(health.unmetDemand) / Math.max(1, nonNegative(health.capacity, 1)) * 0.15,
    0, 1
  );
  return { energy: energyGap, food: foodGap, logistics: logisticsGap, water: waterGap, health: healthGap };
}

function addDisruptions(gaps, disruptions) {
  const affected = [];
  for (const item of disruptions) {
    const sector = String(item?.sector ?? '');
    if (!SECTORS.includes(sector)) continue;
    const severity = clamp(nonNegative(item?.severity), 0, 1);
    gaps[sector] = clamp(gaps[sector] + severity * 0.75, 0, 1);
    affected.push({ sector, severity: round(severity), cause: String(item?.cause ?? 'external disruption').slice(0, 120) });
  }
  return affected;
}

function normaliseInput(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('resilience input must be an object');
  const periodKey = requirePeriod(input.periodKey);
  const worldMs = integer(input.worldMs, 'worldMs');
  const months = integer(Math.round(nonNegative(input.months, 1)), 'months', 1);
  if (months > 12) throw new RangeError('months must be between 1 and 12');
  const population = integer(Math.round(nonNegative(input.population)), 'population');
  const disruptions = Array.isArray(input.disruptions) ? input.disruptions.slice(0, 64).map(item => ({
    sector: String(item?.sector ?? ''), severity: nonNegative(item?.severity), cause: String(item?.cause ?? '')
  })) : [];
  const targets = normaliseTargets(input.reserveTargets);
  return {
    periodKey, worldMs, months, population,
    externalTradeShock: clamp(nonNegative(input.externalTradeShock), 0, 1),
    tradeExposure: clamp(nonNegative(input.tradeExposure, 0.45), 0, 1),
    climateShock: clamp(nonNegative(input.climateShock), 0, 1),
    fiscalStress: clamp(nonNegative(input.fiscalStress), 0, 1),
    healthShock: clamp(nonNegative(input.healthShock), 0, 1),
    emergencyInvestment: nonNegative(input.emergencyInvestment),
    reserveReplenishment: nonNegative(input.reserveReplenishment),
    importDiversification: clamp(nonNegative(input.importDiversification, 0.5), 0, 1),
    publicTrust: clamp(nonNegative(input.publicTrust, 0.6), 0, 1),
    energy: objectOrEmpty(input.energy), food: objectOrEmpty(input.food),
    transport: objectOrEmpty(input.transport), environment: objectOrEmpty(input.environment),
    health: objectOrEmpty(input.health), disruptions, reserveTargets: targets,
    policy: normalisePolicy(input.policy)
  };
}

function validateNational(national) {
  const boundedKeys = ['supplyCoverage', 'energySecurity', 'foodSecurity', 'logisticsReliability', 'waterSecurity', 'healthContinuity', 'businessContinuity', 'externalVulnerability', 'stressLevel', 'systemicRisk', 'resilienceIndex'];
  for (const key of boundedKeys) {
    if (!Number.isFinite(national[key]) || national[key] < 0 || national[key] > 1) throw new TypeError(`invalid resilience ${key}`);
  }
  for (const key of ['criticalShortage', 'recoveryMonths', 'monthlyLoss']) {
    if (!Number.isFinite(national[key]) || national[key] < 0) throw new TypeError(`invalid resilience ${key}`);
  }
  if (!Array.isArray(national.riskFlags) || !Array.isArray(national.affectedSectors)) throw new TypeError('invalid resilience risk arrays');
}

export function validateResilienceState(state) {
  if (!state || state.schema !== RESILIENCE_SCHEMA || state.version !== RESILIENCE_VERSION) throw new TypeError('invalid resilience schema');
  requirePeriod(state.periodKey);
  integer(state.lastWorldMs, 'lastWorldMs');
  integer(state.periodIndex, 'periodIndex');
  if (!state.reserveTargets || !state.reserves || !state.capacity) throw new TypeError('resilience state incomplete');
  for (const sector of SECTORS) {
    if (!Number.isFinite(state.reserveTargets[sector]) || state.reserveTargets[sector] <= 0) throw new TypeError(`invalid resilience target ${sector}`);
    if (!Number.isFinite(state.reserves[sector]) || state.reserves[sector] < 0 || state.reserves[sector] > state.reserveTargets[sector] * 2) throw new TypeError(`invalid resilience reserve ${sector}`);
    if (!Number.isFinite(state.capacity[sector]) || state.capacity[sector] < 0 || state.capacity[sector] > 2) throw new TypeError(`invalid resilience capacity ${sector}`);
  }
  validateNational(state.national);
  if (!Array.isArray(state.history) || state.history.length > MAX_HISTORY || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('invalid resilience history');
  return true;
}

export function createResilienceState({ worldMs = 0, periodKey = '2026-01', reserveTargets = {}, reserves = {}, policy = {} } = {}) {
  requirePeriod(periodKey);
  integer(worldMs, 'worldMs');
  const targets = normaliseTargets(reserveTargets);
  const state = {
    schema: RESILIENCE_SCHEMA, version: RESILIENCE_VERSION, periodKey, lastWorldMs: worldMs, periodIndex: 0,
    policy: normalisePolicy(policy),
    reserveTargets: targets, reserves: normaliseReserves(reserves, targets),
    capacity: Object.fromEntries(SECTORS.map(sector => [sector, 1])),
    national: {
      supplyCoverage: 1, energySecurity: 1, foodSecurity: 1, logisticsReliability: 1,
      waterSecurity: 1, healthContinuity: 1, businessContinuity: 1,
      externalVulnerability: 0, stressLevel: 0, systemicRisk: 0, resilienceIndex: 0.72,
      criticalShortage: 0, recoveryMonths: 0, monthlyLoss: 0, riskFlags: [], affectedSectors: []
    },
    history: [], receipts: {}, events: []
  };
  validateResilienceState(state);
  return state;
}

function settle(previous, input) {
  const gaps = sectorScores(input);
  const policy = normalisePolicy({ ...previous.policy, ...input.policy });
  const affected = addDisruptions(gaps, input.disruptions);
  const correlatedShock = input.externalTradeShock * input.tradeExposure * (1 - input.importDiversification) + input.climateShock * 0.45 + input.fiscalStress * 0.25;
  for (const sector of SECTORS) gaps[sector] = clamp(gaps[sector] + correlatedShock * 0.12, 0, 1);
  const next = clone(previous);
  next.reserveTargets = { ...previous.reserveTargets, ...input.reserveTargets };
  const emergencySignal = clamp(input.emergencyInvestment / Math.max(1, input.population * policy.emergencyCapacityPerPerson * 100), 0, 1);
  const reserveSignal = clamp(input.reserveReplenishment / Math.max(1, average(Object.values(previous.reserveTargets))), 0, 1);
  const reserveDraw = {};
  for (const sector of SECTORS) {
    const replenishment = input.reserveReplenishment * policy.reserveReplenishmentRate + emergencySignal * 0.9;
    const draw = gaps[sector] * input.months * (0.75 + input.externalTradeShock * 0.5) * policy.reserveDrawFactor;
    reserveDraw[sector] = round(draw);
    next.reserves[sector] = clamp(previous.reserves[sector] - draw + replenishment, 0, next.reserveTargets[sector] * 2);
    next.capacity[sector] = clamp(previous.capacity[sector] * 0.96 + (1 - gaps[sector]) * 0.03 + emergencySignal * 0.05 - gaps[sector] * 0.08, 0.2, 1.4);
  }
  const reserveSupport = Object.fromEntries(SECTORS.map(sector => [sector, clamp(next.reserves[sector] / Math.max(1, next.reserveTargets[sector]), 0, 1)]));
  const score = Object.fromEntries(SECTORS.map(sector => [sector, clamp(1 - gaps[sector] * 0.82 + reserveSupport[sector] * 0.12 + (next.capacity[sector] - 1) * 0.08, 0, 1)]));
  const stress = clamp(
    average(SECTORS.map(sector => gaps[sector])) * 0.72 + correlatedShock * 0.18 + input.fiscalStress * 0.08 + (1 - input.publicTrust) * 0.02,
    0, 1
  );
  const criticalShortage = round(SECTORS.reduce((total, sector) => total + Math.max(0, gaps[sector] - 0.28) * Math.max(1, input.population) * 0.00008, 0));
  const externalVulnerability = clamp(input.externalTradeShock * input.tradeExposure * (1 - input.importDiversification * 0.35) + gaps.food * 0.1 + gaps.energy * 0.08, 0, 1);
  const systemicRisk = clamp(previous.national.systemicRisk * 0.36 + stress * 0.46 + externalVulnerability * 0.12 + (affected.length >= 2 ? 0.12 : 0), 0, 1);
  const mitigation = clamp(emergencySignal * 0.6 + reserveSignal * 0.2 + input.importDiversification * 0.2, 0, 1);
  const resilienceIndex = clamp(previous.national.resilienceIndex * 0.72 + (1 - stress) * 0.18 + mitigation * 0.10, 0, 1);
  const recoveryMonths = stress <= 0.16 && previous.national.recoveryMonths <= 1
    ? 0
    : round(Math.max(1, stress * 11 + (1 - average(Object.values(reserveSupport))) * 5 + (affected.length >= 2 ? 2 : 0) - mitigation * 3), 2);
  const riskFlags = [];
  if (input.externalTradeShock * input.tradeExposure > 0.2) riskFlags.push('external-trade');
  if (gaps.energy > 0.35) riskFlags.push('energy');
  if (gaps.food > 0.35) riskFlags.push('food');
  if (gaps.logistics > 0.35) riskFlags.push('logistics');
  if (gaps.water > 0.35) riskFlags.push('water');
  if (gaps.health > 0.35) riskFlags.push('health');
  if (input.climateShock > 0.25 || affected.some(item => item.cause.toLowerCase().includes('climate'))) riskFlags.push('climate');
  if (input.fiscalStress > 0.45) riskFlags.push('fiscal');
  if (affected.length >= 2 || stress > 0.6) riskFlags.push('correlated-failure');
  const uniqueFlags = [...new Set(riskFlags)].sort();
  const national = {
    supplyCoverage: round(average(Object.values(score))), energySecurity: round(score.energy), foodSecurity: round(score.food),
    logisticsReliability: round(score.logistics), waterSecurity: round(score.water), healthContinuity: round(score.health),
    businessContinuity: round(clamp(1 - stress * 0.85 + emergencySignal * 0.16, 0, 1)),
    externalVulnerability: round(externalVulnerability), stressLevel: round(stress), systemicRisk: round(systemicRisk),
    resilienceIndex: round(resilienceIndex), criticalShortage, recoveryMonths,
    monthlyLoss: round(Math.max(0, input.population * stress * 0.00035)), riskFlags: uniqueFlags,
    affectedSectors: [...new Set(affected.map(item => item.sector))].sort()
  };
  next.policy = policy;
  next.periodKey = input.periodKey;
  next.lastWorldMs = input.worldMs;
  next.periodIndex += 1;
  next.reserves = next.reserves;
  next.national = national;
  next.history.push({ periodKey: input.periodKey, worldMs: input.worldMs, national: clone(national), gaps: clone(gaps), reserves: clone(next.reserves) });
  next.history = next.history.slice(-MAX_HISTORY);
  if (uniqueFlags.length) next.events.push({ type: 'resilience-alert', periodKey: input.periodKey, worldMs: input.worldMs, flags: uniqueFlags, systemicRisk: national.systemicRisk, recoveryMonths });
  next.events = next.events.slice(-MAX_HISTORY);
  return { next, gaps, reserveDraw, affected, national };
}

/** Advance exactly one closed period. Replaying the same input is idempotent. */
export function advanceResiliencePeriod(previous, input = {}) {
  validateResilienceState(previous);
  const nextInput = normaliseInput(input);
  if (nextInput.worldMs < previous.lastWorldMs) throw new RangeError('worldMs cannot move backwards');
  const inputHash = digest(nextInput);
  const prior = previous.receipts[nextInput.periodKey];
  if (prior) {
    if (prior.inputHash !== inputHash) throw new Error('resilience period input conflict');
    return { state: clone(previous), receipt: { ...prior, replayed: true }, replayed: true };
  }
  if (nextInput.periodKey <= previous.periodKey) throw new RangeError('resilience period must move forward');
  const result = settle(previous, nextInput);
  const state = result.next;
  const outputHash = digest({ periodKey: nextInput.periodKey, national: state.national, reserves: state.reserves, capacity: state.capacity });
  const receipt = Object.freeze({ schema: RESILIENCE_SCHEMA, periodKey: nextInput.periodKey, worldMs: nextInput.worldMs, inputHash, outputHash, revision: state.periodIndex, gaps: clone(result.gaps), reserveDraw: clone(result.reserveDraw), affected: clone(result.affected), replayed: false });
  state.receipts[nextInput.periodKey] = receipt;
  validateResilienceState(state);
  return { state, receipt, replayed: false };
}

export function resilienceSummary(state) {
  validateResilienceState(state);
  return { schema: RESILIENCE_SCHEMA, version: RESILIENCE_VERSION, periodKey: state.periodKey, periodIndex: state.periodIndex, ...clone(state.national), reserves: clone(state.reserves), reserveTargets: clone(state.reserveTargets), capacity: clone(state.capacity) };
}

export { stable, digest };
