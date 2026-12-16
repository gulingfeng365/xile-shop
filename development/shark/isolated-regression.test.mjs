import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sandbox, guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';

async function fixture(t) {
  const env = sandbox(':memory:');
  t.after(() => env.db.close());
  const {id} = await guest(env.db);
  const order = {type: 'shop', firm: 6, price: 18, request: 'shop-0001'};
  env.WORLD_CLOCK.fetch = () => Response.json({worldMs: 0, rate: 50, paused: false});
  const snapshot = () => ['bank_accounts', 'society_receipts', 'society_entities', 'society_world']
    .map(name => env.db.prepare('SELECT * FROM ' + name + ' ORDER BY rowid').all());
  return {env, id, order, snapshot};
}

test('paused authority: command, polling and scheduler leave every ledger and save row unchanged', async t => {
  const {env,id,order,snapshot} = await fixture(t);
  await processWorld(env, id, order);
  const before = snapshot();
  env.WORLD_CLOCK.fetch = () => Response.json({worldMs: 86400000, rate: 0, paused: true});
  await assert.rejects(processWorld(env, id, {...order, request:'shop-0002'}), /暂停/);
  assert.equal((await processWorld(env,id)).paused, true);
  await processWorld(env);
  assert.deepEqual(snapshot(),before);
});

test('simultaneous same actor replay: one debit, one receipt, one inventory item', async t => {
  const {env,id,order,snapshot} = await fixture(t);
  const results = await Promise.all(Array.from({length:4}, () => processWorld(env,id,order)));
  assert.equal(results.filter(r=>r.replay).length,3);
  for (const r of results) {
    assert.equal(r.account.deposit,1982);
    assert.equal(r.me.bag[6],1);
  }
  const before = snapshot();
  assert.equal(before[1].length,1);
  await assert.rejects(processWorld(env,id,{...order,price:19}), /编号已被使用/);
  assert.deepEqual(snapshot(),before);
});

test('bank frozen or late save failure: no partial receipt, debit or promoted world; same request recoverable', async t => {
  const {env,id,order,snapshot} = await fixture(t);
  env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(id);
  const frozen = snapshot();
  await assert.rejects(processWorld(env,id,order), /冻结/);
  assert.deepEqual(snapshot(),frozen);
  env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(id);
  env.db.exec("CREATE TEMP TRIGGER late_abort BEFORE INSERT ON society_world BEGIN SELECT RAISE(ABORT,'late_save_abort'); END");
  const before = snapshot();
  await assert.rejects(processWorld(env,id,order), /late_save_abort/);
  assert.deepEqual(snapshot(),before);
  env.db.exec('DROP TRIGGER late_abort');
  const done = await processWorld(env,id,order);
  assert.equal(done.account.deposit,1982);
  assert.equal(done.me.bag[6],1);
  assert.equal(snapshot()[1].length,1);
});

test('outage: service unavailable, malformed clock and fetch failure leave save unchanged', async t => {
  const {env,id,order,snapshot} = await fixture(t);
  const before = snapshot();
  for(const fetch of [
    () => Response.json({worldMs:0,rate:50},{status:503}),
    () => Response.json({worldMs:-1,rate:50}),
    () => {throw new Error('unavailable')}
  ]) {
    env.WORLD_CLOCK.fetch=fetch;
    await assert.rejects(processWorld(env,id,order),/clock|unavailable/);
    assert.deepEqual(snapshot(),before);
  }
});
