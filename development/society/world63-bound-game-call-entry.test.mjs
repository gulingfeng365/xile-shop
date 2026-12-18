// Existing gameplay entry under explicitly simulated activation. No browser,
// real call, production access, new route, player balances or dispatch.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

const now=1700000000000,id='fixture-atomic-game-call-001';
const usual={type:'legal',op:'call',kind:'help',request:id};
async function fixture(t,{compiled=true,setting=true,native=true}={}){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const a=await guest(db),b=await guest(db),s=create(now);
 for(const u of [a,b])act(s,u.id,{type:'stride',run:false});
 Object.assign(s.people[a.id],{generation:2,...(native?{cid:'fixture-existing-saved-caller'}:{})});
 Object.assign(s.people[b.id],{generation:2,cid:'fixture-other-caller'});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:2200,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})},
  ...(setting?{WORLD63_GAME_CALL_OWNERSHIP:'bound-game-receipt-v1'}:{})});
 const app=compiled?world63OwnerEntry({},{compileOwnedGameCall:true}):world63OwnerEntry({});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60000),...writeState(XILE_DB,s,1)]);
 const origin='https://owned-game-call-transaction.invalid';
 async function sent(u,params='',cmd){
  const response=await app.fetch(new Request(origin+'/api/world/world63/society'+params,{
   headers:{Origin:origin,...u&&{Cookie:'__Host-xile_session='+u.token},'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})}),env);
  const body=await response.json();
  assert.match(response.headers.get('Cache-Control')??'',/no-store/);
  return {status:response.status,body}
 }
 const head=()=>readState(XILE_DB);
 const receipt=(user=a,request=id)=>db.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').get(user.id,request);
 const balances=()=>db.prepare('SELECT user_id,deposit,frozen FROM bank_accounts ORDER BY user_id').all();
 return {a,b,db,env,head,sent,receipt,balances,call:()=>sent(a,'',usual),desk:(u=a)=>sent(u,'?feed=police'),
  async patchLiveFixture(f){
   const {state,version,previous}=await head();f(state.people[a.id]);
   await XILE_DB.batch(writeState(XILE_DB,state,version+1,previous))
  }};
}

test('default entry and build without the trusted mode perform the same original call but cannot write or return a binding',async t=>{
 for(const opts of [{compiled:false,setting:true},{compiled:true,setting:false}]){
  const f=await fixture(t,opts);
  assert.equal((await f.call()).status,200);
  const state=(await f.head()).state.people[f.a.id].policeCall;
  assert.equal(state.kind,'help');assert.equal(state.ownReceipt,undefined);
  const d=(await f.desk()).body;
  assert.equal(d.call.status,'awaiting-review');assert.equal(d.foregroundReceipt,undefined);
  assert.equal(f.receipt().delta,0)
 }
});

test('one existing accepted call and its receipt proof commit together; currently authenticated life can read the original, and replay is read-only',async t=>{
 const f=await fixture(t),money=f.balances(),before=await f.head();
 const r=await f.call();assert.equal(r.status,200);
 assert.equal(r.body.replay,false);assert.equal(r.body.me.policeCall,undefined);
 const head=await f.head(),stored=head.state.people[f.a.id].policeCall.ownReceipt;
 const posted=f.receipt();assert.equal(head.version,before.version+1);
 assert.deepEqual(JSON.parse(posted.command),usual);assert.equal(posted.delta,0);
 assert.equal(stored.requestId,posted.request_id);assert.equal(stored.version,posted.version);
 assert.equal(stored.owner.cid,head.state.people[f.a.id].cid);
 assert.equal(stored.owner.generation,2);assert.equal(stored.owner.epochAt,now-60000);
 assert.deepEqual(stored.accepted,{at:now,reason:'请求协助',status:'awaiting-review',locationAttached:false});
 const d=await f.desk();assert.equal(d.status,200);
 assert.deepEqual(d.body.call,stored.accepted);
 const proof=d.body.foregroundReceipt;assert.deepEqual(proof.call,stored.accepted);
 assert.equal(proof.version,posted.version);assert.match(proof.pin,/^[a-f0-9]{64}$/);
 assert.deepEqual(Object.keys(proof).sort(),['call','pin','scope','tag','version']);
 const world=await f.sent(f.a);assert.equal(world.body.me.policeCall,undefined);
 assert.equal(proof.scope,world.body.visualReturnScope);
 const other=await f.desk(f.b);assert.equal(other.body.call,undefined);assert.equal(other.body.foregroundReceipt,undefined);
 assert.equal((await f.sent(null,'?feed=police')).status,401);
 const replay=await f.call();assert.equal(replay.body.replay,true);
 assert.equal((await f.head()).version,head.version);assert.deepEqual((await f.desk()).body.foregroundReceipt,proof);
 assert.deepEqual(f.balances(),money);assert.deepEqual((await f.head()).state.trafficOrders??[],[]);
});

test('real SQLite batch failure rolls back both, then an explicit same-id retry records one original receipt',async t=>{
 const f=await fixture(t),before=await f.head(),money=f.balances();
 f.db.exec(`CREATE TEMP TRIGGER fixture_no_owner_row BEFORE INSERT ON society_entities
  WHEN NEW.kind='people' AND json_type(NEW.body,'$.policeCall.ownReceipt')='object'
  BEGIN SELECT RAISE(ABORT,'fixture_reject_both_halves'); END;`);
 assert.equal((await f.call()).status,503);
 const failed=await f.head();assert.equal(failed.version,before.version);
 assert.equal(failed.state.people[f.a.id].policeCall,undefined);assert.equal(f.receipt(),undefined);
 assert.equal((await f.desk()).body.foregroundReceipt,undefined);
 assert.deepEqual(f.balances(),money);
 f.db.exec('DROP TRIGGER fixture_no_owner_row');
 const retried=await f.call();assert.equal(retried.status,200);assert.equal(retried.body.replay,false);
 const next=await f.head();assert.equal(next.version,before.version+1);
 assert.ok(next.state.people[f.a.id].policeCall.ownReceipt);assert.ok(f.receipt());
 assert.deepEqual(f.balances(),money)
});

test('no borrowing a prior-lifecycle or prior-world receipt; unscoped old callers are not upgraded by a read',async t=>{
 const f=await fixture(t);assert.equal((await f.call()).status,200);
 const original=(await f.head()).state.people[f.a.id].policeCall,binding=original.ownReceipt;
 assert.ok((await f.desk()).body.foregroundReceipt);
 for(const mutate of [
  p=>{p.cid='fixture-new-game-character'},p=>{p.cid=binding.owner.cid;p.generation++},
  p=>{p.cid=binding.owner.cid;p.generation=binding.owner.generation}
 ]){
  await f.patchLiveFixture(mutate);
  if((await f.head()).state.people[f.a.id].generation===binding.owner.generation&&
     (await f.head()).state.people[f.a.id].cid===binding.owner.cid){
   // This synthetic DB fixture alone switches its initialized origin stamp.
   f.db.prepare("UPDATE society_receipts SET world_ms=? WHERE actor='' AND request_id='national-initial-world.formal.v1'").run(now-50000);
  }
  const at=await f.head(),d=await f.desk();
  assert.equal(d.status,200);assert.equal(d.body.call,undefined);assert.equal(d.body.foregroundReceipt,undefined);
  assert.equal((await f.head()).version,at.version);
  assert.deepEqual((await f.head()).state.people[f.a.id].policeCall,original);
 }
 const old=await fixture(t,{native:false});
 assert.equal((await old.call()).status,200);
 const opened=await old.desk();
 assert.equal(opened.body.foregroundReceipt,undefined);assert.equal(opened.body.call,undefined);
 assert.equal((await old.head()).state.people[old.a.id].policeCall.ownReceipt,undefined);
});
