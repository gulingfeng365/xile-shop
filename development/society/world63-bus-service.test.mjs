import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';

import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';



import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {createWorld63BusService} from './world63-bus-service.mjs';
import {createWorld63MotionHost,readPrivateBusFeet,withPrivateBusFeet} from './world63-motion-host.mjs';
import {RegionalMotionOwner,regionalMotionPath,regionalMotionName,withRegionalMotion} from './world63-regional-motion-owner.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {worksOrder,settleWorks} from './works.mjs';
import {options as civicRoadOptions} from '../../site/city2d-works.js';
import {capitals} from '../../site/city2d-cities.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
for(const offline of [false,true,'durable'])test((offline==='durable'?'durable alarm ':offline?'offline ':'online ')+'R348 pinned address, real street, platform, same-session refresh, verified door and alighting via isolated requests',async t=>{
 const durable=offline==='durable';
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));

 const [player,other]=await Promise.all([guest(db),guest(db)]);
 const reopened={id:player.id,token:crypto.randomUUID()};
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopened.token),player.id);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);

 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const time=motionMs=>Object.assign(clock,{motionMs,worldMs:start+Math.floor(motionMs*1.5),
  protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3});
 db.exec(`CREATE TABLE shop_admins(uid);
 CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 db.exec('CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,current_json TEXT)');
 db.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8'));
 const registration={op:'confirm',choice:{state:0,city:0,ward:0},members:[],
  stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const layoutScript=fileURLToPath(new URL('../../tools/city2d-birth-layouts.mjs',import.meta.url));
 const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layoutScript],{encoding:'utf8'}));
 const catalog=addresses.map(a=>a.slice(0,6)),layouts={index:addresses.map(a=>a[6]),plans};
 const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
 assert.equal(sha(catalog),'b4f7771fafffe3de2bf8a870d9c4516406e330e0be449d1115b1740053b2af18');
 assert.equal(sha(layouts),'f88fe476fa54a220ecff7ec6e606873ef0ce43e274437fcc8cc8e1af019c01a5');
 registration.choice.ward=5;
 const home=await(await enrollBirth(env,player.id,registration,catalog,layouts)).json();
 assert.deepEqual([home.home.x,home.home.y],[7948180,8328836]);
 const policy=apricotTiming[6],route=apricotLines[6].runs[5].key;
 const opens=policy.offset+policy.period+766901,arrival=policy.offset+policy.period+919071;
 let blocked=false;
 const config={world:w,db:env.XILE_DB,numbers:[7],readSurface:f=>({
  complete:true,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true},occupiedSeats:[],epoch:f.epoch.id+':'+f.epoch.at,revision:f.clock.revision,worldVersion:f.expectedVersion,
  motionMs:f.clock.motionMs,version:1,
  bodies:blocked?[{x:7949032,y:8330045,c:1,s:0,halfLength:12,halfWidth:12}]:[]})};
 let complete=true;
 const occupiedSeats=Array.from({length:34},(_,i)=>'v-city:'+(i+3));
 const external=key=>({
  ...key,version:2,coverage:{vehicles:true,parked:true,pedestrians:true,closures:complete,seats:true},
  vehicles:[],parked:[],pedestrians:[],
  closures:blocked?[{id:'work',level:'surface',x:7949032,y:8330045,c:1,s:0,halfLength:12,halfWidth:12}]:[],
  occupiedSeats:key.vehicleId?occupiedSeats:[]
 });
 let alarmAt=null;
 const storage={async getAlarm(){return alarmAt},async setAlarm(at){alarmAt=at},async deleteAlarm(){alarmAt=null}};
 let owner=offline&&!durable&&createWorld63MotionHost({world:w,db:env.XILE_DB,numbers:[7],readExternalSnapshot:external});
 if(durable){
  Object.assign(env,{WORLD63_REGION_MOTION_ROLLOUT:'pilot-approved-v1',WORLD63_MOTION_PILOT_UID:player.id,
   WORLD63_MOTION_PILOT_CID:'actual-cid',WORLD63_MOTION_PILOT_GENERATION:'1',
   WORLD63_SCENE_SOURCE:{fetch:async request=>{
    assert.equal(request.headers.has('cookie'),false);
    assert.equal(new URL(request.url).hostname,'scene.internal');
    return Response.json(external(await request.json()))
   }}});
  owner=new RegionalMotionOwner({storage},env);
  const router=withRegionalMotion({fetch:()=>new Response('existing')});
  const request=new Request('https://fixture.invalid'+regionalMotionPath,{headers:{'X-Xile-Map-Mode':'national-63'}});
  assert.equal((await router.fetch(request,{...env,WORLD63_REGION_MOTION_ROLLOUT:''})).status,404);
  assert.equal((await router.fetch(request,env)).status,503);
  env.WORLD63_REGION_OWNER={idFromName(name){assert.equal(name,regionalMotionName);return 'scoped-object'},get(id){
   assert.equal(id,'scoped-object');return {fetch:req=>owner.fetch(req)}
  }};
  assert.equal((await router.fetch(new Request('https://fixture.invalid/ordinary'),env)).status,200);
  assert.equal((await router.fetch(request,env)).status,403);
 }
 let service=durable?(req=>owner.fetch(req)):offline?owner.handle:createWorld63BusService(config);
 const origin='https://fixture.invalid';
 const call=async(msg,p=player,site=origin)=>{
  const req=new Request(origin+(durable?regionalMotionPath:'/bus?uid=ignored&x=1&y=0'),{
   headers:{cookie:'__Host-xile_session='+p.token,origin:site,'content-type':'application/json','X-Xile-Map-Mode':'national-63'},
   ...(msg?{method:'POST',body:JSON.stringify(msg)}:{})});
  const res=await service(req,env);
  assert.equal(res.headers.get('Cache-Control'),'private, no-store');
  return res.json();
 };
 time(opens-75000);
 assert.equal((await call()).ok,false);
 assert.equal((await call({op:'place',x:1,y:1})).code,'invalid-intent');
 assert.equal((await call({op:'place'},player,'https://wrong.invalid')).code,'origin-or-content');
 assert.equal((await call({op:'place'})).ok,true);
 assert.equal((await call({op:'place'})).ok,false);
 assert.equal((await call({op:'wait',sequence:1,route})).ok,false);
 assert.equal((await call({op:'board',sequence:1,route,doorOpen:true})).ok,false);
 let seq=0;
 for(const [direction,n] of [['east',40],['south',92],['east',21],['south',5],['east',2],['south',3],['east',3],['south',1],['east',5]]){
  for(let i=0;i<n;i++){
   time(clock.motionMs+400);
   const move={op:'step',direction,sequence:++seq};
   const result=await call(move);
   assert.ok(result.ok,'step '+seq+': '+JSON.stringify(result));
   if(seq===60){
    assert.equal((await call(move)).ok,false);
    assert.equal((await call()).seq,seq);
   }
  }
 }
 assert.equal(seq,172);
 time(clock.motionMs+400);
 const wait={op:'wait',route,sequence:seq+1};
 blocked=true;assert.equal((await call(wait)).ok,false);blocked=false;
 // An admitted peer's actual persisted private footprint is an obstacle even
 // when the external scene source contains no pedestrians.
 const footKey=()=>{
  const own=db.prepare("SELECT world_epoch FROM world63_bus_motion WHERE uid=?").get(player.id);
  return {epoch:own.world_epoch,revision:clock.revision,worldVersion:db.prepare(
   "SELECT version FROM society_world WHERE singleton=1").get().version,
   worldMs:clock.worldMs,motionMs:clock.motionMs,vehicleId:null}
 };
 if(offline){
  const own=db.prepare("SELECT * FROM world63_bus_motion WHERE uid=?").get(player.id);
  db.prepare(`INSERT INTO world63_bus_motion(uid,cid,generation,world_epoch,topology,revision,seq,
    receipt,world_ms,motion_ms,x,y,lease) VALUES(?,?,?,?,?,?,0,?,?,?,?,?,NULL)`)
    .run(other.id,'other-cid',1,own.world_epoch,own.topology,clock.revision,
     'isolated-peer-foot',clock.worldMs,clock.motionMs,7949032,8330045);
  const feet=await readPrivateBusFeet(env.XILE_DB,footKey());
  assert.equal(feet.length,2);
  assert.equal(await readPrivateBusFeet(env.XILE_DB,{...footKey(),worldVersion:footKey().worldVersion+1}),null);
  assert.equal(await readPrivateBusFeet(env.XILE_DB,{...footKey(),motionMs:clock.motionMs-1}),null);
  assert.ok(feet.some(p=>p.actor.uid===other.id&&p.x===7949032&&p.halfWidth===8.25));
  assert.equal((await call(wait)).ok,false);
  db.prepare("UPDATE world63_bus_motion SET x=x+300,y=y+300 WHERE uid=?").run(other.id);
  const key=footKey(),coverage={vehicles:true,parked:true,pedestrians:true,closures:true,seats:true};
  const ext=changes=>({...key,version:2,coverage,vehicles:[],parked:[],pedestrians:[],
   closures:[],occupiedSeats:[],...changes});
  assert.equal((await withPrivateBusFeet(env.XILE_DB,()=>ext({coverage:{...coverage,parked:false}}))(key)),null);
  const otherFoot=(await readPrivateBusFeet(env.XILE_DB,key)).find(p=>p.actor.uid===other.id);
  assert.equal(await withPrivateBusFeet(env.XILE_DB,()=>ext({pedestrians:[{...otherFoot,x:0}]}))(key),null);
  assert.equal((await withPrivateBusFeet(env.XILE_DB,()=>ext({pedestrians:[otherFoot]}))(key)).pedestrians.length,2);
 }
 const standing=await call(wait);
 assert.equal(standing.state,'waiting',JSON.stringify(standing));
 assert.deepEqual([standing.from,standing.to],['清河旧坊','喜乐青峰南街']);
 assert.equal((await call()).state,'waiting');
 if(durable)assert.equal((await call(null,other)).code,'actor-not-authorized');
 else if(offline)assert.equal((await call(null,other)).state,'walking');else assert.equal((await call(null,other)).ok,false);
 const board={op:'board',route,sequence:standing.seq};
 time(opens+1500);
 assert.equal((await call({...board,sequence:seq})).code,'waiting-intent-changed');
 if(offline){
  assert.equal((await call({...board,occupiedSeats:[]})).code,'invalid-intent');
  if(!durable)assert.equal((await owner.onFrame({})).ok,false);
 }
 const first=await call(board);assert.equal(first.doorOpen,false,JSON.stringify(first));
 time(clock.motionMs+60);
 const riding=await call(board);assert.equal(riding.state,'riding',JSON.stringify(riding));
 assert.equal((await call(board)).leaseId,riding.leaseId);
 if(offline){
  assert.equal(db.prepare('SELECT external_count FROM world63_bus_board_evidence').get().external_count,34);
  assert.deepEqual((await readPrivateBusFeet(env.XILE_DB,footKey())).map(p=>p.actor.uid),[other.id]);
 }
 if(durable){
  assert.ok(alarmAt>Date.now());
  // A real isolated conversion in another town rebuilds the national map,
  // but does not invalidate a previously verified unchanged line/lease.
  const {state,version,previous}=await readState(env.XILE_DB),town=capitals.find(c=>c.city===1);
  const spot={room:'street',x:town.i*840+300,y:town.j*720+200};
  const street=civicRoadOptions(w,spot.x,spot.y,town.city).find(b=>b.road==='walk');
  state.now=clock.worldMs-1000000;
  worksOrder(state,{firm:null},{op:'apply',i:street.i,j:street.j,slot:4,kind:'walk',revision:0},spot,assert.ok);
  state.now=clock.worldMs;settleWorks(state,state.now);
  assert.equal(state.works[street.key+'-4'].phase,'done');
  await env.XILE_DB.batch(writeState(env.XILE_DB,state,version+1,previous));
 }
 time(clock.motionMs+20000);
 if(durable){owner=new RegionalMotionOwner({storage},env);service=req=>owner.fetch(req)}
 else service=offline?owner.handle:createWorld63BusService(config);
 const refreshed=await call();
 assert.equal(refreshed.leaseId,riding.leaseId);assert.equal(refreshed.vehicleId,riding.vehicleId);
 assert.notDeepEqual([refreshed.x,refreshed.y],[riding.x,riding.y]);
 assert.equal((await call(null,reopened)).leaseId,riding.leaseId);
 const advance={op:'advance'};
 time(arrival-1);assert.equal((await call(advance)).state,'riding');
 if(offline){
  assert.equal((await call({op:'onFrame'})).code,'invalid-intent');
  time(arrival+2);
  if(durable){
   complete=false;await owner.alarm();
   assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,0);
   assert.ok(alarmAt>Date.now());complete=true;
   const began=performance.now(),fetchClock=env.WORLD_CLOCK.fetch;
   env.WORLD_CLOCK.fetch=()=>{
    time(arrival+2+Math.floor(performance.now()-began));
    return Response.json(clock);
   };
   await owner.alarm();env.WORLD_CLOCK.fetch=fetchClock;
   assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
   assert.equal(alarmAt,null);
   // A repeated alarm rechecks the durable lease and cannot duplicate arrival.
   await owner.alarm();
   assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
   assert.equal(alarmAt,null);
  }else{
  complete=false;assert.equal((await owner.onFrame(env)).ok,false);complete=true;
  // Real private runtime loop, not a browser request. The isolated clock
  // is advanced by the test between samples; no historical frames are invented.
  const cancel=new AbortController(),observations=[];
  const loop=owner.runContinuous(env,{signal:cancel.signal,intervalMs:60,onObservation:r=>{
   observations.push(r);
   if(observations.length===1)time(arrival+62);
   else cancel.abort();
  }});
  assert.equal((await owner.runContinuous(env,{signal:cancel.signal})).code,'host-running');
  assert.deepEqual(await loop,{ok:true,samples:2});
  assert.deepEqual(observations,[{ok:true,sampled:1,opened:0},{ok:true,sampled:1,opened:1}]);
  }
  time(arrival+3600000);
  if(durable){await owner.alarm();assert.equal(alarmAt,null)}else assert.deepEqual(await owner.onFrame(env),{ok:true,sampled:0,opened:0});
  assert.equal((await call(null,reopened)).state,'awaiting-exit');
 }else{
  time(arrival+2);assert.equal((await call(advance)).state,'awaiting-exit');
  time(arrival+62);
 }
 const landed=await call(advance);
 assert.equal(landed.state,'walking',JSON.stringify(landed));assert.equal(landed.stop,standing.to);
 assert.deepEqual([landed.x,landed.y],[(await call()).x,(await call()).y]);
 assert.equal((await call(board)).state,'walking');
 if(offline){
  const feet=await readPrivateBusFeet(env.XILE_DB,footKey());
  const playerFoot=feet.find(p=>p.actor.uid===player.id);
  assert.deepEqual([playerFoot.x,playerFoot.y],[landed.x,landed.y]);
 }
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NOT NULL').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_wait').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});
