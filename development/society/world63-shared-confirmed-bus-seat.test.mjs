import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readConfirmedRideGeometry,apricotResumptionSchema} from './confirmed-bus-rides.mjs';
import {existingMetro2Arrival} from './world63-bus-continuous-evidence.mjs';
import {metro2Action} from './rail-life.mjs';
import {metro2Sample} from '../../site/city2d-corridors.js';
import {sharedConfirmedBusSeat} from './world63-shared-confirmed-bus-seat.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';

test('private scene authority supplies real cookie and persisted CID to replay boarding, recover same seat and commit one arrival',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));
 db.exec('CREATE TABLE authoritative_station_fixture(uid TEXT PRIMARY KEY,x INTEGER,y INTEGER)');
 const [player,other]=await Promise.all([guest(db),guest(db)]);
 const reopened={id:player.id,token:crypto.randomUUID()};
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopened.token),player.id);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const route=compileApricotBus(w),cycle=Math.ceil(start/50/route.cycleMs),begin=cycle*route.cycleMs+1000;
 const motionOrigin=Math.ceil(begin),worldOrigin=start+1500;
 Object.assign(clock,{worldMs:worldOrigin,motionMs:motionOrigin,protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3});
 const advanceTo=motionMs=>Object.assign(clock,{motionMs,worldMs:worldOrigin+Math.floor((motionMs-motionOrigin)*3/2)});
 const at=apricotBusAt(clock.motionMs,route);
 assert.ok(at.stopped);
 assert.equal(blocker('street',at.footX,at.footY,w,true),undefined);
 // Independent trusted fixture commits a station observation, then exposes
 // its certified seat. The timetable alone cannot enter this source.
 db.prepare('INSERT INTO authoritative_station_fixture VALUES(?,?,?)').run(player.id,at.footX,at.footY);
 const proof={receiptId:'fixture-proof',admission:'seated-at-verified-door',uid:player.id,cid:'actual-cid',generation:1,
  route:route.key,vehicleId:route.key,seatId:'seat:04',cycle,from:at.atStop,to:at.nextStop,boardedWorldMs:clock.worldMs,
  topologyVersion:apricotResumptionSchema,geometryDigest:await readConfirmedRideGeometry(route),worldEpoch:epoch.request_id+':'+epoch.world_ms};
 let race=false,mode='continuous';
 const api=sharedConfirmedBusSeat({route,verifiedCurb:({x,y})=>!blocker('street',x,y,w,true),
  observeBoarding(ctx){
   const valid=ctx.actor.uid===player.id&&ctx.eventId===proof.receiptId&&db.prepare('SELECT x,y FROM authoritative_station_fixture WHERE uid=?').get(player.id)?.x===at.footX;
   if(race)db.exec('UPDATE society_world SET version=version+1');
   if(!valid)return null;
   return {...ctx,...(mode==='wrong-context'?{clockRevision:99}:{}),
    source:mode==='timetable'?'timetable-door-only':'world63-committed-motion',
    motion:{walkReceipt:'step-fixture',seatReceipt:'seat-fixture',movementStream:'shared-fixture',
     geometryDigest:proof.geometryDigest,
     foot:{mode:'foot',room:'street',x:at.footX,y:at.footY,sequence:2,worldMs:proof.boardedWorldMs-3,motionMs:motionOrigin-2},
     seat:{mode:'bus-seat',route:proof.route,vehicleId:proof.vehicleId,seatId:proof.seatId,cycle,
      from:proof.from,to:proof.to,sequence:mode==='gap'?4:3,worldMs:proof.boardedWorldMs,motionMs:motionOrigin}}};
  },
  async fencedArrival({actor,point,statement}){
   db.exec('BEGIN IMMEDIATE');
   try{
    if(!statement.first()){db.exec('ROLLBACK');return false}
    db.prepare('UPDATE authoritative_station_fixture SET x=?,y=? WHERE uid=?').run(point.x,point.y,actor.uid);
    db.exec('COMMIT');return true
   }catch(e){db.exec('ROLLBACK');throw e}
  }});
 const req=(p=player)=>new Request('https://fixture.invalid/open-world?cid=wrong&uid='+other.id,{headers:{Cookie:p?'__Host-xile_session='+p.token:''}});
 assert.equal((await api.describe(req(null),env)).code,'sign-in-required');
 assert.equal((await api.acceptVerifiedBoarding(req(other),env,proof.receiptId)).code,'boarding-unproved');
 assert.equal((await api.describe(req(),env)).state,'none');
 for(const bad of ['timetable','gap','wrong-context']){
  mode=bad;
  assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).code,'boarding-unproved');
 }
 mode='continuous';
 race=true;
 assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).ok,false);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
 race=false;
 const joined=await api.acceptVerifiedBoarding(req(),env,proof.receiptId);
 assert.ok(joined.ok&&!joined.replay);
 assert.equal((await api.acceptVerifiedBoarding(req(),env,proof.receiptId)).replay,true);
 assert.equal((await api.describe(req(other),env)).state,'none');
 advanceTo(motionOrigin+15_000);
 const ride=await api.describe(req(reopened),env);
 const pose=apricotBusAt(clock.motionMs,route);
 assert.deepEqual([ride.vehicle.x,ride.vehicle.y],[pose.x,pose.y]);
 assert.equal(pose.atStop,null);
 assert.notEqual(Math.floor(clock.worldMs/50),clock.motionMs,'do not reconstruct the physical motion clock');
 assert.equal(ride.journeyId,joined.leaseId);
 assert.equal(ride.serviceCycle,cycle);assert.equal(ride.state,'riding');
 const changeCid=db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?");
 changeCid.run('changed-cid',player.id);
 assert.equal((await api.describe(req(),env)).state,'none');
 changeCid.run('actual-cid',player.id);
 const physicalArrival=Math.ceil(cycle*route.cycleMs+9000+route.legs[0].travel);
 advanceTo(physicalArrival-1);
 assert.equal((await api.advanceVerifiedTransit(req(reopened),env)).state,'riding');
 advanceTo(physicalArrival);
 const arrived=await api.describe(req(reopened),env);
 assert.equal(arrived.state,'arrived');assert.equal(arrived.motionApplied,false);
 assert.equal(arrived.stop,route.stations[1].name);
 const advanced=await api.advanceVerifiedTransit(req(reopened),env);
 assert.equal(advanced.motionApplied,true);
 assert.deepEqual(Object.values(db.prepare('SELECT x,y FROM authoritative_station_fixture WHERE uid=?').get(player.id)),
  [route.stations[1].footX,route.stations[1].footY]);
 assert.equal(db.prepare('SELECT delivered_motion_ms AS ms FROM world63_confirmed_bus_rides').get().ms,physicalArrival);
 assert.equal((await api.describe(req(),env)).state,'none');
 assert.equal((await api.commitArrival(req(),env)).code,'no-confirmed-ride');
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});

test('existing Metro 2 rejects early or wrong-generation arrivals, consumes one stored trip at its exact existing boundary',()=>{
 const s={now:30000},p={generation:3},service=metro2Sample(s.now);
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 metro2Action(s,p,{op:'board',from:service.from,to:service.to,service:service.id},{room:'metro-0:1',x:420,y:220},check);
 assert.equal(existingMetro2Arrival(p,{worldMs:service.until-1}).ready,false);
 s.now=service.until-1;
 assert.throws(()=>metro2Action(s,p,{op:'arrive',service:service.id},null,check),/尚未到站/);
 assert.equal(existingMetro2Arrival({...p,generation:4},{worldMs:service.until}),null);
 assert.equal(existingMetro2Arrival(p,{worldMs:service.until}).ready,true);
 s.now=service.until;
 assert.equal(metro2Action(s,p,{op:'arrive',service:service.id},null,check)[0],0);
 assert.equal(p.metro2History.id,service.id);
 assert.equal(existingMetro2Arrival(p,{worldMs:service.until}),null);
});

import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {persistentSeatService,surveyedSeatRoute} from './world63-bus-motion.mjs';
test('private motion commits one step, same physical seat and exact exit with stale-frame, obstacle and race rejection',async t=>{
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
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const route=surveyedSeatRoute(w),cycle=Math.ceil(start/50/route.cycleMs),begin=cycle*route.cycleMs+1000;
 const motionOrigin=Math.ceil(begin),worldOrigin=start+1500;
 Object.assign(clock,{worldMs:worldOrigin,motionMs:motionOrigin,protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3});
 const advanceTo=motionMs=>Object.assign(clock,{motionMs,worldMs:worldOrigin+Math.floor((motionMs-motionOrigin)*3/2)});
 const at=apricotBusAt(clock.motionMs,route);
 const req=(p=player)=>new Request('https://fixture.invalid/open-world?cid=wrong&uid='+other.id,{headers:{Cookie:p?'__Host-xile_session='+p.token:''}});
 const digest=await readConfirmedRideGeometry(route),epochId=epoch.request_id+':'+epoch.world_ms;
 const actorState=()=>db.prepare('SELECT * FROM world63_bus_motion WHERE uid=?').get(player.id);
 let blocked=false,snapshot=null;
 const dependencies={db:env.XILE_DB,world:w,clearPath:()=>!blocked,vehicleFrame:()=>snapshot};
 const api=await persistentSeatService(dependencies);
 const step={direction:'east',sequence:1};
 assert.equal((await api.step(req(),env,step)).code,'no-foot-source');
 assert.equal((await api.place(req(),env)).ok,false,'login must not place a player');
 db.exec(`CREATE TABLE shop_admins(uid);
 CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 const registration={op:'confirm',choice:{state:0,city:0,ward:0},members:[],
  stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 // The test catalog places a synthetic home half a metre from this real stop.
 // Its SQLite write uses the unmodified R348 registration handler.
 const enroll=()=>enrollBirth(env,player.id,registration,[[0,0,10,401,at.footX-12,at.footY]]);
 db.exec("CREATE TRIGGER birth_fault BEFORE INSERT ON xile_character_stats_v1 BEGIN SELECT RAISE(ABORT,'test');END;");
 await assert.rejects(enroll(),/test/);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_birth_motion_origin').get().n,0);
 db.exec('DROP TRIGGER birth_fault');
 assert.equal((await enroll()).status,200);
 assert.equal((await api.place(req(other),env)).ok,false);
 blocked=true;assert.equal((await api.place(req(),env)).ok,false);blocked=false;
 assert.equal((await api.place(req(),env)).ok,true);
 assert.equal((await api.place(req(reopened),env)).ok,false);
 assert.equal(actorState().x,at.footX-12);
 advanceTo(motionOrigin+339);
 assert.equal((await api.step(req(),env,step)).code,'step-blocked');
 advanceTo(motionOrigin+340);
 assert.equal((await api.step(req(),env,{...step,x:at.footX})).ok,false);
 blocked=true;
 assert.equal((await api.step(req(),env,step)).ok,false);
 blocked=false;
 const both=await Promise.all([api.step(req(),env,step),api.step(req(reopened),env,step)]);
 assert.equal(both.filter(x=>x.ok).length,1);
 assert.equal(actorState().x,at.footX);
 const board=()=>api.acceptVerifiedBoarding(req(),env,'event:001');
 assert.equal((await board()).ok,false);
 const headVersion=db.prepare('SELECT version FROM society_world').get().version;
 const frame={source:'committed-vehicle-frame',epoch:epochId,revision:clock.revision,version:headVersion,
  motionMs:clock.motionMs,route:route.key,cycle,atStop:at.atStop,speed:0,doorOpen:true,
  doorX:at.doorX,doorY:at.doorY,seatId:'seat:1',availableSeats:['seat:1'],eventId:'event:001',action:'board'};
 for(const patch of [{speed:1},{doorOpen:false},{availableSeats:[]},{cycle:cycle+1},{motionMs:0},{version:headVersion+1},{epoch:'other'}]){
  snapshot={...frame,...patch};assert.equal((await board()).ok,false);
 }
 snapshot=frame;
 blocked=true;assert.equal((await board()).ok,false);blocked=false;
 let raced=false;
 const racy=await persistentSeatService({...dependencies,vehicleFrame:()=>{
  raced=true;db.exec("UPDATE world63_bus_motion SET receipt='concurrent-step'");return {...frame,eventId:'race'}
 }});
 assert.equal((await racy.acceptVerifiedBoarding(req(),env,'race')).ok,false);
 assert.ok(raced);assert.equal(actorState().lease,null);
 const joined=await board();
 assert.ok(joined.ok,JSON.stringify(joined));
 assert.equal(actorState().lease,joined.leaseId);
 assert.deepEqual(await board(),{ok:true,leaseId:joined.leaseId,replay:true,closed:false});
 assert.equal(actorState().x,null);
 assert.equal((await api.step(req(),env,{...step,sequence:3})).ok,false);
 assert.equal((await api.describe(req(other),env)).state,'none');
 advanceTo(motionOrigin+15000);
 const afterRefresh=await persistentSeatService(dependencies);
 const saved=await afterRefresh.describe(req(reopened),env);
 assert.equal(saved.journeyId,joined.leaseId);
 assert.equal(saved.state,'riding');
 assert.equal(saved.serviceCycle,cycle);
 const eta=Math.ceil(cycle*route.cycleMs+9000+route.legs[0].travel);
 const alight=()=>afterRefresh.advanceVerifiedTransit(req(reopened),env);
 advanceTo(eta-1);assert.equal((await alight()).state,'riding');
 advanceTo(eta);assert.equal((await alight()).ok,false);
 const destination=route.stations[1];
 snapshot={...frame,action:'arrive',lease:joined.leaseId,boardedCycle:cycle,motionMs:eta,
  atStop:destination.name,doorX:destination.doorX,doorY:destination.doorY};
 blocked=true;assert.equal((await alight()).state,'arrival-blocked');blocked=false;
 assert.equal(actorState().lease,joined.leaseId);
 db.exec("CREATE TRIGGER fail_exit BEFORE UPDATE ON world63_bus_motion BEGIN SELECT RAISE(ABORT,'busy'); END;");
 assert.equal((await alight()).ok,false);
 assert.equal(db.prepare('SELECT delivered_motion_ms FROM world63_confirmed_bus_rides').get().delivered_motion_ms,null);
 db.exec('DROP TRIGGER fail_exit');
 assert.equal((await alight()).motionApplied,true);
 assert.equal((await alight()).state,'none');
 assert.deepEqual(await board(),{ok:true,leaseId:joined.leaseId,replay:true,closed:true});
 const end=actorState();
 assert.deepEqual([end.x,end.y,end.seq,end.lease],[destination.footX,destination.footY,3,null]);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});

import {setup as setupEnrollment} from '../../tools/enroll348.mjs';
test('new family enrollment captures both independent sidewalk positions once, never imports prior residences',async t=>{
 const {env,db}=setupEnrollment();
 t.after(()=>db.close());
 db.exec(`ALTER TABLE society_receipts ADD COLUMN request_id;
 ALTER TABLE society_receipts ADD COLUMN world_ms;
 ALTER TABLE society_receipts ADD COLUMN command;
 ALTER TABLE society_receipts ADD COLUMN delta;
 ALTER TABLE society_receipts ADD COLUMN version;
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1',100,'initial-national-world',0,1);
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2',200,'initial-national-world',0,2)`);
 const form={op:'confirm',choice:{state:0,city:0,ward:0},members:[],
  stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 assert.equal((await enrollBirth(env,2,form)).status,200);
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));
 assert.equal((await enrollBirth(env,2,form)).status,200);
 for(const i of [0,1]){
  assert.equal((await enrollBirth(env,i,{op:'issue'})).status,200);
  form.members.push((await (await enrollBirth(env,i)).json()).invitation.code);
 }
 const positions=()=>db.prepare('SELECT * FROM world63_birth_motion_origin ORDER BY uid').all();
 assert.equal((await enrollBirth(env,0,form)).status,202);
 assert.deepEqual(positions(),[]);
 assert.equal((await enrollBirth(env,1,form)).status,200);
 const rows=positions();
 assert.equal(rows.length,2);
 assert.notEqual(rows[0].x,rows[1].x);
 for(const [i,p] of rows.entries()){
  const {home}=await(await enrollBirth(env,i)).json();
  assert.deepEqual([p.uid,p.cid,p.x,p.y,p.registration,p.world_epoch],
   [String(i),'id'+i,home.x,home.y,home.registration,'national-initial-world.formal.v2:200']);
 }
 assert.equal((await enrollBirth(env,1,form)).status,200);
 assert.deepEqual(positions(),rows);
});
