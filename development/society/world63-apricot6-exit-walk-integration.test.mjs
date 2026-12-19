import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {apricot6CoherentExitIsolatedDDL} from './world63-apricot6-coherent-egress-schema.mjs';
import {closeApricot6SeatAtArrival} from './world63-apricot6-exit-gate.mjs';
import {makeApricot6ExitFootAnchor} from './world63-apricot6-exit-foot-anchor.mjs';
import {makeApricot6IsolatedWalking} from './world63-apricot6-isolated-walking.mjs';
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


test('sole legal landing is next walk anchor; fault preserves it and old boarding foot never resurrects',async t=>{
 const f=fixture(t),{requestExit,at,sample}=await f.planArrival();
 const owner=Object.freeze({}),readAnchor=makeApricot6ExitFootAnchor({enabled:true,owner});
 const scope={...f.a,topologyVersion};
 const anchor=()=>readAnchor(f.adapter,scope);
 assert.equal(await anchor(),null);
 const attempts=await Promise.all([requestExit(),requestExit()]);
 assert.equal(attempts.filter(r=>r.ok).length,1);
 assert.equal(f.rows('control_exits'),1);
 const landing=await anchor();
 assert.deepEqual([landing.x,landing.y,landing.frameRevision,landing.controlRevision],
  [at.x,at.y,sample.frameRevision+1,sample.controlRevision+1]);
 const old=apricotBusAt(f.row.motionMs,route),oldAt=streetBusStandingPoint(old,streetBusAccess(old));
 assert.ok(Math.hypot(oldAt.x-at.x,oldAt.y-at.y)>100);
 assert.equal(await readAnchor(f.adapter,{...scope,generation:scope.generation+1}),null);

 f.db.exec(`CREATE TABLE fixture_walk_frame (uid TEXT PRIMARY KEY,body TEXT NOT NULL);
  CREATE TRIGGER inject_first_walk_error BEFORE UPDATE ON fixture_walk_frame
   BEGIN SELECT RAISE(ABORT,'injected after authority frame update'); END;`);
 const oldFrame={...scope,x:oldAt.x,y:oldAt.y,frameRevision:f.row.frameRevision,
  controlRevision:f.row.controlRevision,locomotion:'foot',direction:null};
 f.db.prepare('INSERT INTO fixture_walk_frame VALUES (?,?)').run(scope.uid,JSON.stringify(oldFrame));
 let now={...f.a.clock,motionMs:sample.motionMs,worldMs:sample.worldMs};
 const walking=makeApricot6IsolatedWalking({owner,world,
  readClock:async()=>now,
  readControl:async()=>{
   const c=f.fullControl();
   return {...scope,owner,mode:c.locomotion,level:'surface',controlRevision:c.control_revision,
    frameRevision:c.frame_revision,blockerRevision:c.blocker_revision,clockRevision:c.clock_revision,
    walk:155,authorizedStart:await anchor()};
  },
  readMotion:async()=>{
   // Never hand a prior-life/seat/phase frame to the movement service. If
   // none matches the current generation, only the checked landing may seed.
   const stored=f.db.prepare('SELECT body FROM fixture_walk_frame WHERE uid=?').get(scope.uid);
   const p=stored?JSON.parse(stored.body):null,c=f.fullControl();
   return p?.frameRevision===c.frame_revision&&p?.controlRevision===c.control_revision?{...p,owner}:null;
  },
  readBlockerFrame:async q=>({...q,bodies:[]}),
  commitMotion:async (e,n)=>{
   // This adapter is local test glue, not a formal position/CAS provider.
   f.db.exec('BEGIN IMMEDIATE');
   try{
    const changed=f.db.prepare(`UPDATE world63_apricot6_motion_control SET frame_revision=?,motion_ms=?,world_ms=?
     WHERE uid=? AND cid=? AND generation=? AND world_epoch=? AND topology_version=? AND locomotion='street-foot'
      AND receipt_id IS NULL AND frame_revision=? AND control_revision=? AND blocker_revision=? AND clock_revision=?`)
     .run(n.frameRevision,n.motionMs,n.worldMs,e.uid,e.cid,e.generation,e.worldEpoch,e.topologyVersion,
      e.frameRevision,e.controlRevision,e.blockerRevision,e.clockRevision).changes;
    if(changed!==1)throw Error('owner-frame-stale');
    const {owner,...serializable}=n;
    f.db.prepare('INSERT INTO fixture_walk_frame VALUES (?,?) ON CONFLICT(uid) DO UPDATE SET body=excluded.body')
     .run(e.uid,JSON.stringify(serializable));
    f.db.exec('COMMIT');return true;
   }catch{f.db.exec('ROLLBACK');return false}
  }
 });
 const [direction,dx,dy]=[['east',1,0],['west',-1,0],['north',0,-1],['south',0,1]].find(([,a,b])=>
  Array.from({length:10},(_,i)=>!blocker('street',at.x+i*a,at.y+i*b,world,true)).every(Boolean));
 const before=f.fullControl(),tomb=f.currentFoot();
 assert.equal((await walking.command(scope,{op:'start',direction})).code,'walking-commit-stale');
 assert.deepEqual(f.fullControl(),before);
 assert.deepEqual(await anchor(),landing);
 assert.equal(await walking.readLatestCommittedFootFrame(scope),null);
 f.db.exec('DROP TRIGGER inject_first_walk_error');
 assert.equal((await walking.command(scope,{op:'start',direction})).ok,true);
 assert.equal(await anchor(),null,'one first anchor only, now use committed new frame');
 const standing=await walking.readLatestCommittedFootFrame(scope);
 assert.deepEqual([standing.x,standing.y],[Math.round(at.x),Math.round(at.y)]);
 now={...now,motionMs:now.motionMs+250,worldMs:now.worldMs+375};
 assert.equal((await walking.command(scope,{op:'stop'})).ok,true);
 const moved=await walking.readLatestCommittedFootFrame(scope);
 assert.deepEqual([moved.x,moved.y],[Math.round(at.x+9*dx),Math.round(at.y+9*dy)]);
 assert.notDeepEqual([moved.x,moved.y],[Math.round(oldAt.x),Math.round(oldAt.y)]);
 assert.deepEqual(f.currentFoot(),tomb);
 const delayed=await f.mirror(f.adapter,f.a,f.a.clock);
 assert.equal(delayed.state,'unchanged');
 assert.deepEqual(f.currentFoot(),tomb,'late original gate frame cannot revive boarded foot proof');
 const mirrorNew=makeApricot6PrivateFootCursor({topologyVersion,enabled:true,
  readLatestCommittedFootFrame:walking.readLatestCommittedFootFrame});
 const current=await mirrorNew(f.adapter,scope,now);
 assert.equal(current.state,'current');assert.equal(current.frameRevision,moved.frameRevision);
 const updated=f.currentFoot();assert.deepEqual([updated.x,updated.y],[moved.x,moved.y]);
 assert.notEqual(current.proof,tomb.proof_id);
 assert.equal(f.rows('control_exits'),1);
});

test('late page can read an original committed exit, never merely an observed original stop',async t=>{
 const reader=makeApricot6ExitFootAnchor({enabled:true,owner:Object.freeze({})});
 for(const committed of [true,false]){
  const f=fixture(t),{requestExit,at,r,sample}=await f.planArrival();
  const scope={...f.a,topologyVersion};
  const past=sample.motionMs+9002;
  assert.equal(apricotBusAt(past,route).stopped,false,'the original right-door window is over');
  assert.equal(await reader(f.adapter,scope),null,'paused browser has not committed a landing');
  if(committed){
   // This is the isolated internal motion owner, not a request from the tab.
   assert.equal((await requestExit()).state,'seat-closed');
  }
  const readOnly={prepare(sql){
   assert.match(sql.trim(),/^(WITH|SELECT)\b/);
   assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|REPLACE)\b/i);
   return f.adapter.prepare(sql);
  }};
  const count=()=>f.db.prepare('SELECT total_changes() AS n').get().n;
  let before=count();
  const returned=await reader(readOnly,scope);
  assert.equal(count(),before);
  if(committed){
   assert.deepEqual([returned.x,returned.y],[at.x,at.y]);
   assert.equal(returned.motionMs,sample.motionMs);
   assert.equal(f.rows('exit_commit'),1);
   assert.equal(active(f).receipt_id,r.receiptId);
   assert.equal(active(f).revoked_motion_ms,sample.motionMs);
  }else{
   assert.equal(returned,null);open(f);
   const lateClock={...f.a.clock,motionMs:past,worldMs:sample.worldMs+13503};
   const late=await closeApricot6SeatAtArrival(f.adapter,{...f.a,clock:lateClock},
    {freePilotApproved:true,topologyVersion,route,world,requireMotionHandoff:true,readAuthoritativeExitFrame:async()=>sample});
   assert.equal(late.code,'original-bus-not-open-at-destination');
   assert.equal(count(),before);open(f);
  }
  assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
 }
});
