import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hash} from '../development/society/worker.mjs';
import {createLocalQaLane} from './qa-local-lane.mjs';

// Use the same session lookup as the Worker without serving a page or
// issuing a browser cookie. This is a D1-shaped test, not cloud D1 proof.
const worker=readFileSync(new URL('../development/society/worker.mjs',import.meta.url),'utf8');
const lookup=worker.match(/env\.XILE_DB\.prepare\('(SELECT user_id FROM sessions WHERE token_hash=\? AND expires_at>\?)'\)/)?.[1];
assert.ok(lookup,'official authentication query changed; review the fixture');
const now='2026-12-18T00:00:00.000Z';
const authenticate=async({env},token)=>env.XILE_DB.prepare(lookup).bind(await hash(token),now).first()?.user_id;
const balance=({env,player})=>env.XILE_DB.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').bind(player.id).first()?.deposit;

test('two independent local QA lanes cannot resolve each other’s account or spend each other’s simulated money',async()=>{
 const a=await createLocalQaLane();
 try{
  const b=await createLocalQaLane();
  try{
   assert.equal(a.env.SOCIETY,'sandbox');
   assert.equal(b.env.SOCIETY,'sandbox');
   assert.equal(a.env.XILE_ELECTION_DB,undefined);
   assert.equal(a.env.XILE_WORLD_DB,undefined);
   assert.notEqual(a.player.id,b.player.id);
   assert.equal(await authenticate(a,a.player.token),a.player.id);
   assert.equal(await authenticate(b,b.player.token),b.player.id);
   assert.equal(await authenticate(a,b.player.token),undefined);
   assert.equal(await authenticate(b,a.player.token),undefined);
   assert.equal(await authenticate(a,'not-a-registered-fixture'),undefined);
   const debit="INSERT INTO bank_events(user_id,request_id,kind,amount,created_at) SELECT user_id,'fixture-local-withdrawal','withdraw',?,? FROM bank_accounts WHERE user_id=? AND deposit>=?";
   assert.equal(a.env.XILE_DB.prepare(debit).bind(12,now,a.player.id,12).run().changes,1);
   assert.equal(b.env.XILE_DB.prepare(debit).bind(12,now,a.player.id,12).run().changes,0);
   assert.equal(balance(a),48);
   assert.equal(balance(b),60);
   assert.equal(a.env.db.prepare('SELECT balance FROM users WHERE id=?').get(a.player.id).balance,12);
   assert.equal(b.env.db.prepare('SELECT COUNT(*) n FROM bank_events').get().n,0);
  }finally{b.dispose()}
 }finally{a.dispose()}
});
