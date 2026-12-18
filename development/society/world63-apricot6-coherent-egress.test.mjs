import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {apricot6CoherentExitIsolatedDDL} from './world63-apricot6-coherent-egress-schema.mjs';
import {closeApricot6SeatAtArrival} from './world63-apricot6-exit-gate.mjs';
import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';
import {readApricot6Seat} from './world63-apricot6-seat-read.mjs';
import {completeApricot6Boarding} from './world63-apricot6-boarding-receipt.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compileApricotBus(world);
assert.deepEqual(route.stations.map(s=>s.name),['杏花北苑','杏花北苑西南站']);
const [first,returning]=[100,Math.ceil(route.legs[0].travel+9000)+100];
const topologyVersion='apricot6-authoritatively-audited-fixture';
const worldMs=1802480205842,revision=7;
const clock=(motionMs=first)=>({protocol:dualPhaseV1,motionMs,worldMs,revision,rate:1.5,paused:false});
const actor=motionMs=>({uid:'account-fixture',cid:'character-alpha',generation:6,
 worldEpoch:'national-initial-world.formal.v2:1800000000000',restricted:false,clock:clock(motionMs)});

function fixture(t,a=actor()){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,world_ms INTEGER,delta INTEGER);
 INSERT INTO users VALUES ('account-fixture'),('account-other');
 INSERT INTO society_world VALUES(1,2,'{"format":2}');
 INSERT INTO society_receipts VALUES ('','national-initial-world.formal.v2','initial-national-world',2,1800000000000,0);
 CREATE TABLE wallet_untouched(value INTEGER);INSERT INTO wallet_untouched VALUES(31);
 CREATE TABLE society_presence(actor TEXT,x INTEGER,y INTEGER); `);
 db.exec(apricot6CoherentExitIsolatedDDL);
 const player=(uid,cid,generation,extra={})=>db.prepare("INSERT OR REPLACE INTO society_entities VALUES('people',?,2,?)")
  .run(uid,JSON.stringify({cid,generation,...extra}));
 player(a.uid,a.cid,a.generation);player('account-other','character-other',a.generation);
 const bus=apricotBusAt(a.clock.motionMs,route),door=streetBusAccess(bus);
 assert.equal(door?.side,1);
 const q=streetBusStandingPoint(bus,door);
 const foot={x:Math.round(q.x),y:Math.round(q.y)};

 let beforeWrite=()=>{};
 const adapter={prepare(query){const keys=[];const sql=query.replace(/\?(\d+)/g,(_,n)=>(keys.push(+n-1),'?'));
  return {bind(...p){const bound=keys.length?keys.map(i=>p[i]):p;return {
   async first(){return db.prepare(sql).all(...bound)[0]??null},
   async run(){beforeWrite(query);return db.prepare(sql).run(...bound)}
  }}};
 }};
 const row={
  uid:a.uid,cid:a.cid,generation:a.generation,worldEpoch:a.worldEpoch,topologyVersion,
  frameRevision:21,controlRevision:11,blockerRevision:53,clockRevision:a.clock.revision,
  motionMs:a.clock.motionMs,worldMs:a.clock.worldMs
 };
 const footIn={...row,source:'authoritative-world63-motion',locomotion:'foot',room:'street',...foot};
 const mirror=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>footIn});
 const stage=async()=>{
  db.prepare(`INSERT INTO world63_apricot6_motion_control(
   uid,cid,generation,world_epoch,topology_version,locomotion,control_revision,frame_revision,
   blocker_revision,clock_revision,motion_ms,world_ms) VALUES (?,?,?,?,?,'street-foot',?,?,?,?,?,?)`)
   .run(row.uid,row.cid,row.generation,row.worldEpoch,topologyVersion,row.controlRevision,row.frameRevision,
    row.blockerRevision,row.clockRevision,row.motionMs,row.worldMs);
  const status=await mirror(adapter,a,a.clock);assert.equal(status.state,'current');
  return status.proof
 };
 const options={requireMotionHandoff:true,freePilotApproved:true,route,world,topologyVersion,
  readAuthoritativePlatformFrame:async q=>({...q,bodies:[],clockRevision:row.clockRevision,motionMs:row.motionMs,
   worldMs:row.worldMs,controlRevision:row.controlRevision,blockerRevision:row.blockerRevision})};
 const board=proof=>completeApricot6Boarding(adapter,a,proof,options);
 const rows=table=>db.prepare('SELECT count(*) AS n FROM world63_apricot6_'+table).get().n;
 const control=()=>({...db.prepare('SELECT locomotion,control_revision,frame_revision,blocker_revision,receipt_id FROM world63_apricot6_motion_control').get()});
 const currentFoot=()=>({...db.prepare('SELECT proof_id,foot_revision,x,y FROM world63_apricot6_boarding_feet').get()});
 const planArrival=async()=>{
  const proof=await stage();
  const r=await board(proof);assert.equal(r.ok,true,JSON.stringify(r));
  const motionMs=Math.ceil(r.arrivalMotionMs),clock={...a.clock,motionMs,
   worldMs:a.clock.worldMs+Math.round((motionMs-a.clock.motionMs)*1.5)};
  const arrive=apricotBusAt(motionMs,route),access=streetBusAccess(arrive);
  assert.equal(arrive.atStop,r.to);assert.equal(access.side,1);
  const at=streetBusStandingPoint(arrive,access);
  const controller=control(),sample={uid:a.uid,cid:a.cid,generation:a.generation,worldEpoch:a.worldEpoch,topologyVersion,
   receiptId:r.receiptId,vehicleId:r.vehicleId,boardedCycle:r.cycle,arrivalCycle:arrive.cycle,stop:r.to,
   clockRevision:clock.revision,motionMs,worldMs:clock.worldMs,
   controlRevision:controller.control_revision,frameRevision:controller.frame_revision+6,
   blockerRevision:controller.blocker_revision+1,bodies:[]};
  // This simulates an internal trusted movement owner advancing now, NOT
  // a client report, timed teleport or production adapter.
  db.prepare('UPDATE world63_apricot6_motion_control SET frame_revision=?,blocker_revision=?,motion_ms=?,world_ms=? WHERE receipt_id=?')
   .run(sample.frameRevision,sample.blockerRevision,motionMs,clock.worldMs,r.receiptId);
  db.prepare(`INSERT INTO world63_apricot6_exit_motion(
   uid,cid,generation,world_epoch,topology_version,seat_id,vehicle_id,boarded_cycle,arrival_cycle,stop,
   clock_revision,motion_ms,world_ms,frame_revision,locomotion)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'seated')`)
   .run(a.uid,a.cid,a.generation,a.worldEpoch,topologyVersion,r.receiptId,r.vehicleId,r.cycle,arrive.cycle,r.to,
    clock.revision,motionMs,clock.worldMs,sample.frameRevision);
  const requestExit=(frame=sample)=>closeApricot6SeatAtArrival(adapter,{...a,clock},{
   ...options,requireMotionHandoff:true,readAuthoritativeExitFrame:async()=>frame});
  return {requestExit,at,r,sample,access};
 };
 const fullControl=()=>({...db.prepare('SELECT * FROM world63_apricot6_motion_control').get()});
 const departures=()=>({...db.prepare('SELECT locomotion,landing_x,landing_y,exit_commit_id FROM world63_apricot6_exit_motion').get()});
 return {db,row,board,stage,mirror,adapter,a,rows,control,currentFoot,fullControl,departures,
  planArrival,intercept:cb=>{beforeWrite=cb}};

}

const active=f=>({...f.db.prepare('SELECT receipt_id,revoked_motion_ms FROM world63_apricot6_active_seats').get()});
const open=f=>{
 const c=f.fullControl();
 assert.equal(c.locomotion,'bus-seat');assert.equal(c.receipt_id,active(f).receipt_id);
 assert.equal(c.last_landing_x,null);assert.equal(c.last_landing_y,null);
 assert.equal(active(f).revoked_motion_ms,null);
 assert.deepEqual(f.departures(),{locomotion:'seated',landing_x:null,landing_y:null,exit_commit_id:null});
 assert.deepEqual([f.rows('exit_commit'),f.rows('control_exits')],[0,0]);
};

test('close exactly once at each actual right curb, reassign the same control row and keep upper phase and blockers',async t=>{
 for(const tm of [first,returning]){
  const f=fixture(t,actor(tm)),{requestExit,at,r,sample}=await f.planArrival();
  open(f);const tomb=f.currentFoot();
  const [a,b]=await Promise.all([requestExit(),requestExit()]);
  assert.equal([a,b].filter(x=>x.ok).length,1);
  const winner=[a,b].find(x=>x.ok);assert.equal(winner.state,'seat-closed');
  assert.equal(winner.arrivalCycle,r.cycle+(tm===returning?1:0));assert.equal(winner.x,undefined);
  const now=f.fullControl();
  assert.deepEqual([now.locomotion,now.receipt_id,now.frame_revision,now.control_revision,now.blocker_revision,
   now.last_landing_x,now.last_landing_y],['street-foot',null,sample.frameRevision+1,sample.controlRevision+1,sample.blockerRevision,at.x,at.y]);
  assert.equal(now.motion_ms,sample.motionMs);
  assert.deepEqual(f.departures(),{locomotion:'street-foot',landing_x:at.x,landing_y:at.y,exit_commit_id:r.receiptId});
  assert.equal(active(f).revoked_motion_ms,sample.motionMs);
  assert.deepEqual([f.rows('exit_commit'),f.rows('control_exits'),f.rows('boarding_receipts')],[1,1,1]);
  assert.deepEqual(f.currentFoot(),tomb,'landing does not revive previous boarding proof');
  assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
 }
});

test('actual right-door blocker or newer shared blocker before SQL denies without dropping seat or moving',async t=>{
 const f=fixture(t),{requestExit,sample,access}=await f.planArrival();
 const blocked={...sample,bodies:[{x:access.thresholdX,y:access.thresholdY,c:1,s:0,halfLength:1,halfWidth:1,kind:'car',level:'surface'}]};
 assert.equal((await requestExit(blocked)).code,'right-door-path-blocked');open(f);
 f.intercept(q=>{
  if(q.trim().startsWith('UPDATE world63_apricot6_exit_motion'))
   f.db.exec('UPDATE world63_apricot6_motion_control SET blocker_revision=blocker_revision+1');
 });
 assert.equal((await requestExit()).code,'stale-exit-or-seat');open(f);
 assert.equal(f.fullControl().blocker_revision,sample.blockerRevision+1);
});

test('fault after both cursor and control update or absent exit trigger rejects and rolls back all',async t=>{
 for(const failure of ['final','no-trigger']){
  const f=fixture(t),{requestExit}=await f.planArrival();open(f);
  const before=f.fullControl(),proof=f.currentFoot();
  if(failure==='final')f.db.exec(`CREATE TRIGGER inject_coherent_exit BEFORE INSERT ON world63_apricot6_control_exits
   BEGIN SELECT RAISE(ABORT,'injected post-control transition failure'); END`);
  else f.db.exec('DROP TRIGGER world63_apricot6_commit_exit');
  assert.equal((await requestExit()).code,'exit-write-unavailable');
  open(f);assert.deepEqual(f.fullControl(),before);assert.deepEqual(f.currentFoot(),proof);
 }
});
