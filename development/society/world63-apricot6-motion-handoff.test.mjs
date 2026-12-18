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
import {apricot6MotionHandoffIsolatedDDL} from './world63-apricot6-motion-handoff-schema.mjs';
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
 db.exec(apricot6MotionHandoffIsolatedDDL);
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
 return {db,row,board,stage,mirror,adapter,a,rows,control,currentFoot,intercept:cb=>{beforeWrite=cb}};
}
const unchanged=(f,c,p)=>{
 assert.deepEqual(f.control(),c); assert.deepEqual(f.currentFoot(),p);
 assert.deepEqual(['boarding_receipts','active_seats','boarding_handoffs'].map(f.rows),[0,0,0]);
};

test('actual right-side proof atomically records seat, switches controller and retires foot; no blocker rollback and concurrent retry',async t=>{
 const f=fixture(t),proof=await f.stage(),before=f.control();
 const [a,b]=await Promise.all([f.board(proof),f.board(proof)]);
 assert.equal(a.ok,true,JSON.stringify(a));assert.equal(b.ok,true,JSON.stringify(b));
 assert.equal(a.receiptId,b.receiptId);
 assert.deepEqual(['boarding_receipts','active_seats','boarding_handoffs'].map(f.rows),[1,1,1]);
 assert.deepEqual(f.control(),{locomotion:'bus-seat',control_revision:before.control_revision+1,
  frame_revision:before.frame_revision+1,blocker_revision:before.blocker_revision,receipt_id:a.receiptId});
 const retired=f.currentFoot();assert.deepEqual(retired,{proof_id:'retired:'+a.receiptId,
  foot_revision:before.frame_revision+1,x:-1,y:-1});
 const delayed=await f.mirror(f.adapter,f.a,f.a.clock);
 assert.equal(delayed.state,'unchanged');assert.deepEqual(f.currentFoot(),retired);
 assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
});

test('seat insertion failure, failure after the control and foot transition, or dropped trigger all roll back',async t=>{
 for(const where of ['active_seats','boarding_handoffs','missing','foreign-keys-off']){
  const f=fixture(t),proof=await f.stage(),c=f.control(),p=f.currentFoot();
  if(where==='missing')f.db.exec('DROP TRIGGER world63_apricot6_commit_original_seat');
  else if(where==='foreign-keys-off')f.db.exec('PRAGMA foreign_keys=OFF');
  else f.db.exec(`CREATE TRIGGER inject_motion_handoff_failure BEFORE INSERT ON world63_apricot6_${where}
   BEGIN SELECT RAISE(ABORT,'injected single-statement failure'); END`);
  assert.equal((await f.board(proof)).code,'boarding-transaction-failed');
  unchanged(f,c,p);
  if(where==='boarding_handoffs'){
   f.db.exec('DROP TRIGGER inject_motion_handoff_failure');
   assert.equal((await f.board(proof)).originalSeat,true);
  }
 }
});

test('newer blockers or control before SQL cannot be overwritten by stale accepted platform snapshot',async t=>{
 for(const field of ['blocker_revision','control_revision']){
  const f=fixture(t),proof=await f.stage(),c=f.control(),p=f.currentFoot();
  f.intercept(sql=>{
   if(sql.trim().startsWith('INSERT INTO world63_apricot6_boarding_receipts'))
    f.db.exec('UPDATE world63_apricot6_motion_control SET '+field+'='+field+'+1');
  });
  assert.equal((await f.board(proof)).code,'boarding-transaction-failed');
  unchanged(f,{...c,[field]:c[field]+1},p);
 }
});
