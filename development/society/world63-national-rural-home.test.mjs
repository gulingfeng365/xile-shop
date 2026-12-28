import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
process.env.CITY_NATIONAL='1';
const P=await import('./world63-pop-formal-durable.mjs');
const U=await import('./world63-residential-urban-quota.mjs');
const {readResidentialWorldGeometry,residentialWorldGeometryAuthority}=await import('./world63-residential-live-topology.mjs');
const {createNationalRuralHomeReader,nationalRuralHomeAuthority}=await import('./world63-national-rural-home.mjs');
const Seed=await import('./world63-rural-initial-tenure-seed-owner.mjs');
const Quota=await import('./world63-rural-initial-tenure-quota.mjs');
const {ruralGeometryTuple}=await import('./world63-rural-tenure-catalogue.mjs');
const {resolveGeneratedPopulation,populationIndexInfo}=await import('./world63-pop-generated-index.mjs');
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const unpack=name=>gunzipSync(Buffer.from(read('residential-registration/evidence/'+name+'.json.gz.b64'),'base64')).toString();
const hash=x=>createHash('sha256').update(Seed.ruralInitialTenureSeedBytes(x)).digest('hex');
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldMs=epochAt+60000,worldVersion=7;
const epoch={epochId,epochAt},world={...epoch,worldVersion,worldMs};
const auth=P.formalPopDurableAuthority;

function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_npc_economic_principals(principal_key TEXT PRIMARY KEY,epoch_id,epoch_at,ordinal,cid,generation,actor_revision,actor_json);
 CREATE TABLE bank_accounts(npc_principal_key,user_id,deposit,frozen);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id);
 CREATE TABLE world63_c38_allocation_manifest(epoch_id,epoch_at,manifest_id);
 CREATE TABLE world63_c38_alias_index(manifest_id,formal_ordinal,formal_cid,generation,source_ordinal,origin_district);
 CREATE TABLE society_pop_generated_ranges(epoch_id,epoch_at,origin_district,ranges_json);
 CREATE TABLE society_pop_generated_policy(epoch_id,epoch_at,generated_count,linked_old_count,approval_id,plan_hash,world_version);`);
 sql.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({format:2,tick:10,now:worldMs}));
 sql.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)").run(epochId,epochAt);
 for(const file of ['pop-formal-durable','pop-append-tranche','residential-unit-registration','residential-urban-quota',
  'c38-initial-household','rural-initial-tenure'])sql.exec(read('world63-'+file+'-candidate.sql'));
 sql.prepare('INSERT INTO society_pop_registry_meta VALUES(?,?,?,25000000,0,0,0)').run(epochId,epochAt,
  '44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 function prepare(text,args=[]){
  const stmt=sql.prepare(text);
  return {bind:(...args)=>prepare(text,args),first:()=>stmt.get(...args),run:()=>stmt.run(...args),
   all:()=>/^INSERT/.test(text)?{success:true,meta:stmt.run(...args)}:{success:true,results:stmt.all(...args)}};
 }
 const db={prepare,batch(stmts){
  sql.exec('SAVEPOINT d1batch');
  try{const ret=stmts.map(s=>s.all());sql.exec('RELEASE d1batch');return ret}
  catch(e){sql.exec('ROLLBACK TO d1batch; RELEASE d1batch');throw e}
 }};
 return {sql,db,env:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:db}};
}

test('an initial whole-building tenancy needs the entire currently admitted family and individual residence proofs',async t=>{
 const {sql,db,env}=fixture(t);
 const homeId='road-203880457#101',householdId='household-a',sourceDigest='a'.repeat(64);
 const live=await readResidentialWorldGeometry(env,world,residentialWorldGeometryAuthority);
 const r=live.map.at(10399916,1761388).ruralHousingCandidate.receipts.find(x=>x.home===homeId);
 const {district,door,doorPoint,landing,footprint,settlement,profile,actualRooms}=r;
 const floorKey=door+':1',verifiedBeds=r.actualBedPlaces,settlementClass=r.kind;
 const row={homeId,doorId:door,floorKey,district,settlement,settlementClass,doorPoint,landing,footprint,profile,
  actualIndependentBeds:verifiedBeds,actualRooms,wholeHouseFloors:[1,2],physicalGrossAreaM2:Number(r.grossAreaM2.toFixed(9)),
  mapStatus:'R634-formal-map-unregistered-physical',registrationPending:true,rightsAssigned:false,
  actualTenure:null,rentalListing:null,actualOccupants:null};
 const geometrySha=row.geometrySha=hash(ruralGeometryTuple(row));
 const first=populationIndexInfo().districts.find(x=>x.district===district).ordinalFirst;
 sql.prepare('INSERT INTO society_pop_generated_policy VALUES(?,?,600000,0,?,?,?)').run(epochId,epochAt,'range','f'.repeat(64),worldVersion);
 sql.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?,?)').run(epochId,epochAt,district,JSON.stringify([[first,first+1]]));
 sql.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(epochId,epochAt,'manifest');
 const people=[];
 for(const ordinal of [first,first+1]){
  const generation=1,populationReference=resolveGeneratedPopulation(ordinal,epoch).populationReference;
  const cid=await P.generatedFormalCidProposal({...epoch,ordinal,populationReference});
  const identity={...world,ordinal,cid,generation,populationReference};
  const proof=p=>sql.prepare(`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,
   generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
   .run(epochId,epochAt,p.proofId,p.kind,ordinal,cid,generation,p.expectedRevision,worldVersion,p.payloadHash,p.authorityDomain);
  const admission={...identity,requestId:'admit'+ordinal,proofId:'admit-proof'+ordinal,sourceKind:'generated-npc',sourceKey:populationReference,sourceRevision:0};
  proof(await P.formalPopAdmissionProofDescriptor(admission,auth));
  assert.equal((await P.materializeFormalPopMember(db,admission,auth)).ok,true);
  sql.prepare('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?)').run('manifest',ordinal,cid,generation,ordinal,district);
  const event=async(type,data,expectedRevision,suffix='')=>{
   const q={...identity,type,data,expectedRevision,proofId:type+'-proof-'+ordinal+suffix,requestId:type+'-event-'+ordinal+suffix};
   proof(await P.formalPopEventProofDescriptor(q,auth));
   assert.equal((await P.appendFormalPopEvent(db,q,auth)).ok,true);
  };
  people.push({event,q:{...identity,homeId,district,householdId,memberRevision:4,day:Math.floor((worldMs+28800000)/86400000)}});
 }
 const members=()=>sql.prepare('SELECT ordinal,cid,generation,revision,state_hash stateHash FROM society_pop_members').all();
 sql.prepare('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(epochId,epochAt,householdId,'manifest',sourceDigest,district,'first',2,JSON.stringify(members().map(m=>({...m,sourceOrdinal:m.ordinal}))),
   'batch','family','family-grant','issuer',worldVersion,worldMs,5000,'a'.repeat(128),'b'.repeat(64));
 for(const p of people){
  await p.event('household',{householdId},1);
  await p.event('life-state',{lifeState:'active',age:32},2);
 }
 const key=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const sign=async policy=>{
  const signature=Buffer.from(await crypto.subtle.sign('Ed25519',key.privateKey,Seed.ruralInitialTenureSeedBytes(policy))).toString('hex');
  return {policy,signature,approvalDigest:hash([policy,signature]),authorityVerified:true,revoked:false};
 };
 const scope={...epoch,worldVersion,tick:10};
 const common={...epoch,issuerKeyId:'issuer',issuedAt:4000,expiresAt:9000,homeId,door,district,settlementClass,geometrySha};
 const reg=await sign({...common,approvalId:'register',domain:'world63-rural-whole-home-physical-registration-v1',
  basis:'explicit-one-home-no-ownership-or-tenancy-granted',floorKey,verifiedBeds});
 const physical=async()=>({...scope,authorityVerified:true,sourceDigest:live.geometryDigest,exclusiveGroup:door,homeId,floorKey,district,
  geometrySha,verifiedBeds,exclusiveScope:'building',currentGeometryVerified:true,independentLayoutVerified:true,registeredPhysicalUnit:true});
 const readTrustedIssuer=async(id,purpose)=>({valid:id==='issuer',purpose,publicKey:key.publicKey});
 const now=()=>5000;
 const baseQuotaCatalogue=await U.openVerifiedUrbanQuotaCatalogue(unpack('urban-quota-plan'),U.urbanQuotaAuthority);
 const record=await sign({...common,approvalId:'quota',domain:'world63-rural-registered-home-quota-extension-v1',
  basis:'explicit-one-rural-address-classification-no-base-quota-expansion',baseQuotaPlanSha:U.urbanQuotaPlanSha,
  floorKey,verifiedBeds,householdSize:2,cohort:'first'});
 let seed;
 const options={enabled:true,readPublishedAddress:async()=>row,readPhysicalRegistrationApproval:async()=>reg,
  readSeedApproval:async()=>seed,readTrustedIssuer,now};
 const reader=opts=>createNationalRuralHomeReader(env,{...options,...opts},nationalRuralHomeAuthority);
 assert.equal(createNationalRuralHomeReader(env,options),null);
 assert.equal(reader({enabled:false}),null);
 const {readVerifiedHome}=reader();
 const [{q},other]=people;
 assert.equal(await readVerifiedHome(q),null);
 const owner=Seed.createRuralInitialTenureSeedOwner({...options,db,readCurrentScope:async()=>({...scope,authorityVerified:true,sourceDigest}),
  readPhysicalGeometry:physical,readCurrentTenure:async()=>({...await physical(),currentRightsComplete:true,nativeMarketListingExact:false,
   tenure:'physical-unallocated-unverified-legal-use',existingNativeRights:0,existingPopResidents:0,existingTitleCount:0,
   formalPublicOccupancy:false,activePaidRentalCount:0,ambiguousRights:0,birthReservations:0,existingOccupantCount:0}),
  readCurrentHousehold:async()=>({...scope,authorityVerified:true,sourceDigest,householdId,householdSourceDigest:sourceDigest,district,
   cohort:'first',memberCount:2,membersVerified:true,formallyEstablishedHousehold:true,currentRightsComplete:true,currentHousingRight:'none',
   noCurrentHousingConflict:true,voluntaryPaidRentalIntentVerified:true,initialDeferredFirstPaymentTermsAccepted:true,members:members()})});
 const registered=await owner.registerPhysical({approvalId:'register',scope},Seed.ruralInitialTenureSeedAuthority);
 assert.ok(registered.ok,registered.code);
 const quotaCatalogue=await Quota.openRuralInitialTenureQuotaCatalogue({record,baseQuotaCatalogue,scope,readTrustedIssuer,readRegisteredGeometry:physical,now},Quota.ruralInitialTenureQuotaAuthority);
 assert.ok(quotaCatalogue);
 seed=await sign({...common,approvalId:'seed',domain:'world63-rural-initial-tenure-seed-v1',
  basis:'developer-authorized-one-public-paid-initial-tenancy-no-historic-rent',quotaPlanSha:quotaCatalogue.proofSha,
  householdId,householdSourceDigest:sourceDigest,memberCount:2,cohort:'first',programId:'program',programApprovalDigest:'d'.repeat(64),
  publicOwnerKey:'owner',tariffReference:'rent',rentAmount:20,periodShifts:15,currency:'联邦币',firstChargePolicy:'after-first-full-period-no-historic-rent'});
 const programReader={read:async()=>({status:'read-only-offers',offers:[{kind:'public-authorized-lease',homeId,exclusiveGroup:door,
  geometrySha,district,approvalDigest:seed.policy.programApprovalDigest,providerKey:'owner',
  quote:{tariffReference:'rent',amount:20,periodShifts:15,currency:'联邦币'},authorizesWrite:false,sourceDigest,
  programRemainingHomes:1,programRemainingPeople:2,quotaEligibility:[{cohort:'first',householdSize:2,limit:quotaCatalogue.baseLimit,used:0}]}]})};
 const activated=await owner.activateInitialTenancy({approvalId:'seed',scope,quotaCatalogue,programReader},Seed.ruralInitialTenureSeedAuthority);
 assert.ok(activated.ok,activated.code);
 assert.equal(await readVerifiedHome({...q,memberRevision:3}),null);
 await people[0].event('residence',{district,homeId},3);
 assert.equal(await readVerifiedHome(q),null);
 await other.event('residence',{district,homeId},3);
 sql.exec('PRAGMA query_only=ON');
 for(const person of people){
  const home=await readVerifiedHome(person.q);
  assert.deepEqual(home,{...person.q,committed:true,source:'formal-residence-household-owner',currentHomeVerified:true,
   receiptId:'residence-proof-'+person.q.ordinal,siteId:homeId,writes:0,physicalMoveVerified:false,authorizesMovement:false,authorizesPayment:false});
 }
 sql.exec('PRAGMA query_only=OFF');
 for(const patch of [{memberRevision:3},{cid:other.q.cid},{generation:2},{day:q.day+1},{worldMs:q.worldMs+1},
  {populationReference:other.q.populationReference},{worldVersion:6},{householdId:'another'},{district:'YD-BC-01-D01'}])
  assert.equal(await readVerifiedHome({...q,...patch}),null);
 for(const opts of [
  {now:()=>9000},{now:()=>3999},
  {readPhysicalRegistrationApproval:async()=>({...reg,revoked:true})},
  {readSeedApproval:async()=>({...seed,authorityVerified:false})},
  {readSeedApproval:async()=>({...seed,signature:'a'.repeat(128)})},
  {readTrustedIssuer:async()=>({valid:false})},
  {readTrustedIssuer:async(id,purpose)=>({valid:true,purpose,publicKey:(await crypto.subtle.generateKey('Ed25519',false,['sign','verify'])).publicKey})},
  {readPublishedAddress:async()=>({...row,doorPoint:[...row.landing]})},
  {readPublishedAddress:async()=>({...row,actualRooms:1})}
 ])assert.equal(await reader(opts).readVerifiedHome(q),null);
 const during=async run=>{
  sql.exec('SAVEPOINT change');
  try{await run()}finally{sql.exec('ROLLBACK TO change; RELEASE change')}
 };
 for(const stmt of [
  "UPDATE society_world SET body=json_set(body,'$.tick',25)",
  "UPDATE society_world SET body=json_set(body,'$.tick',9)",
  "INSERT INTO world63_c38_allocation_revocations VALUES('manifest')",
  "INSERT INTO users VALUES('"+other.q.cid+"')",
  "INSERT INTO society_npc_economic_principals VALUES('p',NULL,NULL,NULL,NULL,NULL,NULL,json_object('lease',json_object('home','"+door+"#201')))",
  "DELETE FROM world63_c38_alias_index WHERE formal_ordinal="+other.q.ordinal,
  "UPDATE society_pop_generated_ranges SET ranges_json='[["+first+","+first+"]]'"
 ])await during(async()=>{
  sql.exec(stmt);
  assert.equal(await readVerifiedHome(q),null,stmt);
 });
 // A current grant cannot mask a geometry change or roster revision in flight.
 await during(async()=>{
  const racing=reader({readSeedApproval:async()=>{
   sql.exec("UPDATE society_world SET body=json_set(body,'$.works',json_object('changed',1))");
   return seed;
  }});
  assert.equal(await racing.readVerifiedHome(q),null);
 });
 await during(async()=>{
  const racing=reader({readPublishedAddress:async()=>{
   await other.event('appointment',{assignmentId:'job',sector:2,employerId:'shop',roleKey:'clerk'},4);
   return row;
  }});
  assert.equal(await racing.readVerifiedHome(q),null);
  assert.equal((await readVerifiedHome(q)).receiptId,'residence-proof-'+first);
  assert.equal(await readVerifiedHome(other.q),null);
  assert.equal((await readVerifiedHome({...other.q,memberRevision:5})).receiptId,'residence-proof-'+other.q.ordinal);
 });
 await during(async()=>{
  await other.event('residence',{district,homeId},4,'-reaffirm');
  assert.equal((await readVerifiedHome({...other.q,memberRevision:5})).receiptId,
   'residence-proof-'+other.q.ordinal+'-reaffirm');
 });
 env.WORLD63_OWNER_ROLLOUT='off';
 assert.equal(await readVerifiedHome(q),null);
});
