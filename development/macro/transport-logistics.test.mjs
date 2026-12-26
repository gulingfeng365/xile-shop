import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTransportState,
  advanceTransportMonth,
  transportSummary,
  validateTransportState
} from './transport-logistics.mjs';

function baseline() {
  return createTransportState({
    periodKey: '2026-01',
    regions: [{
      id: 'central',
      name: '中央区',
      population: 100_000,
      jobs: 60_000,
      roadKm: 100,
      railKm: 5,
      transitCapacity: 1_000,
      freightCapacity: 100,
      roadCondition: 0.7,
      railCondition: 0.65,
      transitCondition: 0.72
    }]
  });
}

test('creates a validated national transport state', () => {
  const state = baseline();
  assert.equal(state.schema, 'xile-transport/1');
  assert.equal(state.periodIndex, 0);
  assert.equal(state.national.population, 100_000);
  assert.equal(validateTransportState(state), true);
});

test('passenger demand drives congestion and travel time deterministically', () => {
  const low = advanceTransportMonth(baseline(), '2026-02', {
    regions: { central: { passengerDemand: 1_000, freightDemand: 1_000 } }
  });
  const high = advanceTransportMonth(baseline(), '2026-02', {
    regions: { central: { passengerDemand: 100_000, freightDemand: 1_000 } }
  });
  assert.ok(high.state.regions.central.last.congestion > low.state.regions.central.last.congestion);
  assert.ok(high.state.regions.central.last.travelTimeIndex > low.state.regions.central.last.travelTimeIndex);
  assert.equal(high.receipt.outputHash, advanceTransportMonth(baseline(), '2026-02', {
    regions: { central: { passengerDemand: 100_000, freightDemand: 1_000 } }
  }).receipt.outputHash);
});

test('maintenance investment improves condition and reduces the backlog', () => {
  const before = baseline();
  const first = advanceTransportMonth(before, '2026-02', {
    regions: { central: { passengerDemand: 1_000, investment: 0 } }
  });
  const funded = advanceTransportMonth(first.state, '2026-03', {
    regions: { central: { passengerDemand: 1_000, investment: 20_000_000 } }
  });
  const rowBefore = first.state.regions.central;
  const rowFunded = funded.state.regions.central;
  assert.ok(rowFunded.maintenanceBacklog < rowBefore.maintenanceBacklog);
  assert.ok(rowFunded.roadCondition > rowBefore.roadCondition);
  assert.ok(rowFunded.railCondition > rowBefore.railCondition);
});

test('freight shortages increase logistics cost while capacity investment adds freight capacity', () => {
  const shortage = advanceTransportMonth(baseline(), '2026-02', {
    regions: { central: { passengerDemand: 1_000, freightDemand: 100_000 } }
  });
  const expanded = advanceTransportMonth(shortage.state, '2026-03', {
    regions: {
      central: {
        passengerDemand: 1_000,
        freightDemand: 100_000,
        investment: 30_000_000,
        construction: { roadKm: 1_000, railKm: 100, transitCapacity: 10_000 }
      }
    }
  });
  const recovered = advanceTransportMonth(expanded.state, '2026-04', {
    regions: { central: { passengerDemand: 1_000, freightDemand: 100_000 } }
  });
  const firstRow = shortage.state.regions.central;
  const secondRow = expanded.state.regions.central;
  const recoveredRow = recovered.state.regions.central;
  assert.ok(firstRow.last.freightDemand > firstRow.last.freightMoved);
  assert.ok(firstRow.last.logisticsCostIndex > 100);
  assert.ok(secondRow.freightCapacity > firstRow.freightCapacity);
  assert.ok(recoveredRow.last.freightMoved > firstRow.last.freightMoved);
});

test('period replay is idempotent and conflicting input is rejected', () => {
  const first = advanceTransportMonth(baseline(), '2026-02', {
    regions: { central: { passengerDemand: 9_000, freightDemand: 2_000 } }
  });
  const replay = advanceTransportMonth(first.state, '2026-02', {
    regions: { central: { passengerDemand: 9_000, freightDemand: 2_000 } }
  });
  assert.equal(replay.replayed, true);
  assert.deepEqual(transportSummary(replay.state), transportSummary(first.state));
  assert.throws(() => advanceTransportMonth(first.state, '2026-02', {
    regions: { central: { passengerDemand: 9_001, freightDemand: 2_000 } }
  }), /conflict/);
});

test('summary contains aggregate shortages and bounded condition metrics', () => {
  const result = advanceTransportMonth(baseline(), '2026-02', {
    regions: { central: { passengerDemand: 20_000, freightDemand: 40_000 } }
  });
  const summary = transportSummary(result.state);
  assert.equal(summary.periodKey, '2026-02');
  assert.ok(summary.passengerShortage >= 0);
  assert.ok(summary.freightShortage >= 0);
  assert.ok(summary.maintenanceCost >= summary.maintenanceSpend);
  assert.ok(summary.reliability >= 0 && summary.reliability <= 1);
  assert.ok(summary.roadCondition >= 0 && summary.roadCondition <= 1);
  assert.ok(summary.railCondition >= 0 && summary.railCondition <= 1);
});
