import test from 'node:test';
import assert from 'node:assert/strict';
import { createResilienceState, advanceResiliencePeriod, resilienceSummary, validateResilienceState, RESILIENCE_SCHEMA } from './resilience.mjs';

test('creates a bounded aggregate resilience baseline', () => {
  const state = createResilienceState({ periodKey: '2026-01', worldMs: 1 });
  assert.equal(state.schema, RESILIENCE_SCHEMA);
  assert.equal(state.periodIndex, 0);
  assert.equal(state.national.resilienceIndex, 0.72);
  assert.equal(validateResilienceState(state), true);
});

test('external trade and correlated infrastructure shocks propagate to risk', () => {
  const state = createResilienceState({ periodKey: '2026-01', worldMs: 1, reserves: { energy: 8, food: 10, logistics: 3 } });
  const result = advanceResiliencePeriod(state, {
    periodKey: '2026-02', worldMs: 2, population: 244000,
    externalTradeShock: 0.85, tradeExposure: 0.8, importDiversification: 0.1,
    climateShock: 0.55, fiscalStress: 0.5,
    energy: { unmetDemand: 20000, consumption: 100000, gridReliability: 0.55, priceIndex: 160 },
    food: { foodSecurity: 0.55, shortage: 8000, demand: 50000, importDependency: 0.65 },
    transport: { freightShortage: 10000, freightDemand: 20000, passengerShortage: 5000, passengerDemand: 10000, reliability: 0.55, logisticsCostIndex: 180 },
    environment: { waterStress: 0.55, disasterSeverity: 0.4 },
    health: { serviceQuality: 0.55, capacity: 100, unmetDemand: 30 },
    disruptions: [{ sector: 'energy', severity: 0.4, cause: 'climate storm' }, { sector: 'food', severity: 0.3, cause: 'port closure' }]
  });
  assert.ok(result.state.national.systemicRisk > 0.25);
  assert.ok(result.state.national.recoveryMonths > 0);
  assert.ok(result.state.national.riskFlags.includes('external-trade'));
  assert.ok(result.state.national.riskFlags.includes('correlated-failure'));
  assert.ok(result.state.reserves.energy < state.reserves.energy);
  assert.equal(validateResilienceState(result.state), true);
});

test('emergency investment and diversified imports improve recovery capacity', () => {
  const state = createResilienceState({ periodKey: '2026-01', worldMs: 1 });
  const shock = {
    periodKey: '2026-02', worldMs: 2, population: 244000,
    externalTradeShock: 0.6, tradeExposure: 0.7, importDiversification: 0.2,
    energy: { unmetDemand: 10000, consumption: 100000, gridReliability: 0.7 },
    food: { foodSecurity: 0.7, shortage: 2000, demand: 50000, importDependency: 0.5 },
    transport: { freightShortage: 4000, freightDemand: 20000, reliability: 0.7, logisticsCostIndex: 140 }
  };
  const low = advanceResiliencePeriod(state, shock).state;
  const recovered = advanceResiliencePeriod(state, { ...shock, importDiversification: 0.95, emergencyInvestment: 20_000_000, reserveReplenishment: 10 }).state;
  assert.ok(recovered.national.resilienceIndex >= low.national.resilienceIndex);
  assert.ok(recovered.national.systemicRisk <= low.national.systemicRisk);
  assert.ok(recovered.national.businessContinuity >= low.national.businessContinuity);
});

test('same period replay is idempotent and changed input is rejected', () => {
  const state = createResilienceState({ periodKey: '2026-01', worldMs: 1 });
  const input = { periodKey: '2026-02', worldMs: 2, population: 1000, externalTradeShock: 0.2 };
  const first = advanceResiliencePeriod(state, input);
  const replay = advanceResiliencePeriod(first.state, input);
  assert.equal(replay.replayed, true);
  assert.deepEqual(resilienceSummary(replay.state), resilienceSummary(first.state));
  assert.throws(() => advanceResiliencePeriod(first.state, { ...input, externalTradeShock: 0.3 }), /conflict/);
});

test('same inputs create identical deterministic states', () => {
  const input = { periodKey: '2026-02', worldMs: 2, population: 1000, disruptions: [{ sector: 'logistics', severity: 0.4, cause: 'port' }] };
  const a = advanceResiliencePeriod(createResilienceState({ periodKey: '2026-01', worldMs: 1 }), input).state;
  const b = advanceResiliencePeriod(createResilienceState({ periodKey: '2026-01', worldMs: 1 }), input).state;
  assert.deepEqual(a, b);
});
