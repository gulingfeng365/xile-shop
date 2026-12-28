import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readConfirmedPassengerLoad} from './world63-passenger-authority.mjs';
import {projectConfirmedVehicleLoad} from '../../site/city2d-passenger-flow-scene.js';
// Exact dormant #333 owner SQL; not a new authority or production writer.
const ownerSql={
  "board": "INSERT INTO world63_confirmed_bus_rides\n   (lease_id,boarding_receipt,uid,cid,generation,world_epoch,topology_version,geometry_digest,route_key,\n    vehicle_id,seat_id,cycle,from_stop,to_stop,boarded_world_ms,boarded_motion_ms,arrival_phase,\n    curb_x,curb_y,foot_receipt,clock_revision)\n   SELECT ?,?,?,?,?,?,?,?,?,?,s.value,?,?,?,?,?,?,?,?,?,?\n    FROM world63_bus_surfaces v,json_each(v.body,'$.inventory.seats') s\n    WHERE v.token=? AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)\n    AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames WHERE capture_id=?)\n    AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE world_epoch=? AND vehicle_id=?\n     AND seat_id=s.value AND delivered_motion_ms IS NULL) ORDER BY s.key LIMIT 1\n   ON CONFLICT DO NOTHING RETURNING lease_id",
  "release": "UPDATE world63_confirmed_bus_rides SET delivered_world_ms=?,delivered_motion_ms=?\n   WHERE lease_id=? AND delivered_motion_ms IS NULL AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)\n   AND EXISTS(SELECT 1 FROM world63_bus_surfaces WHERE token=?)\n   AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames WHERE capture_id=?)\n   AND NOT EXISTS(SELECT 1 FROM world63_bus_motion WHERE world_epoch=? AND lease IS NULL\n    AND abs(x-?)<=16.5 AND abs(y-?)<=16.5) RETURNING lease_id",
  "wait": "INSERT INTO world63_bus_wait(prior,receipt,route,x,y,motion_ms,world_ms)\n   SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)\n   AND EXISTS(SELECT 1 FROM world63_bus_motion WHERE receipt=? AND lease IS NULL) RETURNING route"
};
const schema=readFileSync(new URL('./fixtures/world63-passenger-authority-owner-333.sql',import.meta.url),'utf8');
const epoch='isolated-test:1',geometry='a'.repeat(64),topology='apricot-city-v2/verified-frame/1';
const vehicle='apricot-city-v2/1/test-vehicle',route='apricot-city-v2/1/3',nextRoute='apricot-city-v2/1/4';
function inventory({capacity=6,reserved=1,external=['v-city:1']}={}){
 const ids=Array.from({length:capacity},(_,i)=>'v-city:'+(i+1)).filter(x=>!external.includes(x));
 return {model:'v-city',capacity,reserved,external,seats:ids.slice(reserved)}
}
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT); CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT); CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER); INSERT INTO society_world VALUES(1,10,"{}");'.replace('"{}"',"'{}'"));
 sql.exec(schema);
 const readSql=[];
 const d1={prepare(q){readSql.push(q);assert.match(q,/^\s*WITH target AS/);assert.doesNotMatch(q,/\b(?:INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\s+(?:INTO|FROM|TABLE|world63_)/i);return {bind(...a){return {async first(){return sql.prepare(q).get(...a)??null}}}}}};
 const actors=['a','b','c','d','e','f','wrong-run','stale'];
 for(const [i,a]of actors.entries()){
  sql.prepare('INSERT INTO users VALUES (?)').run(a);
  sql.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',a,10,JSON.stringify({cid:'cid:'+a,generation:1}));
  sql.prepare('INSERT INTO world63_bus_motion(uid,cid,generation,world_epoch,topology,revision,seq,receipt,world_ms,motion_ms,x,y,lease) VALUES(?,?,1,?,?,2,1,?,0,0,?,?,NULL)').run(a,'cid:'+a,epoch,geometry,'foot:'+a,100+i*40,200);
 }
 let n=0;
 function seal({cycle=7,leg=route,motion=100,world=motion,from='StopA',to='StopB',inv=inventory(),door=true,vehicleId=vehicle,revision=2,version=10,surfaceVersion=10,groundRevision=4}={}){
  const captureId='frame:'+(++n),surfaceToken='surface:'+n;
  const frame={source:'committed-vehicle-frame',route:leg,vehicleId,cycle,atStop:from,nextStop:to,arrivalPhase:motion+100,epoch,version,revision,motionMs:motion,worldMs:world,surfaceVersion,safe:true,doorOpen:door,surfaceToken};
  const surface={route:leg,cycle,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true},bodies:[],inventory:inv};
  sql.prepare('INSERT INTO world63_bus_surfaces VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET revision=excluded.revision,world_version=excluded.world_version,motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,token=excluded.token,body=excluded.body').run(epoch,vehicleId,revision,version,motion,surfaceVersion,surfaceToken,JSON.stringify(surface));
  sql.prepare('INSERT INTO world63_bus_vehicle_frames VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(world_epoch,vehicle_id) DO UPDATE SET revision=excluded.revision,world_version=excluded.world_version,world_ms=excluded.world_ms,motion_ms=excluded.motion_ms,surface_version=excluded.surface_version,ground_revision=excluded.ground_revision,capture_id=excluded.capture_id,body=excluded.body').run(epoch,vehicleId,revision,version,world,motion,surfaceVersion,groundRevision,captureId,JSON.stringify(frame));
  return {epoch,vehicleId,captureId,surfaceToken,geometryDigest:geometry,worldVersion:version,revision,groundRevision,surfaceVersion,motionMs:motion,worldMs:world,route:leg,cycle,from,to,arrival:motion+100};
 }
 function wait(a,leg=route,motion=50){
  const prior=sql.prepare('SELECT * FROM world63_bus_motion WHERE uid=?').get(a);
  const receipt='waiting:'+a+':'+motion;
  return sql.prepare(ownerSql.wait).get(prior.receipt,receipt,leg,prior.x,prior.y,motion,motion,10,prior.receipt)??null
 }
 function board(a,p){
  // Existing owner's pre-read idempotency branch, then exact atomic insert.
  const active=sql.prepare('SELECT lease_id,route_key FROM world63_confirmed_bus_rides WHERE uid=? AND generation=1 AND world_epoch=? AND delivered_motion_ms IS NULL').get(a,epoch);
  if(active)return active.route_key===p.route?{lease_id:active.lease_id,replay:true}:null;
  const foot=sql.prepare('SELECT receipt FROM world63_bus_motion WHERE uid=? AND lease IS NULL').get(a);
  if(!foot)return null;
  const curb=500+100*actors.indexOf(a);
  const row=sql.prepare(ownerSql.board).get('lease:'+a,'board:'+a,a,'cid:'+a,1,epoch,topology,geometry,p.route,p.vehicleId,p.cycle,p.from,p.to,
    p.worldMs,p.motionMs,p.arrival,curb,800,foot.receipt,p.revision,p.surfaceToken,p.worldVersion,p.captureId,epoch,p.vehicleId);
  return row?{lease_id:row.lease_id,replay:false}:null;
 }
 function alight(a,p){
  const held=sql.prepare('SELECT * FROM world63_confirmed_bus_rides WHERE uid=? AND delivered_motion_ms IS NULL').get(a);
  if(!held)return null;
  // #333 release depends on original vehicle, stop and actual new frame.
  assert.equal(held.vehicle_id,p.vehicleId);assert.equal(held.to_stop,p.from);assert.ok(p.motionMs>=held.arrival_phase);
  return sql.prepare(ownerSql.release).get(p.worldMs,p.motionMs,held.lease_id,p.worldVersion,p.surfaceToken,p.captureId,epoch,held.curb_x,held.curb_y)??null;
 }
 async function load(p){const before=sql.prepare('SELECT total_changes() n').get().n,queries=readSql.length;
  const result=await readConfirmedPassengerLoad(d1,p);
  assert.equal(sql.prepare('SELECT total_changes() n').get().n,before,'projection must not write');
  assert.equal(readSql.length,queries+1,'one authoritative snapshot statement');
  assert.ok(!JSON.stringify(result).includes('cid:')&&!JSON.stringify(result).includes('lease:')&&!JSON.stringify(result).includes('v-city:'),'no actor/seat private fields');
  return result;
 }
 return {sql,d1,seal,wait,board,alight,load,close:()=>sql.close()};
}
test('exact owner lease/queue, real sealed inventory, synthetic reserve is never an observed passenger',async()=>{
 const f=fixture();try{
  const p=f.seal();
  for(const x of ['a','b','c','d','e'])assert.ok(f.wait(x));
  assert.ok(f.wait('wrong-run',nextRoute));
  let l=await f.load(p);
  assert.equal(l.confirmedSameRun,0);assert.equal(l.externalOccupiedSeatCount,1);
  assert.equal(l.knownHeldSeatCount,1);assert.equal(l.unverifiedScheduledReservations,1);
  assert.equal(l.availableConfirmedCapacity,null);assert.equal(l.boardableSeatCount,4);
  assert.equal(l.waitingAtRoutePlatform,5);
  const one=f.board('a',p);assert.ok(one&&!one.replay);
  assert.deepEqual(f.board('a',p),{lease_id:one.lease_id,replay:true});
  l=await f.load(p);assert.equal(l.confirmedSameRun,1);assert.equal(l.waitingAtRoutePlatform,4);assert.equal(l.boardableSeatCount,3);
  for(const who of ['b','c','d'])assert.ok(f.board(who,p));
  assert.equal(f.board('e',p),null);
  l=await f.load(p);assert.equal(l.boardingGate,'full');assert.equal(l.confirmedSameRun,4);assert.equal(l.boardableSeatCount,0);
  assert.equal(l.waitingAtRoutePlatform,1);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM world63_bus_board_evidence').get().n,4);
  assert.equal(f.sql.prepare('SELECT lease FROM world63_bus_motion WHERE uid=?').get('e').lease,null);
  const q=f.seal({leg:nextRoute,from:'StopB',to:'StopC',motion:200});
  assert.ok(f.alight('a',q));assert.equal(f.alight('a',q),null);
  l=await f.load(q);assert.equal(l.confirmedSameRun,3);assert.equal(l.boardableSeatCount,1);
  assert.equal(l.waitingAtRoutePlatform,1);assert.equal((await f.load(p)).ok,false);
 }finally{f.close()}
});
test('older-cycle held seat blocks reallocation but is not a passenger of the new run',async()=>{
 const f=fixture();try{
  const p=f.seal();assert.ok(f.wait('a'));assert.ok(f.board('a',p));
  const q=f.seal({cycle:8,motion:300,inv:inventory({reserved:0,external:['v-city:1']})});
  const l=await f.load(q);assert.equal(l.confirmedSameRun,0);assert.equal(l.confirmedCarryoverHeld,1);
  assert.equal(l.knownHeldSeatCount,2);assert.equal(l.availableConfirmedCapacity,4);assert.equal(l.boardableSeatCount,4);
 }finally{f.close()}
});
test('stale, malformed, incomplete or double-reported occupancy never becomes capacity',async()=>{
 const f=fixture();try{
  const p=f.seal();assert.ok(f.wait('a'));assert.ok(f.board('a',p));
  const bad=f.seal({motion:110,inv:{...inventory(),external:['v-city:1','v-city:1']}});
  let l=await f.load(bad);assert.equal(l.confirmedSameRun,1);assert.equal(l.boardableSeatCount,null);assert.equal(l.physicalSeatCapacity,null);
  const dup=f.seal({motion:120,inv:inventory({external:['v-city:3']})});
  l=await f.load(dup);assert.equal(l.confirmedSameRun,1);assert.equal(l.externalOccupiedSeatCount,null);
  const moving=f.seal({motion:130,inv:null,door:false});
  l=await f.load(moving);assert.equal(l.confirmedSameRun,1);assert.equal(l.availableConfirmedCapacity,null);assert.equal(l.boardingGate,'not-open');
  const q=f.seal({motion:140});
  f.sql.prepare('UPDATE society_world SET version=11 WHERE singleton=1').run();assert.equal((await f.load(q)).ok,false);
  const p2=f.seal({motion:150,version:11});f.sql.prepare('DELETE FROM world63_bus_board_evidence WHERE lease_id=?').run('lease:a');
  assert.equal((await f.load(p2)).ok,false);
 }finally{f.close()}
});
test('missing owner tables are unavailable, not an empty national bus',async()=>{
 const db=new DatabaseSync(':memory:');try{
  const p={epoch,vehicleId:vehicle,captureId:'f',surfaceToken:'s',geometryDigest:geometry,worldVersion:1,revision:2,groundRevision:4,surfaceVersion:1,motionMs:0,worldMs:0,route,cycle:1};
  const l=await readConfirmedPassengerLoad({prepare:q=>({bind:(...a)=>({first:()=>db.prepare(q).get(...a)})})},p);
  assert.equal(l.ok,false);assert.equal(l.confirmedSameRun,null);assert.equal(l.boardableSeatCount,null);
 }finally{db.close()}
});

test('stale current-life wait is excluded; an active mismatched life makes occupancy unknown rather than frees its lease',async()=>{
 const f=fixture();try{
  const p=f.seal();assert.ok(f.wait('a'));assert.ok(f.wait('b'));
  f.sql.prepare("UPDATE society_entities SET body=? WHERE entity_id=?").run(JSON.stringify({cid:'cid:b',generation:2}),'b');
  let l=await f.load(p);assert.equal(l.waitingAtRoutePlatform,1);assert.ok(f.board('a',p));
  f.sql.prepare("UPDATE society_entities SET body=? WHERE entity_id=?").run(JSON.stringify({cid:'new-life:a',generation:2}),'a');
  l=await f.load(p);assert.equal(l.ok,false);assert.equal(l.boardableSeatCount,null);
  assert.equal(f.sql.prepare("SELECT count(*) count FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL").get().count,1);
 }finally{f.close()}
});

test('same sealed run only: display refuses visual/timetable data and stale frame, preserves unknown physical capacity',async()=>{
 const f=fixture();try{
  const p=f.seal();assert.ok(f.wait('a'));assert.ok(f.board('a',p));
  const a=await f.load(p),stamp=a.serviceRun,v=projectConfirmedVehicleLoad(a,stamp);
  assert.equal(v.observedConfirmedSameRun,1);assert.equal(v.availableConfirmedCapacity,null);
  assert.equal(v.unverifiedScheduledReservations,1);assert.equal(v.allocationGateAvailableSeats,3);
  for(const [k,val] of [['vehicleId','other'],['route',nextRoute],['cycle',8],['revision',3],['motionMs',101],['worldVersion',11]])
   assert.equal(projectConfirmedVehicleLoad(a,{...stamp,[k]:val}),null);
  assert.equal(projectConfirmedVehicleLoad({vehicleId:vehicle,load:30,capacity:36,free:6},stamp),null);
  assert.equal(projectConfirmedVehicleLoad({...a,knownHeldSeatCount:50},stamp),null);
 }finally{f.close()}
});
