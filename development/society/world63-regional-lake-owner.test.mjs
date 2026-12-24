import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {readMotionHostScene} from './world63-motion-host.mjs';
import {width} from '../../site/city2d-region.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {hash} from './worker.mjs';
import {RegionalMotionWithLake,withRegionalLakeMotion,lakePath} from './world63-regional-lake-owner.mjs';
import {regionalMotionPath,regionalMotionName} from './world63-regional-motion-owner.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function setup(t){
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1802480205842,clock={worldMs:start,paused:true,rate:0,revision:1};
 const external={complete:true,blocked:false,keys:[]};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)},WORLD63_REGION_MOTION_ROLLOUT:'pilot-approved-v1',
  WORLD63_SCENE_SOURCE:{async fetch(req){const k=await req.json();
   assert.equal(req.headers.has('cookie'),false);external.keys.push(k);
   return Response.json({...k,version:7,coverage:{vehicles:true,parked:true,pedestrians:true,closures:external.complete,seats:true},
    vehicles:[],parked:[],pedestrians:[],closures:external.blocked?[{id:'authority:shore',x,y,c:1,s:0,halfLength:50,halfWidth:50,level:'surface'}]:[],occupiedSeats:[]});
  }}});
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));
 const [actor,other]=await Promise.all([guest(db),guest(db)]);const cid='lake-pilot';
 for(const p of [actor,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const {state,version,previous}=await readState(env.XILE_DB);
 Object.assign(state.people[actor.id],{cid,generation:3,health:6,vitals:{natural:4}});
 state.people[other.id].cid='other';await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 Object.assign(clock,{paused:false,rate:50,revision:3,protocol:'world63-dual-phase-v1',motionMs:0});
 Object.assign(env,{WORLD63_MOTION_PILOT_UID:actor.id,WORLD63_MOTION_PILOT_CID:cid,WORLD63_MOTION_PILOT_GENERATION:'3'});
 const approve=()=>Object.assign(env,{WORLD63_LAKE_ROLLOUT:'single-nonfatal-trial-v1',
  WORLD63_LAKE_PILOT_UID:actor.id,WORLD63_LAKE_PILOT_CID:cid,WORLD63_LAKE_PILOT_GENERATION:'3'});
 const jobs=[],stored={alarm:null},ctx={waitUntil:p=>jobs.push(p),storage:{
  async setAlarm(v){stored.alarm=v},async getAlarm(){return stored.alarm},async deleteAlarm(){stored.alarm=null}}};
 let controller=new RegionalMotionWithLake(ctx,env);
 const names=[];env.WORLD63_REGION_OWNER={idFromName(n){names.push(n);return n},get(n){
  assert.equal(n,regionalMotionName);return {fetch:r=>controller.fetch(r)}}};
 const gateway=withRegionalLakeMotion({fetch:()=>new Response('unrelated')});
 const call=(path=lakePath,body=null,p=actor)=>gateway.fetch(new Request('https://test.invalid'+path,{
  method:body?'POST':'GET',headers:{cookie:'__Host-xile_session='+p.token,'content-type':'application/json',
   origin:'https://test.invalid','X-Xile-Map-Mode':'national-63'},body:body?JSON.stringify(body):undefined}),env,ctx);
 const x=(coreI+1)*width+420,y=streetTop(coreJ+1)+343;
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const sample=await controller.getHost({uid:actor.id,cid,generation:3});
 const world=readMotionHostScene(sample).world;
 const digest=await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',world.busGroundRevision?.()??0,apricotLines,apricotTiming]));
 const plant=()=>db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(actor.id,cid,3,
  epoch.request_id+':'+epoch.world_ms,digest,3,0,'fixture:prior-authoritative-step',start,0,x,y);
 const tick=(dt=150)=>{clock.motionMs+=dt;clock.worldMs+=dt*50};
 const pose=()=>db.prepare('SELECT seq,x,y FROM world63_bus_motion WHERE uid=?').get(actor.id);
 const vital=async()=>(await readState(env.XILE_DB)).state.people[actor.id].health;
 return {env,call,ctx,db,jobs,stored,approve,external,names,actor,other,plant,tick,pose,vital,x,y,
  restart:()=>{controller=new RegionalMotionWithLake(ctx,env)},alarm:()=>controller.alarm()};
}

test('same physical owner: bus rollout is not lake permission; wrong trial life, client coordinates and missing committed foot cannot bootstrap a swimmer',async t=>{
 const f=await setup(t);
 assert.equal((await f.call()).status,404);assert.equal(f.names.length,0);
 f.approve();f.env.WORLD63_LAKE_PILOT_GENERATION='1';assert.equal((await f.call()).status,404);
 f.approve();assert.equal((await f.call(lakePath,null,f.other)).status,403);
 const missing=await f.call();assert.equal((await missing.json()).code,'missing-foot');
 f.plant();const r=await f.call();assert.equal((await r.json()).zone,'deep');
 assert.equal((await f.call(lakePath,{op:'help',sequence:0,x:f.x})).status,400);
 assert.ok(f.names.every(n=>n===regionalMotionName));assert.equal(f.pose().seq,0);
});

test('actual lake + SQLite + committed source: deny incomplete and occupied frames, share lane, resume from same life after restart without retroactive injury',async t=>{
 const f=await setup(t);f.approve();f.plant();
 const steer=()=>f.call(lakePath,{op:'steer',direction:'hold',sequence:f.pose().seq});
 const disconnect=()=>f.call(lakePath,{op:'disconnect',sequence:f.pose().seq});
 f.external.complete=false;assert.equal((await steer()).status,503);assert.equal(f.jobs.length,0);f.tick();
 assert.equal(f.pose().seq,0);assert.equal(await f.vital(),6);
 f.external.complete=true;f.external.blocked=true;assert.equal((await steer()).status,202);
 await f.jobs.at(-1);assert.equal(f.pose().seq,0);assert.ok(f.external.keys.length>=2);
 f.external.blocked=false;assert.equal((await steer()).status,202);
 assert.equal((await f.call(regionalMotionPath)).status,409);
 await f.alarm();assert.ok(Number.isFinite(f.stored.alarm));
 for(let i=0;i<40&&f.pose().seq===0;i++)await delay(50);
 assert.equal(f.pose().seq,1);assert.equal((await disconnect()).status,200);await f.jobs.at(-1);
 const old=f.pose(),hp=await f.vital();f.tick(5000);f.restart();
 assert.equal((await (await f.call()).json()).sequence,old.seq);
 assert.equal((await steer()).status,202);
 for(let i=0;i<40&&f.pose().seq===old.seq;i++)await delay(50);
 assert.deepEqual({...f.pose()},{...old,seq:old.seq+1});assert.equal(await f.vital(),hp);
 assert.equal((await disconnect()).status,200);await f.jobs.at(-1);
});

test('ongoing run loses its snapshot authority: no lake receipt, damage or persisted cookie; disconnect still works',async t=>{
 const f=await setup(t);f.approve();f.plant();
 const post=(op)=>f.call(lakePath,{op,sequence:f.pose().seq,...(op==='steer'?{direction:'hold'}:{})});
 assert.equal((await post('steer')).status,202);
 f.external.complete=false;f.tick();await f.jobs.at(-1);
 assert.equal(f.pose().seq,0);assert.equal(await f.vital(),6);
 assert.equal(f.db.prepare("SELECT count(*) AS n FROM society_receipts WHERE request_id LIKE 'lake:%'").get().n,0);
 f.external.complete=true;assert.equal((await post('steer')).status,202);
 f.external.complete=false;assert.equal((await post('disconnect')).status,200);
 f.tick();await f.jobs.at(-1);assert.equal(f.pose().seq,0);assert.deepEqual(Object.keys(f.stored),['alarm']);
});

test('actual regional owner carries a critically fatigued swimmer to dry ground; care occurs once and refresh cannot award it again',async t=>{
 const f=await setup(t);f.approve();f.plant();
 const before=f.pose();
 const info=async()=>await (await f.call()).json();
 assert.equal((await info()).zone,'deep');
 const start=await f.call(lakePath,{op:'steer',direction:'hold',sequence:before.seq});
 assert.equal(start.status,202);
 // Advance the test binding only after the previous REAL controller frame
 // committed. No client supplies time, route, result, assistance or position.
 let last=before.seq,minimum=await f.vital(),final=null;
 for(let n=0;n<98;n++){
  f.tick();
  for(let i=0;i<100&&f.pose().seq===last;i++)await delay(20);
  const here=f.pose();assert.equal(here.seq,last+1,'exactly one real frame');
  last=here.seq;
  minimum=Math.min(minimum,await f.vital());assert.ok(minimum>=1);
  const state=await info();if(!state.running){final=state;break}
 }
 await f.jobs.at(-1);
 assert.equal(minimum,1);assert.equal(final?.reason,'ashore');assert.equal(final.zone,'dry');
 assert.equal(await f.vital(),36);const saved=f.pose();
 assert.notDeepEqual([saved.x,saved.y],[before.x,before.y]);
 f.restart();assert.equal((await info()).zone,'dry');
 assert.equal((await f.call(lakePath,{op:'help',sequence:saved.seq})).status,409);
 assert.equal(await f.vital(),36);assert.deepEqual(f.pose(),saved);
});
