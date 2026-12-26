import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnvironmentState, advanceEnvironmentPeriod, summaryEnvironment, validateState } from './environment.mjs';

const month = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

function baseline() {
  return createEnvironmentState({
    worldMs: Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000,
    startPeriod: '2026-01',
    energy: { renewableCapacity: 100, fossilCapacity: 200 },
    resources: { waterStock: 100_000, waterRenewal: 2_000, fuelStock: 10_000, mineralStock: 20_000 },
    environment: { airQualityIndex: 95, waterQualityIndex: 92, biodiversity: 0.8 }
  });
}

test('creates a bounded fictional environment state', () => {
  const state = baseline();
  assert.equal(state.schema, 'xile-environment/1');
  assert.equal(state.energy.production, 0);
  assert.ok(state.environment.airQualityIndex <= 200);
  assert.equal(validateState(state), true);
});

test('energy demand, production mix and emissions respond to activity', () => {
  const result = advanceEnvironmentPeriod(baseline(), {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, economicOutput: 500_000, industrialOutput: 200_000 }
  });
  assert.ok(result.state.energy.consumption > 0);
  assert.ok(result.state.energy.production > 0);
  assert.ok(result.state.energy.emissions > 0);
  assert.ok(result.state.energy.renewableShare >= 0 && result.state.energy.renewableShare <= 1);
});

test('renewable and grid investment changes capacity and reliability', () => {
  const result = advanceEnvironmentPeriod(baseline(), {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, economicOutput: 500_000, policy: { renewableInvestment: 20_000, gridInvestment: 20_000 } }
  });
  assert.ok(result.state.energy.renewableCapacity > 100);
  assert.ok(result.state.energy.gridReliability > 0);
});

test('water, fuel and minerals close a resource stock-flow balance', () => {
  const before = baseline();
  const result = advanceEnvironmentPeriod(before, {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, industrialOutput: 300_000 }
  });
  assert.ok(result.state.resources.waterStock < before.resources.waterStock + before.resources.waterRenewal);
  assert.ok(result.state.resources.fuelStock < before.resources.fuelStock);
  assert.ok(result.state.resources.mineralStock < before.resources.mineralStock + before.resources.mineralRenewal);
});

test('explicit disaster shock degrades services and is auditable', () => {
  const result = advanceEnvironmentPeriod(baseline(), {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, economicOutput: 500_000, disasters: [{ type: 'drought', severity: 0.8 }] }
  });
  assert.equal(result.state.disasters.active[0].type, 'drought');
  assert.equal(result.receipt.disasters[0].severity, 0.8);
  assert.ok(result.state.environment.climateRisk > 0);
});

test('replaying a period is idempotent and conflicting input is rejected', () => {
  const first = advanceEnvironmentPeriod(baseline(), { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 100_000 } });
  const replay = advanceEnvironmentPeriod(first.state, { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 100_000 } });
  assert.equal(replay.replayed, true);
  assert.deepEqual(summaryEnvironment(replay.state), summaryEnvironment(first.state));
  assert.throws(() => advanceEnvironmentPeriod(first.state, { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 200_000 } }), /conflict/);
});

test('deterministic modelled disaster uses the period seed', () => {
  const input = { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 100_000, economicOutput: 500_000, environment: { climateRisk: 0.9 } } };
  const a = advanceEnvironmentPeriod(baseline(), input);
  const b = advanceEnvironmentPeriod(baseline(), input);
  assert.deepEqual(a.state.latest, b.state.latest);
  assert.deepEqual(a.receipt, b.receipt);
});
