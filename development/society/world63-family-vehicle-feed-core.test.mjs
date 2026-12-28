import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {ENTITY_FIXTURE_TABLES} from './world63-entity-guard-schema-fixture.mjs';
import {indexedFamilyVehicleRead,playerTitlePrerequisites,familyFeedIndexCandidates,indexedTitleCount} from './world63-family-vehicle-feed-index.mjs';
import {createFamilyVehicleFeed,createPrivateFamilyRosterReader,familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
const pin={epochId:'national-initial-world.formal.v2',epochAt:10,householdId:'private-fixture-household',manifestId:'fixture-manifest',worldVersion:20,worldMs:100};
const car={vehicleInstanceId:'00000000-0000-4000-8000-000000000001',plate:'杏·00001',model:1,purchased:10,insuredUntil:110};
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE society_world(singleton,version,body);
 CREATE TABLE society_receipts(actor,delta,command,request_id,version,world_ms);
 CREATE TABLE society_pop_members(epoch_id,epoch_at,ordinal,cid,generation,revision,state_hash,source_kind,source_key,last_world_ms,current_json);
 CREATE TABLE society_pop_events(epoch_id,epoch_at,ordinal,cid,generation,event_type,world_version,world_ms,next_state_json,revision);
 CREATE TABLE world63_c38_alias_index(manifest_id,source_ordinal,origin_district,formal_ordinal,formal_cid,generation);
 CREATE TABLE world63_c38_allocation_manifest(manifest_id,epoch_id,epoch_at);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id);
 CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id,epoch_at,household_id,manifest_id,district,member_count,members_json);
 ${ENTITY_FIXTURE_TABLES.find(x=>x.startsWith('CREATE TABLE society_entities('))};
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_npc_economic_principals(principal_key,epoch_id,epoch_at,ordinal,cid,generation,actor_json,actor_revision);`);
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(pin.worldVersion,JSON.stringify({format:2,now:pin.worldMs}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',0,'initial-national-world',pin.epochId,2,pin.epochAt);
 db.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(pin.manifestId,pin.epochId,pin.epochAt);
 const actor=(n,kind='player',age=30,body={})=>{
  const cid='cid-'+n,uid='fixture-user-'+n,current={household:pin.householdId,age,lifeState:'active'};
  db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(pin.epochId,pin.epochAt,n,cid,1,2,'hash-'+n,kind,uid,10,JSON.stringify(current));
  db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?)').run(pin.epochId,pin.epochAt,n,cid,1,'household',10,10,JSON.stringify(current),2);
  if(kind==='player'){db.prepare('INSERT INTO users VALUES(?)').run(uid);db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,12,JSON.stringify({cid,generation:1,...body}))}
  else {db.prepare('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?)').run(pin.manifestId,n,'district-a',n,cid,1)}
  return {cid,uid};
 };
 const api={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)}}}}};
 const deps={readMember:async(_db,q)=>{
  const r=db.prepare('SELECT * FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?').get(q.epochId,q.epochAt,q.ordinal);
  return r?{materialized:true,registeredCid:r.cid,registeredGeneration:r.generation,sourceKind:r.source_kind,overlayRevision:r.revision,current:JSON.parse(r.current_json)}:null;
 },readNpc:async()=>({ok:false}),
 // External registered owner, vehicle and model owner interfaces are
 // deterministic fixture providers here; no live title is asserted.
 vehicleInstanceId:id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id),
 registeredOwner:c=>!c.plate||c.ownerId||c.owner?null:c.rentedUntil?{role:'rental'}:c.insuredUntil?{role:'own'}:null,
 privatePassenger:model=>model===1};
 return {db,api,deps,actor,read:()=>createFamilyVehicleFeed(deps,familyVehicleReadAuthority)(api,pin)};
}
test('actual SQLite query distinguishes missing slot, explicit null, owned and rental; no whole fleet or driving claim',async()=>{
 const f=fixture();try{
  f.actor(1,'player',30,{caravan:car});f.actor(2,'player',31,{caravan:null});f.actor(3);
  f.actor(4,'player',32,{caravan:{...car,vehicleInstanceId:'00000000-0000-4000-8000-000000000002',plate:'杏·00002',insuredUntil:undefined,rentedUntil:200}});
  const changes=f.db.prepare('SELECT total_changes() n').get().n;
  const r=await f.read();assert.equal(r.members,4);assert.equal(r.observedPrivateOwnedSlots,1);assert.equal(r.observedActiveRentalSlots,1);assert.equal(r.explicitEmptySlots,1);assert.equal(r.unknownSlots,1);assert.equal(r.completeSlotRead,false);
  assert.equal(r.householdOwnedVehicles,null);assert.equal(r.householdRentalVehicles,null);assert.equal(r.parkingOccupancy,null);assert.equal(r.mapVisibleVehicles,null);assert.equal(r.licensedDrivers,null);assert.equal(r.grantsDriving,false);
  assert(!JSON.stringify(r).includes('fixture-user'));assert(!JSON.stringify(r).includes(car.vehicleInstanceId));assert.equal(f.db.prepare('SELECT total_changes() n').get().n,changes);
 }finally{f.db.close()}
});
test('children and unknown ages, NPC without own typed slot, duplicate vehicle and unverified use remain unknown',async()=>{
 const f=fixture();try{
  f.actor(1,'player',12,{caravan:car});f.actor(2,'generated-npc',40);
  f.actor(3,'player',25,{caravan:{...car,model:2}});f.actor(4,'player',27,{caravan:car});f.actor(5,'player',null,{caravan:null});
  const r=await f.read();assert.equal(r.unknownSlots,5);assert.equal(r.observedPrivateOwnedSlots,0);assert.equal(r.licensedDrivers,null);
 }finally{f.db.close()}
});
test('same roster and world pin, revocation, missing historical member and input mutation fail closed',async()=>{
 const f=fixture();try{
  f.actor(1,'generated-npc',30);
  f.db.prepare('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?)').run(pin.epochId,pin.epochAt,pin.householdId,pin.manifestId,'district-a',2,JSON.stringify([{ordinal:1,cid:'cid-1',generation:1,sourceOrdinal:1},{ordinal:2,cid:'cid-2',generation:1,sourceOrdinal:2}]));
  assert.equal(await f.read(),null);
  f.db.exec('DELETE FROM world63_c38_initial_household_receipt_v1');
  assert.equal((await f.read()).unknownSlots,1);
  f.db.prepare('INSERT INTO world63_c38_allocation_revocations VALUES(?)').run(pin.manifestId);assert.equal(await f.read(),null);
  f.db.exec('DELETE FROM world63_c38_allocation_revocations');
  const old=f.deps.readMember;let first=true;f.deps.readMember=async(...a)=>{const r=await old(...a);if(first){first=false;f.db.exec("UPDATE society_world SET version=21")}return r};
  assert.equal(await f.read(),null);
 }finally{f.db.close()}
});
test('typed NPC empty is not inferred from account; exact explicit null + current record can count only slot',async()=>{
 const f=fixture();try{
  f.actor(1,'generated-npc',30);
  const raw='{"homeRevision":0}';f.db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,?,?)').run('fixture-principal',pin.epochId,pin.epochAt,1,'cid-1',1,raw,7);
  f.deps.readNpc=async()=>({ok:true,nativeMarketAccount:true,actor:JSON.parse(raw),actorRaw:raw,actorRevision:7,principalKey:'fixture-principal',...pin,ordinal:1,cid:'cid-1',generation:1,memberRevision:2,memberHash:'hash-1',current:{household:pin.householdId}});
  let r=await f.read();assert.equal(r.unknownSlots,1);assert.equal(r.explicitEmptySlots,0);
  const raw2='{"homeRevision":0,"caravan":null}';f.db.prepare('UPDATE society_npc_economic_principals SET actor_json=?').run(raw2);
  const old=f.deps.readNpc;f.deps.readNpc=async()=>({...await old(),actor:JSON.parse(raw2),actorRaw:raw2});
  r=await f.read();assert.equal(r.explicitEmptySlots,1);assert.equal(r.completeSlotRead,true);assert.equal(r.householdOwnedVehicles,null);
 }finally{f.db.close()}
});
test('bounded sparse contract refuses unindexed bulk use and no authority fails',async()=>{
 const f=fixture();try{
  assert.equal(createFamilyVehicleFeed(f.deps),null);
  f.actor(1);
  for(let n=2;n<=257;n++)f.actor(n);
  assert.deepEqual(await f.read(),{ok:false,reason:'indexed-household-and-vehicle-owner-required'});
 }finally{f.db.close()}
});
test('wrong manifest and stale player generation do not yield ownership',async()=>{
 const f=fixture();try{
  f.actor(1,'player',30,{caravan:car,generation:2});
  const r=await f.read();assert.equal(r.unknownSlots,1);assert.equal(r.observedPrivateOwnedSlots,0);
  assert.equal(await createFamilyVehicleFeed(f.deps,familyVehicleReadAuthority)(f.api,{...pin,manifestId:'different'}),null);
 }finally{f.db.close()}
});
test('private reusable roster requires exact authority and refuses stale or unverified household',async()=>{
 const f=fixture();try{
  f.actor(1,'player',30,{caravan:car});f.actor(2,'player',10);
  assert.equal(createPrivateFamilyRosterReader(f.deps),null);
  const read=createPrivateFamilyRosterReader(f.deps,familyVehicleReadAuthority);
  const before=f.db.prepare('SELECT total_changes() n').get().n;
  const current=await read(f.api,pin);
  assert.equal(current.members.length,2);assert.equal(current.members[0].cid,'cid-1');assert.equal(current.members[1].age,10);assert.equal(Object.isFrozen(current.members[0]),true);
  assert.equal(f.db.prepare('SELECT total_changes() n').get().n,before);
  f.db.prepare('INSERT INTO world63_c38_allocation_revocations VALUES(?)').run(pin.manifestId);
  assert.equal(await read(f.api,pin),null);
 }finally{f.db.close()}
});

test('a nationwide source needs explicit indexes; remote plates and NPC instances prevent double counting',async t=>{
 const {db,actor,api,deps,read}=fixture();
 t.after(()=>db.close());
 actor(1,'player',30,{caravan:car});
 // Anonymous SQL load only. Never create synthetic citizens, CIDs or households.
 const n=process.env.FAMILY_INDEX_LOAD==='1'?600000:4096;
 db.exec(`WITH RECURSIVE seq(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM seq WHERE i<${n})
  INSERT INTO society_entities SELECT 'people',i,1,json_object('caravan',json_object('plate','p'||i,'vehicleInstanceId','v'||i)) FROM seq`);
 const feed=createFamilyVehicleFeed(deps,familyVehicleReadAuthority,indexedFamilyVehicleRead);
 const roster=createPrivateFamilyRosterReader(deps,familyVehicleReadAuthority,indexedFamilyVehicleRead);
 assert.equal((await read()).ok,false);
 assert.equal(await roster(api,pin),null);
 assert.equal(await feed(api,pin),null);
 for(const ddl of [...playerTitlePrerequisites,...familyFeedIndexCandidates])db.exec(ddl);
 assert.equal((await read()).ok,false);
 const plans=db.prepare('EXPLAIN QUERY PLAN '+indexedTitleCount).all(car.vehicleInstanceId,car.plate);
 const searches=plans.filter(r=>r.detail.includes('SEARCH ')&&r.detail.includes('world63_family_vehicle_'));
 assert.equal(searches.length,4);
 const sql=[];
 const traced={prepare(q){sql.push(q);return api.prepare(q)}};
 const before=db.prepare('SELECT total_changes() n').get().n;
 assert.equal((await roster(traced,pin)).members.length,1);
 const current=await feed(traced,pin);
 assert.equal(current?.observedPrivateOwnedSlots,1);
 assert.equal(current.householdOwnedVehicles,null);
 assert.equal(current.grantsDriving,false);
 assert.equal(before,db.prepare('SELECT total_changes() n').get().n);
 const plan=db.prepare('EXPLAIN QUERY PLAN '+sql[0]).all(pin.epochId,pin.epochAt,pin.householdId,pin.manifestId,pin.worldVersion,pin.worldMs);
 const hit=plan.find(r=>r.detail.includes('world63_family_vehicle_household_v1'));
 assert.match(hit.detail,/SEARCH .*<expr>=/);
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.plate',?) WHERE entity_id=?").run(car.plate,String(n));
 assert.equal((await feed(api,pin)).unknownSlots,1);
 db.prepare("UPDATE society_entities SET body='{}' WHERE entity_id=?").run(String(n));
 db.prepare('INSERT INTO society_npc_economic_principals(principal_key,actor_json) VALUES(?,?)')
  .run('fixture-user-1',JSON.stringify({caravan:{...car,plate:'other'}}));
 assert.equal((await feed(api,pin)).unknownSlots,1);
 db.exec('DROP INDEX world63_family_vehicle_npc_instance_v1');
 assert.equal(await feed(api,pin),null);
 t.diagnostic(JSON.stringify({anonymousLoad:n,memberSearch:hit.detail,titleSearches:searches.length}));
});

if(process.env.MINIFLARE_MODULE)test('Workerd D1 household and duplicate lookups stay bounded as unrelated rows grow',async t=>{
 const {Miniflare}=await import(process.env.MINIFLARE_MODULE);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{DB:'family-private-index'}});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB'),f=fixture();
 t.after(()=>f.db.close());
 f.actor(1,'player',30,{caravan:car});
 const schema=f.db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all();
 await db.batch(schema.map(r=>db.prepare(r.sql)));
 const inserts=[];
 for(const {name} of schema)for(const row of f.db.prepare('SELECT * FROM '+name).all()){
  const args=Object.values(row);
  inserts.push(db.prepare('INSERT INTO '+name+' VALUES('+args.map(()=>'?').join(',')+')').bind(...args));
 }
 await db.batch(inserts);
 const ddl=[...familyFeedIndexCandidates,...playerTitlePrerequisites];
 await db.batch(ddl.map(q=>db.prepare(q)));
 let reads=0;
 const traced={prepare(sql){return {bind(...args){return {async first(){
  const result=await db.prepare(sql).bind(...args).all();
  reads+=result.meta.rows_read;
  return result.results[0]??null;
 }}}}}};
 const feed=createFamilyVehicleFeed(f.deps,familyVehicleReadAuthority,indexedFamilyVehicleRead);
 const measure=async n=>{
  reads=0;
  const record=await feed(traced,pin);
  assert.equal(record?.observedPrivateOwnedSlots,1);
  assert.ok(reads>0&&reads<256);
  t.diagnostic(JSON.stringify({extraRowsPerSource:n,feedSQLRowsRead:reads}));
  return reads;
 };
 const start=await measure(0);
 const prefix='WITH RECURSIVE seq(i) AS (VALUES(?1) UNION ALL SELECT i+1 FROM seq WHERE i<?2) ';
 const statements=[
  "INSERT INTO society_entities SELECT 'people',i,1,json_object('caravan',json_object('plate','p'||i,'vehicleInstanceId','v'||i)) FROM seq",
  "INSERT INTO society_npc_economic_principals(principal_key,actor_json) SELECT i,json_object('caravan',json_object('plate','n'||i,'vehicleInstanceId','a'||i)) FROM seq",
  "INSERT INTO society_pop_members(epoch_id,epoch_at,ordinal,current_json) SELECT 'national-initial-world.formal.v2',10,i+1,'{}' FROM seq"
 ];
 for(let i=1;i<=16384;i+=1024)await db.batch(statements.map(q=>db.prepare(prefix+q).bind(i,i+1023)));
 assert.ok(await measure(16384)<=start+8);
 await db.prepare("UPDATE society_npc_economic_principals SET actor_json=json_set(actor_json,'$.caravan.plate',?) WHERE principal_key=?").bind(car.plate,16384).run();
 assert.equal((await feed(traced,pin)).unknownSlots,1);
});
