import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {readState,writeState} from './storage.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readPublicPresenceObservations} from './world63-public-presence-observations.mjs';
import {sceneSurface} from './world63-bus-surface.mjs';

async function setup(t){
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const now=1802480205842,clock={worldMs:now,rate:0,revision:1,paused:true};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const a=await guest(db),b=await guest(db);
 for(const p of [a,b])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:now,revision:1})).ok);
 const {state,version,previous}=await readState(env.XILE_DB);
 Object.assign(state.people[a.id],{cid:'actual-isolated-a',generation:1,health:100});
 Object.assign(state.people[b.id],{cid:'actual-isolated-b',generation:1,health:100});
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 Object.assign(clock,{worldMs:now+50000,motionMs:1000,revision:3,rate:50,paused:false,protocol:'world63-dual-phase-v1'});
 const epoch=await readWorld63Epoch(env.XILE_DB),app=world63OwnerEntry({});
 const key=()=>({epoch:epoch.request_id+':'+epoch.world_ms,worldMs:clock.worldMs,motionMs:clock.motionMs,revision:clock.revision,
  worldVersion:db.prepare('SELECT version FROM society_world').get().version,vehicleId:null});
 const bounds={left:7947900,right:7948600,top:8328400,bottom:8329000};
 function post(p,data,origin='https://fixture.invalid'){
  return app.fetch(new Request('https://fixture.invalid/api/world/world63/society/presence',{method:'POST',
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+p.token},body:JSON.stringify(data)}),env)
 }
 const read=(k=key(),b=bounds)=>readPublicPresenceObservations(env,k,b);
 const enable=()=>env.WORLD63_PUBLIC_PRESENCE_OBSERVATIONS='read-only-diagnostic-v1';
 return {env,db,a,b,clock,key,bounds,post,read,enable,epoch};
}
test('two actual authenticated public presence API clients yield only observed positions, no physical collision authority even with plausible client-forged jump',async t=>{
 const f=await setup(t),a={room:'street',x:7948180,y:8328836},b={room:'street',x:7948300,y:8328836};
 assert.equal((await f.post(f.a,a)).status,200);assert.equal((await f.post(f.b,b)).status,200);
 assert.equal(await f.read(),null);f.enable();
 let part=await f.read();assert.ok(part);
 assert.equal(part.complete,false);assert.equal(part.coverage.pedestrians,false);assert.equal(part.pedestrians,null);
 assert.deepEqual(part.observations.map(({x,y})=>[x,y]),[[a.x,a.y],[b.x,b.y]]);
 assert.ok(part.observations.every(x=>x.authority==='client-heartbeat-only'));
 assert.ok(!JSON.stringify(part).includes(f.a.id)&&!JSON.stringify(part).includes(f.b.id));
 // Current formal API authenticates and stores any in-range integer hints,
 // regardless of actual traversal. Never reinterpret them as physical feet.
 const forged={room:'street',x:7948500,y:8328450};
 assert.equal((await f.post(f.a,forged)).status,200);
 assert.deepEqual(Object.values(f.db.prepare('SELECT x,y FROM society_presence WHERE actor=?').get(f.a.id)),[forged.x,forged.y]);
 part=await f.read();assert.ok(part.observations.some(o=>o.x===forged.x));
 assert.equal(part.pedestrians,null);
 const surface=sceneSurface(async k=>({...k,version:1,vehicles:[],parked:[],closures:[],occupiedSeats:[],
   coverage:{vehicles:true,parked:true,pedestrians:part.coverage.pedestrians,closures:true,seats:true},pedestrians:part.pedestrians}));
 assert.equal(await surface({epoch:{id:f.epoch.request_id,at:f.epoch.world_ms},expectedVersion:f.key().worldVersion,clock:f.clock},null),null);
 assert.equal((await f.post(f.a,{room:'street',x:-1,y:0})).status,409);
 assert.equal((await f.post(f.a,a,'https://wrong.invalid')).status,403);
});
test('leave, indoor, expired session, stale/future wall sample and generation transition remove observations without certifying an empty street',async t=>{
 const f=await setup(t);f.enable();
 const a={room:'street',x:7948180,y:8328836};
 assert.equal((await f.post(f.a,a)).status,200);
 assert.equal((await f.post(f.b,{room:'district-0-0:1',x:10,y:12})).status,200);
 assert.equal((await f.read()).observations.length,1);
 assert.equal((await f.post(f.a,{leave:true})).status,200);
 const empty=await f.read();assert.deepEqual(empty.observations,[]);assert.equal(empty.pedestrians,null);
 assert.equal((await f.post(f.a,a)).status,200);
 f.db.prepare("UPDATE society_presence SET seen=? WHERE actor=?").run(Date.now()-6000,f.a.id);
 assert.equal((await f.read()).observations.length,0);
 f.db.prepare("UPDATE society_presence SET seen=? WHERE actor=?").run(Date.now()+60000,f.a.id);
 assert.equal((await f.read()).observations.length,0);
 assert.equal((await f.post(f.a,a)).status,200);
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2,'$.cid','second-life') WHERE entity_id=?").run(f.a.id);
 assert.equal((await f.read()).observations.length,0);
 // Existing API still allows authenticated visual heartbeat after role edit;
 // lack of a per-sample life proof keeps even new generation 2 out.
 assert.equal((await f.post(f.a,a)).status,200);
 assert.equal((await f.read()).observations.length,0);
 assert.equal((await f.post(f.b,a)).status,200);assert.equal((await f.read()).observations.length,1);
 f.db.prepare('DELETE FROM sessions WHERE user_id=?').run(f.b.id);assert.equal((await f.read()).observations.length,0);
});
test('read must share current epoch, world head and dual-phase clock; unbounded requests and paused state fail',async t=>{
 const f=await setup(t);f.enable();await f.post(f.a,{room:'street',x:7948180,y:8328836});
 const k=f.key();
 assert.ok(await f.read(k));
 for(const mismatch of [{epoch:'different'},{worldVersion:k.worldVersion+1},{revision:k.revision+1},
  {motionMs:k.motionMs+1},{worldMs:k.worldMs-10000}])assert.equal(await f.read({...k,...mismatch}),null);
 assert.equal(await f.read(k,{...f.bounds,right:f.bounds.right+100000}),null);
 Object.assign(f.clock,{paused:true,rate:0});assert.equal(await f.read(k),null);
});

test('session revocation between same-head reads invalidates the changed projection, even though no authoritative physical vector exists',async t=>{
 const f=await setup(t);f.enable();await f.post(f.a,{room:'street',x:7948180,y:8328836});
 const k=f.key(),original=f.env.WORLD_CLOCK.fetch;let reads=0;
 f.env.WORLD_CLOCK.fetch=()=>{
  if(++reads===2)f.db.prepare('DELETE FROM sessions WHERE user_id=?').run(f.a.id);
  return original()
 };
 assert.equal(await f.read(k),null);assert.equal(f.key().worldVersion,k.worldVersion);
 f.env.WORLD_CLOCK.fetch=original;
 const now=await f.read(k);assert.deepEqual(now.observations,[]);assert.equal(now.pedestrians,null);
});


test('input mutation cannot change the requested area or the returned clock coordinates',async t=>{
 const f=await setup(t);f.enable();
 await f.post(f.a,{room:'street',x:7948180,y:8328836});
 const key=f.key(),bounds={...f.bounds},original=f.env.WORLD_CLOCK.fetch;
 const {epoch,revision,worldVersion,motionMs,worldMs}=key;
 f.env.WORLD_CLOCK.fetch=()=>{
  key.worldMs+=50000;
  bounds.left=7948400;
  return original()
 };
 const part=await f.read(key,bounds);
 assert.deepEqual(part.currentKey,{epoch,revision,worldVersion,motionMs,worldMs});
 assert.equal(part.observations.length,1);
 assert.equal(part.pedestrians,null);
});
test('a session expiring naturally between the two snapshots no longer qualifies',async t=>{
 const f=await setup(t);f.enable();
 await f.post(f.a,{room:'street',x:7948180,y:8328836});
 let at=Date.now(),reads=0;
 t.mock.method(Date,'now',()=>at);
 f.db.prepare('UPDATE sessions SET expires_at=? WHERE user_id=?').run(new Date(at+50).toISOString(),f.a.id);
 const original=f.env.WORLD_CLOCK.fetch;
 f.env.WORLD_CLOCK.fetch=()=>{if(++reads===2)at+=100;return original()};
 assert.equal(await f.read(),null);
 assert.equal(reads,2);
});
test('late clock drift, a backwards motion sample and a backwards wall sample fail closed',async t=>{
 const f=await setup(t);f.enable();
 const key=f.key(),original=f.env.WORLD_CLOCK.fetch;
 let at=Date.now();
 t.mock.method(Date,'now',()=>at);
 for(const fault of ['drift','backwards','wall']){
  let reads=0;
  f.env.WORLD_CLOCK.fetch=()=>{
   const step=++reads===3;
   if(step&&fault==='wall')at--;
   const dt=fault==='wall'?0:step?(fault==='drift'?251:1):2;
   return Response.json({...f.clock,motionMs:key.motionMs+dt,worldMs:key.worldMs+dt*f.clock.rate})
  };
  assert.equal(await f.read(key),null);
  assert.equal(reads,3);
 }
 f.env.WORLD_CLOCK.fetch=original;
});

test('a world revision change during the final clock check invalidates the snapshot',async t=>{
 const f=await setup(t);f.enable();
 const key=f.key(),original=f.env.WORLD_CLOCK.fetch;
 let reads=0;
 f.env.WORLD_CLOCK.fetch=()=>{
  if(++reads===3)f.db.prepare('UPDATE society_world SET version=version+1 WHERE singleton=1').run();
  return original()
 };
 assert.equal(await f.read(key),null);
 assert.equal(reads,3);
});
