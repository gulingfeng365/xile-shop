import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox, guest} from '../society/preview.mjs';
import worker from '../society/worker.mjs';

test('malformed command is 400, unreadable server save is 503, neither changes the save or bank', async t => {
  const env=sandbox(':memory:');
  t.after(()=>env.db.close());
  const {token}=await guest(env.db);
  const origin='https://local.invalid';
  const call=body=>worker.fetch(new Request(origin+'/api/world/society',{
    method: body === undefined ? 'GET' : 'POST', body,
    headers:{origin,cookie:'trial_id='+token,'content-type':'application/json'}
  }),env);
  env.db.prepare('INSERT INTO society_world VALUES (1,5,?)').run('{');
  assert.equal((await call('{')).status,400);
  const get=await call();
  assert.equal(get.status,503);
  const order={type:'shop',firm:6,price:18,request:'valid-order'};
  assert.equal((await call(JSON.stringify(order))).status,503);
  assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts').get().deposit,2000);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,0);
  const row=env.db.prepare('SELECT version,body FROM society_world').get();
  assert.equal(row.version,5);
  assert.equal(row.body,'{');
});
