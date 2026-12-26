/**
 * Deterministic aggregate public-safety and emergency-response simulator.
 *
 * The module models rates and service capacity for a region or nation. It
 * never creates a per-resident incident list and never uses random draws.
 * Callers provide verified population, labour, service and infrastructure
 * observations for one closed world-time period.
 */

export const PUBLIC_SAFETY_SCHEMA = 'xile-macro/public-safety-1';

const MAX_HISTORY = 240;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const clone = value => structuredClone(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const nonNegative = (value, fallback = 0) => finite(value) ? Math.max(0, value) : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const round = value => Math.round(nonNegative(value));
const integer = (value, name, min = 0) => {
  if (!Number.isSafeInteger(value) || value < min || value > MAX_SAFE) throw new TypeError(`${name} must be a safe integer`);
  return value;
};
const text = (value, name, max = 120) => {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) throw new TypeError(`${name} must be text`);
  return value;
};

function stable(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
}

function digest(value) {
  let hash = 2166136261;
  for (const char of stable(value)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

function normaliseInput(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('safety input must be an object');
  const periodKey = text(input.periodKey, 'periodKey');
  const worldMs = integer(input.worldMs, 'worldMs');
  const months = clamp(round(input.months ?? 1), 1, 12);
  const population = integer(round(input.population), 'population');
  const unemploymentRate = clamp(nonNegative(input.unemploymentRate), 0, 1);
  const inequalityIndex = clamp(nonNegative(input.inequalityIndex, 0.35), 0, 1);
  const serviceQuality = clamp(nonNegative(input.serviceQuality, 0.7), 0, 1);
  const infrastructureCondition = clamp(nonNegative(input.infrastructureCondition, 0.8), 0, 1);
  const healthShock = clamp(nonNegative(input.healthShock), 0, 1);
  const climateRisk = clamp(nonNegative(input.climateRisk, 0.2), 0, 1);
  const disasterShock = clamp(nonNegative(input.disasterShock), 0, 1);
  const policeSpending = integer(round(input.policeSpending), 'policeSpending');
  const emergencySpending = integer(round(input.emergencySpending), 'emergencySpending');
  const policeCapacity = integer(round(input.policeCapacity ?? Math.max(1, population * 0.002)), 'policeCapacity', 1);
  const emergencyCapacity = integer(round(input.emergencyCapacity ?? Math.max(1, population * 0.001)), 'emergencyCapacity', 1);
  return { periodKey, worldMs, months, population, unemploymentRate, inequalityIndex, serviceQuality,
    infrastructureCondition, healthShock, climateRisk, disasterShock, policeSpending,
    emergencySpending, policeCapacity, emergencyCapacity };
}

function assertState(state) {
  if (!state || state.schema !== PUBLIC_SAFETY_SCHEMA) throw new TypeError('invalid public safety schema');
  integer(state.lastWorldMs, 'lastWorldMs');
  text(state.lastPeriodKey, 'lastPeriodKey');
  integer(state.revision, 'revision');
  for (const key of ['crimeRate', 'violentCrimeRate', 'responseTimeMinutes', 'resilience', 'publicTrust', 'disasterRisk']) {
    if (!finite(state[key]) || state[key] < 0) throw new TypeError(`invalid safety ${key}`);
  }
  if (!Array.isArray(state.history) || !Array.isArray(state.events) || !state.receipts || typeof state.receipts !== 'object') {
    throw new TypeError('invalid public safety history');
  }
  return true;
}

export function validatePublicSafetyState(state) {
  return assertState(state);
}

export function createPublicSafetyState({ worldMs = 0, periodKey = 'baseline', population = 0, policeCapacity, emergencyCapacity } = {}) {
  integer(worldMs, 'worldMs');
  text(periodKey, 'periodKey');
  const people = integer(round(population), 'population');
  const police = integer(round(policeCapacity ?? Math.max(1, people * 0.002)), 'policeCapacity', 1);
  const emergency = integer(round(emergencyCapacity ?? Math.max(1, people * 0.001)), 'emergencyCapacity', 1);
  const state = {
    schema: PUBLIC_SAFETY_SCHEMA,
    version: 1,
    lastWorldMs: worldMs,
    lastPeriodKey: periodKey,
    revision: 0,
    population: people,
    crimeRate: 0.018,
    violentCrimeRate: 0.004,
    incidents: 0,
    resolvedIncidents: 0,
    disasterIncidents: 0,
    responseTimeMinutes: 32,
    policeCapacity: police,
    emergencyCapacity: emergency,
    resilience: 0.62,
    publicTrust: 0.68,
    disasterRisk: 0.2,
    inequalityIndex: 0.35,
    history: [],
    receipts: {},
    events: []
  };
  assertState(state);
  return state;
}

function periodResult(state, input, previous, observations) {
  const crimePressure = input.unemploymentRate * 0.018 + input.inequalityIndex * 0.015 +
    (1 - input.serviceQuality) * 0.012 + input.healthShock * 0.006;
  const capacityPerPerson = input.policeCapacity / Math.max(1, input.population);
  const policeEffect = clamp(input.policeSpending / Math.max(1, input.population * 100), 0, 0.008) + clamp(capacityPerPerson * 3, 0, 0.008);
  const crimeRate = clamp(previous.crimeRate * 0.72 + 0.006 + crimePressure - policeEffect, 0.001, 0.18);
  const violentCrimeRate = clamp(crimeRate * 0.19 + input.inequalityIndex * 0.006 + input.healthShock * 0.003, 0.0002, 0.06);
  const incidents = round(input.population * crimeRate * input.months / 12);
  const disasterRisk = clamp(input.climateRisk * 0.6 + (1 - input.infrastructureCondition) * 0.25 + input.healthShock * 0.15, 0, 1);
  const disasterIncidents = round(input.population * (disasterRisk * 0.0007 + input.disasterShock * 0.002) * input.months / 12);
  const emergencyLoad = (incidents + disasterIncidents) / Math.max(1, input.emergencyCapacity);
  const emergencyEffect = clamp(input.emergencySpending / Math.max(1, input.population * 0.04), 0, 0.18);
  const responseRate = clamp(0.62 + emergencyEffect - emergencyLoad * 0.08, 0.18, 0.98);
  const resolvedIncidents = Math.min(incidents + disasterIncidents, round((incidents + disasterIncidents) * responseRate));
  const responseTimeMinutes = clamp(24 + emergencyLoad * 14 - emergencyEffect * 30, 5, 240);
  const resilience = clamp(previous.resilience * 0.82 + input.infrastructureCondition * 0.12 + emergencyEffect * 0.6 - input.disasterShock * 0.22, 0.05, 1);
  const publicTrust = clamp(previous.publicTrust * 0.82 + input.serviceQuality * 0.1 + responseRate * 0.08 - crimeRate * 0.3 - input.disasterShock * 0.05, 0.05, 0.98);
  const safetyIndex = clamp(0.85 - crimeRate * 4 - responseTimeMinutes / 300 + publicTrust * 0.2 - disasterRisk * 0.12 - (1 - resilience) * 0.15, 0, 1);
  return { crimeRate, violentCrimeRate, incidents, disasterIncidents, resolvedIncidents, responseTimeMinutes, resilience,
    publicTrust, disasterRisk, safetyIndex, policeCapacity: input.policeCapacity, emergencyCapacity: input.emergencyCapacity,
    population: input.population, inequalityIndex: input.inequalityIndex, ...observations };
}

export function advancePublicSafety(previous, input = {}) {
  assertState(previous);
  const nextInput = normaliseInput(input);
  if (nextInput.worldMs < previous.lastWorldMs) throw new RangeError('worldMs cannot move backwards');
  const previousReceipt = previous.receipts[nextInput.periodKey];
  const fingerprint = digest(nextInput);
  if (previousReceipt) {
    if (previousReceipt.fingerprint !== fingerprint) throw new Error('public safety period input conflict');
    return { state: clone(previous), receipt: previousReceipt, replayed: true };
  }
  const next = clone(previous);
  const result = periodResult(next, nextInput, previous, {
    policeSpending: nextInput.policeSpending,
    emergencySpending: nextInput.emergencySpending,
    healthShock: nextInput.healthShock,
    disasterShock: nextInput.disasterShock
  });
  Object.assign(next, result, { lastWorldMs: nextInput.worldMs, lastPeriodKey: nextInput.periodKey, revision: previous.revision + 1 });
  const receipt = Object.freeze({ schema: PUBLIC_SAFETY_SCHEMA, periodKey: nextInput.periodKey, worldMs: nextInput.worldMs,
    fingerprint, revision: next.revision, incidents: result.incidents, disasterIncidents: result.disasterIncidents,
    resolvedIncidents: result.resolvedIncidents, safetyIndex: result.safetyIndex });
  next.receipts[nextInput.periodKey] = receipt;
  next.history.push({ periodKey: nextInput.periodKey, worldMs: nextInput.worldMs, ...receipt });
  next.history = next.history.slice(-MAX_HISTORY);
  next.events.push({ type: 'public-safety-period-closed', periodKey: nextInput.periodKey, worldMs: nextInput.worldMs,
    incidents: result.incidents, disasterIncidents: result.disasterIncidents, resolvedIncidents: result.resolvedIncidents,
    safetyIndex: result.safetyIndex });
  next.events = next.events.slice(-MAX_HISTORY);
  assertState(next);
  return { state: next, receipt, replayed: false };
}

export function publicSafetySummary(state) {
  assertState(state);
  return {
    schema: PUBLIC_SAFETY_SCHEMA,
    periodKey: state.lastPeriodKey,
    worldMs: state.lastWorldMs,
    revision: state.revision,
    crimeRate: state.crimeRate,
    violentCrimeRate: state.violentCrimeRate,
    incidents: state.incidents,
    disasterIncidents: state.disasterIncidents,
    resolvedIncidents: state.resolvedIncidents,
    responseTimeMinutes: state.responseTimeMinutes,
    resilience: state.resilience,
    publicTrust: state.publicTrust,
    disasterRisk: state.disasterRisk,
    safetyIndex: clamp(0.85 - state.crimeRate * 4 - state.responseTimeMinutes / 300 + state.publicTrust * 0.2 - state.disasterRisk * 0.12 - (1 - state.resilience) * 0.15, 0, 1)
  };
}
