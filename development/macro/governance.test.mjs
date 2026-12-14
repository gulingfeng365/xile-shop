import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOVERNANCE_SCHEMA,
  advanceGovernancePeriod,
  createGovernanceState,
  governanceSummary,
  validateGovernanceState
} from './governance.mjs';

const baselineInput = (periodKey = '2026-01', overrides = {}) => ({
  periodKey,
  worldMs: periodKey === '2026-01' ? 1_728_000_000 : 1_730_592_000,
  months: 1,
  population: 1_000_000,
  adminInvestment: 20_000_000,
  publicSpending: 100_000_000,
  publicInvestment: 30_000_000,
  transparencyInvestment: 8_000_000,
  digitalInvestment: 8_000_000,
  complianceEnforcement: 0.7,
  policyComplexity: 0.3,
  corruptionShock: 0,
  serviceQuality: 0.72,
  educationQuality: 0.7,
  healthQuality: 0.7,
  environmentQuality: 0.68,
  infrastructureCondition: 0.72,
  employmentRate: 0.91,
  growthRate: 0.025,
  civilServiceCapacity: 0.7,
  procurementCompetition: 0.65,
  publicLedgerCoverage: 0.7,
  targetObservations: {
    growthRate: 0.025,
    employmentRate: 0.91,
    educationQuality: 0.7,
    healthQuality: 0.7,
    environmentQuality: 0.68,
    infrastructureCondition: 0.72
  },
  ...overrides
});

test('creates a bounded governance state and summary', () => {
  const state = createGovernanceState({ population: 1_000_000 });
  assert.equal(state.schema, GOVERNANCE_SCHEMA);
  assert.equal(validateGovernanceState(state), true);
  const summary = governanceSummary(state);
  assert.equal(summary.revision, 0);
  assert.equal(summary.population, 1_000_000);
  for (const key of [
    'administrationCapacity', 'policyExecutionRate', 'serviceSatisfaction',
    'fiscalTransparency', 'complianceRate', 'corruptionRisk', 'publicTrust'
  ]) assert.ok(summary[key] >= 0 && summary[key] <= 1, key);
  assert.equal(summary.targetProgress.growthRate, 0);
  assert.equal(summary.laggedEffects.growthRate, 0);
});

test('capacity, transparency and enforcement improve governance outcomes', () => {
  const weak = advanceGovernancePeriod(createGovernanceState(), baselineInput('2026-01', {
    adminInvestment: 0,
    publicSpending: 20_000_000,
    publicInvestment: 1_000_000,
    transparencyInvestment: 0,
    digitalInvestment: 0,
    complianceEnforcement: 0.1,
    policyComplexity: 0.9,
    corruptionShock: 0.5,
    serviceQuality: 0.35,
    civilServiceCapacity: 0.3,
    procurementCompetition: 0.1,
    publicLedgerCoverage: 0.1,
    complaints: 25_000
  })).state;
  const strong = advanceGovernancePeriod(createGovernanceState(), baselineInput('2026-01', {
    adminInvestment: 60_000_000,
    publicSpending: 100_000_000,
    publicInvestment: 80_000_000,
    transparencyInvestment: 20_000_000,
    digitalInvestment: 20_000_000,
    complianceEnforcement: 0.95,
    policyComplexity: 0.1,
    serviceQuality: 0.9,
    civilServiceCapacity: 0.95,
    procurementCompetition: 0.95,
    publicLedgerCoverage: 0.95,
    complaints: 100
  })).state;
  assert.ok(strong.administrationCapacity > weak.administrationCapacity);
  assert.ok(strong.policyExecutionRate > weak.policyExecutionRate);
  assert.ok(strong.fiscalTransparency > weak.fiscalTransparency);
  assert.ok(strong.complianceRate > weak.complianceRate);
  assert.ok(strong.corruptionRisk < weak.corruptionRisk);
  assert.ok(strong.publicTrust > weak.publicTrust);
});

test('poor service and unresolved complaints create backlog and reduce satisfaction', () => {
  const state = createGovernanceState({ population: 1_000_000 });
  const result = advanceGovernancePeriod(state, baselineInput('2026-01', {
    serviceQuality: 0.15,
    educationQuality: 0.3,
    healthQuality: 0.3,
    infrastructureCondition: 0.25,
    policyComplexity: 0.95,
    civilServiceCapacity: 0.2,
    adminInvestment: 0,
    complianceEnforcement: 0.1,
    complaints: 150_000
  })).state;
  assert.ok(result.serviceBacklog > 0);
  assert.ok(result.serviceSatisfaction < state.serviceSatisfaction);
  assert.ok(result.publicTrust < state.publicTrust);
  assert.equal(result.complaints, 150_000);
});

test('policy targets advance slowly and realized effects lag behind progress', () => {
  let state = createGovernanceState();
  state = advanceGovernancePeriod(state, baselineInput('2026-01')).state;
  const firstProgress = state.targetProgress.educationQuality;
  const firstEffect = state.laggedEffects.educationQuality;
  state = advanceGovernancePeriod(state, baselineInput('2026-02', {
    worldMs: 1_730_592_000,
    targetObservations: {
      growthRate: 0.04,
      employmentRate: 0.95,
      educationQuality: 0.9,
      healthQuality: 0.9,
      environmentQuality: 0.9,
      infrastructureCondition: 0.9
    }
  })).state;
  assert.ok(firstProgress > 0);
  assert.ok(firstEffect > 0);
  assert.ok(state.targetProgress.educationQuality > firstProgress);
  assert.ok(state.laggedEffects.educationQuality > firstEffect);
  assert.ok(state.laggedEffects.educationQuality < state.targetProgress.educationQuality);
  assert.equal(state.policyLagMonths, 4);
});

test('period replay is idempotent and conflicting input is rejected', () => {
  const state = createGovernanceState();
  const input = baselineInput('2026-01');
  const first = advanceGovernancePeriod(state, input);
  const replay = advanceGovernancePeriod(first.state, input);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.state, first.state);
  assert.throws(() => advanceGovernancePeriod(first.state, { ...input, serviceQuality: 0.1 }), /input conflict/);
  assert.equal(state.revision, 0);
});

test('rejects a governance period that moves backwards or loses monthly ordering', () => {
  const first = advanceGovernancePeriod(createGovernanceState(), baselineInput('2026-02')).state;
  assert.throws(() => advanceGovernancePeriod(first, baselineInput('2026-01', { worldMs: first.lastWorldMs })), /periodKey must move forward/);
  assert.throws(() => advanceGovernancePeriod(first, baselineInput('2026-Q1', { worldMs: first.lastWorldMs })), /periodKey must move forward/);
});

test('identical inputs produce identical state and no political-rule fields', () => {
  const input = baselineInput('2026-01');
  const first = advanceGovernancePeriod(createGovernanceState(), input).state;
  const second = advanceGovernancePeriod(createGovernanceState(), input).state;
  assert.deepEqual(first, second);
  const summary = governanceSummary(first);
  for (const forbidden of ['election', 'referendum', 'party', 'ballot', 'vote']) {
    assert.equal(Object.hasOwn(summary, forbidden), false);
  }
});

