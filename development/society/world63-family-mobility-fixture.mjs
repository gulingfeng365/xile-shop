// Test-only local civil registry. Uses the original admission/event triggers.
// No account linked to a generated member. No deployment or remote bindings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {guest} from './preview.mjs';
import {create} from './model.mjs';
import {writeState} from './storage.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority as auth,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,
 generatedFormalCidProposal,materializeFormalPopMember,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
const epochAt=1800000000000,epochId='national-initial-world.formal.v2';
export const familyWorldMs=1810000000000;
const stamp={epochId,epochAt};
export const household={...stamp,householdId:'isolated',manifestId:'test',worldVersion:2,worldMs:familyWorldMs};
export const testMembers=[1,2,3].map(ordinal=>({ordinal,cid:'local-resident-'+ordinal,generation:1,age:30,lifeState:'active'}));
const schema=readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8');

export async function localFamily(env,{members=testMembers,initialize=()=>{},nativeAllocation=false}={}){
 const {db,XILE_DB:store}=env,s=create(familyWorldMs),ids=[];
 assert.equal(env.SOCIETY,'sandbox');
 for(const m of members){
  const {id}=await guest(db,500000);
  ids.push(id);
  s.people[id]={caravan:null,...m};
 }
 initialize(s,ids);
 await store.batch(writeState(store,s,1));
 await store.batch([store.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('',epochId,'initial-national-world',0,2,epochAt),...writeState(store,s,2)]);
 // Only the C38 provenance tables are minimal column fixtures.
 db.exec(schema);
 if(nativeAllocation){
  assert.equal(members.length,0);
  for(const name of ['pop-formal-generated-admission','c38-formal-allocation','c38-initial-household'])
   db.exec(readFileSync(new URL('./world63-'+name+'-candidate.sql',import.meta.url),'utf8'));
 }else{
 db.exec(`CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id,epoch_at,household_id,manifest_id,district,member_count,members_json);
 CREATE TABLE world63_c38_alias_index(manifest_id,formal_ordinal,formal_cid,generation,source_ordinal,origin_district);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id);
 CREATE TABLE world63_c38_allocation_manifest(manifest_id,epoch_id,epoch_at);
 CREATE TABLE society_pop_generated_ranges(epoch_id,epoch_at,ranges_json);`);
 db.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(household.manifestId,epochId,epochAt);
 }
 db.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)')
  .run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const head=()=>({...household,worldVersion:db.prepare('SELECT version FROM society_world').get().version});
 const proof=p=>{
  assert.ok(p);
  db.prepare(`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,
   expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
   .run(epochId,epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain);
 };
 function scope({ordinal,cid,generation}){
  const {populationReference}=resolveGeneratedPopulation(ordinal,stamp);
  return {...stamp,ordinal,cid,generation,populationReference,worldVersion:head().worldVersion,
   requestId:crypto.randomUUID(),proofId:crypto.randomUUID()};
 }
 async function event(m,type,data){
  const {revision}=db.prepare('SELECT revision FROM society_pop_members WHERE ordinal=?').get(m.ordinal);
  const q={...scope(m),type,data,expectedRevision:revision,worldMs:familyWorldMs};
  proof(await formalPopEventProofDescriptor(q,auth));
  const result=await appendFormalPopEvent(store,q,auth);
  assert.equal(result.ok,true,result.code);
 }
 async function admit(m,id,householdId=household.householdId){
  const p=scope(m);
  const q={...p,sourceKey:id??p.populationReference,sourceRevision:id?2:0,sourceKind:id?'player':'generated-npc'};
  proof(await formalPopAdmissionProofDescriptor(q,auth));
  const result=await materializeFormalPopMember(store,q,auth);
  assert.equal(result.ok,true,result.code);
  await event(m,'life-state',{lifeState:m.lifeState,age:m.age});
  await event(m,'household',{householdId});
 }
 async function addGenerated(ordinal,householdId,age=33){
  const m={ordinal,generation:1,age,lifeState:'active',cid:await generatedFormalCidProposal({...stamp,ordinal})};
  await admit(m,null,householdId);
  db.prepare('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?)').run(household.manifestId,ordinal,m.cid,1,ordinal,resolveGeneratedPopulation(ordinal,stamp).baselineDistrict);
  return m;
 }
 for(const [i,m] of members.entries())await admit(m,ids[i]);
 return {ids,head,event,addGenerated};
}

// A fixed test anchor per player. Subsequent requests are actual hold events,
// never a change to the requested dealer or a location field on an order.
export async function localFoot(env,uid,map,city=0,point=null){
 const prior=env.db.prepare('SELECT seq,real_ms FROM world63_formal_motion_heads WHERE subject_key=?').get(uid);
 const {version:worldVersion}=env.db.prepare('SELECT version FROM society_world').get();
 const q={...stamp,worldVersion,worldMs:familyWorldMs,processedMs:familyWorldMs,map,clockRunning:true,
  nowMs:Math.max(Date.now(),(prior?.real_ms??0)+1),topologyHash:'a'.repeat(64),resolveCity:()=>city};
 const requestId=crypto.randomUUID();
 if(!prior){
  const door=chooseRegisteredDepotBay(map,{city,model:1}).pickup.door;
  const readApprovedAnchor=p=>({...p,topologyHash:q.topologyHash,receiptId:crypto.randomUUID(),
   position:point??[Math.round(door.x),Math.round(door.y)],kind:'approved-test-anchor'});
  const r=await initializeFormalPlayerMotion(env,{uid,requestId},q,{readApprovedAnchor},formalMotionEncounterAuthority);
  assert.ok(r.ok,r.code);
 }else{
  const r=await stepFormalPlayerMotion(env,uid,{requestId,expectedSeq:prior.seq,direction:'hold'},q,formalMotionEncounterAuthority);
  assert.ok(r.ok,r.code);
 }
 return q;
}
