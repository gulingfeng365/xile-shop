import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {create,act} from './model.mjs';
import {readWorld63SceneAuthority} from './world63-scene-authority.mjs';
const now=1700000000000;
async function setup(){
 const {db,XILE_DB}=sandbox();
 const a=await guest(db),b=await guest(db),fresh=await guest(db);
 const clock={worldMs:now,rate:50,paused:false,revision:1};
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const state=create(now);
 for(const u of [a,b])act(state,u.id,{type:'shop',firm:6,price:18});
 state.people[a.id].cid='primary-cid';
 state.people[b.id].cid='second-cid';
 const save=(version=4)=>db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(version,JSON.stringify(state));
 save(1);
 db.prepare('INSERT INTO society_receipts(request_id,command,actor,version,world_ms,delta) VALUES(?,?,?,?,?,0)').run('national-initial-world.formal.v2','initial-national-world','',2,now);
 save();
 const req=u=>new Request('https://fixture.invalid/open-world?uid='+a.id+'&cid=made-up',{headers:{cookie:u?'__Host-xile_session='+u.token:''}});
 const read=u=>readWorld63SceneAuthority(req(u),env);
 return {db,env,clock,a,b,fresh,state,save,read};
}
test('shared context uses same real session and persisted CID, never the requested person',async()=>{
 const f=await setup();try{
 const a=await f.read(f.a),b=await f.read(f.b);
 assert.deepEqual(a,{ok:true,actor:{uid:f.a.id,cid:'primary-cid',generation:1},
  epoch:{id:'national-initial-world.formal.v2',at:now},
  clock:{worldMs:now,revision:1,rate:50,paused:false},expectedVersion:4});
 assert.deepEqual(b.actor,{uid:f.b.id,cid:'second-cid',generation:1});
 assert.equal((await f.read()).code,'sign-in-required');
 assert.equal((await f.read(f.fresh)).code,'character-required');
 assert.ok(!Object.hasOwn(a,'position')&&!Object.hasOwn(a,'scope'));
 assert.equal(f.db.prepare('SELECT count(*) AS n FROM society_receipts').get().n,1);
 }finally{f.db.close()}
});
test('requires persisted identity, initialization and running revision; never fills a legacy CID',async()=>{
 const f=await setup();try{
 delete f.state.people[f.a.id].cid;f.save();
 assert.equal((await f.read(f.a)).code,'character-unbound');
 assert.ok(!JSON.parse(f.db.prepare('SELECT body FROM society_world').get().body).people[f.a.id].cid);
 f.state.people[f.a.id].cid='character-after';
 f.state.people[f.a.id].generation=2;f.save();
 assert.deepEqual((await f.read(f.a)).actor,{uid:f.a.id,cid:'character-after',generation:2});
 f.clock.paused=true;f.clock.rate=0;
 assert.equal((await f.read(f.a)).code,'world-paused');
 f.clock.paused=false;f.clock.rate=50;
 delete f.clock.revision;
 assert.equal((await f.read(f.a)).code,'clock-revision-required');
 f.clock.revision=2;
 f.clock.worldMs=now-1;
 assert.equal((await f.read(f.a)).code,'clock-behind-state');
 f.clock.worldMs=now;
 f.db.prepare('DELETE FROM society_receipts').run();
 assert.equal((await f.read(f.a)).code,'epoch-required');
 }finally{f.db.close()}
});
test('world-head race is refused by the common reader',async()=>{
 const f=await setup();try{
 const prepare=f.env.XILE_DB.prepare;
 f.env.XILE_DB.prepare=(sql)=>{if(sql.includes('FROM society_world UNION ALL'))f.save(5);return prepare(sql)};
 assert.equal((await f.read(f.a)).code,'state-changed');
 }finally{f.db.close()}
});
import {readSceneFrame} from './world63-scene-authority.mjs';
test('physical consumers cannot treat accelerated calendar movement as an advance',async()=>{
 const f=await setup();try{
  const req=user=>new Request('https://trial.invalid/?x=42&motionMs=10001',{headers:{cookie:'__Host-xile_session='+user.token}});
  const read=(prev,user=f.a)=>readSceneFrame(req(user),f.env,prev);
  assert.equal((await read()).code,'motion-clock-required');
  f.env.WORLD63_DUAL_PHASE='cutover-v1';
  Object.assign(f.clock,{protocol:'world63-dual-phase-v1',motionMs:100,rate:1.5});
  const first=await read();
  assert.equal(first.clock.rate,1.5);
  assert.equal(first.clock.motionMs,100);
  f.clock.worldMs+=10000;
  assert.equal((await read(first)).code,'scene-discontinuity');
  f.clock.motionMs+=1;
  assert.ok((await read(first)).ok);
  assert.equal((await read(first,f.b)).code,'scene-changed');
  f.clock.revision++;
  assert.equal((await read(first)).code,'scene-discontinuity');
  f.clock.revision--;
  f.state.people[f.a.id].cid='new-id';f.save(5);
  assert.equal((await read(first)).code,'scene-changed')
 }finally{f.db.close()}
});
test('a clock change or a signed out session midway through a read aborts the result',async()=>{
 const f=await setup();try{
  let n=0;
  f.env.WORLD_CLOCK.fetch=()=>Response.json({...f.clock,revision:++n});
  assert.equal((await f.read(f.a)).code,'clock-changed');
  f.env.WORLD_CLOCK.fetch=()=>{f.db.prepare('DELETE FROM sessions').run();return Response.json(f.clock)};
  assert.equal((await f.read(f.a)).code,'session-changed')
 }finally{f.db.close()}
});
