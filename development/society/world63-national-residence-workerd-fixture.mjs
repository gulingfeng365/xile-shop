// Test-only. Fresh Miniflare/D1, synthetic archive and approval keys.
// No real census, service binding, resident or pre-filled residence event.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {landedFixture} from './world63-national-duty-lifecycle-fixture.mjs';
import {createNationalResidence} from './world63-national-residence.mjs';
import * as R from './world63-residential-unit-registration.mjs';
import * as B from './world63-initial-housing-batch-owner.mjs';
import * as U from './world63-residential-urban-quota.mjs';
import * as I from './world63-c38-initial-household-owner.mjs';
import {describeFamilyFloor,readInstalledFamilyFloor} from './world63-national-family-floor.mjs';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from './world63-residential-live-topology.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {formalPopDurableAuthority,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,
 materializeFormalPopMember} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {bakeryCommuteBytes} from './world63-npc-bakery-commute-owner.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const unpack=name=>gunzipSync(Buffer.from(read('residential-registration/evidence/'+name+'.json.gz.b64'),'base64')).toString();
const ra=R.residentialRegistrationAuthority,ba=B.initialHousingBatchAuthority,ia=I.initialC38HouseholdAuthority;

async function installHousing({db,run}){
 // The appointment schema already created both immutable address tables.
 // Use the D1 version of the assignment trigger (same checks, shallower SQL).
 for(const name of ['residential-unit-registration-candidate','residential-urban-quota-candidate',
  'c38-initial-household-candidate','initial-housing-batch-candidate']){
  const sql=read('world63-'+name+'.sql').replace(/^\s*--.*$/gm,'').trim();
  for(const statement of sql.split(/\n(?=CREATE )/)){
   if(name==='residential-unit-registration-candidate'&&statement.startsWith('CREATE TABLE'))continue;
   assert.match(statement,/^CREATE (?:TRIGGER|TABLE)/);
   await run(statement);
  }
 }
 const sql=read('world63-residential-assignment-d1-depth-fix.sql');
 const start=sql.indexOf('DROP TRIGGER'),next=sql.indexOf('CREATE TRIGGER');
 assert.ok(start>=0&&next>start);
 await db.batch([db.prepare(sql.slice(start,next)),db.prepare(sql.slice(next))]);
}

// Additional residents have no appointment, no principal and no income.
// The existing admission owner and C38 family owner supply current life data.
async function dependents({db,run},epoch,world){
 const ddl=read('world63-pop-formal-durable-candidate.sql');
 for(const name of ['society_pop_admit_guard','society_pop_admit_consume']){
  const start=ddl.indexOf('CREATE TRIGGER IF NOT EXISTS '+name+' ');
  const end=ddl.indexOf('\nEND;',start);
  assert.ok(start>=0&&end>start);
  await run(ddl.slice(start,end+5));
 }
 const rows=[];
 for(const ordinal of [48,49]){
  const q={...epoch,ordinal},cid=await generatedFormalCidProposal(q);
  const sourceKey=resolveGeneratedPopulation(ordinal,epoch).populationReference;
  const create={...q,cid,generation:1,sourceKey,sourceKind:'generated-npc',sourceRevision:0,
   populationReference:sourceKey,worldVersion:world.worldVersion,requestId:'admit-'+ordinal,proofId:'proof-admit-'+ordinal};
  const d=await formalPopAdmissionProofDescriptor(create,formalPopDurableAuthority);
  await run('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)',
   q.epochId,q.epochAt,d.proofId,d.kind,ordinal,cid,1,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain);
  const result=await materializeFormalPopMember(db,create,formalPopDurableAuthority);
  assert.ok(result.ok,result.code);
  rows.push({q,cid});
 }
 return rows;
}

// The original one-bed registration is never expanded in place. The test
// geometry authority selects and persists an alternative on a new, empty
// floor before any register/assign grant exists. No production migration.
async function installInterior(context,{env,world,row,binding,issuerKeyId,sign}){
 const {run,db}=context;
 await run(`CREATE TABLE world63_workday_family_floor_v1(
  epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, floor_key TEXT NOT NULL, home_id TEXT NOT NULL,
  approval_json TEXT NOT NULL, signature_hex TEXT NOT NULL, installed_at INTEGER NOT NULL,
  PRIMARY KEY(epoch_id,epoch_at,floor_key), UNIQUE(epoch_id,epoch_at,home_id))`);
 await run(`CREATE TRIGGER first_install_only BEFORE INSERT ON world63_workday_family_floor_v1 BEGIN
  SELECT RAISE(ABORT,'registered floor') WHERE EXISTS(SELECT 1 FROM world63_residential_unit_registration_v1
   WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND floor_key=NEW.floor_key);
 END`);
 for(const op of ['UPDATE','DELETE'])await run(`CREATE TRIGGER immutable_floor_${op} BEFORE ${op}
  ON world63_workday_family_floor_v1 BEGIN SELECT RAISE(ABORT,'immutable installed layout'); END`);
 const live=await readResidentialWorldGeometry(env,world,residentialWorldGeometryAuthority);
 const candidate=await describeFamilyFloor(live,row,binding.memberCount);
 assert.equal(candidate?.base.sleepingPlacesVerified,1);
 assert.equal(candidate?.selected.bedCount,binding.memberCount);
 const grant={domain:'world63-isolated-installed-family-floor-v1',basis:'new-exclusive-interior-no-occupancy-right',
  ...world,issuerKeyId,issuedAt:4000,expiresAt:9000,installedAt:4500,batchApprovalId:binding.batchApprovalId,
  householdId:binding.householdId,sourceDigest:binding.sourceDigest,...candidate.shape,
  previousHoldings:0,ambiguousDoorClaims:0,editorLayouts:0,previousRegistrations:0,oldSaveReferences:0};
 await db.prepare('INSERT INTO world63_workday_family_floor_v1 VALUES(?,?,?,?,?,?,?)').bind(world.epochId,world.epochAt,
  row.floorKey,row.homeId,JSON.stringify(grant),await sign(grant),grant.installedAt).run();
}

async function archive({db,get,run},epoch,world,actors,combined){
 const source=n=>{
  const uid='PN'+String(n).padStart(9,'0');
  const householdIndex=combined&&n>=146&&n<150?146:n;
  const year=n===148?2017:n===149?1950:1996;
  return {ordinal:n,uid,profile:{cid:uid,householdIndex,sourceIndex:n,aliveInBaseline:true,birthMs:Date.UTC(year,6,1)}};
 };
 const {manifest_id:manifestId}=await get('SELECT manifest_id FROM world63_c38_allocation_manifest');
 const summary={...epoch,manifestId,sourceCutoffWorldMs:epoch.epochAt,sourceCatalogManifest:'b'.repeat(64)};
 const readAdmission=q=>readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority);
 for(const {q,cid} of actors){
  const admission=await readAdmission(q);
  assert.ok(admission?.materialized&&admission.registeredCid===cid&&admission.formalRangeAdmitted);
  const n=q.ordinal+100;
  await run('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?,?)',manifestId,source(n).uid,n,cid,q.ordinal,1,admission.originDistrict);
 }
 const bridge={async lookup({formalOrdinal,sourcePn}){
  const row=await get(`SELECT source_pn sourcePn,source_ordinal sourceOrdinal,formal_cid formalCid,
    formal_ordinal formalOrdinal,generation,origin_district originDistrict FROM world63_c38_alias_index
    WHERE manifest_id=? AND (formal_ordinal=? OR source_pn=?)`,manifestId,formalOrdinal??null,sourcePn??null);
  if(!row)return null;
  const admission=await readAdmission({...epoch,ordinal:row.formalOrdinal});
  if(!admission?.formalRangeAdmitted||admission.registeredCid!==row.formalCid)return null;
  const {profile}=source(row.sourceOrdinal);
  return {...row,manifestId,admitted:true,indexed:true,sourceBirthMs:profile.birthMs,sourceAliveAtArchive:true,
   sourceHouseholdReference:'c38:'+summary.sourceCatalogManifest+':'+profile.householdIndex};
 }};
 return async(_env,{formalOrdinal,worldMs},authority)=>{
  assert.equal(worldMs,world.worldMs);
  const h=await I.closeVerifiedC38Household({bridge,summary,formalOrdinal,worldMs,readAdmission,readSource:source},authority);
  assert.ok(h?.sourceHouseholdClosureVerified);
  assert.equal(h.memberCount,combined?4:1);
  return h;
 };
}

export async function residentialLandedFixture(t,{withDependents=false}={}){
 const keys=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const issuerKeyId='isolated-housing-issuer';
 const floorKeys=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const floorIssuer='isolated-interior-issuer';
 const readTrustedIssuer=async(id,kind)=>id===floorIssuer&&kind==='family-interior'
  ?{valid:true,publicKey:floorKeys.publicKey}:id===issuerKeyId&&['register','assign','initial-household','housing-batch'].includes(kind)
  ?{valid:true,publicKey:keys.publicKey}:null;
 const sign=async p=>Buffer.from(await crypto.subtle.sign('Ed25519',keys.privateKey,R.residentialGrantBytes(p))).toString('hex');
 const signed=async grant=>({grant,signature:await sign(grant)});
 const geometryRaw=unpack('geometry-candidates');
 const catalogue=await R.openVerifiedResidentialGeometryCatalogue(geometryRaw,ra);
 const quota=await U.openVerifiedUrbanQuotaCatalogue(unpack('urban-quota-plan'),U.urbanQuotaAuthority);
 const batchApprovalId='residence-workday-batch';
 const homes=withDependents?['road-622311069#201']:['road-622310925#501','road-622310925#601'];
 const topology=({actors:[{q}]})=>createHash('sha256').update(
  bakeryCommuteBytes(['formal-motion-topology-v1',q.epochId,q.epochAt,{},{},[]])).digest('hex');
 const result=await landedFixture(t,{topology,withDependents,async beforeWork(context){
  await installHousing(context);
  const {db,get,actors}=context,{epochId,epochAt}=actors[0].q,epoch={epochId,epochAt};
  const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',XILE_DB:db};
  const world={...epoch,...await get("SELECT version worldVersion,json_extract(body,'$.now') worldMs FROM society_world WHERE singleton=1")};
  const roster=withDependents?[...actors,...await dependents(context,epoch,world)]:actors;
  const readClosure=await archive(context,epoch,world,roster,withDependents);
  let installed=false;
  const readLiveGeometry=async scope=>{
   const live=await readResidentialWorldGeometry(env,scope,residentialWorldGeometryAuthority);
   const row=await catalogue.get(scope.homeId);
   if(!installed)return verifyRegisteredFloorGeometry(live.map,row,scope);
   const v=allowed.find(v=>v.homeId===row.homeId);
   const result=await readInstalledFamilyFloor({env,isolated:true,readTrustedIssuer,live,row,binding:{...v,batchApprovalId},pending:true});
   return result?.geometry;
  };
  const allowed=[];
  for(const [i,{q}] of actors.entries()){
   const family=await readClosure(env,{formalOrdinal:q.ordinal,worldMs:world.worldMs},ia);
   const {householdId,sourceDigest,cohort,district,memberCount}=family;
   if(allowed.some(v=>v.householdId===householdId)){
    assert.ok(withDependents&&allowed[0].sourceDigest===sourceDigest);
    continue;
   }
   const {homeId,geometrySha}=await catalogue.get(homes[i]);
   assert.equal(quota.classify(homeId).district,district);
   allowed.push({homeId,geometrySha,householdId,sourceDigest,cohort,district,memberCount,settlementClass:quota.classify(homeId).kind});
  }
  const opts={db,readTrustedIssuer,now:()=>5000};
  const batch=B.createInitialHousingBatchOwner({...opts,validateCandidate:async(_,v)=>{
   const g=await readLiveGeometry({...world,homeId:v.homeId});
   return g?.verified&&g.geometrySha===v.geometrySha&&g.sleepingPlacesVerified>=v.memberCount;
  }});
  const stamp={...epoch,issuerKeyId,issuedAt:4000,expiresAt:9000};
  const scope={...stamp,approvalId:batchApprovalId,domain:'world63-initial-public-occupancy-batch-v1',
   basis:'new-public-initial-occupancy-use-no-existing-title-or-lease-change',quotaPlanSha:quota.proofSha,
   geometryProofSha:catalogue.proofSha,maxHomes:allowed.length,maxPeople:roster.length,allowed};
  if(withDependents){
   const denied=await batch.register({scope,signature:await sign(scope)},ba);
   assert.equal(denied.code,'batch-candidate-unverified','the original single bed must never qualify for four');
   assert.equal((await get('SELECT COUNT(*) n FROM world63_residential_unit_registration_v1')).n,0);
   const row=await catalogue.get(allowed[0].homeId),binding={...allowed[0],batchApprovalId};
   await installInterior(context,{env,world,row,binding,issuerKeyId:floorIssuer,sign:async p=>Buffer.from(
    await crypto.subtle.sign('Ed25519',floorKeys.privateKey,R.residentialGrantBytes(p))).toString('hex')});
   installed=true;
   const live=await readResidentialWorldGeometry(env,world,residentialWorldGeometryAuthority);
   const check={env,live,row,binding,readTrustedIssuer,isolated:true,pending:true};
   for(const patch of [{isolated:false},{binding:{...binding,memberCount:3}},
    {binding:{...binding,householdId:'someone-else'}},{readTrustedIssuer:async()=>({valid:true,publicKey:keys.publicKey})},
    {readTrustedIssuer:async()=>({valid:true,publicKey:floorKeys.publicKey,revoked:true})}])
    assert.equal(await readInstalledFamilyFloor({...check,...patch}),null);
   assert.equal((await readLiveGeometry({...world,homeId:row.homeId}))?.sleepingPlacesVerified,4);
  }
  const approved=await batch.register({scope,signature:await sign(scope)},ba);
  assert.ok(approved.ok,approved.code);
  const decision=p=>batch.decision(p,ba);
  const familyOwner=I.createInitialC38HouseholdOwner({...opts,env,readClosure,verifyBatchDecision:decision});
  const homeOwner=R.createResidentialRegistrationOwner({...opts,catalogue,readLiveGeometry,readLegalDecision:decision,
   readAdmittedGenerated:q=>I.readCurrentAdmittedC38ResidenceMember(env,q,ia),
   quotaOwner:U.createUrbanQuotaOwner({db,catalogue:quota})});
  for(const [i,v] of allowed.entries()){
   const {homeId,geometrySha,householdId,district,cohort,sourceDigest,settlementClass}=v;
   const {ordinal}=actors[i].q;
   const base={...stamp,batchApprovalId,worldVersion:world.worldVersion};
   const unit={...base,homeId,geometrySha,catalogueProofSha:catalogue.proofSha};
   const physical=await homeOwner.register(await signed({...unit,domain:'world63-physical-unit-registration-v1',
    basis:'formal-address-registration-only',grantId:'reg-'+ordinal,decisionReceipt:'door-'+ordinal}),ra);
   assert.ok(physical.ok,physical.code);
   const {manifestId}=await readClosure(env,{formalOrdinal:ordinal,worldMs:world.worldMs},ia);
   const household={...base,worldMs:world.worldMs,district,cohort,householdId,householdSize:v.memberCount};
   const family=await familyOwner.establish(await signed({...household,domain:'world63-c38-new-initial-household-v1',
    basis:'new-authorized-initial-household-from-verified-historical-source-not-existing-current-kin',
    anchorOrdinal:ordinal,manifestId,sourceDigest,initialLifeStateAuthorized:true,
    grantId:'family-'+ordinal,decisionReceipt:'family-decision-'+ordinal}),ia);
   assert.ok(family.ok,family.code);
   assert.equal(family.memberCount,v.memberCount);
   assert.equal(family.kinshipVerified,null);
   const occupancy=await homeOwner.assign(await signed({...unit,...household,domain:'world63-public-npc-family-occupancy-v1',
    basis:'formally-authorized-public-occupancy-no-title',grantId:'occupy-'+ordinal,decisionReceipt:'assignment-'+ordinal,
    assignmentId:'assignment-'+ordinal,memberDigest:family.memberDigest,settlementClass,quotaPlanSha:quota.proofSha,
    publicAvailabilityReceipt:'public-initial-use:'+batchApprovalId+':'+homeId}),ra);
   assert.ok(occupancy.ok,occupancy.code);
  }
 }});
 const {readResidence,readHousehold}=createNationalResidence({env:result.env,isolated:true,geometryRaw,readTrustedIssuer});
 const residences=[];
 for(const [i,scope] of result.scopes.entries()){
  assert.equal(scope.homeId,homes[withDependents?0:i]);
  const proof=await readResidence(scope);
  assert.ok(proof?.verified,'D1 assignment readback '+i);
  assert.equal(proof.topologyHash,result.actors[i].record.policy.topologyHash);
  residences.push(proof);
 }
 return {...result,readResidence,readHousehold,residences};
}
