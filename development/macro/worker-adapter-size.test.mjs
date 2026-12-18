import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createNationalState, advanceNationalState } from './national.mjs';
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

test('296-district snapshots use D1 chunks and round-trip exactly', async () => {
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
});
