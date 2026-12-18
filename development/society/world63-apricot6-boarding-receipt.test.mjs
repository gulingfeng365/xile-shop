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
import {apricot6BoardingIsolatedDDL} from './world63-apricot6-boarding-schema.mjs';
import {issueApricot6Boarding} from './world63-apricot6-boarding-receipt.mjs';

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
 db.exec(apricot6BoardingIsolatedDDL);
 const player=(uid,cid,generation,extra={})=>db.prepare("INSERT OR REPLACE INTO society_entities VALUES('people',?,2,?)")
  .run(uid,JSON.stringify({cid,generation,...extra}));
 player(a.uid,a.cid,a.generation);player('account-other','character-other',a.generation);
 const bus=apricotBusAt(a.clock.motionMs,route),door=streetBusAccess(bus);
 assert.equal(door?.side,1);
 const q=streetBusStandingPoint(bus,door);
 const foot={x:Math.round(q.x),y:Math.round(q.y)};
 const put=(point=foot,{proofId='trusted-foot-1',footRev=21,topology=topologyVersion,aOwn=a}={})=>
  db.prepare(`INSERT OR REPLACE INTO world63_apricot6_boarding_feet
   VALUES (?,?,?,?,?,?,?,?,?,?,'street','foot',?,?)`).run(aOwn.uid,aOwn.cid,aOwn.generation,aOwn.worldEpoch,
    topology,proofId,footRev,aOwn.clock.revision,aOwn.clock.worldMs,aOwn.clock.motionMs,point.x,point.y);
 const adapter={prepare(query){const keys=[];const sql=query.replace(/\?(\d+)/g,(_,n)=>(keys.push(+n-1),'?'));
  return {bind(...p){return {async first(){return db.prepare(sql).get(...keys.map(i=>p[i]))??null}}}};
 }};
 const options={freePilotApproved:true,route,world,topologyVersion,
  readAuthoritativePlatformFrame:async q=>({...q,bodies:[],clockRevision:a.clock.revision,motionMs:a.clock.motionMs})};
 const ready=(opts=options,asActor=a,proof='trusted-foot-1')=>issueApricot6Boarding(adapter,asActor,proof,opts);
 const rows=()=>db.prepare('SELECT count(*) AS n FROM world63_apricot6_boarding_receipts').get().n;
 return {db,player,bus,door,foot,put,ready,rows,options};
}

test('real compiled bus and right curb in both directions; dual phase; competing calls issue exactly one receipt',async t=>{
 for(const tm of [first,returning]){
  const a=actor(tm),f=fixture(t,a);f.put();
  const [one,two]=await Promise.all([f.ready(),f.ready()]);
  assert.equal(one.ok,true,JSON.stringify(one));assert.equal(two.ok,true,JSON.stringify(two));
  assert.equal(one.receiptId,two.receiptId);assert.deepEqual([one.replay,two.replay].sort(),[false,true]);
  assert.equal(f.rows(),1);assert.equal(one.fare,0);assert.equal(one.from,f.bus.atStop);
  assert.equal(one.vehicleId,f.bus.route);assert.notEqual(one.boardedMotionMs,one.boardedWorldMs/50);
  assert.deepEqual([one.boardedMotionMs,one.boardedWorldMs],[tm,worldMs]);
  assert.equal(f.db.prepare('SELECT value FROM wallet_untouched').get().value,31);
  assert.equal((await f.ready(f.options,{...a,clock:{...a.clock,motionMs:tm+9100}})).receiptId,one.receiptId,
   'lost HTTP response can replay an already issued receipt after the door closes');
  f.put(f.foot,{proofId:'trusted-foot-2',footRev:22});
  assert.equal((await f.ready(f.options,a,'trusted-foot-2')).ok,false);assert.equal(f.rows(),1);
 }
});

test('protected current foot row and exact epoch/role cannot be replaced by presence, a nonce, or a client clock',async t=>{
 const a=actor(),f=fixture(t,a);
 f.db.prepare('INSERT INTO society_presence VALUES (?,?,?)').run(a.uid,f.foot.x,f.foot.y);
 assert.equal((await f.ready()).code,'platform-proof-unavailable');
 f.put();
 for(const wrong of [{...a,cid:'character-incorrect'},{...a,generation:7},{...a,worldEpoch:'old-world'},
   {...a,uid:'account-other'},{...a,restricted:true}, {...a,clock:{worldMs,paused:false,rate:50}}])
  assert.equal((await f.ready(f.options,wrong)).ok,false);
 assert.equal((await f.ready(f.options,a,'claimed-by-page')).ok,false);
 assert.equal((await f.ready({...f.options,freePilotApproved:false})).code,'pilot-not-open');
 assert.equal((await f.ready({...f.options,readAuthoritativePlatformFrame:undefined})).code,'platform-authority-unavailable');
 assert.equal((await f.ready(f.options,{...a,clock:{...a.clock,motionMs:a.clock.motionMs+501}})).ok,false);
 assert.equal(f.rows(),0);
});

test('opposite side, blocked right path, and expired dwell are refused',async t=>{
 const a=actor(8600),f=fixture(t,a),other={x:Math.round(2*f.bus.x-f.foot.x),y:Math.round(2*f.bus.y-f.foot.y)};
 f.put(other);
 assert.equal((await f.ready()).code,'wrong-platform-door');
 f.put();
 const obstacle={x:(f.foot.x+f.door.thresholdX)/2,y:(f.foot.y+f.door.thresholdY)/2,
  c:1,s:0,halfLength:1,halfWidth:1,kind:'car',level:'surface'};
 const bodyFrame=async q=>({...await f.options.readAuthoritativePlatformFrame(q),bodies:[obstacle]});
 assert.equal((await f.ready({...f.options,readAuthoritativePlatformFrame:bodyFrame})).code,'boarding-path-blocked');
 assert.equal((await f.ready(f.options,{...a,clock:{...a.clock,motionMs:9000}})).code,'same-bus-not-docked');
 assert.equal(f.rows(),0);
});

test('role/cursor changes between verification and insert fence; no ghost receipt',async t=>{
 const a=actor(),f=fixture(t,a);f.put();
 const swap=async q=>{f.player(a.uid,'character-replaced',a.generation);return f.options.readAuthoritativePlatformFrame(q)};
 assert.equal((await f.ready({...f.options,readAuthoritativePlatformFrame:swap})).code,'boarding-cursor-changed-or-already-issued');
 f.player(a.uid,a.cid,a.generation);f.put();
 const move=async q=>{f.put({x:f.foot.x+1,y:f.foot.y},{footRev:22});return f.options.readAuthoritativePlatformFrame(q)};
 assert.equal((await f.ready({...f.options,readAuthoritativePlatformFrame:move})).code,'boarding-cursor-changed-or-already-issued');
 assert.equal(f.rows(),0);
});
