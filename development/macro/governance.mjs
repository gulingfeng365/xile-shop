/**
 * Deterministic aggregate public-governance and policy-evaluation simulator.
 *
 * Governance is represented by bounded national indicators and policy target
 * progress. It consumes verified aggregate observations for one closed
 * world-time period. No elections, parties, referenda, ballots or political
 * identity data are created or modified here.
 */

export const GOVERNANCE_SCHEMA = 'xile-macro/governance-1';

const MAX_HISTORY = 240;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const TARGET_KEYS = Object.freeze([
  'growthRate',
  'employmentRate',
  'educationQuality',
  'healthQuality',
  'environmentQuality',
  'infrastructureCondition'
]);
const DEFAULT_TARGETS = Object.freeze({
  growthRate: 0.02,
  employmentRate: 0.94,
  educationQuality: 0.75,
  healthQuality: 0.75,
  environmentQuality: 0.75,
  infrastructureCondition: 0.8
});
const clone = value => structuredClone(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const nonNegative = (value, fallback = 0) => finite(value) ? Math.max(0, value) : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const round = value => Math.round(nonNegative(value));

const integer = (value, name, min = 0) => {
  if (!Number.isSafeInteger(value) || value < min || value > MAX_SAFE) {
    throw new TypeError(`${name} must be a safe integer`);
  }
  return value;
};

const text = (value, name, max = 120) => {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) {
    throw new TypeError(`${name} must be text`);
  }
  return value;
};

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

function normaliseTargets(targets = DEFAULT_TARGETS) {
  if (!targets || typeof targets !== 'object' || Array.isArray(targets)) {
    throw new TypeError('policyTargets must be an object');
  }
  const result = {};
  for (const key of TARGET_KEYS) {
    const value = targets[key] ?? DEFAULT_TARGETS[key];
    if (!finite(value) || value <= 0) throw new TypeError(`policyTargets.${key} must be positive`);
    result[key] = value;
  }
  return result;
}

function normaliseTargetObservations(observations = {}) {
  if (!observations || typeof observations !== 'object' || Array.isArray(observations)) {
    throw new TypeError('targetObservations must be an object');
  }
  const result = {};
  for (const key of TARGET_KEYS) {
    const value = observations[key];
    result[key] = value === undefined || value === null ? null : nonNegative(value);
  }
  return result;
}

function normaliseInput(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('governance input must be an object');
  }
  const periodKey = text(input.periodKey, 'periodKey');
  const worldMs = integer(input.worldMs, 'worldMs');
  const months = clamp(round(input.months ?? 1), 1, 12);
  const population = integer(round(input.population), 'population');
  const adminInvestment = integer(round(input.adminInvestment), 'adminInvestment');
  const publicSpending = integer(round(input.publicSpending), 'publicSpending');
  const publicInvestment = integer(round(input.publicInvestment), 'publicInvestment');
  const transparencyInvestment = integer(round(input.transparencyInvestment), 'transparencyInvestment');
  const digitalInvestment = integer(round(input.digitalInvestment), 'digitalInvestment');
  const complianceEnforcement = clamp(nonNegative(input.complianceEnforcement, 0.6), 0, 1);
  const policyComplexity = clamp(nonNegative(input.policyComplexity, 0.3), 0, 1);
  const corruptionShock = clamp(nonNegative(input.corruptionShock), 0, 1);
  const serviceQuality = clamp(nonNegative(input.serviceQuality, 0.7), 0, 1);
  const educationQuality = clamp(nonNegative(input.educationQuality, 0.65), 0, 1);
  const healthQuality = clamp(nonNegative(input.healthQuality, 0.65), 0, 1);
  const environmentQuality = clamp(nonNegative(input.environmentQuality, 0.65), 0, 1);
  const infrastructureCondition = clamp(nonNegative(input.infrastructureCondition, 0.7), 0, 1);
  const employmentRate = clamp(nonNegative(input.employmentRate, 0.9), 0, 1);
  const growthRate = finite(input.growthRate) ? input.growthRate : 0.02;
  const civilServiceCapacity = clamp(nonNegative(input.civilServiceCapacity, 0.62), 0, 1);
  const procurementCompetition = clamp(nonNegative(input.procurementCompetition, 0.55), 0, 1);
  const publicLedgerCoverage = clamp(nonNegative(input.publicLedgerCoverage, 0.55), 0, 1);
  const complaints = input.complaints === undefined || input.complaints === null
    ? null : integer(round(input.complaints), 'complaints');
  return {
    periodKey, worldMs, months, population, adminInvestment, publicSpending,
    publicInvestment, transparencyInvestment, digitalInvestment,
    complianceEnforcement, policyComplexity, corruptionShock, serviceQuality,
    educationQuality, healthQuality, environmentQuality,
    infrastructureCondition, employmentRate, growthRate, civilServiceCapacity,
    procurementCompetition, publicLedgerCoverage, complaints,
    targetObservations: normaliseTargetObservations(input.targetObservations)
  };
}

function monthlyOrder(periodKey) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(periodKey));
  return match ? Number(match[1]) * 12 + Number(match[2]) - 1 : null;
}

function bounded(state, key) {
  if (!finite(state[key]) || state[key] < 0 || state[key] > 1) {
    throw new TypeError(`invalid governance ${key}`);
  }
}

function assertState(state) {
  if (!state || state.schema !== GOVERNANCE_SCHEMA || state.version !== 1) {
    throw new TypeError('invalid governance schema');
  }
  integer(state.lastWorldMs, 'lastWorldMs');
  text(state.lastPeriodKey, 'lastPeriodKey');
  integer(state.revision, 'revision');
  integer(state.population, 'population');
  for (const key of [
    'administrationCapacity', 'policyExecutionRate', 'serviceSatisfaction',
    'fiscalTransparency', 'complianceRate', 'corruptionRisk', 'publicTrust',
    'digitalGovernance'
  ]) bounded(state, key);
  integer(state.serviceBacklog, 'serviceBacklog');
  integer(state.complaints, 'complaints');
  if (!state.policyTargets || typeof state.policyTargets !== 'object' || Array.isArray(state.policyTargets)) {
    throw new TypeError('invalid governance policy targets');
  }
  if (!state.targetProgress || !state.laggedEffects || typeof state.targetProgress !== 'object' ||
      typeof state.laggedEffects !== 'object') {
    throw new TypeError('invalid governance target progress');
  }
  for (const key of TARGET_KEYS) {
    if (!finite(state.policyTargets[key]) || state.policyTargets[key] <= 0) {
      throw new TypeError(`invalid governance target ${key}`);
    }
    bounded(state.targetProgress, key);
    bounded(state.laggedEffects, key);
  }
  integer(state.policyLagMonths, 'policyLagMonths', 1);
  if (!Array.isArray(state.history) || !Array.isArray(state.events) ||
      !state.receipts || typeof state.receipts !== 'object' || Array.isArray(state.receipts)) {
    throw new TypeError('invalid governance history');
  }
  return true;
}

export function validateGovernanceState(state) {
  return assertState(state);
}

export function createGovernanceState({
  worldMs = 0,
  periodKey = 'baseline',
  population = 0,
  targets = DEFAULT_TARGETS,
  policyLagMonths = 4
} = {}) {
  integer(worldMs, 'worldMs');
  text(periodKey, 'periodKey');
  const people = integer(round(population), 'population');
  const lag = integer(round(policyLagMonths), 'policyLagMonths', 1);
  const policyTargets = normaliseTargets(targets);
  const targetProgress = Object.fromEntries(TARGET_KEYS.map(key => [key, 0]));
  const laggedEffects = Object.fromEntries(TARGET_KEYS.map(key => [key, 0]));
  const state = {
    schema: GOVERNANCE_SCHEMA,
    version: 1,
    lastWorldMs: worldMs,
    lastPeriodKey: periodKey,
    revision: 0,
    population: people,
    administrationCapacity: 0.62,
    policyExecutionRate: 0.56,
    serviceSatisfaction: 0.61,
    fiscalTransparency: 0.55,
    complianceRate: 0.64,
    corruptionRisk: 0.25,
    publicTrust: 0.58,
    digitalGovernance: 0.35,
    serviceBacklog: 0,
    complaints: 0,
    policyTargets,
    targetProgress,
    laggedEffects,
    policyLagMonths: lag,
    history: [],
    receipts: {},
    events: []
  };
  assertState(state);
  return state;
}

function targetResult(previous, input, execution, lagMonths) {
  const targetProgress = {};
  const laggedEffects = {};
  const lagFactor = input.months / (input.months + lagMonths);
  for (const key of TARGET_KEYS) {
    const observation = input.targetObservations[key];
    const oldProgress = previous.targetProgress[key];
    const oldEffect = previous.laggedEffects[key];
    const target = previous.policyTargets[key];
    if (observation === null) {
      targetProgress[key] = oldProgress;
    } else {
      const achievement = clamp(observation / target, 0, 1);
      targetProgress[key] = clamp(oldProgress * 0.82 + achievement * execution * 0.18 * lagFactor, 0, 1);
    }
    // Realized policy effects trail administrative progress by policyLagMonths.
    laggedEffects[key] = clamp(oldEffect * 0.84 + targetProgress[key] * 0.16, 0, 1);
  }
  return { targetProgress, laggedEffects };
}

function periodResult(previous, input) {
  const people = Math.max(1, input.population);
  const perPerson = (amount, scale) => clamp(amount / (people * scale), 0, 1);
  const adminBudgetSignal = perPerson(input.adminInvestment, 30);
  const digitalBudgetSignal = perPerson(input.digitalInvestment, 10);
  const transparencyBudgetSignal = perPerson(input.transparencyInvestment, 10);
  const budgetAdequacy = input.publicSpending > 0
    ? clamp(input.publicInvestment / input.publicSpending, 0, 1) : 0;

  const digitalSignal = clamp(
    digitalBudgetSignal * 0.48 + input.publicLedgerCoverage * 0.3 + input.civilServiceCapacity * 0.22,
    0, 1
  );
  const digitalGovernance = clamp(previous.digitalGovernance * 0.8 + digitalSignal * 0.2, 0.05, 1);

  const administrationSignal = clamp(
    input.civilServiceCapacity * 0.4 + adminBudgetSignal * 0.24 + digitalGovernance * 0.14 +
      input.serviceQuality * 0.22,
    0, 1
  );
  const administrationCapacity = clamp(
    previous.administrationCapacity * 0.72 + administrationSignal * 0.28,
    0.05, 1
  );

  const executionSignal = clamp(
    administrationCapacity * 0.34 + budgetAdequacy * 0.2 + input.procurementCompetition * 0.14 +
      input.publicLedgerCoverage * 0.1 + input.complianceEnforcement * 0.16 + digitalGovernance * 0.06 -
      input.policyComplexity * 0.2 - previous.corruptionRisk * 0.12,
    0, 1
  );
  const policyExecutionRate = clamp(previous.policyExecutionRate * 0.76 + executionSignal * 0.24, 0.04, 0.99);

  const fiscalTransparencySignal = clamp(
    input.publicLedgerCoverage * 0.44 + input.procurementCompetition * 0.18 +
      transparencyBudgetSignal * 0.2 + digitalGovernance * 0.18,
    0, 1
  );
  const fiscalTransparency = clamp(
    previous.fiscalTransparency * 0.8 + fiscalTransparencySignal * 0.2,
    0.05, 1
  );

  const corruptionSignal = clamp(
    previous.corruptionRisk * 0.8 + input.corruptionShock * 0.16 +
      (1 - fiscalTransparency) * 0.1 + input.policyComplexity * 0.05 -
      input.complianceEnforcement * 0.1 - input.procurementCompetition * 0.06 -
      fiscalTransparency * 0.04,
    0.01, 0.95
  );
  const corruptionRisk = corruptionSignal;

  const complianceSignal = clamp(
    input.complianceEnforcement * 0.4 + administrationCapacity * 0.2 +
      fiscalTransparency * 0.2 + input.procurementCompetition * 0.2 - corruptionRisk * 0.15,
    0, 1
  );
  const complianceRate = clamp(previous.complianceRate * 0.76 + complianceSignal * 0.24, 0.05, 1);

  const estimatedComplaints = round(
    input.population * ((1 - input.serviceQuality) * 0.002 + input.policyComplexity * 0.0002)
  );
  const incomingComplaints = input.complaints === null ? estimatedComplaints : input.complaints;
  const incomingBacklog = incomingComplaints + round(input.population * input.policyComplexity * 0.00015);
  const resolutionCapacity = round(
    input.population * administrationCapacity * 0.00035 + incomingBacklog * policyExecutionRate * 0.15
  );
  const serviceBacklog = Math.max(0, previous.serviceBacklog + incomingBacklog - resolutionCapacity);
  const complaintPressure = clamp(incomingComplaints / people * 20, 0, 1);
  const backlogPressure = clamp(serviceBacklog / people * 20, 0, 1);

  const serviceSignal = clamp(
    input.serviceQuality * 0.38 + input.healthQuality * 0.12 + input.educationQuality * 0.12 +
      input.infrastructureCondition * 0.12 + policyExecutionRate * 0.18 + fiscalTransparency * 0.08 -
      complaintPressure * 0.15 - backlogPressure * 0.1,
    0, 1
  );
  const serviceSatisfaction = clamp(
    previous.serviceSatisfaction * 0.7 + serviceSignal * 0.3,
    0.05, 0.98
  );
  const publicTrustSignal = clamp(
    serviceSatisfaction * 0.42 + fiscalTransparency * 0.23 + complianceRate * 0.2 +
      policyExecutionRate * 0.15 - corruptionRisk * 0.18,
    0, 1
  );
  const publicTrust = clamp(previous.publicTrust * 0.78 + publicTrustSignal * 0.22, 0.05, 0.98);

  const targets = targetResult(previous, input, policyExecutionRate, previous.policyLagMonths);
  return {
    population: input.population,
    administrationCapacity,
    policyExecutionRate,
    serviceSatisfaction,
    fiscalTransparency,
    complianceRate,
    corruptionRisk,
    publicTrust,
    digitalGovernance,
    serviceBacklog,
    complaints: incomingComplaints,
    targetProgress: targets.targetProgress,
    laggedEffects: targets.laggedEffects,
    incomingComplaints,
    incomingBacklog,
    resolutionCapacity,
    complaintPressure,
    backlogPressure
  };
}

export function advanceGovernancePeriod(previous, input = {}) {
  assertState(previous);
  const nextInput = normaliseInput(input);
  if (nextInput.worldMs < previous.lastWorldMs) throw new RangeError('worldMs cannot move backwards');
  const fingerprint = digest(nextInput);
  const previousReceipt = previous.receipts[nextInput.periodKey];
  if (previousReceipt) {
    if (previousReceipt.fingerprint !== fingerprint) throw new Error('governance period input conflict');
    return { state: clone(previous), receipt: previousReceipt, replayed: true };
  }
  const previousOrder = monthlyOrder(previous.lastPeriodKey);
  const nextOrder = monthlyOrder(nextInput.periodKey);
  const initialBaseline = previous.revision === 0 && Object.keys(previous.receipts).length === 0;
  if (!initialBaseline && previousOrder !== null && (nextOrder === null || nextOrder <= previousOrder)) {
    throw new RangeError('periodKey must move forward');
  }
  const next = clone(previous);
  const result = periodResult(previous, nextInput);
  Object.assign(next, result, {
    lastWorldMs: nextInput.worldMs,
    lastPeriodKey: nextInput.periodKey,
    revision: previous.revision + 1
  });
  const receipt = Object.freeze({
    schema: GOVERNANCE_SCHEMA,
    periodKey: nextInput.periodKey,
    worldMs: nextInput.worldMs,
    fingerprint,
    revision: next.revision,
    administrationCapacity: result.administrationCapacity,
    policyExecutionRate: result.policyExecutionRate,
    serviceSatisfaction: result.serviceSatisfaction,
    fiscalTransparency: result.fiscalTransparency,
    complianceRate: result.complianceRate,
    corruptionRisk: result.corruptionRisk,
    publicTrust: result.publicTrust,
    serviceBacklog: result.serviceBacklog,
    targetProgress: clone(result.targetProgress),
    laggedEffects: clone(result.laggedEffects)
  });
  next.receipts[nextInput.periodKey] = receipt;
  next.history.push({ ...clone(receipt) });
  next.history = next.history.slice(-MAX_HISTORY);
  next.events.push({
    type: 'governance-period-closed',
    periodKey: nextInput.periodKey,
    worldMs: nextInput.worldMs,
    revision: next.revision,
    policyExecutionRate: result.policyExecutionRate,
    serviceSatisfaction: result.serviceSatisfaction,
    fiscalTransparency: result.fiscalTransparency,
    corruptionRisk: result.corruptionRisk,
    targetProgress: clone(result.targetProgress),
    laggedEffects: clone(result.laggedEffects)
  });
  next.events = next.events.slice(-MAX_HISTORY);
  assertState(next);
  return { state: next, receipt, replayed: false };
}

export function governanceSummary(state) {
  assertState(state);
  return {
    schema: GOVERNANCE_SCHEMA,
    periodKey: state.lastPeriodKey,
    worldMs: state.lastWorldMs,
    revision: state.revision,
    population: state.population,
    administrationCapacity: state.administrationCapacity,
    policyExecutionRate: state.policyExecutionRate,
    serviceSatisfaction: state.serviceSatisfaction,
    fiscalTransparency: state.fiscalTransparency,
    complianceRate: state.complianceRate,
    corruptionRisk: state.corruptionRisk,
    publicTrust: state.publicTrust,
    digitalGovernance: state.digitalGovernance,
    serviceBacklog: state.serviceBacklog,
    complaints: state.complaints,
    policyTargets: clone(state.policyTargets),
    targetProgress: clone(state.targetProgress),
    laggedEffects: clone(state.laggedEffects),
    policyLagMonths: state.policyLagMonths
  };
}

