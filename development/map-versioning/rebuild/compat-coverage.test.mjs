import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {build} from './build.mjs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {apartment} from '../../../site/city2d-atlas.js';
import {mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {layoutBlock,streetRect} from '../../../site/city2d-rebuild-block.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {reviewSupplementalAliases,withSupplementalAliases} from './compat-aliases.mjs';
import {serviceType,designService} from './services.mjs';
import {hash} from './artifact.mjs';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from '../../society/world63-residential-live-topology.mjs';
import {migrationReviewAuthority as owner} from './compat-owner.mjs';
import {openCoverageCatalogue,reviewAddressCoverage} from './compat-coverage.mjs';
import {registrationCatalogue,resolveProceduralSource,sourceForAddress} from './sources.mjs';

const epoch={epochId:'national-initial-world.formal.v2',epochAt:3000,worldVersion:50};
const old='road-963543817', privateRoom=old+'#101';
const id=apartment(0).id, title={door:id,home:id+'#101',floor:1,room:'101',unit:0,city:0,serial:3};
const pin={...mapFormat,revision:'test-map',manifestDigest:'3'.repeat(64)};
const world=expand(region(simulate(0)),0,()=>{});
const sources=new Map([0,1,6].map(unit=>{
  const {id,city}=apartment(unit), src=resolveProceduralSource(world,id);
  return [id,{...src,marketUnit:unit,marketCity:city,marketHome:id+(unit===6 ? '#401':'#101')}];
}));
const catalogue={
  pin,readPin:()=>pin,prior:[],indexed:key=>sources.has(key),
  lookup:key=>sourceForAddress(world,key,sources),
  resolve:(district,address)=>({ok:true,district,door:address.split(/[:#]/)[0],plannedBeds:1})
};

async function fixture(t,{typed=true}={}) {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);
   CREATE TABLE society_receipts(actor TEXT,delta INTEGER,command TEXT,request_id TEXT,version INTEGER,world_ms INTEGER);
   CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT);
   CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,current_json TEXT);
   CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,
     door_id TEXT,floor INTEGER,verified_sleeping_places INTEGER,room TEXT,floor_key TEXT,district TEXT,
     city INTEGER,legacy_market_unit INTEGER,legacy_market_floor INTEGER,geometry_sha TEXT,catalogue_proof_sha TEXT,
     world_version INTEGER);
   CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,
     member_count INTEGER,household_id TEXT,world_version INTEGER);
   INSERT INTO society_receipts VALUES('',0,'initial-national-world','national-initial-world.formal.v2',2,3000);
   INSERT INTO society_world VALUES(1,50,'{"format":2,"now":18000,"tick":420}');`);
  if (typed) db.exec('CREATE TABLE society_npc_economic_principals(epoch_id TEXT,epoch_at INTEGER,actor_json TEXT)');
  // The application only gets a read-only D1-shaped binding. Mutation is
  // confined to constructing or changing the isolated test data.
  const env={XILE_DB:{
    prepare(sql) {
      assert.match(sql,/^(SELECT|WITH)\b/);
      const statement=db.prepare(sql);
      const select=(...args)=>({first:async()=>statement.get(...args),results:()=>statement.all(...args)});
      return {...select(),bind:select};
    },
    batch:async queries=>queries.map(q=>({success:true,results:q.results()}))
  }};
  const {worldMs,geometryDigest}=await readResidentialWorldGeometry(env,epoch,residentialWorldGeometryAuthority);
  const scope={...epoch,worldMs,geometryDigest};
  const add=(body,kind='people')=>{
    const row=JSON.stringify(body);
    if (kind==='typed') db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?)').run(epoch.epochId,epoch.epochAt,row);
    else if (kind==='pop') db.prepare('INSERT INTO society_pop_members VALUES(?,?,?)').run(epoch.epochId,epoch.epochAt,row);
    else db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run(kind,crypto.randomUUID(),47,row);
  };
  const register=async()=>{
    const records=await registrationCatalogue(), q=await records.get(id+'#201');
    add({homeId:q.homeId,household:'sample'},'pop');
    db.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(epoch.epochId,3000,q.homeId,q.door,q.floor,1,q.room,q.floorKey,q.district,q.city,q.legacyMarketUnit,
        q.legacyMarketFloor,q.geometrySha,records.proofSha,44);
    db.prepare('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?,1,?,47)')
      .run(epoch.epochId,3000,q.homeId,'sample');
  };
  const options={env,catalogue,scope,authorizeRead:()=>true};
  return {db,add,register,scope,options,review:extra=>reviewAddressCoverage({...options,...extra},owner)};
}

test('the national allocator rejects a late supplemental key before creating a staged directory',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'xl-no-repack-'));
  t.after(()=>rmdirSync(temp));
  // Deliberately omit the parent too. A guard regression cannot start a
  // real national build, and would produce a different filesystem error.
  const output=join(temp,'uncreated','candidate');
  await assert.rejects(build({output,extraAddresses:[old]}),/supplemental addresses require/);
  assert.equal(existsSync(output),false);
});

test('formerly unindexed procedural doors yield only unique owner-scoped building IDs',async t=>{
  const {db,scope,add,register,review,options}=await fixture(t);
  add({homeTitle:title,homeRevision:3});
  add({lease:{unit:6,city:0,until:10}},'npcs');
  add({lease:{unit:1,city:0,until:600}},'typed');
  add({birthHome:{home:privateRoom,door:old,floor:1}});
  await register();
  const before=db.prepare('SELECT total_changes() n').get().n;
  const readAdditionalAddresses=async()=>({scope,complete:true,addresses:[privateRoom,old+':1',old]});
  assert.equal((await reviewAddressCoverage(options)).reason,'owner-required');
  assert.equal((await review({authorizeRead:()=>false})).reason,'review-not-authorized');
  const result=await review({readAdditionalAddresses});
  assert.equal(result.reason,'supplement-required');
  assert.equal(result.ok,false);
  assert.equal(result.releaseApproved,false);
  assert.equal(result.missingBuildings,1);
  assert.equal(result.reviewedReferences,10);
  assert.equal(result.buildInput(),null);
  assert.deepEqual(result.buildInput(owner),{extraAddresses:[old]});
  assert.ok(!JSON.stringify(result).includes('road-'));
  assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
  const next={...catalogue,prior:[old],indexed:()=>true};
  const covered=await review({catalogue:next,readAdditionalAddresses});
  assert.equal(covered.ok,true);
  assert.equal(covered.releaseApproved,false);
  assert.equal(covered.missingBuildings,0);
  assert.deepEqual(covered.buildInput(owner),{extraAddresses:[old]});
  assert.equal((await review({catalogue:{...next,resolve:()=>null}})).reason,'existing-address-mismatch');
  db.exec('UPDATE world63_residential_family_assignment_v1 SET member_count=2');
  assert.equal((await review()).reason,'conflicting-rights');
});

test('a matching door alone cannot certify an assigned household or its bed capacity',async t=>{
  const {db,add,register,review}=await fixture(t);
  await register();
  assert.equal((await review()).ok,true);
  const noBeds={...catalogue,resolve:(district,key)=>({...catalogue.resolve(district,key),plannedBeds:0})};
  assert.equal((await review({catalogue:noBeds})).reason,'insufficient-home-capacity');
  db.exec("UPDATE world63_residential_family_assignment_v1 SET household_id='another'");
  assert.equal((await review()).reason,'conflicting-rights');
  db.exec("UPDATE world63_residential_family_assignment_v1 SET household_id='sample',member_count=2");
  add({homeId:id+'#201',household:'sample'},'pop');
  assert.equal((await review()).reason,'conflicting-rights');
  db.exec('UPDATE world63_residential_unit_registration_v1 SET verified_sleeping_places=2');
  assert.equal((await review()).reason,'unverified-live-geometry');
  db.exec("UPDATE world63_residential_unit_registration_v1 SET room='202'");
  assert.equal((await review()).reason,'unverified-registration');
});

test('unclear, duplicate, stale and conflicting records never emit a partial build list',async t=>{
  const {add,scope,review}=await fixture(t);
  add({birthHome:{home:privateRoom}});
  const base=await review();
  assert.equal(base.missingBuildings,1);
  assert.equal((await review({readAdditionalAddresses:()=>({scope,complete:false,addresses:[]})})).buildInput,undefined);
  assert.equal((await review({scope:{...scope,geometryDigest:'0'.repeat(64)}})).buildInput,undefined);
  assert.equal((await review({catalogue:{...catalogue,readPin:()=>({...pin,revision:'other'})}})).buildInput,undefined);
  add({homeTitle:title,homeRevision:3});
  add({lease:{city:0,unit:0,until:421}},'typed');
  const conflict=await review();
  assert.equal(conflict.reason,'conflicting-rights');
  assert.equal(conflict.buildInput,undefined);
  add({homeTitle:title,homeRevision:4});
  assert.equal((await review()).reason,'incomplete-or-invalid-address-source');
});

test('source owner rechecks address rows even when the world clock did not advance',async t=>{
  const {add,review,scope}=await fixture(t,{typed:false});
  const empty=await review();
  assert.equal(empty.ok,true);
  assert.equal(empty.allPrivateSavesVerified,false);
  let mutated=false;
  const changed=await review({readAdditionalAddresses:()=>{
    if (!mutated) add({birthHome:{home:privateRoom}});
    mutated=true;
    return {scope,complete:true,addresses:[]};
  }});
  assert.equal(changed.reason,'inventory-changed');
  assert.equal(changed.buildInput,undefined);
  add({birthHome:{home:old+'#105'}});
  assert.equal((await review()).buildInput,undefined);
});

test('optional rural records preserve one two-storey #101 dwelling and its original door',async t=>{
  const {db,review}=await fixture(t);
  const door='road-203880457',home=door+'#101',district='YD-CG-02-D04';
  db.exec(`CREATE TABLE world63_rural_registered_unit_v1(epoch_id,epoch_at,home_id,door,district);
    CREATE TABLE world63_rural_initial_tenancy_v1(epoch_id,epoch_at,home_id,door,district);`);
  const add=table=>db.prepare('INSERT INTO '+table+' VALUES(?,?,?,?,?)').run(epoch.epochId,3000,home,door,district);
  add('world63_rural_initial_tenancy_v1');
  assert.equal((await review()).reason,'conflicting-rights');
  add('world63_rural_registered_unit_v1');
  const result=await review();
  assert.equal(result.reviewedReferences,2);
  assert.deepEqual(result.buildInput(owner),{extraAddresses:[door]});
});

const root=process.env.COVERAGE_BUNDLE;
test('optional full sealed directory and independent SQLite rights scan', {skip:!root},async t=>{
  const body=file=>JSON.parse(readFileSync(join(file,'pin.json')));
  const {add,register,review}=await fixture(t);
  await register();
  add({birthHome:{home:privateRoom,door:old,floor:1}});
  add({lease:{unit:6,city:0,until:480}},'typed');
  add({homeTitle:title,homeRevision:3});
  const catalogue=await openCoverageCatalogue(root,body(root),owner);
  const result=await review({catalogue});
  assert.equal(result.reason,'supplement-required');
  const input=result.buildInput(owner);
  assert.deepEqual(input,{extraAddresses:[old]});
  // Do not repack the district from source keys. This holder cannot infer
  // vacancy or reissue the existing permanent serials.
  const blind=await reviewSupplementalAliases({catalogue,coverage:result,scope:epoch},owner);
  assert.equal(blind.ok,false);
  assert.equal(blind.ownerPlan,undefined);
  assert.deepEqual(body(root),catalogue.pin);
});

test('a supplemental shop requires the original function, accessible floors and independently verified capacity',async t=>{
  const {review,scope}=await fixture(t);
  const door='road-963543819',source=catalogue.lookup(door),buildingId=newBuildingId('YD-XL-XLC/main/0001',2);
  const {district}=source;
  const spec=designService(serviceType(source),{programLevels:2});
  const block=layoutBlock(streetRect(9300,11700,3,3),false,[{id:buildingId,district,spec}],[]);
  const lot=block.lots[0],base={...catalogue,matchesLot:l=>l===lot};
  const readAdditionalAddresses=()=>({scope,complete:true,addresses:[door+':2']});
  const coverage=await review({catalogue:base,readAdditionalAddresses});
  assert.equal(coverage.reason,'supplement-required');
  const readBatch=()=>({scope,pin,inventoryDigest:hash('isolated inventory'),proposalDigest:hash('test'),
    complete:true,bindings:[{door,buildingId}]});
  const request=sourceCapacity=>reviewSupplementalAliases({coverage,catalogue:base,scope,
    authorizeRead:()=>true,readBatch,locate:id=>id===lot.id?lot:null,streetClear:(x,y)=>blockClear(block,[x,y]),
    readVacancy:q=>({...q,sourceCapacity,complete:true,exclusiveVacancyVerified:true,vacancyDigest:hash('empty'),
      units:0,bays:lot.bays.length,claims:{residents:0,families:0,titles:0,leases:0,registrations:0,
        holds:0,parking:0,vehicles:0,aliases:0,saves:0,operations:0,pending:0}})},owner);
  const {unit,amount}=lot.spec.capacity;
  for(const cap of [null,{unit:'other',amount},{unit,amount:amount+1}])
    assert.equal((await request(cap)).reason,'insufficient-service-capacity');
  const plan=await request({unit,amount});
  assert(plan.ok,plan.reason);
  const mapped=withSupplementalAliases(base,plan,owner);
  const projected=mapped.resolve(district,door+':2');
  assert.equal(projected.buildingId,lot.id);
  assert.equal(projected.door,door);
  assert.equal(projected.level,2);
  assert((await review({catalogue:mapped,readAdditionalAddresses})).ok);
  assert.equal((await review({catalogue:base,readAdditionalAddresses})).reason,'supplement-required');
});
