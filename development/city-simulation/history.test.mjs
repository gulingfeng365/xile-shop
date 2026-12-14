import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_DAY_MS, advanceCity, generateCity, requestConstruction } from './engine.mjs';
import {
  createHistory, developmentReport, eventsBetween, listSnapshots,
  recordSnapshot, replayAt, restoreAt, restoreHistory, serializeHistory, snapshotAt,
  validateHistory
} from './history.mjs';

const day = days => days * WORLD_DAY_MS;
const settle = (state, worldMs) => advanceCity(state, { worldMs, rate: 50 }).state;

test('records stable snapshots and deduplicates unchanged settlements', () => {
  const initial = generateCity({ seed: 'history-test' });
  let history = createHistory(initial, { maxSnapshots: 8 });
  const duplicate = recordSnapshot(history, initial, { reason: 'duplicate' });
  assert.equal(duplicate.recorded, false);
  const later = settle(initial, day(20));
  const result = recordSnapshot(history, later, { reason: 'twenty-day-settlement' });
  history = result.history;
  assert.equal(result.recorded, true);
  assert.deepEqual(listSnapshots(history).map(snapshot => snapshot.worldMs), [0, day(20)]);
  assert.equal(validateHistory(history).ok, true);
});

test('replays the latest historical city state at or before a world time', () => {
  const initial = generateCity({ seed: 'replay-test' });
  let history = createHistory(initial);
  const requested = requestConstruction(initial, { requestId: 'history-project', plotId: 'plot-ginkgo-010', use: 'residential', worldMs: 0, budget: 10_000_000 }).state;
  history = recordSnapshot(history, requested, { reason: 'construction-requested' }).history;
  const built = settle(requested, day(260));
  history = recordSnapshot(history, built, { reason: 'construction-settled' }).history;
  const replayed = restoreAt(history, day(200));
  assert.equal(replayed.lastWorldMs, 0);
  assert.equal(replayed.projects[0].stage, 'planned');
  const replayedLatest = replayAt(history, day(400));
  assert.equal(replayedLatest.lastWorldMs, day(260));
  const latest = restoreAt(history, day(400));
  assert.equal(latest.lastWorldMs, day(260));
  assert.equal(latest.projects[0].stage, 'completed');
  assert.equal(snapshotAt(history, day(200)).reason, 'construction-requested');
});

test('development reports contain only persisted events in the selected range', () => {
  const initial = generateCity({ seed: 'report-test' });
  let history = createHistory(initial);
  const requested = requestConstruction(initial, { requestId: 'report-project', plotId: 'plot-ginkgo-010', use: 'residential', worldMs: 0, budget: 10_000_000 }).state;
  history = recordSnapshot(history, requested, { reason: 'construction-requested' }).history;
  const built = settle(requested, day(260));
  history = recordSnapshot(history, built, { reason: 'construction-settled' }).history;
  const report = developmentReport(history, { fromWorldMs: 0, toWorldMs: day(260) });
  assert.equal(report.schema, 'xile-city-development-report-v1');
  assert.equal(report.milestones.projectsPlanned, 1);
  assert.equal(report.milestones.buildingsCompleted, 1);
  assert.equal(report.milestones.projectsRejected, 0);
  assert.equal(report.metrics.populationDelta, built.metrics.population - initial.metrics.population);
  assert.equal(eventsBetween(history, 0, day(260)).every(event => event.worldMs >= 0), true);
});

test('history serializes and restores with snapshot identity intact', () => {
  const initial = generateCity({ seed: 'serialize-history' });
  const history = createHistory(initial);
  const restored = restoreHistory(serializeHistory(history));
  assert.deepEqual(restored, history);
  assert.equal(validateHistory(restored).ok, true);
});
