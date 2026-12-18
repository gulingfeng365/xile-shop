import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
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
test('R134 dual motion: same registered vehicle parks at the real bay and read-only reconnect recovers the exact pose',async t=>{
 const {uri,db}=fixture(t),XILE_DB=adapter(db);
 let sample={...clock};
 const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>Response.json(sample)},XILE_DB};
 const scope=await world63VisualReturnScope(XILE_DB,uid,me,epoch);
 const pose=(source,motionMs,frameRevision,driver)=>({...source,driver,speed:0,motionMs,frameRevision,
  worldMs:at+Math.round((motionMs-10000)*1.5)});
 const frame={actor:uid,cid,generation,vehicleInstanceId:instance,scope,titleKey:title.key,endId:'fixture-ending',
  source:'isolated-authoritative-drive-terminal-v1',worldEpoch:JSON.stringify([epoch.request_id,at]),
  bayKey:bay.key,worldVersion:2,clockRevision:sample.revision,complete:true,dynamic:[],
  approach:pose({...position,x:position.x-4*Math.cos(heading),y:position.y-4*Math.sin(heading)},10300,4,uid),
  halt:pose(position,10700,5,uid),exit:pose(position,11100,6,null),
  driverOnFoot:{...bay.door,actor:uid,motionMs:11100,frameRevision:6,level:'surface'}};
 let edge=frame;
 const persist=isolatedParkingEnd({env,world,requireMotionOwner:true,observeEnding:async id=>id===edge.endId?edge:null});
 const sameVisibleTitle={...me,caravan:{...me.caravan,vehicleInstanceId:different}};
 assert.equal(activeDepotTitle({me:sameVisibleTitle,now:clock.worldMs},()=>true).key,title.key);
 for(const [override,expected] of [
  [{vehicleInstanceId:different},'no-same-instance-terminal-motion'],
  [{driverOnFoot:{...frame.driverOnFoot,frameRevision:5}},'no-same-instance-terminal-motion'],
  [{driverOnFoot:{...frame.driverOnFoot,x:position.x,y:position.y}},'no-physical-door-exit'],
  [{bayKey:'not-a-registered-bay'},'no-certified-bay']
 ]){
  edge={...frame,...override};
  assert.equal((await persist(uid,edge.endId)).reason,expected);
 }
 edge=frame;
 assert.equal(db.prepare('SELECT count(*) n FROM world63_parked_pose_fixture').get().n,0);
 assert.deepEqual(await persist(uid,frame.endId),{ok:true,worldMs:frame.exit.worldMs});
 assert.equal((await persist(uid,frame.endId)).ok,false);
 const reconnect=new DatabaseSync(uri);t.after(()=>reconnect.close());db.close();
 const reads=adapter(reconnect),view={user:uid,scope,me,clock:sample,version:2,requireVehicleInstance:true};
 const saved=await readRecordedParking(reads,view);
 assert.equal(saved.titleKey,title.key);
 assert.deepEqual(saved.pose,position);
 const savedAtVersion=reconnect.prepare('SELECT world_ms FROM world63_parked_pose_fixture').get();
 assert.equal((await readRecordedParking(reads,{...view,me:sameVisibleTitle})).pose,null);
 assert.equal((await readRecordedParking(reads,{...view,me:{...me,cid:'fixture-role-other'}})).pose,null);
 assert.deepEqual(reconnect.prepare('SELECT world_ms FROM world63_parked_pose_fixture').get(),savedAtVersion);
 assert.equal(reconnect.prepare('SELECT deposit FROM bank_accounts').get().deposit,37);
});
