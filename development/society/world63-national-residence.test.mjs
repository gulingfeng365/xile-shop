import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
process.env.CITY_NATIONAL='1';
const {createNationalResidence}=await import('./world63-national-residence.mjs');
const R=await import('./world63-residential-unit-registration.mjs');
const B=await import('./world63-initial-housing-batch-owner.mjs');
const P=await import('./world63-pop-formal-durable.mjs');
const U=await import('./world63-residential-urban-quota.mjs');
const {verifyRegisteredFloorGeometry}=await import('./world63-residential-geometry.mjs');
const {readResidentialWorldGeometry,residentialWorldGeometryAuthority}=await import('./world63-residential-live-topology.mjs');
const {resolveGeneratedPopulation}=await import('./world63-pop-generated-index.mjs');
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const unpack=name=>gunzipSync(Buffer.from(read('residential-registration/evidence/'+name+'.json.gz.b64'),'base64')).toString();
const geometryRaw=unpack('geometry-candidates');
const hash=x=>createHash('sha256').update(R.residentialGrantBytes(x)).digest('hex');
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldMs=epochAt+60000,worldVersion=7;
const epoch={epochId,epochAt},world={...epoch,worldVersion,worldMs};
const auth=P.formalPopDurableAuthority,ra=R.residentialRegistrationAuthority,ba=B.initialHousingBatchAuthority;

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
 CREATE TABLE society_pop_generated_ranges(epoch_id,epoch_at,ranges_json);`);
 sql.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({format:2,tick:10,now:worldMs}));
 sql.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)").run(epochId,epochAt);
 for(const file of ['pop-formal-durable','pop-append-tranche','residential-unit-registration','residential-urban-quota',
  'c38-initial-household','initial-housing-batch'])sql.exec(read('world63-'+file+'-candidate.sql'));
 sql.prepare('INSERT INTO society_pop_registry_meta VALUES(?,?,?,25000000,0,0,0)').run(epochId,epochAt,
  '44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 function prepare(text,args=[]){
  const stmt=sql.prepare(text);
  return {bind:(...args)=>prepare(text,args),first:()=>stmt.get(...args),run:()=>stmt.run(...args),
   all:()=>({success:true,results:stmt.all(...args)})};
 }
 const db={prepare,batch(stmts){
  sql.exec('SAVEPOINT d1batch');
  try{const ret=stmts.map(s=>s.all());sql.exec('RELEASE d1batch');return ret}
  catch(e){sql.exec('ROLLBACK TO d1batch; RELEASE d1batch');throw e}
 }};
 return {sql,db,env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',XILE_DB:db}};
}

test('signed housing, committed household assignment, live map and member are all mandatory',async t=>{
 const {sql,db,env}=fixture(t);
 const ordinal=46,generation=1,populationReference=resolveGeneratedPopulation(ordinal,epoch).populationReference;
 const cid=await P.generatedFormalCidProposal({...epoch,ordinal,populationReference});
 const principalKey='npc-economy:'+hash([epochId,epochAt,cid,generation]);
 const identity={...world,ordinal,cid,generation,populationReference};
 const proof=p=>sql.prepare(`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,
  generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
  .run(epochId,epochAt,p.proofId,p.kind,ordinal,cid,generation,p.expectedRevision,worldVersion,p.payloadHash,p.authorityDomain);
 const admission={...identity,requestId:'admit',proofId:'admit-proof',sourceKind:'generated-npc',sourceKey:populationReference,sourceRevision:0};
 proof(await P.formalPopAdmissionProofDescriptor(admission,auth));
 assert.equal((await P.materializeFormalPopMember(db,admission,auth)).ok,true);
 const event=async(type,data,expectedRevision)=>{
  const q={...identity,type,data,expectedRevision,proofId:'proof-'+expectedRevision,requestId:'event-'+expectedRevision};
  proof(await P.formalPopEventProofDescriptor(q,auth));
  assert.equal((await P.appendFormalPopEvent(db,q,auth)).ok,true);
 };
 const homeId='road-622310925#501',householdId='household-a',batchApprovalId='batch-a',sourceDigest='a'.repeat(64);
 const catalogue=await R.openVerifiedResidentialGeometryCatalogue(geometryRaw,ra);
 const quota=await U.openVerifiedUrbanQuotaCatalogue(unpack('urban-quota-plan'),U.urbanQuotaAuthority);
 const row=await catalogue.get(homeId),{geometrySha,district}=row;
 sql.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,0,?)').run(principalKey,epochId,epochAt,ordinal,cid,generation,'{}');
 sql.prepare('INSERT INTO bank_accounts VALUES(?,NULL,0,0)').run(principalKey);
 sql.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(epochId,epochAt,'manifest');
 sql.prepare('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?)').run('manifest',ordinal,cid,generation,12,district);
 sql.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)').run(epochId,epochAt,'[[1,100]]');
 const key=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const sign=async p=>Buffer.from(await crypto.subtle.sign('Ed25519',key.privateKey,R.residentialGrantBytes(p))).toString('hex');
 const signed=async grant=>({grant,signature:await sign(grant)});
 const readTrustedIssuer=async id=>({valid:id==='issuer',publicKey:key.publicKey});
 const opts={db,now:()=>5000,readTrustedIssuer};
 const batch=B.createInitialHousingBatchOwner({...opts,validateCandidate:async()=>true});
 const base={...epoch,issuerKeyId:'issuer',issuedAt:4000,expiresAt:9000};
 const scope={...base,approvalId:batchApprovalId,domain:'world63-initial-public-occupancy-batch-v1',
  basis:'new-public-initial-occupancy-use-no-existing-title-or-lease-change',quotaPlanSha:U.urbanQuotaPlanSha,
  geometryProofSha:catalogue.proofSha,maxHomes:1,maxPeople:1,
  allowed:[{homeId,geometrySha,householdId,sourceDigest,district,memberCount:1,cohort:'first',settlementClass:'main'}]};
 assert.equal((await batch.register({scope,signature:await sign(scope)},ba)).ok,true);
 const owner=R.createResidentialRegistrationOwner({...opts,catalogue,readLegalDecision:p=>batch.decision(p,ba),
  readAdmittedGenerated:async()=>({formalRangeAdmitted:true,registeredCid:cid,registeredGeneration:generation,
   alive:true,admissionSource:'first-batch-range-v1'}),
  readLiveGeometry:async()=>verifyRegisteredFloorGeometry((await readResidentialWorldGeometry(env,world,residentialWorldGeometryAuthority)).map,row,world),
  quotaOwner:U.createUrbanQuotaOwner({db,catalogue:quota})});
 const b={...base,batchApprovalId,worldVersion,homeId,geometrySha,catalogueProofSha:catalogue.proofSha};
 const reg=await owner.register(await signed({...b,grantId:'reg',decisionReceipt:'unit',
  domain:'world63-physical-unit-registration-v1',basis:'formal-address-registration-only'}),ra);
 assert.ok(reg.ok,reg.code);
 const members=()=>sql.prepare('SELECT ordinal,cid,generation,revision,state_hash stateHash FROM society_pop_members').all();
 sql.prepare('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(epochId,epochAt,householdId,'manifest',sourceDigest,district,'first',1,JSON.stringify([{...members()[0],sourceOrdinal:12}]),
   batchApprovalId,'family','family-grant','issuer',worldVersion,worldMs,5000,'a'.repeat(128),'b'.repeat(64));
 await event('household',{householdId},1);
 await event('life-state',{lifeState:'active',age:32},2);
 const params={env,isolated:true,geometryRaw,readTrustedIssuer};
 const {readResidence}=createNationalResidence(params);
 const q={...identity,principalKey,homeId,memberRevision:4};
 assert.equal(await readResidence({...q,memberRevision:3}),null);
 const assignment=await owner.assign(await signed({...b,grantId:'right',decisionReceipt:'residency',
  domain:'world63-public-npc-family-occupancy-v1',basis:'formally-authorized-public-occupancy-no-title',
  assignmentId:'family-a',householdId,memberDigest:hash(members()),publicAvailabilityReceipt:'public-initial-use:'+batchApprovalId+':'+homeId,
  worldMs,settlementClass:'main',cohort:'first',quotaPlanSha:U.urbanQuotaPlanSha,householdSize:1,district}),ra);
 assert.ok(assignment.ok,assignment.code);
 const changes=()=>sql.prepare('SELECT total_changes() changes').get().changes;
 const before=changes(),result=await readResidence(q);
 assert.ok(result?.verified);
 assert.equal(result.floorKey,'road-622310925:5');
 assert.equal(result.entryRoom,'road-622310925:1');
 assert.equal(result.proofId,sql.prepare("SELECT proof_id FROM society_pop_events WHERE event_type='residence'").get().proof_id);
 assert.equal(result.topologyHash,hash(['formal-motion-topology-v1',epochId,epochAt,{},{},[]]));
 assert.deepEqual(result.door,[14078276,5377228]);
 assert.deepEqual(result.inside,[420,490]);
 assert.equal(result.authorizesMove,false);
 assert.equal(changes(),before);
 for(const patch of [{homeId:'other'},{principalKey:'fake'},{generation:2},{memberRevision:3},{worldMs:worldMs+1},{worldVersion:6}])
  assert.equal(await readResidence({...q,...patch}),null);
 for(const patch of [{isolated:false},{geometryRaw:'fake'},{readTrustedIssuer:async()=>null},
  {readTrustedIssuer:async(id,kind)=>kind==='assign'?null:readTrustedIssuer(id)},
  {readTrustedIssuer:async(id,kind)=>kind==='housing-batch'?null:readTrustedIssuer(id)}])
  assert.equal(await createNationalResidence({...params,...patch}).readResidence(q),null);
 // Challenge read fences with a world change and an independent typed right.
 // The conflicting rows live only in isolated, rolled-back SQLite savepoints.
 for(const conflict of [
  ()=>sql.prepare('UPDATE society_world SET version=version+1').run(),
  ()=>sql.prepare('INSERT INTO world63_c38_allocation_revocations VALUES(?)').run('manifest'),
  ()=>sql.prepare('UPDATE world63_c38_alias_index SET formal_cid=?').run('some-other-person'),
  ...['road-622310925#502','road-622310925#unknown'].map(home=>()=>
   sql.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,0,?)')
    .run('other',epochId,epochAt,47,'other-cid',1,JSON.stringify({homeTitle:{home}}))),
  ()=>sql.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,0,?)')
   .run('other',epochId,epochAt,47,'other-cid',1,JSON.stringify({lease:{home:homeId,until:200}}))
 ]){
  sql.exec('SAVEPOINT race');
  const old=db.batch;
  db.batch=stmts=>{conflict();return old(stmts)};
  try{assert.equal(await readResidence(q),null)}
  finally{db.batch=old;sql.exec('ROLLBACK TO race; RELEASE race')}
 }
 await event('life-state',{lifeState:'active',age:33},4);
 assert.equal(await readResidence(q),null);
 q.memberRevision++;
 assert.equal((await readResidence(q)).proofId,result.proofId);
 const revoke={...epoch,domain:'world63-initial-housing-batch-revocation-v1',approvalId:batchApprovalId,
  issuerKeyId:'issuer',revocationReceipt:'revoked',revokedAt:5000};
 assert.ok((await batch.revoke(await signed(revoke),ba)).ok);
 assert.equal(await readResidence(q),null);
});
