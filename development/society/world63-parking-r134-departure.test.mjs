import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,sweptDriveGround} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {models} from '../../site/city2d-vehicles.js';
import {isolatedParkingInstanceKey} from './world63-parking-instance-key.mjs';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {isolatedParkingEnd} from './world63-parking-evidence.mjs';
import {readRecordedParking} from './world63-parking-read.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const uid='fixture-park-A',cid='fixture-role-current',generation=3,at=1802479753842;
const instance='531335d1-1efb-4609-9e6f-8eab079de025',different='cd198255-9ebe-46d6-8b9d-6d41cd7ae595';
const epoch={request_id:'national-initial-world.formal.v2',world_ms:at};
const me={cid,generation,caravan:{city:1,model:0,vehicleInstanceId:instance,
 plate:fleetPlate(1,41),purchased:at+200,insuredUntil:at+800000}};
const clock={protocol:dualPhaseV1,rate:1.5,paused:false,revision:2,motionMs:11500,worldMs:at+2250};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({me,now:clock.worldMs},()=>true);
const checked=chooseRegisteredDepotBay(world,title);
assert.ok(checked.ok);
const bay=checked.pickup,heading=bay.heading;
const position={x:Math.round(bay.x+2*Math.cos(heading)),y:Math.round(bay.y+2*Math.sin(heading)),heading};
assert.notDeepEqual([position.x,position.y],[Math.round(bay.x),Math.round(bay.y)]);
const adapter=db=>({prepare(sql){return {async first(){return db.prepare(sql).get()??null},bind(...p){return {async first(){return db.prepare(sql).get(...p)??null}}}}}});
function fixture(t){
 const uri='file:parking-R134-terminal-fixture?mode=memory&cache=shared',db=new DatabaseSync(uri);
 t.after(()=>{if(db.isOpen)db.close()});
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE world63_parked_pose_fixture (
  actor TEXT NOT NULL,scope TEXT NOT NULL,title_key TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,heading REAL NOT NULL,
  record_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,epoch_key TEXT NOT NULL,bay_key TEXT NOT NULL,
  occupied INTEGER NOT NULL CHECK(occupied IN (0,1)),PRIMARY KEY(actor,scope,title_key,bay_key));
 CREATE UNIQUE INDEX fixture_one_occupant_per_bay ON world63_parked_pose_fixture(epoch_key,bay_key) WHERE occupied=1;
 CREATE UNIQUE INDEX fixture_one_bay_per_title ON world63_parked_pose_fixture(actor,scope,title_key) WHERE occupied=1;`);
 db.prepare('INSERT INTO users VALUES (?)').run(uid);
 db.prepare('INSERT INTO bank_accounts VALUES (?,37,0)').run(uid);
 db.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:at}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,2,JSON.stringify(me));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch.request_id,'initial-national-world',0,2,at);
 return {uri,db};
}
test('R134 departure clears exactly the original saved bay only when the same vehicle has actually left',async t=>{
 const {db}=fixture(t),XILE_DB=adapter(db);
 const scope=await world63VisualReturnScope(XILE_DB,uid,me,epoch),epochKey=JSON.stringify([epoch.request_id,at]);
 const occupied=at+500;
 db.prepare('INSERT INTO world63_parked_pose_fixture VALUES(?,?,?,?,?,?,?,?,?,?,1)').run(
  uid,scope,isolatedParkingInstanceKey(me,title),position.x,position.y,position.heading,2,occupied,epochKey,bay.key);
 const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>Response.json(clock)},XILE_DB};
 const segment=base=>Array.from({length:7},(_,i)=>({...position,x:position.x+base*i*22*Math.cos(heading),
  y:position.y+base*i*22*Math.sin(heading),driver:uid,worldMs:at+750+135*i,
  frameRevision:i+12,motionMs:10500+90*i,level:'surface',vehicleInstanceId:instance,driveControlRevision:9}));
 const body=pos=>({...roadVehicleFootprint({...pos,angle:pos.heading,shape:'sedan'}),level:'surface'});
 const bounds={...body(bay),halfLength:bay.length/2+2,halfWidth:bay.width/2+2};
 const clear=(x,y,heading)=>{const tile=world.at(x,y);return !!tile&&!tile.lake&&!tile.network?.tunnel&&clearDriveHull(world,models.sedan,x,y,heading)};
 const trace=[1,-1].map(segment).find(steps=>steps.slice(1).every((p,i)=>sweptDriveGround(steps[i],p,clear))&&
  !stationaryRoadOverlap(body(steps.at(-1)),bounds));
 assert.ok(trace,'the surveyed bay has a continuous driving exit');
 const expected={actor:uid,cid,generation,worldEpoch:epochKey,vehicleInstanceId:instance,
  source:'isolated-authoritative-drive-departure-v1',clearance:'committed-swept-movement-v1',
  complete:true,scope,bayKey:bay.key,titleKey:title.key,endId:'fixture-leave',parkedWorldMs:occupied,
  clockRevision:clock.revision,worldVersion:2,driveControlRevision:9,frames:trace};
 let proof=expected;
 const release=isolatedParkingEnd({env,world,requireMotionOwner:true,observeEnding:async()=>null,observeDeparture:async()=>proof}).release;
 const before=await readRecordedParking(XILE_DB,{user:uid,scope,me,clock,version:2,requireVehicleInstance:true});
 assert.deepEqual(before.pose,position);
 for(const [rewrite,why] of [[{vehicleInstanceId:different},'no-same-instance-clear-departure'],
  [{clearance:'client-repaint'},'no-same-instance-clear-departure'],
  [{frames:trace.slice(0,3)},'vehicle-not-clear-of-bay'],
  [{frames:[trace[0],trace[3],trace.at(-1)]},'vehicle-not-clear-of-bay']]){
  proof={...expected,...rewrite};assert.equal((await release(uid,proof.endId)).reason,why);
  assert.equal(db.prepare('SELECT occupied FROM world63_parked_pose_fixture').get().occupied,1);
 }
 proof=expected;
 const released=await release(uid,proof.endId);
 assert.deepEqual(released,{ok:true,worldMs:trace.at(-1).worldMs});
 assert.equal((await release(uid,proof.endId)).reason,'no-existing-occupant');
 const after=await readRecordedParking(XILE_DB,{user:uid,scope,me,clock,version:2,requireVehicleInstance:true});
 assert.equal(after.pose,null);
 const holder=db.prepare('SELECT body FROM society_entities').get();
 assert.deepEqual(JSON.parse(holder.body),me);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts').get().deposit,37);
});