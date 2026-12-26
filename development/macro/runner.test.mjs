import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { runMacroScheduler } from './runner.mjs';
import { APPROVED_TERRITORY_ROWS } from './territories/registry.mjs';

class D1Statement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
  bind(...args) { this.args = args; return this; }
  first() { return this.db.prepare(this.sql).get(...this.args) ?? null; }
  all() { return { results: this.db.prepare(this.sql).all(...this.args) }; }
  run() { const result = this.db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(result.changes) } }; }
}
class D1TestDouble {
  constructor() { this.db = new DatabaseSync(':memory:'); this.db.exec('PRAGMA foreign_keys = ON'); this.db.exec(readFileSync(new URL('../../database/migrations/macro-national.sql', import.meta.url), 'utf8')); this.db.exec(readFileSync(new URL('../../database/migrations/macro-state-chunks.sql', import.meta.url), 'utf8')); }
  prepare(sql) { return new D1Statement(this.db, sql); }
  async batch(statements) { return statements.map(statement => statement.run()); }
}
class QueueD1TestDouble extends D1TestDouble {
  constructor() {
    super();
    this.db.exec(readFileSync(new URL('../../database/migrations/macro-input-queue.sql', import.meta.url), 'utf8'));
  }
}
const atEnd = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;
function approvedBaseline() {
  return Object.fromEntries(APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district').map((row, index) => {
    const population = 800 + index * 2;
    return [row.id, { population, housingUnits: Math.round(population / 2.5), jobs: Math.round(population * 0.5), employed: Math.round(population * 0.45), medianRent: 400 + index }];
  }));
}

test('persists an isolated catch-up and retries without duplicate periods', async () => {
  const db = new D1TestDouble();
  const first = await runMacroScheduler(db, { initialWorldMs: Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000, startPeriod: '2026-01', targetWorldMs: atEnd(2026, 3) });
  assert.equal(first.receipts.length, 3); // baseline plus February and March
  const rows = db.db.prepare('SELECT COUNT(*) AS n FROM xile_macro_period_receipts').get();
  assert.equal(rows.n, 3);
  const retry = await runMacroScheduler(db, { targetWorldMs: atEnd(2026, 3) });
  assert.equal(retry.receipts.length, 0);
  assert.equal(db.db.prepare('SELECT COUNT(*) AS n FROM xile_macro_history').get().n, 3);
  assert.equal(retry.state.lastPeriodKey, '2026-03');
});

test('rejects an initial world clock that is after the scheduler target', async () => {
  const db = new D1TestDouble();
  await assert.rejects(
    () => runMacroScheduler(db, {
      initialWorldMs: Date.UTC(2026, 1, 1) - 8 * 60 * 60 * 1000,
      targetWorldMs: Date.UTC(2026, 0, 31) - 8 * 60 * 60 * 1000,
      startPeriod: '2026-02'
    }),
    /cannot precede/
  );
});

test('bootstraps the approved 296-district topology on first scheduler run', async () => {
  const db = new D1TestDouble();
  const start = Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000;
  const result = await runMacroScheduler(db, {
    initialWorldMs: start,
    startPeriod: '2026-01',
    targetWorldMs: start,
    options: { territoryMode: 'approved-district', districtBaseline: approvedBaseline() }
  });
  assert.equal(result.state.city.regions.length, 296);
  assert.equal(result.state.territory.mode, 'approved-district');
  assert.equal(result.state.territory.electoralUseActivated, false);
  assert.equal(result.state.lastPeriodKey, '2026-01');
});

test('limits approved-district catch-up to one month per invocation', async () => {
  const db = new D1TestDouble();
  const start = Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000;
  const result = await runMacroScheduler(db, {
    initialWorldMs: start,
    startPeriod: '2026-01',
    targetWorldMs: atEnd(2026, 12),
    options: { territoryMode: 'approved-district', districtBaseline: approvedBaseline() }
  });
  assert.equal(result.state.city.regions.length, 296);
  assert.equal(result.advancedPeriods, 1);
  assert.equal(result.limited, true);
  assert.equal(result.state.lastPeriodKey, '2026-02');
  const resumed = await runMacroScheduler(db, { targetWorldMs: atEnd(2026, 12) });
  assert.equal(resumed.advancedPeriods, 1);
  assert.equal(resumed.limited, true);
  assert.equal(resumed.state.lastPeriodKey, '2026-03');
});

test('consumes checkout queue inputs exactly once after the destination period commits', async () => {
  const db = new D1TestDouble();
  const inputDb = new QueueD1TestDouble();
  const eventWorldMs = Date.UTC(2026, 1, 15) - 8 * 60 * 60 * 1000;
  inputDb.db.prepare(`INSERT INTO xile_macro_input_queue
    (event_id,kind,amount,industry,region_id,world_ms,source,payload_json,created_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).run('checkout-queue-1', 'sale', 320, 'services', 'central', eventWorldMs, 'checkout', '{"zone":"residential"}', '2026-01-01T00:00:00.000Z');
  inputDb.db.prepare(`INSERT INTO xile_macro_input_queue
    (event_id,kind,amount,industry,region_id,world_ms,source,payload_json,created_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).run('checkout-queue-2', 'sale', 80, 'services', 'central', null, 'checkout', '{"zone":"arena"}', '2026-01-01T00:00:01.000Z');
  const result = await runMacroScheduler(db, {
    initialWorldMs: Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000,
    startPeriod: '2026-01',
    targetWorldMs: atEnd(2026, 3),
    options: { inputDb }
  });
  assert.equal(result.state.economy.receipts['checkout-queue-1'].amount, 320);
  assert.equal(result.state.economy.receipts['checkout-queue-2'].amount, 80);
  assert.equal(inputDb.db.prepare('SELECT status,applied_period FROM xile_macro_input_queue WHERE event_id=?').get('checkout-queue-1').status, 'applied');
  const retry = await runMacroScheduler(db, { targetWorldMs: atEnd(2026, 3), options: { inputDb } });
  assert.equal(retry.receipts.length, 0);
  assert.equal(inputDb.db.prepare('SELECT COUNT(*) AS n FROM xile_macro_input_queue WHERE status=\'pending\'').get().n, 0);
});
