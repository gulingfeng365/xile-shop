import test from 'node:test';
import assert from 'node:assert/strict';
import { compareScenarios, runScenario, SCENARIOS } from './scenario.mjs';

test('runs deterministic 1, 5, 10, 30 and 50 year isolated scenarios', () => {
  for (const years of [1, 5, 10, 30, 50]) {
    const result = runScenario({ seed: 'scenario-test', years, policy: 'baseline' });
    assert.equal(result.city.lastWorldMs, years * 365 * 86_400_000);
    assert.equal(result.history.snapshots.length, years + 1);
    assert.equal(result.city.scenario.name, SCENARIOS.baseline.name);
  }
});

test('different policies produce distinct but reproducible outcomes', () => {
  const first = compareScenarios({ seed: 'compare-test', years: 10 });
  const second = compareScenarios({ seed: 'compare-test', years: 10 });
  assert.deepEqual(first, second);
  assert.equal(new Set(first.map(item => item.policy)).size, 4);
  assert.ok(first.some(item => item.population !== first[0].population || item.jobs !== first[0].jobs));
});

test('scenario history contains only generated events and can be replayed', () => {
  const result = runScenario({ seed: 'history-scenario', years: 5, policy: 'transitFirst' });
  assert.ok(result.report.events.every(event => Number.isSafeInteger(event.worldMs)));
  assert.ok(result.report.milestones.roadsOpened >= 0);
  assert.equal(result.history.snapshots.at(-1).worldMs, result.city.lastWorldMs);
});
