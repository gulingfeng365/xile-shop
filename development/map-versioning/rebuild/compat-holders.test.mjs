// CITY_NATIONAL=1 REVISE_ROOT=SEALED_DIRECTORY node development/map-versioning/rebuild/compat-holders.test.mjs
// Isolated SQLite only. Exercise original purchase/rental/parking commands
// and original population, address, vehicle and world readers. No server.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {apartment} from '../../../site/city2d-atlas.js';
import {chooseRegisteredDepotBay} from '../../../site/city2d-depot-bays.js';
import {activeDepotTitle} from '../../../site/city2d-depot-title.js';
import {fleet,fleetPlate} from '../../../site/city2d-fleet.js';
import {bayId,mapFormat,newBuildingId,parkingSpaces} from '../../../site/city2d-map-contract.js';
import {layoutBlock,streetRect} from '../../../site/city2d-rebuild-block.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {homeInventory,homeQuote,settleHome} from '../../society/home-market.mjs';
import {verifyRegisteredFloorGeometry} from '../../society/world63-residential-geometry.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from '../../society/world63-residential-live-topology.mjs';
import {parkingMotionKey,vehicleParkingAction} from '../../society/world63-vehicle-parking.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {reviewSupplementalAliases,withSupplementalAliases} from './compat-aliases.mjs';
import {openCoverageCatalogue} from './compat-coverage.mjs';
import {migrationReviewAuthority as authority} from './compat-owner.mjs';
import {reviewHolderMigration} from './compat-holders.mjs';
import {reviewSuppliedHolderCounts} from './compat-rights-summary.mjs';
import {auditHeldHomes} from './housing-owner.mjs';
import {housingDesign,legacyProfile} from './housing-design.mjs';
import {registrationCatalogue,resolveProceduralSource,sourceForAddress} from './sources.mjs';

const epoch={epochId:'national-initial-world.formal.v2',epochAt:3000,worldVersion:50};
const pins={epochId:epoch.epochId,epochAt:epoch.epochAt,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),
  allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const member={ordinal:44,cid:'npc-cid-'+'4'.repeat(64),generation:1};
const oldDoor='road-963543817';
const holder=(uid,cid)=>({kind:'people',uid,cid,generation:2,revision:46});
const originalA=holder('fixture-a','fixture-life-a'),originalB=holder('fixture-b','fixture-life-b');
const root=process.env.REVISE_ROOT;
function database(t) {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);
    CREATE TABLE society_receipts(actor TEXT,delta INTEGER,command TEXT,request_id TEXT,version INTEGER,world_ms INTEGER);
    CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT);
    CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,
      source_kind TEXT,world_version INTEGER,revision INTEGER,state_hash TEXT,current_json TEXT);
    CREATE TABLE world63_c38_alias_index(manifest_id TEXT,formal_ordinal INTEGER,formal_cid TEXT,generation INTEGER);
    CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
    CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id TEXT,epoch_at INTEGER,household_id TEXT,
      manifest_id TEXT,source_digest TEXT,member_count INTEGER,members_json TEXT,district TEXT,cohort TEXT);
    CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,
      door_id TEXT,floor INTEGER,verified_sleeping_places INTEGER,room TEXT,floor_key TEXT,district TEXT,
      city INTEGER,legacy_market_unit INTEGER,legacy_market_floor INTEGER,geometry_sha TEXT,catalogue_proof_sha TEXT,
      world_version INTEGER);
    CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,
      member_count INTEGER,household_id TEXT,world_version INTEGER,assignment_id TEXT,members_json TEXT);
    INSERT INTO society_receipts VALUES('',0,'initial-national-world','national-initial-world.formal.v2',2,3000);
    INSERT INTO society_world VALUES(1,50,'{"format":2,"now":18000,"tick":360}');`);
  const env={XILE_DB:{
    prepare(sql){
      assert.match(sql,/^(SELECT|WITH)\b/);
      const stmt=db.prepare(sql);
      const query=(...args)=>({first:async()=>stmt.get(...args),all:async()=>({success:true,results:stmt.all(...args)})});
      return {...query(),bind:query};
    },
    batch:queries=>Promise.all(queries.map(q=>q.all()))
  }};
  return {db,env};
}

async function family({db,scope,map}) {
  const registry=await registrationCatalogue(),q=await registry.get(apartment(0).id+'#201');
  const live=await verifyRegisteredFloorGeometry(map,q,scope);
  assert(live.verified);
  const {epochId:e,epochAt:a,worldVersion,worldMs:processedWorldMs}=scope;
  const household='fixture-family',serialized=JSON.stringify([member]);
  db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?)').run(e,a,member.ordinal,member.cid,1,
    'generated-npc',49,3,'8'.repeat(64),JSON.stringify({household,homeId:q.homeId,lifeState:'active',ownership:null}));
  db.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(e,a,q.homeId,q.door,q.floor,live.sleepingPlacesVerified,q.room,q.floorKey,q.district,q.city,q.legacyMarketUnit,
      q.legacyMarketFloor,q.geometrySha,registry.proofSha,44);
  db.prepare('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?,?,?,?,?,?)')
    .run(e,a,q.homeId,1,household,47,'fixture-assignment',serialized);
  db.prepare('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?)')
    .run(e,a,household,pins.manifestId,'a'.repeat(64),1,serialized,q.district,'append');
  db.prepare('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?)').run(pins.manifestId,member.ordinal,member.cid,1);
  const head={...pins,worldVersion,processedWorldMs,originDistrict:q.district,baselineCity:q.city};
  return {
    readQueries:()=>({scope,complete:true,queries:[{...pins,ordinals:[member.ordinal]}]}),
    readInitializedState:()=>({...head,...member,ok:true,contract:'formal-population-simulation-state-v1',
      stateHash:'8'.repeat(64),receiptId:'7'.repeat(64),rightsAuthority:false,allowActivityPlanning:false,
      simulationState:{status:'canonical-overlay-reserved',household:null,rightsAuthority:false}}),
    readVerifiedHousingCatalogue:()=>({...head,verified:true,authorizesWrite:false,
      homes:[{...q,exclusiveScope:'floor',settlementClass:'main',actualIndependentBeds:live.sleepingPlacesVerified,
        currentLayoutPersisted:true,liveGeometryVerified:true,nativeMarketListingExact:false}]})
  };
}

function issue({db,scope,map,sourceRevision}) {
  const a=structuredClone(originalA),b=structuredClone(originalB);
  const people=Object.fromEntries([a,b].map(h=>[h.uid,{cid:h.cid,generation:h.generation}]));
  const state={people,tick:360,now:scope.worldMs,firms:{9:{cash:40000,open:true}}};
  for(const [owner,op,unit] of [[a,'buy',6],[b,'rent',1]]){
    const price=homeQuote(unit,homeInventory(state).demand)[op];
    settleHome(state,owner.uid,{type:'homeMarket',op,unit,price,revision:0});
  }
  const pa=people[a.uid],pb=people[b.uid];
  const car=pb.caravan={vehicleInstanceId:crypto.randomUUID(),city:0,model:0,purchased:7500,
    plate:fleetPlate(0,42),insuredUntil:50000,condition:100};
  const {pickup}=chooseRegisteredDepotBay(map,car);
  const ground={x:Math.round(pickup.x),y:Math.round(pickup.y),angle:pickup.heading};
  car.vehicleParking={status:'driving',at:12000,revision:2,pose:ground};
  const spot={...ground,room:'street',vehicle:true,style:fleet[0][4],seen:1400,serverNow:1500,
    parkingContext:{...epoch,topologyHash:scope.geometryDigest},
    registeredMotion:{key:parkingMotionKey(car,pb),pose:ground,seen:1400,stationarySince:1000}};
  vehicleParkingAction(state,b.uid,pb,{type:'vehicleParking',op:'park',plate:car.plate,
    purchased:car.purchased,request:'fixture-park'},spot,[],assert.ok,map);
  assert.equal(car.vehicleParking.status,'parked');
  for(const h of [a,b])db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)')
    .run(h.kind,h.uid,h.revision,JSON.stringify(people[h.uid]));
  const pose=(id,floor)=>{
    const [streetX,streetY]=resolveProceduralSource(map,id).point;
    return {version:2,mode:'national-63',scene:'indoor',locationId:id,floor,x:420,y:490,streetX,streetY};
  };
  const title={id:'title-a',assetId:'asset-a',holder:a,...pa.homeTitle,homeRevision:pa.homeRevision};
  const lease={id:'lease-b',assetId:'asset-b',holder:b,...pb.lease};
  const vehicle={id:'parking-b',holder:b,vehicleId:car.vehicleInstanceId,vehicleInstanceId:car.vehicleInstanceId,
    model:0,city:0,tenure:'owned',titleKey:activeDepotTitle({me:pb,now:state.now},()=>true).key,
    vehicleParking:car.vehicleParking,parkingId:car.vehicleParking.key,buildingId:lease.door,targetParkingId:bayId(lease.door,1)};
  const batch={sourceRevision,actors:[{id:a.cid,holder:a,home:title.home,pose:pose(title.door,title.floor)},
    {id:b.cid,holder:b,home:lease.home,pose:pose(lease.door,lease.floor)}],
    titles:[title],leases:[lease],parkingAssignments:[vehicle]};
  return {batch,pose};
}

async function fixture(t,{real=false,supplement=false}={}) {
  const {db,env}=database(t);
  const {map,worldMs,geometryDigest}=await readResidentialWorldGeometry(env,epoch,residentialWorldGeometryAuthority);
  const scope={...epoch,worldMs,geometryDigest};
  const expected=process.env.REVISE_PIN;
  const artifact=real?readArtifact(root,expected?JSON.parse(readFileSync(expected)):null):null;
  const sourceRevision=artifact?.manifest.sourceRevision??'old-source';
  const pin=artifact?.pin??{...mapFormat,revision:supplement?'extended':'sample',manifestDigest:(supplement?'d':'b').repeat(64)};
  const {batch,pose}=issue({db,scope,map,sourceRevision});
  const families=await family({db,scope,map});
  const sources=new Map(),buildings=new Map(),blocks=[],bays=new Map();
  let district;
  for(const n of [0,1,6,...supplement?[null]:[]]){
    const id=n==null?oldDoor:apartment(n).id,src=resolveProceduralSource(map,id);
    if(n!=null)Object.assign(src,{marketUnit:n,marketCity:0,marketFloor:n===6?4:1,
      marketHome:id+(n===6?'#401':'#101')});
    sources.set(id,src);
    let lot;
    if(real){
      if(district?.district!==src.district)district=openDistrict(artifact.district(src.district));
      lot=district.locate(id);blocks.push(district.at(...lot.point));
    }else{
      const spec=housingDesign({...legacyProfile(src),grade:2,householdSize:2});
      const block=layoutBlock(streetRect(9150+blocks.length*4,11700,3,3),false,[{id,district:src.district,spec}],[]);
      blocks.push(block);lot=block.lots[0];
    }
    buildings.set(id,lot);
    for(const bay of parkingSpaces(lot))bays.set(bay.id,bay);
  }
  const locate=id=>buildings.get(id),parking=id=>bays.get(id),floorPlan=housingFloor;
  const streetClear=(x,y)=>blocks.some(b=>blockClear(b,[x,y]));
  const reader=createRebuildCompatibility({pin,sourceRevision,legacy:id=>sources.get(id),locate,parking,
    floorPlan,streetClear});
  const catalogue=real?await openCoverageCatalogue(root,pin,authority):{
    pin,sourceRevision,readPin:()=>pin,prior:supplement?[oldDoor]:[],
    matchesLot:lot=>!!lot&&lot===locate(lot.id),
    indexed:key=>sources.has(key),lookup:key=>sourceForAddress(map,key,sources),
    resolve:(district,key)=>{
      const q=reader.resolve(key);
      return q.ok?{...q,plannedBeds:locate(q.door).spec.bedsPerUnit}:q;
    }
  };
  const readRecord=(kind,id)=>{
    const field={actor:'actors',title:'titles',lease:'leases',parking:'parkingAssignments'}[kind];
    return {scope,record:structuredClone(batch[field].find(r=>r.id===id))};
  };
  const options={env,catalogue,scope,sourceRevision,authorizeRead:()=>true,authorize:()=>true,
    readBatch:()=>({scope,batch:structuredClone(batch)}),readRecord,readVehicleClock:()=>({scope,clock:{worldMs,paused:false}}),
    families,locate,parking,streetClear,floorPlan};
  const review=patch=>reviewHolderMigration({...options,...patch},authority);
  function oldSave(){
    delete batch.actors[1].home;
    batch.actors[1].pose=pose(oldDoor,1);
  }
  // Choose one synthetic empty building or an actual measured geometry.
  // Occupancy below is always a test inventory, including the real-map run.
  function sampleLot(){
    const src=resolveProceduralSource(map,oldDoor);
    let block,lot;
    if(real){
      const area=openDistrict(artifact.district(src.district));
      for(block of area.blocks()){
        lot=block.lots.find(l=>l.id.startsWith('xlb-')&&l.spec.type==='midrise'&&
          l.spec.perFloor===4&&l.spec.bedsPerUnit>=2&&!block.stations);
        if(lot)break;
      }
    }else{
      const spec=housingDesign({type:'midrise',perFloor:4,levels:6,grade:2,householdSize:2});
      const id=newBuildingId('YD-XL-XLC/main/0001',1);
      block=layoutBlock(streetRect(9300,11700,3,3),false,[{id,district:src.district,spec}],[]);
      lot=block.lots[0];
    }
    assert(lot);
    blocks.push(block);
    buildings.set(lot.id,lot);
    for(const bay of parkingSpaces(lot))bays.set(bay.id,bay);
    return lot;
  }
  return {db,review,options,batch,reader,oldSave,locate,sampleLot};
}

async function checkAll({db,review,options,batch,reader,locate}) {
  const before=db.prepare('SELECT total_changes() n').get().n;
  assert.equal((await reviewHolderMigration(options)).reason,'owner-required');
  assert.equal((await review({authorizeRead:()=>false})).reason,'review-not-authorized');
  const result=await review();
  assert(result.ok,result.reason);
  assert.equal(result.releaseApproved,false);
  assert.equal(result.allPrivateSavesVerified,false);
  assert.equal(result.reviewedRecords,5);
  assert.equal(result.reviewedHouseholds,1);
  assert.equal(result.ownerPlan(),null);
  assert(!/fixture-|road-|vehicleInstance|asset-|#/.test(JSON.stringify(result)));
  const {plan,holders,families}=result.ownerPlan(authority);
  assert.equal(holders.length,5);
  assert.equal(plan.writes,0);
  assert.deepEqual(reader.undo(plan.rollback),batch);
  assert.deepEqual(plan.actors.map(r=>r.pose.scene),['indoor','indoor']);
  assert.equal(plan.titles[0].assetId,batch.titles[0].assetId);
  assert.equal(plan.leases[0].assetId,batch.leases[0].assetId);
  const [bay]=plan.parkingAssignments;
  assert.equal(bay.vehicleId,batch.parkingAssignments[0].vehicleInstanceId);
  assert.equal(bay.parkingId,batch.parkingAssignments[0].parkingId);
  assert.equal(bay.targetParkingId,bayId(batch.leases[0].door,1));
  assert(bay.requiresOwnerRevalidation);
  assert(!('footHead' in bay));
  assert.equal(families[0].tenure,'public-occupancy');
  assert.equal(families[0].householdId,'fixture-family');
  assert.deepEqual(families[0].point,locate(apartment(0).id).point);
  assert.equal(families[0].level,2);
  families[0].point[0]=0;
  assert.notEqual(result.ownerPlan(authority).families[0].point[0],0);
  assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
}

test('real market sale, rent, C38 resident and parked instance keep holder keys and roll back together',async t=>{
  await checkAll(await fixture(t));
});

test('missing procedural save blocks projection and emits only the validated public door',async t=>{
  const first=await fixture(t),second=await fixture(t,{supplement:true});
  first.oldSave();
  const missing=await first.review();
  assert.equal(missing.reason,'supplement-required');
  assert.equal(missing.ownerPlan,undefined);
  assert.equal(missing.buildInput(),null);
  assert.deepEqual(missing.buildInput(authority),{extraAddresses:[oldDoor]});
  assert(!JSON.stringify(missing).includes(oldDoor));
  const {catalogue,locate,streetClear,parking}=second.options;
  const covered=await first.review({catalogue,locate,streetClear,parking});
  assert(covered.ok,covered.reason);
  const {plan}=covered.ownerPlan(authority);
  assert.deepEqual(second.reader.undo(plan.rollback),first.batch);
  assert.equal(plan.parkingAssignments[0].vehicleId,first.batch.parkingAssignments[0].vehicleId);
  const actor=plan.actors[1];
  assert.equal(actor.reason,'public-door-only');
  assert.deepEqual([actor.pose.x,actor.pose.y],second.locate(oldDoor).point);
  first.batch.actors[1].pose.streetY+=30;
  assert.equal((await first.review()).reason,'unverified-original-door');
});

test('a different owner, expired lease, substituted vehicle or stale registration cannot inherit a right',async t=>{
  const {review,db,batch,options}=await fixture(t);
  const bad=async(override,reason)=>{
    const answer=await review(override);
    assert.equal(answer.reason,reason);
    assert.equal(answer.ownerPlan,undefined);
    assert.equal(answer.buildInput,undefined);
  };
  await bad({readRecord:()=>null},'record-changed');
  await bad({sourceRevision:'other-map'},'stale-source-revision');
  batch.addresses=[batch.titles[0].home,batch.titles[0].home];
  await bad({},'duplicate-address');
  delete batch.addresses;
  const stale=await review({locate:id=>({...options.locate(id),point:[42,42]})});
  assert(!stale.ok&&!stale.ownerPlan);
  await bad({readVehicleClock:()=>({scope:options.scope,clock:{worldMs:18000,paused:true}})},'vehicle-clock-unavailable');
  const old=batch.parkingAssignments[0].vehicleId;
  batch.parkingAssignments[0].vehicleId=crypto.randomUUID();
  await bad({},'unbound-parking');
  batch.parkingAssignments[0].vehicleId=old;
  const title=batch.titles[0];
  title.holder.generation++;
  await bad({},'unverified-holder');
  title.holder.generation--;
  const owed=title.home;
  batch.actors[0].home=batch.leases[0].home;
  await bad({},'unverified-actor-home');
  batch.actors[0].home=owed;
  db.exec("UPDATE society_world SET body=json_set(body,'$.tick',1000)");
  await bad({},'incomplete-tenure');
  db.exec("UPDATE society_world SET body=json_set(body,'$.tick',360)");
  db.exec("UPDATE world63_residential_family_assignment_v1 SET members_json='[]'");
  await bad({},'conflicting-household');
});

test('same-clock role changes and duplicate vehicle claims block the entire private output',async t=>{
  const {db,review,options}=await fixture(t);
  db.exec(`INSERT INTO society_entities SELECT kind,'third',revision,
    json_remove(json_set(body,'$.cid','third-cid'),'$.lease') FROM society_entities WHERE entity_id='fixture-b'`);
  assert.equal((await review()).reason,'conflicting-vehicle-or-bay');
  db.exec("DELETE FROM society_entities WHERE entity_id='third'");
  let calls=0;
  const reply=await review({readBatch:(...args)=>{
    if(++calls===2)db.exec("UPDATE society_entities SET body=json_set(body,'$.cid','different') WHERE entity_id='fixture-b'");
    return options.readBatch(...args);
  }});
  assert.equal(reply.ok,false);
  assert.equal(reply.ownerPlan,undefined);
});

test('another owner claiming the same title after the first global scan blocks the whole plan',async t=>{
  const {db,review,options}=await fixture(t);
  let calls=0;
  const reply=await review({readBatch:(...args)=>{
    if(++calls===2)db.exec(`INSERT INTO society_entities SELECT kind,'third',revision,
      json_set(body,'$.cid','other-id') FROM society_entities WHERE entity_id='fixture-a'`);
    return options.readBatch(...args);
  }});
  assert.equal(reply.reason,'address-source-changed');
  assert.equal(reply.ownerPlan,undefined);
});

async function aliases(f,coverage) {
  const {catalogue,scope,locate,streetClear,authorizeRead}=f.options;
  const lot=f.sampleLot(),unchanged=structuredClone(lot);
  const batch={scope,pin:catalogue.pin,complete:true,inventoryDigest:hash('isolated local vacancies'),
    proposalDigest:hash('isolated owner request'),bindings:[{door:oldDoor,buildingId:lot.id}]};
  const claims={residents:0,families:0,titles:0,leases:0,registrations:0,holds:0,parking:0,vehicles:0,
    aliases:0,saves:0,operations:0,pending:0};
  const readVacancy=q=>({...q,complete:true,exclusiveVacancyVerified:true,vacancyDigest:hash('test only'),
    units:lot.spec.units,bays:lot.bays.length,requiredBedsPerUnit:2,claims});
  const options={coverage,catalogue,scope,authorizeRead,locate,streetClear,readBatch:()=>batch,readVacancy};
  const review=patch=>reviewSupplementalAliases({...options,...patch},authority);
  assert.equal((await reviewSupplementalAliases(options)).reason,'owner-required');
  const report=await review();
  assert(report.ok,report.reason);
  assert(!JSON.stringify(report).includes(oldDoor));
  assert(!JSON.stringify(report).includes(lot.id));
  assert.equal(report.releaseApproved,false);
  assert.equal(report.ownerPlan(),null);
  const original=report.ownerPlan(authority);
  assert.equal(original.rows[0].door,oldDoor);
  assert.equal(original.rows[0].buildingId,lot.id);
  assert.equal(original.rows[0].lotDigest,hash(lot));
  assert.equal(withSupplementalAliases(catalogue,report),null);
  assert.equal(withSupplementalAliases({...catalogue},report,authority),null);
  const decorated=withSupplementalAliases(catalogue,report,authority);
  const home=oldDoor+'#204';
  const r=decorated.resolve(lot.district,home);
  assert(r.ok,r.reason);
  assert.equal(r.home,home);
  assert.equal(r.buildingId,lot.id);
  assert.equal(r.targetHome,lot.id+'#204');
  assert(!decorated.resolve(lot.district,oldDoor+'#301')?.ok);
  assert.equal((await f.review({catalogue:{...decorated}})).reason,'unverified-address-aliases');
  const answer=await f.review({catalogue:decorated});
  assert(answer.ok,answer.reason);
  const {plan}=answer.ownerPlan(authority);
  assert.equal(plan.actors[1].reason,'public-door-only');
  assert.deepEqual([plan.actors[1].pose.x,plan.actors[1].pose.y],lot.point);
  assert.deepEqual(f.reader.undo(plan.rollback),f.batch);
  assert.deepEqual(plan.parkingAssignments[0].targetParkingId,f.batch.parkingAssignments[0].targetParkingId);
  // A verified indoor projection uses the real building ID. The old key is
  // still required by the original owner. Additional floors never resolve.
  const auth={home,actorId:'isolated-room'};
  const reader=createRebuildCompatibility({pin:catalogue.pin,sourceRevision:catalogue.sourceRevision,
    legacy:catalogue.lookup,aliasDoor:decorated.aliasDoor,streetClear,locate,floorPlan:housingFloor,
    authorize:q=>q.home===home&&q.actorId===auth.actorId&&q.building.id===lot.id});
  const prior={...f.batch.actors[1].pose,floor:2};
  const inside=reader.restore(prior,auth);
  assert.equal(inside.reason,'same-home');
  assert.equal(inside.pose.locationId,lot.id);
  assert.deepEqual(reader.undo(inside.rollback),prior);
  assert.equal(reader.restore(prior,{home}).reason,'public-door-only');
  assert.equal(reader.restore({...prior,floor:3}).ok,false);
  assert.equal(reader.restore({...prior,streetX:undefined,streetY:undefined},auth).reason,'mismatched-original-door');
  assert.deepEqual(lot,unchanged);
  assert.equal(catalogue.indexed(oldDoor),false);
  assert.equal(locate(oldDoor),undefined);
  return {review,claims,decorated,batch,readVacancy,lot};
}

test('authorized supplemental alias is private, reversible and rechecked against every outstanding whole-lot claim',async t=>{
  const f=await fixture(t);
  f.oldSave();
  const before=f.db.prepare('SELECT total_changes() n').get().n;
  const coverage=await f.review();
  const {review,claims,decorated,batch,readVacancy}=await aliases(f,coverage);
  assert.equal((await review({authorizeRead:()=>false})).reason,'review-not-authorized');
  assert.equal((await review({coverage:{...coverage}})).reason,'verified-supplement-required');
  assert.equal((await review({scope:{...f.options.scope,worldVersion:51}})).reason,'verified-supplement-required');
  for(const key of Object.keys(claims)){
    claims[key]=1;
    assert.equal((await review()).reason,'unverified-whole-lot-vacancy');
    claims[key]=0;
  }
  for(const patch of [{complete:false},{lotDigest:hash('other')},{sourceDigest:hash('other')},
    {bays:0},{claims:{}}]){
    assert.equal((await review({readVacancy:q=>({...readVacancy(q),...patch})})).reason,'unverified-whole-lot-vacancy');
  }
  assert.equal((await review({readVacancy:q=>({...readVacancy(q),requiredBedsPerUnit:3})})).reason,
    'insufficient-dwelling-capacity');
  assert.equal((await review({readBatch:()=>({...batch,bindings:[]})})).reason,'incomplete-alias-inventory');
  assert.equal((await review({readBatch:()=>({...batch,bindings:[{door:'other',buildingId:'xlb-other'}]})})).reason,
    'conflicting-aliases');
  let n=0;
  assert.equal((await review({readVacancy:q=>({...readVacancy(q),vacancyDigest:hash(++n)})})).reason,
    'changed-supplemental-plan');
  claims.pending=1;
  assert.equal((await f.review({catalogue:decorated})).reason,'changed-address-aliases');
  assert.equal((await f.review()).reason,'supplement-required');
  assert.equal(f.db.prepare('SELECT total_changes() n').get().n,before);
});

test('verified national bundle joins native owners and blocks unindexed private saves',{skip:!root},async t=>{
  const fixtureMap=await fixture(t,{real:true});
  await checkAll(fixtureMap);
  const {db,options}=fixtureMap,before=db.prepare('SELECT total_changes() n').get().n;
  assert.equal((await auditHeldHomes(root,options)).reason,'owner-required');
  assert.equal((await auditHeldHomes(root,{...options,families:null},authority)).reason,'no-verified-households');
  const measured=await auditHeldHomes(root,options,authority);
  assert.equal(measured.ok,true,measured.reason);
  assert.equal(measured.households,1);
  assert.equal(measured.people,1);
  assert.equal(measured.beds,fixtureMap.locate(apartment(0).id).spec.bedsPerUnit);
  assert.ok(measured.roomsVisited>=4&&measured.walkableM2>0&&measured.freeM2>=measured.walkableM2);
  assert.equal(measured.actualIncome,null);
  assert.equal(measured.authorizesHousingRights,false);
  assert.equal(measured.writes,0);
  assert(!/fixture-|road-|householdId|homeId|#/.test(JSON.stringify(measured)));
  assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
  fixtureMap.oldSave();
  const missing=await fixtureMap.review();
  assert.equal(missing.reason,'supplement-required');
  assert.deepEqual(missing.buildInput(authority),{extraAddresses:[oldDoor]});
  await aliases(fixtureMap,missing);
});

// Use the actual existing owner-review fixture. It demonstrates supplied
// identities only; no assertion grants completeness or recovery authority.
test('trusted summary counts actual supplied holder projection without publishing private keys or inventing full coverage',async t=>{
  const {db,options}=await fixture(t);
  const before=db.prepare('SELECT total_changes() n').get().n;
  assert.equal((await reviewSuppliedHolderCounts(options)).reason,'owner-required');
  const summary=await reviewSuppliedHolderCounts(options,authority);
  assert.equal(summary.reason,'full-source-and-recovery-proofs-required');
  assert.equal(summary.complete,false);assert.equal(summary.allPrivateSavesVerified,false);
  assert.equal(summary.scope,'supplied-holder-review-only');
  assert.deepEqual(summary.counts.poses,{source:null,verified:2,mapped:2,recoverable:null});
  for(const category of ['families','titles','leases','parking'])
    assert.deepEqual(summary.counts[category],{source:null,verified:1,mapped:1,recoverable:null});
  assert.deepEqual(summary.counts.addresses,{source:null,verified:null,mapped:null,recoverable:null});
  assert(!/fixture-|road-|vehicleInstance|asset-|#/.test(JSON.stringify(summary)));
  assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
});
