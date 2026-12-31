// One atomic bounded group sink for the existing compact review and simulation
// admission tables. No new schema, identities, life/work events or routes.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {formalCompactIdentityReviewAuthority,compactIdentityReviewScopeHash,compactIdentityReviewCampaignHash,buildCompactIdentityReviewCommitment} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
export const compactSimulationGroupAuthority=Symbol('independently approved compact simulation group');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'],reviewFields=['campaignId',...pins,'originDistrict','firstOrdinal','lastOrdinal','approvalReceipt'],simFields=['approvalId','campaignId','campaignHash','originDistrict','firstOrdinal','lastOrdinal','approvalReceipt',...pins];
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.length>=1&&x.length<=128&&x.trim()===x,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),districts=new Map(populationIndexInfo().districts.map(x=>[x.district,x]));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=(code,retryable=false)=>({ok:false,code,retryable,newSimulationAdmitted:0,simulationAdmitted:0,identityMembersAdded:0,actualEmploymentAdded:0,actualActiveResidentsAdded:0,lifeEventsAdded:0,rightsAuthority:false});
function valid(q){const d=districts.get(q?.originDistrict);return !!d&&K(q.approvalId)&&K(q.campaignId)&&K(q.epochId)&&N(q.epochAt)&&pins.slice(2).every(k=>H(q[k]))&&N(q.worldVersion)&&q.worldVersion>0&&N(q.worldMs)&&q.worldMs>=q.epochAt&&N(q.firstOrdinal)&&N(q.count)&&q.count>0&&q.count<=512&&q.firstOrdinal>=d.ordinalFirst&&q.firstOrdinal+q.count-1<=d.ordinalLast}
// One lane snapshot joins the same exact current scope predicates as the
// existing review trigger, with the two separately approved campaigns.
const sql=`WITH e AS(SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,e.request_id epochId,e.world_ms epochAt,m.manifest_id manifestId,json_extract(m.manifest_json,'$.sourceIdentityRoot') sourceIdentityRoot,m.allocation_hash allocationHash,p.plan_hash baseRangePlanHash,t.tranche_id appendTrancheId,s.origin_district originDistrict,s.ordinal_first districtFirst,s.ordinal_last districtLast,
 c.campaign_id campaignId,c.campaign_hash campaignHash,c.first_ordinal reviewFirst,c.last_ordinal reviewLast,c.approval_receipt reviewApprovalReceipt,
 a.approval_id approvalId,a.approval_hash approvalHash,a.first_ordinal simFirst,a.last_ordinal simLast,a.approval_receipt simApprovalReceipt,
 r.receipt_id receiptId,r.campaign_hash priorCampaignHash,r.campaign_id priorCampaignId,r.identity_scope_hash priorScopeHash,r.origin_district priorDistrict,r.first_ordinal priorFirst,r.last_ordinal priorLast,r.reviewed_count priorCount,r.source_identity_root priorSourceRoot,r.allocation_hash priorAllocationHash,r.base_range_plan_hash priorRangeHash,r.observed_world_version priorWorldVersion,r.observed_world_ms priorWorldMs,r.merkle_root priorMerkleRoot,r.source_batch_receipt priorSourceReceipt,hex(r.reviewed_bitmap) priorBitmap,
 z.receipt_id admittedReceiptId,z.approval_id admittedApprovalId,z.approval_hash admittedApprovalHash,z.admitted_world_version admittedWorldVersion,z.admitted_world_ms admittedWorldMs
 FROM society_world w CROSS JOIN e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.old_allocation_hash=m.allocation_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=e.request_id AND v.epoch_at=e.world_ms
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=?5
 JOIN world63_pop_compact_review_campaign_v1 c ON c.campaign_id=?6 AND c.origin_district=s.origin_district AND c.epoch_id=e.request_id AND c.epoch_at=e.world_ms AND c.manifest_id=m.manifest_id AND c.source_identity_root=json_extract(m.manifest_json,'$.sourceIdentityRoot') AND c.allocation_hash=m.allocation_hash AND c.base_range_plan_hash=p.plan_hash AND c.append_tranche_id=t.tranche_id
 JOIN world63_pop_simulation_admission_approval_v1 a ON a.approval_id=?7 AND a.campaign_id=c.campaign_id AND a.campaign_hash=c.campaign_hash AND a.origin_district=c.origin_district AND a.epoch_id=c.epoch_id AND a.epoch_at=c.epoch_at AND a.manifest_id=c.manifest_id AND a.source_identity_root=c.source_identity_root AND a.allocation_hash=c.allocation_hash AND a.base_range_plan_hash=c.base_range_plan_hash AND a.append_tranche_id=c.append_tranche_id
 LEFT JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=?8 AND r.epoch_id=e.request_id AND r.epoch_at=e.world_ms AND r.manifest_id=m.manifest_id AND r.append_tranche_id=t.tranche_id
 LEFT JOIN world63_pop_simulation_admission_v1 z ON z.receipt_id=r.receipt_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2 AND m.manifest_id=?3 AND t.tranche_id=?4 AND w.version>=p.world_version AND w.version>=v.world_version
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND ?9>=s.ordinal_first AND ?10<=s.ordinal_last AND ?9>=c.first_ordinal AND ?10<=c.last_ordinal AND ?9>=a.first_ordinal AND ?10<=a.last_ordinal
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations x WHERE x.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations x WHERE x.approval_id=v.approval_id OR x.tranche_id=t.tranche_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 x WHERE x.campaign_id=c.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 x WHERE x.approval_id=a.approval_id)`;
const review=(r)=>({campaignId:r.campaignId,...Object.fromEntries(pins.map(k=>[k,r[k]])),originDistrict:r.originDistrict,firstOrdinal:r.reviewFirst,lastOrdinal:r.reviewLast,approvalReceipt:r.reviewApprovalReceipt,campaignHash:r.campaignHash});
const simulation=(r)=>({approvalId:r.approvalId,campaignId:r.campaignId,campaignHash:r.campaignHash,...Object.fromEntries(pins.map(k=>[k,r[k]])),originDistrict:r.originDistrict,firstOrdinal:r.simFirst,lastOrdinal:r.simLast,approvalReceipt:r.simApprovalReceipt,approvalHash:r.approvalHash});
const bitmapHex=n=>'FF'.repeat(Math.floor(n/8))+(n%8?((1<<(n%8))-1).toString(16).padStart(2,'0').toUpperCase():'');
const reviewInsert='INSERT INTO world63_pop_compact_identity_review_v1(receipt_id,campaign_id,campaign_hash,identity_scope_hash,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,origin_district,first_ordinal,last_ordinal,reviewed_count,reviewed_bitmap,observed_world_version,observed_world_ms,source_batch_receipt,merkle_root) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
const admissionInsert='INSERT INTO world63_pop_simulation_admission_v1(receipt_id,approval_id,approval_hash,admitted_world_version,admitted_world_ms) VALUES(?,?,?,?,?)';
export function createCompactSimulationAdmissionGroup({c38:C,readApprovedReviewScope,readApprovedSimulationScope}={}){
 const busy=new Set();let groups=0;
 async function snapshot(env,qs,ids){
  const results=await env.XILE_DB.batch(qs.map((q,i)=>env.XILE_DB.prepare(sql).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,q.originDistrict,q.campaignId,q.approvalId,ids[i],q.firstOrdinal,q.firstOrdinal+q.count-1)));
  if(!Array.isArray(results)||results.length!==qs.length)return null;
  const rs=results.map(x=>x?.results?.[0]);if(rs.some((r,i)=>!r||results[i].results.length!==1||!same(r,qs[i],pins)||r.worldVersion<qs[i].worldVersion||!N(r.processedMs)||r.processedMs<qs[i].epochAt||r.worldVersion!==rs[0].worldVersion||r.processedMs!==rs[0].processedMs||r.districtFirst!==districts.get(qs[i].originDistrict).ordinalFirst||r.districtLast!==districts.get(qs[i].originDistrict).ordinalLast))return null;
  return rs
 }
 async function approved(env,qs,rs){
  const all=await Promise.all(qs.map(async(q,i)=>{const c=review(rs[i]),a=simulation(rs[i]),[rc,sa]=await Promise.all([readApprovedReviewScope(env,q),readApprovedSimulationScope(env,q)]);
   return rc?.verified===true&&sa?.verified===true&&same(rc,c,[...reviewFields,'campaignHash'])&&same(sa,a,[...simFields,'approvalHash'])&&await compactIdentityReviewCampaignHash(c)===c.campaignHash&&await compactSimulationAdmissionApprovalHash(a)===a.approvalHash}));
  return all.every(Boolean)
 }
 const sameApproval=(a,b)=>a.every((r,i)=>r.campaignHash===b[i].campaignHash&&r.approvalHash===b[i].approvalHash);
 function exactAll(rs,qs,ids,scopeHash,proofs=null){return rs.every((r,i)=>{const q=qs[i],p=proofs?.[i];return r.receiptId===ids[i]&&r.admittedReceiptId===ids[i]&&r.admittedApprovalId===q.approvalId&&r.admittedApprovalHash===r.approvalHash&&r.priorCampaignId===q.campaignId&&r.priorCampaignHash===r.campaignHash&&r.priorScopeHash===scopeHash&&r.priorDistrict===q.originDistrict&&r.priorFirst===q.firstOrdinal&&r.priorLast===q.firstOrdinal+q.count-1&&r.priorCount===q.count&&r.priorSourceRoot===q.sourceIdentityRoot&&r.priorAllocationHash===q.allocationHash&&r.priorRangeHash===q.baseRangePlanHash&&r.priorBitmap===bitmapHex(q.count)&&H(r.priorMerkleRoot)&&H(r.priorSourceReceipt)&&N(r.priorWorldVersion)&&N(r.priorWorldMs)&&r.admittedWorldVersion>=r.priorWorldVersion&&r.worldVersion>=r.admittedWorldVersion&&r.admittedWorldMs<=r.processedMs&&(!p||r.priorMerkleRoot===p.merkleRoot&&r.priorSourceReceipt===p.sourceBatchReceipt&&r.priorWorldVersion===p.reviewedWorldVersion&&r.priorWorldMs===p.reviewedWorldMs)})}
 async function currentArchive(env,q){const b=await C.readFormalC38Bridge(env),v=await b?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);return v&&same(v,q,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])&&v.rangePlanHash===q.baseRangePlanHash&&v.aliasOnly===true&&v.authorizesEmployment===false&&v.authorizesAssets===false}
 const result=(qs,ids,replayed)=>({ok:true,contract:'formal-compact-simulation-admission-group-v1',count:qs.reduce((a,q)=>a+q.count,0),lanes:qs.map((q,i)=>({originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,receiptId:ids[i]})),simulationAdmitted:qs.reduce((a,q)=>a+q.count,0),newSimulationAdmitted:replayed?0:qs.reduce((a,q)=>a+q.count,0),replayed,allDurable:true,atomicGroupWrittenByThisCall:!replayed,identityMembersAdded:0,actualEmploymentAdded:0,actualActiveResidentsAdded:0,lifeEventsAdded:0,rightsAuthority:false});
 async function admitGroup(env,qs,authority){
  if(authority!==compactSimulationGroupAuthority||typeof readApprovedReviewScope!=='function'||typeof readApprovedSimulationScope!=='function'||!C?.readFormalPopIdentityBatches||!env?.XILE_DB?.batch||!Array.isArray(qs)||qs.length<2||qs.length>3||qs.some(q=>!valid(q)||!same(q,qs[0],pins))||new Set(qs.map(q=>q.originDistrict)).size!==qs.length)return fail('group-scope-required');
  if(groups>=2||qs.some(q=>busy.has(q.originDistrict)))return fail('group-busy',true);groups++;qs.forEach(q=>busy.add(q.originDistrict));
  let ids,scopeHash,pre,proofs,attempted=false;
  try{scopeHash=await compactIdentityReviewScopeHash(qs[0]);ids=await Promise.all(qs.map(q=>hash(['formal-compact-review-slice-v1',scopeHash,q.originDistrict,q.firstOrdinal,q.count])));pre=await snapshot(env,qs,ids);if(!pre||!await approved(env,qs,pre))return fail('group-approval-required');
   // All-or-nothing replay. Mixed prior groups or review-only checkpoint are
   // deliberately rejected; existing individual #934 promotion remains available.
   if(pre.some(r=>r.receiptId!==null||r.admittedReceiptId!==null)){
    if(!exactAll(pre,qs,ids,scopeHash)||!await currentArchive(env,qs[0]))return fail('group-preexisting-partial');
    const after=await snapshot(env,qs,ids);return after&&sameApproval(pre,after)&&exactAll(after,qs,ids,scopeHash)?result(qs,ids,true):fail('group-replay-unverified');
   }
   const planned=qs.map((q,i)=>({...q,worldVersion:pre[i].worldVersion,worldMs:Math.max(q.worldMs,pre[i].processedMs)}));
   const values=await C.readFormalPopIdentityBatches(env,planned,C.formalPopIdentityBatchAuthority);
   if(!Array.isArray(values)||values.length!==qs.length||values.some(v=>v?.ok!==true))return fail('group-evidence-unverified',true);
   proofs=await Promise.all(values.map((v,i)=>buildCompactIdentityReviewCommitment(C,v,planned[i],formalCompactIdentityReviewAuthority)));
   if(proofs.some((p,i)=>!p||p.receiptId!==ids[i]||p.scopeHash!==scopeHash||p.reviewedCount!==qs[i].count))return fail('group-proof-unverified');
   const final=await snapshot(env,qs,ids);if(!final||!sameApproval(pre,final)||!await approved(env,qs,final)||final.some((r,i)=>r.worldVersion<proofs[i].reviewedWorldVersion))return fail('group-scope-changed',true);
   if(final.some(r=>r.receiptId!==null||r.admittedReceiptId!==null))return exactAll(final,qs,ids,scopeHash,proofs)?result(qs,ids,true):fail('group-concurrent-conflict',true);
   const writes=[];
   for(let i=0;i<qs.length;i++){const q=qs[i],p=proofs[i],r=final[i];writes.push(env.XILE_DB.prepare(reviewInsert).bind(ids[i],q.campaignId,r.campaignHash,scopeHash,q.epochId,q.epochAt,q.manifestId,q.sourceIdentityRoot,q.allocationHash,q.baseRangePlanHash,q.appendTrancheId,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1,q.count,p.reviewedBitmap,p.reviewedWorldVersion,p.reviewedWorldMs,p.sourceBatchReceipt,p.merkleRoot));}
   for(let i=0;i<qs.length;i++)writes.push(env.XILE_DB.prepare(admissionInsert).bind(ids[i],qs[i].approvalId,final[i].approvalHash,final[i].worldVersion,final[i].processedMs));
   attempted=true;try{const out=await env.XILE_DB.batch(writes);if(!Array.isArray(out)||out.length!==writes.length||out.some(v=>v?.success!==true))throw Error('group-write-rejected')}catch{const recovered=await snapshot(env,qs,ids);return recovered&&sameApproval(pre,recovered)&&exactAll(recovered,qs,ids,scopeHash,proofs)?result(qs,ids,true):fail('group-atomic-conflict',true)}
   const after=await snapshot(env,qs,ids);return after&&sameApproval(pre,after)&&exactAll(after,qs,ids,scopeHash,proofs)?result(qs,ids,false):fail('group-commit-unknown');
  }catch{if(attempted&&ids&&pre&&proofs){try{const rows=await snapshot(env,qs,ids);if(rows&&sameApproval(pre,rows)&&exactAll(rows,qs,ids,scopeHash,proofs))return result(qs,ids,true)}catch{}return fail('group-commit-unknown')}return fail('group-source-unavailable',true)}
  finally{groups--;qs.forEach(q=>busy.delete(q.originDistrict))}
 }
 return Object.freeze({admitGroup})
}
