import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../../site/_worker.js';
import { createNationalState, advanceNationalState } from './national.mjs';
import { endOfPeriod, runMacroScheduler } from './runner.mjs';
import { stableHash } from './statistics.mjs';
import { persistMacroPeriod, readMacroState } from './worker-adapter.mjs';

class D1Statement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
  bind(...args) { this.args = args; return this; }
  first() { return this.db.prepare(this.sql).get(...this.args) ?? null; }
  all() { return { results: this.db.prepare(this.sql).all(...this.args) }; }
  run() { const result = this.db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(result.changes) } }; }
}
class D1TestDouble {
  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec(readFileSync(new URL('../../database/migrations/macro-national.sql', import.meta.url), 'utf8'));
    this.db.exec(readFileSync(new URL('../../database/migrations/macro-state-chunks.sql', import.meta.url), 'utf8'));
  }
  prepare(sql) { return new D1Statement(this.db, sql); }
  async batch(statements) { return statements.map(statement => statement.run()); }
}

function districtRegions() {
  return Array.from({ length: 296 }, (_, index) => ({
    id: `district-${String(index + 1).padStart(3, '0')}`,
    name: `测试区${index + 1}`,
    population: 10_000 + (index % 17) * 1_000,
    housingUnits: 4_000 + (index % 17) * 400,
    jobs: 5_500 + (index % 13) * 300,
    employed: 5_000 + (index % 13) * 250,
    medianRent: 400 + (index % 11) * 20
  }));
}

test('296-district snapshots use D1 chunks and round-trip exactly', async t => {
  const start = Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000;
  const end = Date.UTC(2026, 1, 1) - 8 * 60 * 60 * 1000 - 1;
  const result = advanceNationalState(createNationalState({
    worldMs: start,
    startPeriod: '2026-01',
    seed: 'd1-chunk-size-test',
    regions: districtRegions()
  }), end, { includeCurrent: true, maxPeriods: 1 });
  const state = result.state;
  const fullBytes = Buffer.byteLength(JSON.stringify(state));
  assert.equal(state.city.regions.length, 296);
  assert.ok(fullBytes > 2_000_000, `expected a D1-sized snapshot, got ${fullBytes} bytes`);
  const db = new D1TestDouble();
  t.after(() => db.db.close());
  const outputHash = stableHash(state.latest);
  await persistMacroPeriod(db, {
    periodKey: state.lastPeriodKey,
    worldMs: state.lastWorldMs,
    stateRevision: state.revision,
    inputHash: stableHash({ input: '296-district' }),
    outputHash,
    state,
    report: state.latest,
    events: [],
    ledger: state.fiscal.ledger
  });
  const manifest = db.db.prepare('SELECT state_json,state_hash FROM xile_macro_state WHERE singleton=1').get();
  const parsedManifest = JSON.parse(manifest.state_json);
  assert.equal(parsedManifest.storage, 'chunks');
  assert.ok(parsedManifest.chunkCount > 1);
  assert.equal(manifest.state_hash, outputHash);
  const chunks = db.db.prepare('SELECT COUNT(*) AS n FROM xile_macro_state_chunks WHERE singleton=1').get();
  assert.equal(chunks.n, parsedManifest.chunkCount);
  const restored = await readMacroState(db);
  assert.equal(restored.state.lastPeriodKey, state.lastPeriodKey);
  assert.equal(stableHash(restored.state.latest), outputHash);
  assert.equal(restored.state.city.regions.length, 296);
  assert.equal(restored.state.fiscal.ledger.length, state.fiscal.ledger.length);
  await assertAggregate(db, state.latest);
  for (const patch of [
    { storage: 'unknown' }, { schema: 'xile-national-macro/1' }, { schema: 'future' },
    { chunkCount: 0 }, { chunkCount: 1001 }, { byteLength: 0 }, { stateHash: 'mismatch' },
    { latest: null }, { latest: { ...parsedManifest.latest, indicators: null } }
  ]) {
    const state_json = JSON.stringify({ ...parsedManifest, ...patch });
    await assertRejected(db, { state_json });
  }
  await assertRejected(db, { state_json: '{' });
  await assertRejected(db, { revision: state.revision + 1 });
  await assertRejected(db, { last_period_key: '2025-01' });
  await assertRejected(db, { last_world_ms: state.lastWorldMs + 1 });
  await assertRejected(db, {}, '?frequency=day', 400);
  await assertRejected(db, {}, '?limit=121', 400);
});

test('the macro endpoint still reads complete inline snapshots', async t => {
  const db = new D1TestDouble();
  t.after(() => db.db.close());
  const initial = createNationalState({
    worldMs: Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000,
    startPeriod: '2026-01', seed: 'inline-report'
  });
  const { state } = advanceNationalState(initial, Date.UTC(2026, 1, 1) - 8 * 60 * 60 * 1000 - 1,
    { includeCurrent: true, maxPeriods: 1 });
  await persistMacroPeriod(db, {
    periodKey: state.lastPeriodKey, worldMs: state.lastWorldMs, stateRevision: state.revision,
    inputHash: stableHash('inline-report'), outputHash: stableHash(state.latest),
    state, report: state.latest
  });
  const row = db.db.prepare('SELECT state_json FROM xile_macro_current WHERE singleton=1').get();
  assert.equal(JSON.parse(row.state_json).schema, 'xile-national-macro/1');
  await assertAggregate(db, state.latest);
  await assertRejected(db, { state_hash: 'mismatch' });
});

// Dispatch through the real Worker using in-memory D1. No network, user,
// checkout, chunk query or simulator write is needed to render a report.
async function queryAggregate(db, patch, query = '?frequency=month&limit=1', editHistory = result => result) {
  const reads = [];
  const env = {
    XILE_WORLD_DB: {
      prepare(sql) {
        const source = /^SELECT\s+.*?\s+FROM\s+(xile_macro_current|xile_macro_history)\b/is.exec(sql)?.[1];
        reads.push(source);
        if (!source) throw Error('unexpected query');
        const statement = db.prepare(sql);
        if (source === 'xile_macro_current') return { first: () => ({ ...statement.first(), ...patch }) };
        return { bind: (...args) => ({ all: () => editHistory(statement.bind(...args).all()) }) };
      }
    },
    ASSETS: { fetch: () => assert.fail('unexpected asset request') }
  };
  const request = new Request('https://fixture.invalid/api/world/macro' + query);
  const response = await worker.fetch(request, env, { waitUntil: () => assert.fail('unexpected task') });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  return { status: response.status, data: await response.json(), reads };
}

async function assertAggregate(db, latest) {
  const { status, data, reads } = await queryAggregate(db);
  assert.equal(status, 200);
  assert.deepEqual(reads, ['xile_macro_current', 'xile_macro_history']);
  assert.deepEqual(Object.keys(data).sort(), ['current', 'history', 'ok', 'worldRate']);
  assert.deepEqual(Object.keys(data.current).sort(), ['periodKey', 'report', 'revision', 'stateHash', 'updatedAt', 'worldMs']);
  assert.equal(data.current.stateHash, stableHash(latest));
  assert.deepEqual(data.current.report, latest);
  assert.equal(data.history.length, 1);
  assert.deepEqual(data.history[0].report, latest);
}

async function assertRejected(db, patch, query, expected = 503) {
  const { status, data, reads } = await queryAggregate(db, patch, query);
  assert.equal(status, expected);
  assert.deepEqual(reads, expected === 400 ? [] : ['xile_macro_current']);
  assert.deepEqual(Object.keys(data), ['error']);
}

test('history verifies both scheduled report formats and never returns partial data', async t => {
  const db = new D1TestDouble();
  t.after(() => db.db.close());
  await runMacroScheduler(db, {
    initialWorldMs: endOfPeriod('2025-12'), startPeriod: '2025-12', targetWorldMs: endOfPeriod('2026-12')
  });
  for (const [frequency, key] of [['month', '2026-12'], ['quarter', '2026-Q4'], ['year', '2026']]) {
    const query = '?frequency=' + frequency + '&limit=1';
    const { status, data } = await queryAggregate(db, {}, query);
    assert.equal(status, 200);
    assert.equal(data.history.length, 1);
    const [item] = data.history;
    assert.equal(item.periodKey, key);
    assert.equal(item.stateHash, stableHash(item.report));
    assert.equal(item.revision, item.report[frequency === 'month' ? 'revision' : 'sourceRevision']);
    for (const patch of [
      { period_key: '2025' }, { frequency: frequency === 'year' ? 'month' : 'year' },
      { world_ms: item.worldMs - 1 }, { state_revision: item.revision - 1 },
      { report_json: '{' }, { report_json: JSON.stringify({ ...item.report, unexpected: 1 }) },
      { state_hash: 'mismatch' }
    ]) {
      const result = await queryAggregate(db, {}, query, ({results}) => ({results: [{ ...results[0], ...patch }]}));
      assert.equal(result.status, 503);
      assert.deepEqual(Object.keys(result.data), ['error']);
    }
  }
  // Take the current snapshot from an earlier read, then close another month.
  const earlier = db.db.prepare('SELECT * FROM xile_macro_current WHERE singleton=1').get();
  await runMacroScheduler(db, { targetWorldMs: endOfPeriod('2027-01') });
  const stale = await queryAggregate(db, earlier);
  assert.equal(stale.status, 200);
  assert.equal(stale.data.history[0].periodKey, '2026-12');
  const fresh = await queryAggregate(db);
  assert.equal(fresh.data.history[0].periodKey, '2027-01');
  for (const change of [
    () => ({ success: false, results: [] }), () => ({}),
    ({results}) => ({ results: [results[0], { ...results[1], report_json: 'null' }] })
  ]) {
    const result = await queryAggregate(db, {}, '?limit=2', change);
    assert.equal(result.status, 503);
    assert.deepEqual(Object.keys(result.data), ['error']);
  }
});
