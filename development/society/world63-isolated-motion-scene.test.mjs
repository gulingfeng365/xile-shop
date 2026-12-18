import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {apricot6MotionHandoffIsolatedDDL} from './world63-apricot6-motion-handoff-schema.mjs';
import {isolatedWorldMotionScene,isolatedWorldMotionSceneDDL} from './world63-isolated-motion-scene.mjs';

import {makeApricot6PrivateFootCursor} from './world63-apricot6-private-foot-cursor.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const uid='isolated-world-owner',cid='isolated-current-role',generation=3,topologyVersion='fixture-national-63-r136';
const at=1802479753842,epochId='national-initial-world.formal.v2',worldEpoch=epochId+':'+at;
const instance='531335d1-1efb-4609-9e6f-8eab079de025';
const clock={protocol:dualPhaseV1,rate:1.5,paused:false,revision:8,motionMs:11100,worldMs:at+1650};
const me={cid,generation,caravan:{city:1,model:0,vehicleInstanceId:instance,
 plate:fleetPlate(1,41),purchased:at+100,insuredUntil:at+800000}};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({me,now:clock.worldMs},()=>true);
const bay=chooseRegisteredDepotBay(world,title).pickup;
assert.ok(bay?.door&&world.at(bay.x,bay.y)&&!blocker('street',bay.door.x,bay.door.y,world,true));
const feet={x:Math.round(bay.door.x),y:Math.round(bay.door.y)};
const wanted={left:Math.floor(bay.x)-90,top:Math.floor(bay.y)-90,right:Math.ceil(bay.x)+90,bottom:Math.ceil(bay.y)+90};

async function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 `+apricot6MotionHandoffIsolatedDDL+isolatedWorldMotionSceneDDL);
 db.prepare('INSERT INTO users VALUES(?)').run(uid);
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('fixture-session-a',uid,'2030-01-01T00:00:00.000Z');
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('fixture-session-b',uid,'2030-01-01T00:00:00.000Z');
 db.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:at}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,2,JSON.stringify(me));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,at);
 db.prepare(`INSERT INTO world63_apricot6_motion_control
 (uid,cid,generation,world_epoch,topology_version,locomotion,control_revision,frame_revision,blocker_revision,clock_revision,motion_ms,world_ms)
 VALUES(?,?,?,?,?,'street-foot',3,12,14,?,?,?)`).run(uid,cid,generation,worldEpoch,topologyVersion,clock.revision,clock.motionMs,clock.worldMs);
 let statements=[];
 const XILE_DB={prepare(sql){return {bind(...p){return {async first(){statements.push(sql);return db.prepare(sql).get(...p)??null}}}}}};
 const actor={uid,cid,generation,worldEpoch,topologyVersion};
 const mirror=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async ()=>({
  ...actor,...feet,source:'authoritative-world63-motion',room:'street',locomotion:'foot',frameRevision:12,
  clockRevision:clock.revision,motionMs:clock.motionMs,worldMs:clock.worldMs
 })});
 assert.equal((await mirror(XILE_DB,actor,clock)).state,'current');
 const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',XILE_DB};
 const owner=Object.freeze({});
 let identity={owner,uid,cid,generation,topologyVersion,worldEpoch,version:2,sessionRef:'fixture-session-a'};
 let revision,override,sideEffect;
 let calls=0;
 const capture=async pinned=>{
  calls++;if(sideEffect)await sideEffect();
  const frameRevision=revision??pinned.frameRevision,motionMs=pinned.motionMs;
  const vehicle={x:bay.x,y:bay.y,heading:bay.heading,level:'surface',kind:'registered-parked',vehicleInstanceId:instance,speed:0,
   frameRevision,motionMs};
  const outside={x:wanted.left-2,y:Math.round(bay.y),angle:0,style:'sedan'};
  const physical=roadVehicleFootprint(outside);
  assert.ok(physical.halfLength>2&&outside.x+physical.halfLength>wanted.left);
  return {...pinned,owner,source:'isolated-world63-local-physics-v1',complete:true,coverage:wanted,vehicles:[vehicle],
   obstacles:[{x:outside.x,y:outside.y,heading:0,level:'surface',halfLength:physical.halfLength,halfWidth:physical.halfWidth,
    ownerLabel:'ignored-private-fixture-value',frameRevision,motionMs}],...override};
 };
 const options={env,enabled:true,owner,topologyVersion,readIdentity:async()=>identity,
  captureCommittedLocalScene:capture,now:()=>'2027-01-01T00:00:00.000Z'};
 const scene=isolatedWorldMotionScene(options);
 return {db,owner,scene,options,captures:()=>calls,statements:()=>statements.splice(0),override:v=>override=v,setRev:v=>revision=v,
  setIdentity:p=>identity={...identity,...p},afterSnapshot:f=>sideEffect=f,count:()=>db.prepare('SELECT count(*) n FROM world63_isolated_local_scene').get().n};
}

test('one statement reads actual local hull coverage plus the shared current foot frame; no presence fallback',async t=>{
 const f=await fixture(t);
 assert.equal(await f.scene.read(f.owner,clock,wanted),null);
 assert.equal(await f.scene.publish({},clock,wanted),false);
 assert.equal(await isolatedWorldMotionScene({...f.options,enabled:false}).publish(f.owner,clock,wanted),false);
 assert.equal(await isolatedWorldMotionScene({...f.options,env:{...f.options.env,SOCIETY:'enabled'}}).publish(f.owner,clock,wanted),false);
 assert.equal(f.captures(),0);
 assert.equal(await f.scene.publish(f.owner,clock,wanted),true);
 assert.equal(f.count(),1);
 f.statements();
 const p=await f.scene.read(f.owner,clock,wanted);
 assert.equal(f.statements().length,1);
 assert.deepEqual(p.foot,{...feet,level:'surface',mode:'foot',motionMs:clock.motionMs,frameRevision:12});
 assert.equal(p.vehicles[0].vehicleInstanceId,instance);
 assert.equal(p.obstacles[0].x,wanted.left-2);
 assert.equal(Object.hasOwn(p.obstacles[0],'ownerLabel'),false);
 assert.equal(Object.hasOwn(p,'sessionRef'),false);
 assert.equal(await f.scene.read(f.owner,clock,{...wanted,left:wanted.left-12}),null);
 assert.equal(await f.scene.read(f.owner,{...clock,motionMs:clock.motionMs+1},wanted),null);
 f.setIdentity({sessionRef:'fixture-session-b'});
 assert.equal(await f.scene.read(f.owner,clock,wanted),null);
 f.setIdentity({sessionRef:'fixture-session-a'});
 f.db.prepare("UPDATE world63_apricot6_boarding_feet SET x=x+1 WHERE uid=?").run(uid);
 assert.equal(await f.scene.read(f.owner,clock,wanted),null);
 f.db.prepare("UPDATE world63_apricot6_boarding_feet SET x=x-1 WHERE uid=?").run(uid);
 f.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?")
  .run(JSON.stringify({...me,generation:generation+1}),uid);
 assert.equal(await f.scene.read(f.owner,clock,wanted),null);
});

test('expired authority or a mismatch while capturing cannot publish a partial scene',async t=>{
 const f=await fixture(t);
 f.override({source:'presence'});
 assert.equal(await f.scene.publish(f.owner,clock,wanted),false);
 f.override({complete:false});
 assert.equal(await f.scene.publish(f.owner,clock,wanted),false);
 f.override({coverage:{...wanted,right:wanted.right-1}});
 assert.equal(await f.scene.publish(f.owner,clock,wanted),false);
 f.override({});f.setRev(11);
 assert.equal(await f.scene.publish(f.owner,clock,wanted),false);
 f.setRev(undefined);
 f.afterSnapshot(()=>f.db.prepare("UPDATE world63_apricot6_motion_control SET blocker_revision=15 WHERE uid=?").run(uid));
 assert.equal(await f.scene.publish(f.owner,clock,wanted),false);
 assert.equal(f.count(),0);
 f.afterSnapshot(()=>f.db.prepare("DELETE FROM sessions WHERE token_hash='fixture-session-a'").run());
 assert.equal(await f.scene.publish(f.owner,clock,wanted),false);
 assert.equal(await f.scene.read(f.owner,clock,wanted),null);
 assert.equal(f.count(),0);
});