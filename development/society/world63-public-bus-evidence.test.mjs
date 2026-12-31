import test from 'node:test';import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';import {create,act,advance} from './model.mjs';import {writeState} from './storage.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';import {createScheduledPublicBusReader} from './world63-public-bus-evidence.mjs';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {streetStops} from '../../site/city2d-geometry.js';
import {options} from '../../site/city2d-works.js';import {coreX,coreY,blockKey} from '../../site/city2d-grid.js';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';

const formEpoch='national-initial-world.formal.v1';
async function setup(t){
 const env=sandbox(),s=create(0);t.after(()=>env.db.close());
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',formEpoch,'initial-national-world',0,1,0);
 let version=0,c={protocol:dualPhaseV1,paused:false,rate:50,revision:3,motionMs:1,worldMs:50},hook=null;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{async fetch(){
  if(hook)await hook();return Response.json(c)
 }}});
 const save=async()=>env.XILE_DB.batch(writeState(env.XILE_DB,s,++version));
 const phase=ms=>{c={...c,motionMs:ms,worldMs:ms*50};return key()};
 const key=()=>({epoch:formEpoch+':0',revision:c.revision,worldVersion:version,motionMs:c.motionMs,worldMs:c.worldMs,vehicleId:null});
 await save();
 return {env,s,save,key,phase,setClock:q=>{c={...c,...q}},setHook:q=>{hook=q}};
}
test('official Federal 1 schedule supplies one actual modeled vehicle, not regional coverage or seats',async t=>{
 const f=await setup(t),read=createScheduledPublicBusReader(f.env);
 const changes=f.env.db.prepare('SELECT total_changes() n').get().n;
 const first=await read(f.key());assert.ok(first);assert.equal(first.complete,false);
 assert.equal(first.evidence,'certified-timetable-pose');
 assert.equal(first.vehicles.length,1);
 const before=first.vehicles[0];assert.equal(before.id,'federal-avenue-bus:01:vehicle');
 assert.equal(before.route,'federal-avenue-bus:01');assert.equal(before.mode,'公交');
 assert.deepEqual([before.x,before.y,before.halfLength,before.halfWidth],[7890416,8343764,120,30]);
 assert.equal(before.stopped,true);
 for(const phase of [9001,10000,20000,100000]){
  const next=await read(f.phase(phase));
  assert.ok(next);const q=next.vehicles[0];
  assert.equal(q.id,before.id);assert.equal(q.cycle,0);assert.notEqual(q.x,before.x);
  assert.equal(next.groundRevision,first.groundRevision);
 }
 assert.equal((await read(f.key(),{left:0,right:100,top:0,bottom:100})).vehicles.length,0);
 assert.equal((await read(f.key(),{left:0,right:100,top:0,bottom:100})).complete,false);
 assert.equal(await read({...f.key(),epoch:'other'}),null);
 assert.equal(await read({...f.key(),motionMs:f.key().motionMs+1}),null);
 assert.equal(await read({...f.key(),motionMs:f.key().motionMs-251,worldMs:f.key().worldMs-12550}),null);
 assert.equal(await read({...f.key(),worldMs:f.key().worldMs+1}),null);
 // At the boundary acceptance requires zero further elapsed time.
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 assert.ok(await read({...f.key(),motionMs:f.key().motionMs-250,worldMs:f.key().worldMs-12500}));
 assert.equal(f.env.db.prepare('SELECT total_changes() n').get().n,changes);
 assert.equal(await read({...f.key(),revision:4}),null);
 assert.equal(await read({...f.key(),worldVersion:0}),null);
 f.setClock({paused:true,rate:0});assert.equal(await read(f.key()),null);
});
test('committed road order changes invalidate old scene version and force a fresh public route survey',async t=>{
 const f=await setup(t),read=createScheduledPublicBusReader(f.env);
 const old=f.key(),before=await read(old);assert.ok(before);
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const spot={room:'street',x:coreX+160,y:coreY+200},choice=options(w,spot.x,spot.y,0).find(q=>q.road==='walk');
 assert.ok(choice);
 assert.equal(act(f.s,'local-tester',{type:'works',op:'apply',i:choice.i,j:choice.j,kind:'walk',slot:4,revision:0},null,spot),-90);
 await f.save();
 assert.equal(await read(old),null);assert.ok(await read(f.key()));
 const job=f.s.works[choice.key+'-4'];advance(f.s,job.until);await f.save();
 const phase=Math.ceil(f.s.now/50)+1;f.phase(phase);const during=f.key();assert.ok(await read(during));
 advance(f.s,job.until);await f.save();f.phase(Math.ceil(f.s.now/50)+1);
 const after=await read(f.key());assert.ok(after);assert.equal(after.complete,false);
 assert.notEqual(after.groundRevision,before.groundRevision);
 assert.equal(await read(during),null);
 assert.equal(after.vehicles[0].id,before.vehicles[0].id);
 assert.equal((await readMunicipalRoadGround(f.env.XILE_DB,f.key())).records[choice.key+'-4'].phase,'done');
 // A closure on an actual surveyed Federal turn must not return an old
 // nominal pose compiled on the previous topology. This is a valid
 // committed ledger shape in the isolated SQLite fixture, not production.
 const i=9392,j=11587,key=blockKey(i,j);
 f.s.works[key+'-4']={key,i,j,slot:4,kind:'walk',phase:'done',number:99};
 await f.save();
 assert.equal(await read(f.key()),null);
});
test('a clock or committed ground change during cold survey is not a valid returned frame',async t=>{
 const f=await setup(t),read=createScheduledPublicBusReader(f.env),k=f.key();let samples=0;
 f.setHook(()=>{if(++samples===2)f.setClock({revision:4})});
 assert.equal(await read(k),null);
 f.setClock({revision:3});samples=0;
 f.setHook(async()=>{if(++samples===2)await f.save()});
 assert.equal(await read(k),null);
});

test('a caller reusing its viewport or frame cannot relabel a bus after an await',async t=>{
 const f=await setup(t),read=createScheduledPublicBusReader(f.env);
 const key=f.key(),bounds={left:0,right:100,top:0,bottom:100};
 f.setHook(()=>{
  key.worldMs=500000;key.motionMs=10000;key.worldVersion=2;
  bounds.right=9000000;bounds.bottom=9000000;
 });
 const answer=await read(key,bounds);
 assert.ok(answer);
 assert.deepEqual([answer.worldMs,answer.motionMs,answer.worldVersion],[50,1,1]);
 assert.deepEqual(answer.vehicles,[]);
 assert.equal(answer.complete,false);
 assert.equal(await read(null),null);
 assert.equal(await read(f.key(),null),null);
});
test('clock reversal inside the window, changed rate and a late ground commit invalidate the frame',async t=>{
 const f=await setup(t),read=createScheduledPublicBusReader(f.env);
 const key=f.key();
 for(const phase of ['reversed','rate','expired','commit']){
  let sample=0;
  f.setClock({motionMs:1,worldMs:50,rate:50});
  f.setHook(async()=>{
   sample++;
   if(phase==='reversed'&&sample===1)f.setClock({motionMs:4,worldMs:200});
   if(phase==='reversed'&&sample===2)f.setClock({motionMs:2,worldMs:100});
   if(phase==='rate'&&sample===2)f.setClock({rate:1.5});
   if(phase==='expired'&&sample===3)f.setClock({motionMs:252,worldMs:12600});
   if(phase==='commit'&&sample===3)await f.save();
  });
  assert.equal(await read(key),null,phase);
  assert.equal(sample,['reversed','rate'].includes(phase)?2:3,phase);
 }
});

test('final sample rejects replacement epoch at the same world version',async t=>{
 const f=await setup(t),read=createScheduledPublicBusReader(f.env);
 let calls=0;
 f.setHook(()=>{
  if(++calls===3)f.env.db.prepare("UPDATE society_receipts SET world_ms=world_ms+1 WHERE actor='' AND request_id=?").run(formEpoch);
 });
 assert.equal(await read(f.key()),null);
 assert.equal(calls,3);
});
test('final road read cannot consume more than the remaining motion window',async t=>{
 const f=await setup(t),read=createScheduledPublicBusReader(f.env),key=f.key();
 assert.ok(await read(key));
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 const prepare=f.env.XILE_DB.prepare.bind(f.env.XILE_DB);
 let calls=0;
 f.env.XILE_DB.prepare=sql=>{
  if(++calls===3)t.mock.timers.tick(2);
  return prepare(sql);
 };
 f.phase(250);
 assert.equal(await read(key),null);
 assert.equal(calls,3);
});
