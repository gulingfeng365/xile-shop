// Formal generated NPC families: consume the frozen index and approved
// 600k range, not a new household ledger. No public route, schema, residents,
// player linkage, residence/title/parentage or proof issuance is created here.
import {populationIndexInfo,resolveGeneratedPopulation,populationIndexVersion} from './world63-pop-generated-index.mjs';
import {generatedAdmissionAuthority,readGeneratedAdmission,readGeneratedAdmissionCounts} from './world63-pop-formal-generated-admission.mjs';
import {generatedMaterializationAuthority,ensureAdmittedGeneratedMember} from './world63-pop-formal-generated-lazy.mjs';
import {formalPopDurableAuthority,formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
export const generatedHouseholdAuthority=Symbol('formal generated household server owner');
const index=populationIndexInfo(),districts=new Map(index.districts.map(d=>[d.district,d]));
const int=n=>Number.isSafeInteger(n),nat=n=>int(n)&&n>=0,pos=n=>int(n)&&n>0;
const key=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s===s.trim()&&!/\s/.test(s);
const modelId=s=>typeof s==='string'&&s.startsWith(populationIndexVersion+':')&&s.includes(':household:');
const realGroup=s=>key(s)&&!modelId(s);
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const all=async(db,sql,...a)=>(await db.prepare(sql).bind(...a).all()).results;
const fail=code=>({ok:false,code,writes:0});
const epochQuery=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const same=(a,b)=>a?.populationReference===b?.populationReference&&a?.registeredCid===b?.registeredCid&&a?.registeredGeneration===b?.registeredGeneration&&a?.overlayRevision===b?.overlayRevision&&a?.rangeApprovalId===b?.rangeApprovalId;
const admitted=(db,q)=>readGeneratedAdmission(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal},generatedAdmissionAuthority);
function exactSubject(q){
 if(!q||!key(q.epochId)||!nat(q.epochAt)||!pos(q.ordinal)||!key(q.populationReference)||!key(q.cid)||q.generation!==1||
  Object.keys(q).some(k=>!['epochId','epochAt','ordinal','populationReference','cid','generation'].includes(k)))return null;
 const base=resolveGeneratedPopulation(q.ordinal,q);
 return base?.populationReference===q.populationReference?base:null;
}
function matches(q,r){return !!r?.formalRangeAdmitted&&r.sourceKind==='generated-npc'&&r.registeredGeneration===q.generation&&r.registeredCid===q.cid&&r.populationReference===q.populationReference}
function residence(r){
 const x=r.current??{},verified=!!r.materialized&&key(x.homeId)&&districts.has(x.district);
 return {status:verified?'authoritative-residence-event':'awaiting-residence-proof',district:verified?x.district:null,homeId:verified?x.homeId:null,
  hukouStatus:'awaiting-separate-civil-registration-proof',title:null,occupancyEntitlement:null};
}
function currentMembership(r){
 const x=r.current??{},verified=!!r.materialized&&realGroup(x.household);
 return {status:verified?'authoritative-household-event':'awaiting-household-proof',
  householdId:verified?x.household:null,relationship:verified?'registered-household-member':null,
  kinship:null,marriage:null,sharedAssets:null};
}
function modelMember(r){
 return {ordinal:r.ordinal,populationReference:r.populationReference,cid:r.registeredCid,generation:r.registeredGeneration,
  slot:r.household.position,relationship:'initial-model-group-member',kinship:null};
}
// Resolve exactly the admitted subject and its model household. The frozen
// index's stable household reference is used verbatim. Maximum five members;
// never expand 600k rows or invent father/mother/spouse/age/title relationships.
export async function readGeneratedNpcHousehold(db,q,authority){
 if(authority!==generatedHouseholdAuthority||!db?.prepare||!exactSubject(q))return null;
 try{
  const subject=await admitted(db,q);if(!matches(q,subject))return null;
  const m=subject.household,d=districts.get(subject.baselineDistrict);
  if(!d||!modelId(m?.reference)||!pos(m.modelSize)||m.modelSize>5||!nat(m.position)||m.position>=m.modelSize)return null;
  const first=q.ordinal-m.position,end=first+m.modelSize-1;
  if(first<d.ordinalFirst||end>d.ordinalLast)return null;
  const members=[];
  for(let ordinal=first;ordinal<=end;ordinal++){
   const x=ordinal===q.ordinal?subject:await admitted(db,{...q,ordinal});
   if(!x?.formalRangeAdmitted||x.sourceKind!=='generated-npc'||x.registeredGeneration!==1||x.rangeApprovalId!==subject.rangeApprovalId||
    x.household?.reference!==m.reference||x.household.modelSize!==m.modelSize||x.household.position!==ordinal-first)return null;
   members.push(x);
  }
  // A different life/epoch or changed materialized row during the bounded read
  // invalidates the snapshot. Peer actual home IDs are intentionally not exposed.
  for(const x of members)if(!same(x,await admitted(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:x.ordinal})))return null;
  const own=currentMembership(subject),currentSame=own.householdId===null?null:members.filter(x=>currentMembership(x).householdId===own.householdId).map(modelMember);
  return {formal:true,generatedNpc:true,readOnly:true,epochId:q.epochId,epochAt:q.epochAt,
   subject:{ordinal:q.ordinal,populationReference:q.populationReference,cid:q.cid,generation:q.generation,materialized:subject.materialized,overlayRevision:subject.overlayRevision},
   initial:{modelHouseholdId:m.reference,reference:m.reference,provisional:true,historicalMappingStatus:'awaiting-c38-proof',permanentFamilyId:null,modelSize:m.modelSize,slot:m.position,modelDistrict:subject.baselineDistrict,
    modelOnly:true,members:members.map(modelMember),relationRule:'same-initial-model-group-not-verified-kinship-or-residence'},
   current:{household:own,residence:residence(subject),sameInitialMembersConfirmedInActualHousehold:currentSame,
    actualHouseholdRosterComplete:false},permissions:{sharedWallet:false,sharedProperty:false,automaticOccupancy:false},addedPopulation:0};
 }catch{return null}
}
// Optional actual roster after an actual household event. The requester may
// not supply a household ID, only its own admitted identity. Never list
// existing players or old NPCs. This is a bounded sparse overlay read, not an
// inference from model membership; no national 600k expansion.
export async function readGeneratedNpcActualHousehold(db,q,authority){
 if(authority!==generatedHouseholdAuthority||!exactSubject(q))return null;
 try{
  const subject=await admitted(db,q);if(!matches(q,subject))return null;
  const group=currentMembership(subject);if(!group.householdId)return {formal:true,generatedNpc:true,readOnly:true,currentHousehold:group,members:null,complete:false};
  const rows=await all(db,`SELECT ordinal,cid,generation FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='generated-npc'
   AND json_extract(current_json,'$.household')=? ORDER BY ordinal LIMIT 65`,q.epochId,q.epochAt,group.householdId);
  if(!Array.isArray(rows)||rows.length===0||rows.length>65)return null;
  // Preserve subject access even if a pathological oversized group is shown.
  const truncated=rows.length>64,kept=rows.slice(0,64),members=[];
  for(const row of kept){const x=await admitted(db,{...q,ordinal:row.ordinal});
   if(!x?.formalRangeAdmitted||x.registeredCid!==row.cid||x.registeredGeneration!==row.generation||currentMembership(x).householdId!==group.householdId)return null;
   members.push({ordinal:x.ordinal,populationReference:x.populationReference,cid:x.registeredCid,generation:x.registeredGeneration,relationship:'registered-household-member',kinship:null});
  }
  const confirmed=await all(db,`SELECT ordinal,cid,generation FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='generated-npc' AND json_extract(current_json,'$.household')=? ORDER BY ordinal LIMIT 65`,q.epochId,q.epochAt,group.householdId);
  if(!same(subject,await admitted(db,q))||JSON.stringify(confirmed)!==JSON.stringify(rows))return null;
  return {formal:true,generatedNpc:true,readOnly:true,currentHousehold:group,members,
   scope:'generated-npc-materialized-members-only',truncated,completeForGeneratedMembers:!truncated,
   completeForAllHouseholdMembers:false,sharedWallet:false,sharedProperty:false};
 }catch{return null}
}
// Count whole initial model families in immutable admitted ranges by district.
// At most 296 range shards and partial block edges. Frozen v1 full 15-person
// blocks contain five families; verify all boundary slots from the index.
function countRange(d,first,last,q){
 if(!pos(first)||!pos(last)||first>last||first<d.ordinalFirst||last>d.ordinalLast)return null;
 const a=resolveGeneratedPopulation(first,q),b=resolveGeneratedPopulation(last,q);
 if(a?.definition!==populationIndexVersion||b?.definition!==populationIndexVersion||a.baselineDistrict!==d.district||b.baselineDistrict!==d.district||
  a.household?.position!==0||b.household?.position!==b.household?.modelSize-1)return null;
 let cursor=first,count=0;
 const step=()=>{const x=resolveGeneratedPopulation(cursor,q);if(x?.baselineDistrict!==d.district||x.household?.position!==0||
   !pos(x.household.modelSize)||x.household.modelSize>5||cursor+x.household.modelSize-1>last)return false;
  cursor+=x.household.modelSize;count++;return true};
 while(cursor<=last&&(cursor-d.ordinalFirst)%15!==0)if(!step())return null;
 const blocks=Math.floor((last-cursor+1)/15);if(blocks>0){count+=blocks*5;cursor+=blocks*15}
 while(cursor<=last)if(!step())return null;
 return cursor===last+1?count:null;
}
export async function readGeneratedNpcHouseholdCounts(db,q,authority){
 if(authority!==generatedHouseholdAuthority||!q||Object.keys(q).some(k=>!['epochId','epochAt'].includes(k))||!resolveGeneratedPopulation(1,q))return null;
 try{
  const counts=await readGeneratedAdmissionCounts(db,q,generatedAdmissionAuthority);if(!counts)return null;
  const policy=await get(db,`SELECT approval_id,plan_hash,generated_count,linked_old_count,world_version FROM society_pop_generated_policy WHERE epoch_id=? AND epoch_at=?`,q.epochId,q.epochAt);
  if(!policy||policy.approval_id!==counts.rangeApprovalId||policy.generated_count!==counts.generatedRangeAdmitted||policy.linked_old_count!==counts.verifiedLinkedOldAtApproval)return null;
  const rows=await all(db,`SELECT origin_district,ranges_json FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=? ORDER BY origin_district LIMIT 297`,q.epochId,q.epochAt);
  if(!Array.isArray(rows)||rows.length!==296)return null;
  let families=0,members=0,rangeCount=0;const seen=new Set();
  for(const row of rows){const d=districts.get(row.origin_district);if(!d||seen.has(d.district))return null;seen.add(d.district);
   const ranges=JSON.parse(row.ranges_json);if(!Array.isArray(ranges))return null;
   let previous=d.ordinalFirst-1;
   for(const pair of ranges){if(!Array.isArray(pair)||pair.length!==2||pair[0]<=previous||pair[0]>pair[1])return null;
    const n=countRange(d,pair[0],pair[1],q);if(n===null)return null;families+=n;members+=pair[1]-pair[0]+1;previous=pair[1];rangeCount++;
   }
  }
  const epoch=await get(db,epochQuery),again=await get(db,'SELECT approval_id,plan_hash,generated_count FROM society_pop_generated_policy WHERE epoch_id=? AND epoch_at=?',q.epochId,q.epochAt);
  if(epoch?.request_id!==q.epochId||epoch.world_ms!==q.epochAt||again?.approval_id!==policy.approval_id||again.plan_hash!==policy.plan_hash||again.generated_count!==members||members!==counts.generatedRangeAdmitted)return null;
  return {formal:true,readOnly:true,baselinePopulation:counts.population,firstBatchTarget:counts.firstBatchTarget,initialModelHouseholds:families,
   admittedGeneratedMembers:members,verifiedLinkedOldExcluded:counts.verifiedLinkedOldAtApproval,actualHouseholdCount:null,
   householdRegistrationCount:null,districtCount:seen.size,rangeCount,rangeApprovalId:policy.approval_id,modelOnly:true,provisional:true,historicalHouseholdCount:null,historicalMappingStatus:'awaiting-c38-proof',addedPopulation:0};
 }catch{return null}
}
const proofMatches=(x,p)=>x?.kind===p.kind&&x.ordinal===p.ordinal&&x.cid===p.cid&&x.generation===p.generation&&x.expected_revision===p.expectedRevision&&x.world_version===p.worldVersion&&x.payload_hash===p.payloadHash&&x.authority_domain===p.authorityDomain;
// Bridge a real existing authorized domain receipt into the sole national
// event ledger. The lawful household/residence owner has ALREADY created
// the exact proof. This code never mints a residence, household or kinship
// proof. Unproven requests do not even materialize a generated person.
export async function consumeGeneratedNpcHouseholdEvent(db,q,authority){
 if(authority!==generatedHouseholdAuthority||!db?.prepare||!q||Object.keys(q).some(k=>!['event','rangeApprovalId'].includes(k))||!key(q.rangeApprovalId))return fail('server-authority-required');
 const e=q.event;let materialization=null,eventAttempted=false;
 if(!e||!['household','residence'].includes(e.type)||e.type==='household'&&!realGroup(e.data?.householdId))return fail('invalid-domain-event');
 try{
  const subject=await admitted(db,e);
  if(!matches(e,subject)||subject.rangeApprovalId!==q.rangeApprovalId)return fail('identity-or-range-unverified');
  const p=await formalPopEventProofDescriptor(e,formalPopDurableAuthority);if(!p)return fail('invalid-event-proof-descriptor');
  const proof=await get(db,`SELECT kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain,consumed_request FROM society_pop_authority_proofs
   WHERE epoch_id=? AND epoch_at=? AND proof_id=?`,p.epochId,p.epochAt,p.proofId);
  if(!proofMatches(proof,p)||proof.consumed_request!==null&&proof.consumed_request!=='event:'+e.requestId)return fail('actual-domain-proof-required');
  if(!subject.materialized){
   if(e.expectedRevision!==1||proof.consumed_request!==null)return fail('invalid-initial-revision');
   const admit=await ensureAdmittedGeneratedMember(db,{epochId:e.epochId,epochAt:e.epochAt,ordinal:e.ordinal,worldVersion:e.worldVersion,rangeApprovalId:q.rangeApprovalId},generatedMaterializationAuthority);
   if(!admit.ok)return {...admit,code:'formal-materialization-unconfirmed'};
   materialization={materialized:true,replayed:admit.replayed===true,writes:admit.writes??null};
  }
  // National owner atomically checks epoch, source, world version, exact
  // revision and unconsumed proof; replay uses its own original receipt.
  eventAttempted=true;const result=await appendFormalPopEvent(db,e,formalPopDurableAuthority);
  if(!result.ok)return {...result,materialization};
  return {ok:true,replayed:result.replayed,writes:result.writes,revision:result.revision,member:result.member,materialization,
   residence:residence(result.member),household:currentMembership(result.member),addedPopulation:0};
 }catch{return eventAttempted?{ok:false,code:'domain-event-receipt-unverified',writes:null,receiptCommitUnknown:true,materialization}:materialization?{...fail('domain-event-unverified'),materialization}:fail('domain-event-unverified')}
}
// Optional use by the existing signed national reader, after it has already
// authorized the formal population response. No public route or synthetic
// replacement. It enriches only the current admitted generated resident.
export async function attachGeneratedHouseholdDetail(db,result,authority){
 if(authority!==generatedHouseholdAuthority)return null;
 if(!result?.readOnly||!result.resident?.formalRangeAdmitted||result.resident.sourceKind!=='generated-npc')return result;
 const r=result.resident,q={epochId:result.epochId,epochAt:result.epochAt,ordinal:r.ordinal,populationReference:r.populationReference,cid:r.registeredCid,generation:r.registeredGeneration};
 const householdDetail=await readGeneratedNpcHousehold(db,q,authority);if(!householdDetail)return null;
 return {...result,resident:{...r,householdDetail}};
}
