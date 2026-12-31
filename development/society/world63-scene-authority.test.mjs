// National-map fixture only (CITY_NATIONAL=1).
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
 f.env.XILE_DB.prepare=(sql)=>{if(sql.includes('scene_head AS MATERIALIZED ('))f.save(5);return prepare(sql)};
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


function normalize(f,extraPeople=0){
 const {state,db}=f;
 const head={...state,format:2};
 const insert=db.prepare('INSERT INTO society_entities(kind,entity_id,revision,body) VALUES(?,?,?,?)');
 // The production storage format normalizes entity arrays into indexed rows.
 db.exec('BEGIN');
 try{
  for(const kind of ['firms','npcs','cases','projects','people']){
   delete head[kind];
   for(const [id,entity] of Object.entries(state[kind]??{}))
    insert.run(kind,id,4,JSON.stringify(entity))
  }
  for(let n=0;n<extraPeople;n++)
   insert.run('people','extra-'+n,4,'{"cid":"unrelated","generation":1}');
  db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(4,JSON.stringify(head));
  db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
}

test('normalized world reads a single actor and bounded firm set, even with 20,000 unrelated resident rows',async()=>{
 const f=await setup();try{
  normalize(f,20000);
  const original=f.env.XILE_DB.prepare;
  let headerQuery,headers=0;
  f.env.XILE_DB.prepare=sql=>{
   const statement=original(sql);
   if(sql.includes('scene_head AS MATERIALIZED (')){headerQuery=sql;headers++}
   // Existing readState would request the entire entity set through .all().
   const noAll=()=>{throw Error('unbounded scene materialization')};
   return {...statement,all:noAll,bind(...args){return {...statement.bind(...args),all:noAll}}};
  };
  const a=await f.read(f.a);
  assert.equal(a.ok,true);
  assert.deepEqual(a.actor,{uid:f.a.id,cid:'primary-cid',generation:1});
  assert.equal(headers,2);
  const plan=f.db.prepare('EXPLAIN QUERY PLAN '+headerQuery).all(f.a.id,f.a.id).map(r=>r.detail);
  assert.ok(plan.some(row=>/SEARCH society_entities USING .*\(kind=\? AND entity_id=\?\)/.test(row)),plan.join('\n'));
  assert.ok(plan.some(row=>/SEARCH f USING .*\(kind=\? AND entity_id=\?\)/.test(row)),plan.join('\n'));
  assert.ok(!plan.some(row=>/SCAN society_entities/.test(row)),plan.join('\n'));
  assert.equal(f.db.prepare("SELECT count(*) n FROM society_entities WHERE kind='people'").get().n,20002);
  // One wrong/missing formal city-sector slot invalidates admission.
  f.db.prepare("DELETE FROM society_entities WHERE kind='firms' AND entity_id='755'").run();
  assert.equal((await f.read(f.a)).code,'state-invalid');
 }finally{f.db.close()}
});

test('normalized scene rejects a changed CID or epoch after the external clock check, even at unchanged version',async()=>{
 const f=await setup();try{
  normalize(f);
  const original=f.env.WORLD_CLOCK.fetch;
  let calls=0;
  f.env.WORLD_CLOCK.fetch=()=>{
   if(++calls===2)f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','different-cid') WHERE kind='people' AND entity_id=?").run(f.a.id);
   return original()
  };
  assert.equal((await f.read(f.a)).code,'state-changed');
  calls=0;
  f.env.WORLD_CLOCK.fetch=()=>{
   if(++calls===2)f.db.prepare("UPDATE society_receipts SET world_ms=world_ms+1 WHERE request_id='national-initial-world.formal.v2'").run();
   return original()
  };
  assert.equal((await f.read(f.a)).code,'state-changed');
 }finally{f.db.close()}
});

test('session revoked by the final clock read cannot produce a scene frame',async()=>{
 const f=await setup();try{
  normalize(f);
  const original=f.env.WORLD_CLOCK.fetch;
  let calls=0;
  f.env.WORLD_CLOCK.fetch=()=>{
   if(++calls===2)f.db.prepare("DELETE FROM sessions").run();
   return original()
  };
  assert.equal((await f.read(f.a)).code,'session-changed')
 }finally{f.db.close()}
});

test('legacy person must be a JSON object, not a string containing another JSON document',async()=>{
 const f=await setup();try{
  f.state.people[f.a.id]=JSON.stringify(f.state.people[f.a.id]);f.save();
  assert.equal((await f.read(f.a)).code,'character-required')
 }finally{f.db.close()}
});

test('refuse initialization, actor and firm records newer than the checked world head',async()=>{
 const f=await setup();try{
  f.save(1);
  assert.equal((await f.read(f.a)).code,'epoch-required');
  normalize(f);
  const stamp=f.db.prepare('UPDATE society_receipts SET world_ms=?');
  stamp.run(now+1);
  assert.equal((await f.read(f.a)).code,'epoch-required');
  stamp.run(now);
  const change=f.db.prepare('UPDATE society_entities SET revision=? WHERE kind=? AND entity_id=?');
  change.run(5,'people',f.a.id);
  assert.equal((await f.read(f.a)).code,'character-required');
  change.run(3,'people',f.a.id);
  change.run(5,'firms','755');
  assert.equal((await f.read(f.a)).code,'state-invalid');
  change.run(3,'firms','755');
  assert.equal((await f.read(f.a)).ok,true)
 }finally{f.db.close()}
});
