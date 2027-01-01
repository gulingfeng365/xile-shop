import assert from 'node:assert/strict';
import test from 'node:test';
import {apartment} from '../../../site/city2d-atlas.js';
import {chooseRegisteredDepotBay} from '../../../site/city2d-depot-bays.js';
import {fleet} from '../../../site/city2d-fleet.js';
import {activeHousing,matchesHomeAddress} from '../../../site/city2d-housing-return.js';
import {bayId,mapFormat,parkingSpaces} from '../../../site/city2d-map-contract.js';
import {layoutBlock,streetRect,contains} from '../../../site/city2d-rebuild-block.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {models} from '../../../site/city2d-vehicles.js';
import {visualReturnMemory} from '../../../site/city2d-visual-return.js';
import {homeInventory,homeQuote,settleHome} from '../../society/home-market.mjs';
import {legalRegisteredPark} from '../../society/world63-vehicle-parking.mjs';
import {housingDesign,legacyProfile} from './housing-design.mjs';
import {resolveProceduralSource} from './sources.mjs';

const pin={...mapFormat,revision:'new-map',manifestDigest:'6'.repeat(64)}, sourceRevision='old-map';
const marketDoor=unit=>apartment(unit).id;
const map=expand(region(simulate(0)),0,()=>{});
const oldSources=new Map(),buildings=new Map(),bays=new Map();
const cottage='road-203880457';
for (const [unit,marketFloor] of [[0,1],[1,1],[6,4],[null,null]]) {
  const id=unit==null ? cottage : marketDoor(unit), src=resolveProceduralSource(map,id);
  if (unit!=null) Object.assign(src,{marketCity:0,marketUnit:unit,marketFloor,marketHome:id+'#'+marketFloor+'01'});
  oldSources.set(id,src);
  const spec=housingDesign({...legacyProfile(src),grade:2,householdSize:2,bedsPerUnit:src.sleepingCapacity??2});
  const block=layoutBlock(streetRect(9100+buildings.size*4,11700,3,3),buildings.size%2===1,[{id,district:src.district,spec}],[]);
  buildings.set(id,block.lots[0]);
  for (const bay of parkingSpaces(block.lots[0])) bays.set(bay.id,bay);
}
const streetClear=(x,y)=>![...buildings.values()].some(b=>contains(b.rect,x,y));
const legacy=id=>oldSources.get(id),locate=id=>buildings.get(id),parking=id=>bays.get(id);
const make=(extra={})=>createRebuildCompatibility({pin,sourceRevision,legacy,locate,parking,marketDoor,
  floorPlan:housingFloor,streetClear,...extra});
const oldPose=(door,floor)=>({version:2,mode:'national-63',scene:'indoor',x:420,y:490,
  locationId:door,floor,streetX:legacy(door).point[0],streetY:legacy(door).point[1],at:900});

test('actual visual-return scope and old apartment rooms survive reversible projection',()=>{
  const store=new Map(), storage=()=>({getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)});
  const scope='2'.repeat(64), memory=visualReturnMemory({storage,walkable:()=>true});
  const door=marketDoor(6), home=door+'#401';
  assert.equal(memory.observe(scope),null);
  assert.ok(memory.rememberPose(oldPose(door,4),true));
  const before=[...store], saved=memory.geometryCandidate(scope);
  const c=make({authorize:q=>q.home===home && q.level===4});
  const mapped=c.resolve(home);
  assert.equal(mapped.ok,true);
  assert.equal(mapped.room,'401');
  assert.deepEqual(c.resolve(door+':4').point,locate(door).point);
  assert.equal(c.resolve(door+'#101').ok,false);
  const result=c.restore(saved,{home});
  assert.ok(result.ok);
  assert.equal(result.pose.locationId,door);
  assert.equal(result.pose.floor,4);
  assert.deepEqual([result.pose.streetX,result.pose.streetY],locate(door).point);
  const target=housingFloor(locate(door).spec,4).units.find(u=>u.room==='401');
  assert.deepEqual([result.pose.x,result.pose.y],target.entry);
  assert.deepEqual(c.undo(result.rollback),saved);
  assert.equal(c.restore(result.pose,{home}).reason,'unexpected-pose-revision');
  assert.deepEqual([...store],before);
  assert.equal(memory.observe('5'.repeat(64)),null);
  assert.ok(memory.locked());
  assert.equal(memory.geometryCandidate(scope),null);
});

test('ambiguous and revoked saves cannot enter a dwelling or attach to another nearby door',()=>{
  const door=marketDoor(0), saved=oldPose(door,1);
  for (const authorize of [()=>false,async()=>true,()=>({allowed:true})]) {
    const c=make({authorize}), result=c.restore(saved);
    assert.equal(result.reason,'public-door-only');
    assert.equal(result.pose.scene,'street');
    assert.deepEqual([result.pose.x,result.pose.y],locate(door).point);
    assert.equal(result.pose.home,undefined);
    assert.deepEqual(c.undo(result.rollback),saved);
  }
  const c=make({authorize:()=>true});
  assert.equal(c.restore({...saved,streetX:saved.streetX+29}).reason,'mismatched-original-door');
  assert.equal(c.restore({...saved,streetX:undefined}).ok,false);
  assert.equal(c.restore(saved,{home:marketDoor(1)+'#101'}).reason,'mismatched-home');
  assert.equal(c.restore(saved,{home:door+'#201'}).reason,'mismatched-floor');
  assert.equal(c.restore({...saved,floor:100}).reason,'legacy-floor-unavailable');
  assert.equal(make({streetClear:()=>false}).restore(saved).reason,'unreachable-door');
  assert.equal(make({authorize:()=>true,indoorClear:()=>false}).restore(saved).reason,'blocked-interior');
  const missing={...saved,locationId:'front-0-23'};
  const result=c.restore(missing);
  assert.equal(result.reason,'legacy-source-unavailable');
  assert.deepEqual(c.undo(result.rollback),missing);
  assert.equal(c.restore({...saved,mode:'other'}).ok,false);
  assert.equal(c.restore({...saved,scene:'drive'}).reason,'driving-owner-required');
});

test('a street save covered by new walls stays outdoors and never restores old movement',()=>{
  const b=locate(marketDoor(1));
  const [u,v,w,h]=b.rect, p={version:1,mode:'national-63',scene:'street',x:u+w/2,y:v+h/2};
  const blocked=make().restore(p);
  assert.equal(blocked.reason,'street-replanning-required');
  assert.deepEqual(make().undo(blocked.rollback),p);
  const c=make({relocateStreet:()=>b.sidewalk});
  assert.equal(c.restore(p).pose.scene,'street');
  assert.deepEqual(c.restore(p).pose,{...p,version:2,mapRevision:pin.revision,x:b.sidewalk[0],y:b.sidewalk[1]});
  const auto=c.restore({...p,version:2,scene:'auto',x:b.sidewalk[0],y:b.sidewalk[1],heading:2});
  assert.equal(auto.reason,'same-street');
  assert.equal(auto.pose.scene,'street');
  assert.equal(auto.pose.heading,undefined);
});

test('an old two-storey rural visit keeps #101 and a metro marker remains a public entrance',()=>{
  const p={...oldPose(cottage,2),locationId:'rural-visit/'+cottage+'#101'};
  const c=make({authorize:q=>q.visit && q.home===cottage+'#101'});
  assert.equal(c.resolve(cottage+'#201').ok,false);
  const result=c.restore(p);
  assert.equal(result.reason,'same-home');
  assert.equal(result.pose.floor,2);
  assert.deepEqual(c.undo(result.rollback),p);
  const id='metro-0',district=legacy(marketDoor(0)).district;
  const transit=make({legacy:()=>({id,district,point:[500,600],marker:true,levels:1}),
    marker:()=>({id,district,point:[600,700]}),authorize:()=>true});
  const station=transit.restore({...p,locationId:id,floor:1,streetX:500,streetY:600});
  assert.equal(station.reason,'station-entrance');
  assert.equal(station.pose.scene,'street');
});

function realBatch() {
  const people={a:{},b:{}},s={tick:360,people,firms:{9:{cash:40000,open:true}}};
  for (const [id,op,unit] of [['a','buy',6],['b','rent',1]]) {
    const price=homeQuote(unit,homeInventory(s).demand)[op];
    settleHome(s,id,{type:'homeMarket',op,unit,price,revision:0});
  }
  const me=people.a;
  assert.ok(matchesHomeAddress(apartment(6),activeHousing({me}),4));
  const title={id:'title-a',assetId:'asset-a',...me.homeTitle,homeRevision:me.homeRevision};
  const lease={id:'lease-b',assetId:'asset-b',...people.b.lease};
  const car={city:0,model:0,vehicleInstanceId:'sedan-b'};
  const {pickup}=chooseRegisteredDepotBay(map,car);
  const pose={x:Math.round(pickup.x),y:Math.round(pickup.y),angle:pickup.heading};
  const old=legalRegisteredPark(map,car,pose);
  assert.equal(old.key,pickup.key);
  const parkingRecord={id:'record-b',vehicleId:car.vehicleInstanceId,...car,parkingId:old.key,
    vehicleParking:{...old,pose,status:'parked',revision:3,at:18000,footHead:{seq:0}},
    buildingId:lease.door,targetParkingId:bayId(lease.door,1)};
  return {sourceRevision,addresses:[lease.door,title.home,title.door+':4'],
    actors:[{id:'actor-a',pose:oldPose(title.door,4),home:title.home}],
    titles:[title],leases:[lease],parkingAssignments:[parkingRecord]};
}
const owner={verifyRecord:()=>true,authorize:q=>q.actorId==='actor-a',
  vehicleSize:r=>models[fleet[r.model][4]].slice(0,2)};

test('native title, lease and real depot parking retain immutable IDs, full source and no authority',()=>{
  const c=make(owner), raw=realBatch(), original=structuredClone(raw);
  const result=c.planMigration(raw);
  assert.ok(result.ok,result.reason);
  assert.equal(result.writes,0);
  assert.equal(result.authorizesWrite,false);
  assert.equal(result.titles[0].assetId,raw.titles[0].assetId);
  assert.equal(result.titles[0].home,raw.titles[0].home);
  assert.equal(result.titles[0].room,'401');
  assert.equal(result.leases[0].home,raw.leases[0].home);
  assert.equal(result.actors[0].pose.scene,'indoor');
  const p=result.parkingAssignments[0], q=raw.parkingAssignments[0];
  assert.equal(p.vehicleId,q.vehicleId);
  assert.equal(p.parkingId,q.parkingId);
  assert.equal(p.targetParkingId,q.targetParkingId);
  assert.ok(contains(parking(p.targetParkingId).rect,p.proposedPose.x,p.proposedPose.y));
  assert.equal(p.proposedPose.footHead,undefined);
  assert.equal(p.requiresOwnerRevalidation,true);
  assert.deepEqual(raw,original);
  assert.throws(()=>{result.titles[0].assetId='other'});
  raw.leases[0].until+=1;
  assert.deepEqual(c.undo(JSON.parse(JSON.stringify(result.rollback))),original);
});

test('legacy building-only lease is never converted to a private room or active permission',()=>{
  const c=make(owner), old={unit:6,city:0,until:350};
  assert.ok(matchesHomeAddress(apartment(6),old,1));
  const result=c.planMigration({sourceRevision,leases:[{id:'expired',...old}]});
  assert.equal(result.leases[0].home,null);
  assert.equal(result.leases[0].door,marketDoor(6));
  assert.equal(result.leases[0].exclusiveScope,'building');
  assert.equal(result.leases[0].level,1);
  assert.equal(result.leases[0].until,undefined);
});

test('all or nothing on ambiguous rights, stale world, double parking, tampering or unknown authority',()=>{
  const c=make(owner), raw=realBatch();
  const parkingRow=raw.parkingAssignments[0];
  assert.equal(make().planMigration(raw).reason,'unverified-actor');
  assert.equal(make({...owner,verifyRecord:async()=>true}).planMigration(raw).reason,'unverified-actor');
  assert.equal(make({...owner,vehicleSize:()=>[140,32]}).planMigration(raw).reason,'vehicle-too-large');
  assert.equal(make({...owner,parking:id=>({...parking(id),occupied:true})}).planMigration(raw).reason,'occupied-bay');
  for (const mutate of [
    q=>q.sourceRevision='stale', q=>q.addresses.push(q.addresses[0]), q=>q.actors[0].pose.floor=0,
    q=>q.titles[0].serial++, q=>q.titles[0].unit=0, q=>q.leases[0].floor++,
    q=>q.leases.push({id:'other',home:q.titles[0].home}),
    q=>q.leases.push({id:'other',home:q.titles[0].door+'#402',exclusiveScope:'floor'}),
    q=>q.leases.push({id:'other',unit:6,city:0,until:10}),
    q=>q.parkingAssignments[0].vehicleId='other', q=>q.parkingAssignments[0].vehicleParking.status='driving',
    q=>q.parkingAssignments[0].vehicleParking.key='unrelated',
    q=>q.parkingAssignments[0].targetParkingId=bayId(marketDoor(6),1),
    q=>q.parkingAssignments.push({...parkingRow,id:'duplicate',vehicleId:'other',parkingId:'other'}),
    q=>q.parkingAssignments.push({...parkingRow,id:'duplicate',vehicleId:'other',targetParkingId:bayId(marketDoor(1),2)})
  ]) {
    const q=structuredClone(raw);
    mutate(q);
    const before=structuredClone(q), result=c.planMigration(q);
    assert.equal(result.ok,false,mutate.toString());
    assert.equal(result.writes,0);
    assert.equal(result.titles,undefined);
    assert.equal(result.rollback,undefined);
    assert.deepEqual(q,before);
  }
  let current=pin;
  const changed=make({...owner,readPin:()=>current,verifyRecord:()=>{
    current={...pin,manifestDigest:'9'.repeat(64)};
    return true;
  }});
  assert.equal(changed.planMigration(raw).reason,'stale-map-revision');
  assert.equal(changed.resolve(raw.titles[0].home).reason,'stale-map-revision');
  assert.equal(make({pin:current}).undo(c.planMigration(raw).rollback),null);
});

test('district audit reopens a real encoded block and checks every historical key and floor',async()=>{
  const {auditCompatibilityDistrict}=await import('./compatibility-audit.mjs');
  const {serviceFloor}=await import('../../../site/city2d-rebuild-services.js');
  const {designService}=await import('./services.mjs');
  const residence=legacy(marketDoor(6));
  const shop=resolveProceduralSource(map,'road-963543819');
  assert.equal(shop.district,residence.district);
  const publicSpec=designService('shop',{levels:2});
  assert.ok(serviceFloor(publicSpec,2).core);
  const sources={id:residence.district,housing:[residence],services:[shop]};
  const shard={format:mapFormat,district:sources.id,city:'YD-XL-XLC',state:'YD-XL',
    specs:[locate(residence.id).spec,publicSpec],legacy:[[residence.id,0],[shop.id,1]],
    places:[{id:'YD-XL-XLC/main/0001',highWater:0,blocks:[[9100,11700,3,3,0,[-1],[-2],1]]}]};
  const q={pin,sourceRevision,shard,sources};
  const result=auditCompatibilityDistrict(q);
  assert.equal(result.doors,2);
  assert.equal(result.marketListings,1);
  assert.equal(result.oldHomeKeys,residence.keys.length);
  assert.equal(result.syntheticRoundTrips,2+result.oldHomeKeys+result.oldFloors);
  assert.equal(result.oldFloors,residence.levels+2);
  const mismatch=structuredClone(q);
  mismatch.shard.legacy[0][0]='road-123';
  assert.throws(()=>auditCompatibilityDistrict(mismatch),/lost building/);
  const missing=structuredClone(q);
  missing.shard.legacy[1][0]=residence.id;
  assert.throws(()=>auditCompatibilityDistrict(missing),/duplicate/);
});

test('server-only review checks the same source epoch, geometry, native parking key and every immutable record',async t=>{
  const {DatabaseSync}=await import('node:sqlite');
  const {reviewOwnerMigration,migrationReviewAuthority}=await import('./compat-owner.mjs');
  const {readResidentialWorldGeometry,residentialWorldGeometryAuthority}=await import('../../society/world63-residential-live-topology.mjs');
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);
    CREATE TABLE society_receipts(actor TEXT,delta INTEGER,command TEXT,request_id TEXT,version INTEGER,world_ms INTEGER);
    CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT);
    INSERT INTO society_receipts VALUES('',0,'initial-national-world','national-initial-world.formal.v2',2,16000);
    INSERT INTO society_world VALUES(1,50,'{"format":2,"now":18000}');`);
  const env={XILE_DB:{prepare(sql){
    assert.match(sql,/^SELECT /);
    return {first:async()=>db.prepare(sql).get()};
  }}};
  const epoch={epochId:'national-initial-world.formal.v2',epochAt:16000,worldVersion:50};
  const {worldMs,geometryDigest}=await readResidentialWorldGeometry(env,epoch,residentialWorldGeometryAuthority);
  const scope={...epoch,worldMs,geometryDigest}, batch=realBatch();
  const parked=batch.parkingAssignments[0];
  parked.vehicleInstanceId=parked.vehicleId=crypto.randomUUID();
  const stored=structuredClone(batch);
  const readRecord=async(kind,id)=>{
    const field={actor:'actors',parking:'parkingAssignments',title:'titles',lease:'leases'}[kind];
    return {scope,record:stored[field].find(r=>r.id===id)};
  };
  const options={env,scope,pin,readPin:()=>pin,sourceRevision,legacy,locate,streetClear,parking,
    floorPlan:housingFloor,authorize:owner.authorize,authorizeRead:()=>true,readBatch:async()=>({scope,batch}),readRecord};
  const review=extra=>reviewOwnerMigration({...options,...extra},migrationReviewAuthority);
  assert.equal((await reviewOwnerMigration(options)).reason,'owner-required');
  assert.equal((await review({authorizeRead:()=>false})).reason,'review-not-authorized');
  const result=await review();
  assert.ok(result.ok,result.reason);
  assert.equal(result.coverage,'supplied-records-only');
  assert.deepEqual(result.scope,scope);
  assert.equal(result.writes,0);
  assert.deepEqual(make().undo(result.rollback),stored);
  assert.equal((await review({scope:{...scope,worldVersion:51}})).reason,'source-frame-mismatch');
  assert.equal((await review({legacy:id=>({...legacy(id),point:[100,200]})})).reason,'legacy-source-unavailable');
  assert.equal((await review({readRecord:()=>({scope,record:{}})})).reason,'record-changed');
  let scans=0;
  assert.equal((await review({readBatch:()=>({scope,batch:++scans===1?batch:{...batch,leases:[]}})})).reason,
    'inventory-changed');
  let approved=true;
  assert.equal((await review({authorizeRead:()=>{const was=approved;approved=false;return was}})).reason,
    'review-not-authorized');
  let titleReads=0;
  assert.equal((await review({readRecord:async(kind,id)=>{
    const latest=await readRecord(kind,id);
    if (kind==='title' && ++titleReads===2) latest.record={...latest.record,homeRevision:55};
    return latest;
  }})).reason,'record-changed');
  const old=parked.vehicleParking.pose.x;
  stored.parkingAssignments[0].vehicleParking.pose.x=parked.vehicleParking.pose.x=old+1000;
  assert.equal((await review()).reason,'old-parking-unverified');
  stored.parkingAssignments[0].vehicleParking.pose.x=parked.vehicleParking.pose.x=old;
  assert.equal((await review({readRecord:async(kind,id)=>{
    if (kind==='parking') db.exec('UPDATE society_world SET version=51');
    return readRecord(kind,id);
  }})).reason,'source-frame-changed');
});
