import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {isolatedParkingInstanceKey} from './world63-parking-instance-key.mjs';
import {isolatedRegisteredPickup} from './world63-registered-parking-pickup.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const uid='fixture-park-owner',cid='fixture-park-cid',at=1802479753842,instance='531335d1-1efb-4609-9e6f-8eab079de025',other='cd198255-9ebe-46d6-8b9d-6d41cd7ae595';
const me={cid,generation:1,caravan:{city:1,model:0,vehicleInstanceId:instance,plate:fleetPlate(1,41),purchased:at+200,insuredUntil:at+900000}};
const epoch={request_id:'national-initial-world.formal.v2',world_ms:at};
const clock={protocol:dualPhaseV1,paused:false,rate:1.5,revision:2,worldMs:at+2250,motionMs:11500};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({me,now:clock.worldMs},()=>true),bay=chooseRegisteredDepotBay(world,title).pickup;
assert.ok(bay?.door);
const p={heading:bay.heading,x:Math.round(bay.x+2*Math.cos(bay.heading)),y:Math.round(bay.y+2*Math.sin(bay.heading))};
const parked={...p,level:'surface',kind:'registered-parked',vehicleInstanceId:instance,speed:0};
const onFoot={...bay.door,actor:uid,level:'surface',mode:'foot'};

test('existing private parking read picks only the real matching car/door and never invents a depot copy',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE world63_parked_pose_fixture(actor TEXT,scope TEXT,title_key TEXT,x INTEGER,y INTEGER,heading REAL,
 record_version INTEGER,world_ms INTEGER,epoch_key TEXT,bay_key TEXT,occupied INTEGER);`);
 db.prepare('INSERT INTO users VALUES (?)').run(uid);
 db.prepare('INSERT INTO bank_accounts VALUES(?,37,0)').run(uid);
 db.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:at}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,2,JSON.stringify(me));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch.request_id,'initial-national-world',0,2,at);
 const XILE_DB={prepare(sql){assert.match(sql.trim(),/^SELECT/i);return {
  async first(){return db.prepare(sql).get()??null},
  bind(...p){return {async first(){return db.prepare(sql).get(...p)??null}}}
 }}};
 const scope=await world63VisualReturnScope(XILE_DB,uid,me,epoch);
 const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>Response.json(clock)},XILE_DB};
 const owner=Object.freeze({});let override={},calls=0;
 const inspect=isolatedRegisteredPickup({enabled:true,env,world,owner,readParkedScene:async q=>{
  calls++;
  return {...q,source:'isolated-authoritative-parked-scene-v1',complete:true,vehicles:[parked],obstacles:[],driver:onFoot,...override};
 }});
 assert.deepEqual(await inspect(uid,owner),{ok:false,code:'no-recorded-location'});
 assert.equal(calls,0);
 db.prepare('INSERT INTO world63_parked_pose_fixture VALUES(?,?,?,?,?,?,?,?,?,?,1)')
  .run(uid,scope,isolatedParkingInstanceKey(me,title),p.x,p.y,p.heading,2,at+500,JSON.stringify([epoch.request_id,at]),bay.key);
 assert.deepEqual(await inspect(uid,owner),{ok:true,state:'at-verified-door'});
 override={driver:{...onFoot,x:onFoot.x+360}};
 const guide=await inspect(uid,owner);
 assert.equal(guide.state,'walk-to-parked-door');
 assert.ok(Math.hypot(guide.waypoint.x-p.x,guide.waypoint.y-p.y)<60);
 assert.ok(!Object.hasOwn(guide,'grant')&&!Object.hasOwn(guide,'vehicleInstanceId'));
 for(const [o,code] of [[{vehicles:[]},'vehicle-not-at-recorded-location'],
  [{vehicles:[{...parked,vehicleInstanceId:other}]},'vehicle-not-at-recorded-location'],
  [{vehicles:[{...parked,x:p.x+12}]},'vehicle-not-at-recorded-location'],
  [{vehicles:[parked,parked]},'vehicle-not-at-recorded-location'],
  [{driver:{...onFoot,level:'underpass'}},'pickup-scene-unverified'],
  [{obstacles:[{...p,level:'surface',halfLength:4,halfWidth:4}]},'vehicle-location-obstructed'],
  [{worldEpoch:'wrong-world'},'pickup-scene-unverified'],[{cid:'wrong-cid'},'pickup-scene-unverified']]){
  override=o;
  assert.deepEqual(await inspect(uid,owner),{ok:false,code},JSON.stringify(o));
 }
 override={obstacles:[{x:onFoot.x,y:onFoot.y,heading:p.heading,level:'surface',halfLength:3,halfWidth:3}]};
 assert.notEqual((await inspect(uid,owner)).state,'at-verified-door');
 assert.deepEqual(await inspect(uid,{}),{ok:false,code:'pickup-authority-unavailable'});
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(
  JSON.stringify({...me,caravan:{...me.caravan,vehicleInstanceId:other}}),uid);
 assert.deepEqual(await inspect(uid,owner),{ok:false,code:'no-recorded-location'});
 assert.deepEqual(
  db.prepare('SELECT x,y,heading,occupied FROM world63_parked_pose_fixture').all().map(x=>({...x})),[{...p,occupied:1}]);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts').get().deposit,37);
});
