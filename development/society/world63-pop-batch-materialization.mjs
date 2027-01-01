// Bounded actual identity-only materialization, server-owned and default off.
// This is NOT an employment, residence, life or household fact issuer.
// Campaigns require separately approved, persisted scope + live owner proof.
// Existing C38 alias/range/durable admission triggers are never modified.
import {resolveGeneratedPopulation,populationIndexInfo} from './world63-pop-generated-index.mjs';
import {formalPopAdmissionProofDescriptor,generatedFormalCidProposal,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const formalPopBatchMaterializationAuthority=Symbol('approved formal identity batch materialization');
const MAX=64,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=n=>Number.isSafeInteger(n)&&n>=0,K=x=>typeof x==='string'&&x.length>=1&&x.length<=128&&x.trim()===x;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}'):JSON.stringify(x);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canon(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),fail=(code,retryable=false)=>({ok:false,code,retryable,writes:0,newIdentityMembers:0,householdEventsAdded:0,occupationEventsAdded:0,lifeEventsAdded:0});
const districts=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const immutable=['campaignId','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','originDistrict','firstOrdinal','lastOrdinal','maxBatchCount','approvalReceipt'];
const same=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const campaignSQL=`SELECT c.campaign_id campaignId,c.epoch_id epochId,c.epoch_at epochAt,c.manifest_id manifestId,c.source_identity_root sourceIdentityRoot,c.allocation_hash allocationHash,c.base_range_plan_hash baseRangePlanHash,c.append_tranche_id appendTrancheId,c.origin_district originDistrict,c.first_ordinal firstOrdinal,c.last_ordinal lastOrdinal,c.max_batch_count maxBatchCount,c.approval_receipt approvalReceipt,c.scope_hash scopeHash,w.version worldVersion
 FROM world63_pop_materialization_campaign_v1 c CROSS JOIN (${epochSQL}) e JOIN society_world w ON w.singleton=1
 JOIN society_pop_generated_policy p ON p.epoch_id=c.epoch_id AND p.epoch_at=c.epoch_at AND p.plan_hash=c.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=c.manifest_id AND m.epoch_id=c.epoch_id AND m.epoch_at=c.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=c.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=c.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=c.append_tranche_id AND t.epoch_id=c.epoch_id AND t.epoch_at=c.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_allocation_hash=m.allocation_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=c.epoch_id AND v.epoch_at=c.epoch_at
 JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=t.tranche_id AND a.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=c.origin_district
 WHERE c.campaign_id=? AND c.origin_district=? AND c.epoch_id=e.request_id AND c.epoch_at=e.world_ms AND json_extract(w.body,'$.format')=2 AND w.version>=p.world_version AND w.version>=v.world_version
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND c.first_ordinal>=s.ordinal_first AND c.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_pop_materialization_campaign_revocation_v1 z WHERE z.campaign_id=c.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)`;
const checkpointSQL='SELECT * FROM world63_pop_materialization_checkpoint_v1 WHERE slice_id=?';
const aliasSQL=`INSERT INTO world63_c38_alias_index(manifest_id,source_pn,source_ordinal,formal_cid,formal_ordinal,generation,origin_district)
 SELECT json_extract(i.value,'$.manifestId'),json_extract(i.value,'$.sourcePn'),json_extract(i.value,'$.sourceOrdinal'),json_extract(i.value,'$.cid'),json_extract(i.value,'$.ordinal'),1,json_extract(i.value,'$.originDistrict') FROM json_each(?1) i
 WHERE NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE a.manifest_id=json_extract(i.value,'$.manifestId') AND a.source_pn=json_extract(i.value,'$.sourcePn') AND a.source_ordinal=json_extract(i.value,'$.sourceOrdinal') AND a.formal_cid=json_extract(i.value,'$.cid') AND a.formal_ordinal=json_extract(i.value,'$.ordinal') AND a.generation=1 AND a.origin_district=json_extract(i.value,'$.originDistrict'))`;
const proofSQL=`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?1,?2,json_extract(i.value,'$.proofId'),'admit',json_extract(i.value,'$.ordinal'),json_extract(i.value,'$.cid'),1,0,?3,json_extract(i.value,'$.registrationHash'),'formal-generated-admission' FROM json_each(?4) i`;
const memberSQL=`INSERT INTO society_pop_members(epoch_id,epoch_at,ordinal,population_ref,source_kind,source_key,source_revision,cid,generation,registration_request,admission_proof,registration_hash,world_version,revision,current_json,state_hash,last_world_ms,last_request)
 SELECT ?1,?2,json_extract(i.value,'$.ordinal'),json_extract(i.value,'$.ref'),'generated-npc',json_extract(i.value,'$.ref'),0,json_extract(i.value,'$.cid'),1,json_extract(i.value,'$.requestId'),json_extract(i.value,'$.proofId'),json_extract(i.value,'$.registrationHash'),?3,1,json_extract(i.value,'$.currentJson'),json_extract(i.value,'$.stateHash'),?2,NULL FROM json_each(?4) i`;
export async function formalMaterializationCampaignScopeHash(s){if(!s||!immutable.every(k=>Object.hasOwn(s,k)))return null;return sha(['formal-pop-materialization-campaign-v1',...immutable.map(k=>s[k])])}
function validQuery(q){const d=districts.get(q?.originDistrict);return !!d&&K(q.campaignId)&&K(q.epochId)&&N(q.epochAt)&&N(q.worldVersion)&&q.worldVersion>0&&N(q.worldMs)&&q.worldMs>=q.epochAt&&N(q.firstOrdinal)&&N(q.count)&&q.count>=1&&q.count<=MAX&&q.firstOrdinal>=d.ordinalFirst&&q.firstOrdinal+q.count-1<=d.ordinalLast}
const scopeFields=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
function checkpointView(r,c,sliceId,q,replayed){if(!r||r.slice_id!==sliceId||r.campaign_id!==c.campaignId||r.scope_hash!==c.scopeHash||r.origin_district!==q.originDistrict||r.first_ordinal!==q.firstOrdinal||r.member_count!==q.count||!N(r.created_count)||r.created_count+r.existing_count!==r.member_count||!H(r.identity_digest))return null;return {ok:true,contract:'formal-pop-materialization-checkpoint-v1',sliceId,originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,committedIdentityMembers:r.member_count,newIdentityMembers:replayed?0:r.created_count,originalCreated:r.created_count,existingBefore:r.existing_count,replayed,worldVersion:r.world_version,identityDigest:r.identity_digest,lifeEventsAdded:0,householdEventsAdded:0,occupationEventsAdded:0,attendanceEventsAdded:0,addedPopulation:0,writes:replayed?0:null,transactionCommitted:true,knownMinimumDirectRows:replayed?0:r.created_count*2+1,actualEmploymentAdded:0}}
const liveSummary=async(C,env,c)=>{const b=await C.readFormalC38Bridge(env);if(!b?.bridge?.readVerifiedManifestSummary||!b.batchAllocation||!b.batchSource?.readSourceBatch)return null;const summary=await b.bridge.readVerifiedManifestSummary(C.identityBridgeAuthority);return summary&&same(summary,c,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])&&summary.rangePlanHash===c.baseRangePlanHash&&summary.aliasOnly===true&&summary.authorizesAssets===false&&summary.authorizesEmployment===false?b:null};
export function createFormalPopBatchMaterialization({c38:C,readApprovedScope}={}){
 const inFlight=new Set();
 return async function materialize(env,q,authority){
  if(authority!==formalPopBatchMaterializationAuthority||typeof readApprovedScope!=='function'||!C?.readFormalPopIdentityBatch||!C?.verifyFormalPopIdentityBatchReceipt)return fail('internal-owner-required');
  if(!validQuery(q)||!env?.XILE_DB?.batch)return fail('invalid-bounded-slice');
  const db=env.XILE_DB,lock=q.campaignId+':'+q.originDistrict;if(inFlight.has(lock))return fail('district-busy',true);inFlight.add(lock);
  let attempted=false,sliceId,c;
  try{
   c=await get(db,campaignSQL,q.campaignId,q.originDistrict);const approved=await readApprovedScope(env,q);
   if(!c||approved?.verified!==true||!same(c,approved,immutable)||!H(c.scopeHash)||await formalMaterializationCampaignScopeHash(c)!==c.scopeHash||approved.scopeHash!==c.scopeHash||c.epochId!==q.epochId||c.epochAt!==q.epochAt||q.firstOrdinal<c.firstOrdinal||q.firstOrdinal+q.count-1>c.lastOrdinal||q.count>c.maxBatchCount||c.worldVersion<q.worldVersion)return fail('campaign-not-approved');
   sliceId=await sha(['formal-pop-materialization-slice-v1',c.scopeHash,q.firstOrdinal,q.count]);
   let previous=await get(db,checkpointSQL,sliceId);
   if(previous){if(!await liveSummary(C,env,c))return fail('source-scope-revoked');return checkpointView(previous,c,sliceId,q,true)??fail('receipt-conflict')}
   const batch=await C.readFormalPopIdentityBatch(env,q,C.formalPopIdentityBatchAuthority);
   if(!batch?.ok||batch.count!==q.count||batch.originDistrict!==q.originDistrict||batch.firstOrdinal!==q.firstOrdinal||!same(batch.scope,c,scopeFields)||batch.writes!==0||batch.actualEmploymentAdded!==0||!Array.isArray(batch.rows)||batch.rows.length!==q.count||!(await C.verifyFormalPopIdentityBatchReceipt(batch,q,C.formalPopIdentityBatchAuthority))?.ok)return fail('source-batch-unverified',batch?.retryable===true);
   const bound=await liveSummary(C,env,c);if(!bound)return fail('source-scope-revoked');
   const mapping=bound.batchAllocation(),map=batch.rows.map((r,i)=>{const m=mapping.fromFormal(q.firstOrdinal+i);return m&&m.formalOrdinal===r.ordinal&&m.originDistrict===q.originDistrict&&mapping.fromSource(m.sourceOrdinal)?.formalOrdinal===r.ordinal?m:null});
   if(map.some(x=>!x))return fail('source-rank-unverified');
   // Only the internal owner sees the historical source PN; returned receipt is aggregate.
   const source=await bound.batchSource.readSourceBatch(map.map(m=>m.sourceOrdinal),bound.manifest.sourceCutoffWorldMs);
   if(!Array.isArray(source)||source.length!==q.count)return fail('source-batch-unavailable',true);
   const aliases=[],fresh=[],rows=[];
   for(let i=0;i<q.count;i++){const r=batch.rows[i],m=map[i],x=source[i],ord=q.firstOrdinal+i,base=resolveGeneratedPopulation(ord,q),cid=await generatedFormalCidProposal({...q,ordinal:ord});
    if(r.ordinal!==ord||typeof r.materialized!=='boolean'||r.generation!==1||r.registeredCid!==cid||!base||base.baselineDistrict!==q.originDistrict||r.admissionSource!==(m.admitted?'first-batch-range-v1':'append-only-tranche-v1')||x?.ordinal!==m.sourceOrdinal||x.worldMs!==bound.manifest.sourceCutoffWorldMs||x.uid!==x.profile?.cid||!N(x.profile?.sourceIndex)||x.uid!=='PN'+String(x.profile.sourceIndex+1).padStart(9,'0'))return fail('identity-source-mismatch');
    aliases.push({manifestId:c.manifestId,sourcePn:x.uid,sourceOrdinal:m.sourceOrdinal,cid,ordinal:ord,originDistrict:q.originDistrict});rows.push([ord,cid,m.sourceOrdinal,x.uid]);
    if(!r.materialized)fresh.push({ordinal:ord,cid,base});
   }
   if(new Set(aliases.map(x=>x.sourcePn)).size!==q.count||new Set(aliases.map(x=>x.cid)).size!==q.count)return fail('identity-duplicate');
   const identityDigest=await sha(['formal-pop-materialized-identities-v1',rows]);
   // Expensive source work is complete. Recheck actual current campaign at last
   // possible point; existing member INSERT triggers enforce exact version.
   if(!await liveSummary(C,env,c))return fail('source-scope-revoked');
   const current=await get(db,campaignSQL,q.campaignId,q.originDistrict),again=await readApprovedScope(env,q);
   if(!current||current.scopeHash!==c.scopeHash||!same(current,c,immutable)||again?.verified!==true||!same(current,again,immutable)||again.scopeHash!==c.scopeHash||current.worldVersion<batch.scope.worldVersion)return fail('campaign-changed',true);
   const version=current.worldVersion,prepared=await Promise.all(fresh.map(async x=>{
    const requestId='batch-admit:'+sliceId+':'+x.ordinal,proofId='batch-proof:'+await sha([sliceId,x.ordinal,version]),ref=x.base.populationReference;
    const admission={epochId:q.epochId,epochAt:q.epochAt,ordinal:x.ordinal,populationReference:ref,sourceKind:'generated-npc',sourceKey:ref,sourceRevision:0,cid:x.cid,generation:1,requestId,proofId,worldVersion:version};
    const p=await formalPopAdmissionProofDescriptor(admission,formalPopDurableAuthority);
    const current={...x.base.current,lifeState:null,reason:'formal-materialized-event-overlay'};
    if(!p||p.authorityDomain!=='formal-generated-admission'||p.expectedRevision!==0||current.occupation!=null||current.household!=null||current.homeId!=null||current.district!=null||current.attendance!=null||current.ownership!=null||current.age!=null)return null;
    return {ordinal:x.ordinal,cid:x.cid,ref,requestId,proofId,registrationHash:p.payloadHash,currentJson:canon(current),stateHash:await sha(current)};
   }));if(prepared.some(x=>!x))return fail('admission-descriptor-unverified');
   const payload=JSON.stringify(prepared),aliasPayload=JSON.stringify(aliases);
   if(payload.length>240000||aliasPayload.length>100000)return fail('bounded-payload-exceeded');
   const checkpoint=db.prepare('INSERT INTO world63_pop_materialization_checkpoint_v1(slice_id,campaign_id,scope_hash,epoch_id,epoch_at,manifest_id,origin_district,first_ordinal,member_count,created_count,existing_count,world_version,identity_digest) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(sliceId,c.campaignId,c.scopeHash,c.epochId,c.epochAt,c.manifestId,q.originDistrict,q.firstOrdinal,q.count,prepared.length,q.count-prepared.length,version,identityDigest);
   attempted=true;try{const result=await db.batch([db.prepare(aliasSQL).bind(aliasPayload),db.prepare(proofSQL).bind(q.epochId,q.epochAt,version,payload),db.prepare(memberSQL).bind(q.epochId,q.epochAt,version,payload),checkpoint]);if(!result.every(x=>x.success!==false))throw Error('batch-rejected')}catch{const committed=await get(db,checkpointSQL,sliceId);return checkpointView(committed,c,sliceId,q,true)??fail('atomic-conflict-retry',true)}
   return checkpointView(await get(db,checkpointSQL,sliceId),c,sliceId,q,false)??{...fail('receipt-commit-unknown'),writes:null,receiptCommitUnknown:true};
  }catch{if(attempted){try{const row=await get(db,checkpointSQL,sliceId),v=checkpointView(row,c,sliceId,q,true);if(v)return v}catch{}return {...fail('receipt-commit-unknown'),writes:null,receiptCommitUnknown:true}}return fail('batch-source-unavailable',true)}
  finally{inFlight.delete(lock)}
 }
}
// No route, no campaign issuer, no household/occupation/life proof writer.
// Real household/occupation facts are appended only by the corresponding
// already-authorized owner to the durable member; this module never invents them.
