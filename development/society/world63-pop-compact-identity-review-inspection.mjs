// Owner-only, default-off READ inspection of existing compact checkpoint receipts.
// Does not issue campaigns or write checkpoints/person state/rights.
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalCompactIdentityReviewAuthority,compactIdentityReviewScopeHash,verifyCompactIdentityReviewWitness} from './world63-pop-compact-identity-review.mjs';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=n=>Number.isSafeInteger(n)&&n>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const fields=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'],same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society',keys=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
export const formalCompactCheckpointInspectionFeed='occupation-population-compact-checkpoint';
const districts=new Map(populationIndexInfo().districts.map(x=>[x.district,x]));
const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};
const deny=(code,status)=>Response.json({ok:false,code,writes:0,identityMembersAdded:0,actualEmploymentAdded:0},{status,headers});
export function parseFormalCompactCheckpointInspection(raw,now=Date.now()){
 try{const c=typeof raw==='string'&&raw.length<=8192?JSON.parse(raw):null;if(!keys(c,['mode','issuedRealMs','expiresRealMs',...fields,'shards'])||c.mode!=='owner-inspection-compact-checkpoint-v1'||!N(c.issuedRealMs)||!N(c.expiresRealMs)||c.issuedRealMs>now||c.expiresRealMs<=now||c.expiresRealMs-c.issuedRealMs>1800000||!K(c.epochId)||!N(c.epochAt)||!fields.slice(2).every(k=>H(c[k]))||!Array.isArray(c.shards)||c.shards.length<1||c.shards.length>3)return null;
 const previous=[];for(const s of c.shards){const d=districts.get(s?.originDistrict);if(!keys(s,['originDistrict','firstOrdinal','lastOrdinal'])||!d||!N(s.firstOrdinal)||!N(s.lastOrdinal)||s.firstOrdinal<d.ordinalFirst||s.lastOrdinal>d.ordinalLast||s.firstOrdinal>s.lastOrdinal||s.lastOrdinal-s.firstOrdinal+1>512||previous.some(p=>p.originDistrict===s.originDistrict&&p.firstOrdinal<=s.lastOrdinal&&p.lastOrdinal>=s.firstOrdinal))return null;previous.push(s)}return c
 }catch{return null}
}
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const aggregateSQL=`WITH live AS(SELECT w.version worldVersion,e.request_id epochId,e.world_ms epochAt,m.manifest_id manifestId,json_extract(m.manifest_json,'$.sourceIdentityRoot') sourceIdentityRoot,m.allocation_hash allocationHash,p.plan_hash baseRangePlanHash,t.tranche_id appendTrancheId,s.origin_district originDistrict
 FROM society_world w CROSS JOIN (${epochSQL}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.old_allocation_hash=m.allocation_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=t.tranche_id AND a.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2 AND m.manifest_id=?3 AND t.tranche_id=?4 AND s.origin_district=?5 AND ?6>=s.ordinal_first AND ?7<=s.ordinal_last
 AND w.version>=p.world_version AND w.version>=v.world_version AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)),
 receipts AS(SELECT r.* FROM world63_pop_compact_identity_review_v1 r JOIN live l ON r.epoch_id=l.epochId AND r.epoch_at=l.epochAt AND r.manifest_id=l.manifestId AND r.append_tranche_id=l.appendTrancheId AND r.source_identity_root=l.sourceIdentityRoot AND r.allocation_hash=l.allocationHash AND r.base_range_plan_hash=l.baseRangePlanHash AND r.origin_district=l.originDistrict
 WHERE r.first_ordinal<=?7 AND r.last_ordinal>=?6 AND r.identity_scope_hash=?8 AND r.observed_world_version<=l.worldVersion)
 SELECT l.*, (SELECT count(*) FROM receipts) receiptCount,(SELECT coalesce(sum(min(last_ordinal,?7)-max(first_ordinal,?6)+1),0) FROM receipts) reviewedCount,
 (SELECT max(observed_world_version) FROM receipts) lastReviewedWorldVersion,(SELECT max(observed_world_ms) FROM receipts) lastReviewedWorldMs,
 (SELECT count(*) FROM receipts r WHERE hex(r.reviewed_bitmap)<>replace(hex(zeroblob(r.reviewed_count/8)),'00','FF')||CASE r.reviewed_count%8 WHEN 0 THEN '' WHEN 1 THEN '01' WHEN 2 THEN '03' WHEN 3 THEN '07' WHEN 4 THEN '0F' WHEN 5 THEN '1F' WHEN 6 THEN '3F' WHEN 7 THEN '7F' END OR r.reviewed_count<>r.last_ordinal-r.first_ordinal+1) invalidReceiptCount,
 (SELECT count(*) FROM society_pop_members m JOIN world63_c38_alias_index a ON a.manifest_id=l.manifestId AND a.formal_ordinal=m.ordinal AND a.formal_cid=m.cid AND a.generation=m.generation AND a.origin_district=l.originDistrict
 WHERE m.epoch_id=l.epochId AND m.epoch_at=l.epochAt AND m.ordinal BETWEEN ?6 AND ?7 AND m.source_kind='generated-npc' AND m.source_revision=0 AND m.generation=1 AND m.population_ref=('world63-pop-index-v1:'||m.epoch_id||':'||printf('%d',m.epoch_at)||':'||printf('%08d',m.ordinal)) AND m.source_key=m.population_ref) structuralMaterializedRows
 FROM live l`;
const currentSummary=async(C,env,c)=>{const b=await C.readFormalC38Bridge(env),v=await b?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);return !!v&&same(v,c,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])&&v.rangePlanHash===c.baseRangePlanHash&&v.aliasOnly===true&&v.authorizesAssets===false&&v.authorizesEmployment===false};
function stateView(member,ordinal,cid,c){
 if(!member||member.ordinal!==ordinal||member.epochId!==c.epochId||member.epochAt!==c.epochAt||member.registeredGeneration!==1||!/^npc-cid-[a-f0-9]{64}$/.test(member.registeredCid)||cid&&member.registeredCid!==cid||member.formalRangeAdmitted!==true||!(member.admissionSource==='first-batch-range-v1'&&member.rangePlanHash===c.baseRangePlanHash||member.admissionSource==='append-only-tranche-v1'&&member.baseRangePlanHash===c.baseRangePlanHash&&member.trancheId===c.appendTrancheId&&member.materializationOpen===true))return {status:'current-gameplay-unverified',materialized:null,current:null};
 if(!member.materialized)return {status:'verified-no-current-sparse-member',materialized:false,current:null};
 if(member.sourceKind!=='generated-npc'||!N(member.overlayRevision)||member.overlayRevision<1||!member.current)return {status:'current-gameplay-unverified',materialized:null,current:null};
 const x=member.current,l=['active','injured','recovering','incapacitated'].includes(x.lifeState)?x.lifeState:null,occupation=!!x.occupation&&N(x.occupation.sector)&&x.occupation.sector<12&&K(x.occupation.assignmentId)&&K(x.occupation.employerId)&&K(x.occupation.roleKey);
 return {status:'verified-sparse-member',materialized:true,current:{revision:member.overlayRevision,lifeState:l,householdStateRecorded:K(x.household),residenceStateRecorded:K(x.homeId)&&K(x.district),occupationStateRecorded:occupation,occupationSector:occupation?x.occupation.sector:null,attendanceEventRecorded:!!x.attendance&&K(x.attendance.proofReceipt),actualPresence:null,actualHousingRights:null,actualWorksitePresence:null}};
}
export function createFormalCompactCheckpointInspection({authorize,c38:C,ledger,readAdmittedMember,now=()=>Date.now()}={}){
 let busy=false;
 return async function query(request,env){
  const c=parseFormalCompactCheckpointInspection(env?.WORLD63_POP_COMPACT_CHECKPOINT_INSPECTION,now());if(!c)return deny('not-open',404);
  const u=new URL(request.url);if(u.origin!==host||u.pathname!==path||u.searchParams.get('feed')!==formalCompactCheckpointInspectionFeed||[...u.searchParams.keys()].length!==1||u.searchParams.getAll('feed').length!==1||request.method!=='POST'||request.headers.get('Origin')!==host||request.headers.get('X-Xile-Map-Mode')!=='national-63'||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled')return deny('invalid-owner-request',400);
  if(typeof authorize!=='function'||!K(env.XILE_OWNER_UID)||typeof C?.readFormalC38Bridge!=='function'||typeof ledger?.lookup!=='function')return deny('owner-authority-unavailable',503);
  let auth;try{auth=await authorize(request,env)}catch{return deny('owner-authority-unavailable',503)}if(auth!==env.XILE_OWNER_UID)return deny('not-authorized',403);
  let body;try{const reader=request.body?.getReader();if(!reader)return deny('invalid-request',400);let n=0,parts=[];for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>192){await reader.cancel();return deny('invalid-request',400)}parts.push(r.value)}const all=new Uint8Array(n);for(let off=0,i=0;i<parts.length;off+=parts[i].length,i++)all.set(parts[i],off);body=JSON.parse(new TextDecoder().decode(all))}catch{return deny('invalid-request',400)}
  if(!N(body?.shard)||body.shard>=c.shards.length||body.op==='summary'&&!keys(body,['op','shard'])||body.op==='lookup'&&!keys(body,['op','shard','ordinal'])||!['summary','lookup'].includes(body.op))return deny('invalid-scope-query',400);
  const s=c.shards[body.shard];if(body.op==='lookup'&&(!N(body.ordinal)||body.ordinal<s.firstOrdinal||body.ordinal>s.lastOrdinal))return deny('ordinal-not-approved',403);
  if(busy)return deny('inspection-busy',409);busy=true;const raw=env.WORLD63_POP_COMPACT_CHECKPOINT_INSPECTION;
  try{
   if(!await currentSummary(C,env,c))return deny('source-unverified',409);
   const scopeHash=await compactIdentityReviewScopeHash(c),r=await env.XILE_DB.prepare(aggregateSQL).bind(c.epochId,c.epochAt,c.manifestId,c.appendTrancheId,s.originDistrict,s.firstOrdinal,s.lastOrdinal,scopeHash).first(),total=s.lastOrdinal-s.firstOrdinal+1;
   if(!r||!same(r,c,fields)||!N(r.reviewedCount)||r.reviewedCount>total||!N(r.receiptCount)||r.invalidReceiptCount!==0||!N(r.structuralMaterializedRows)||r.structuralMaterializedRows>total)return deny('checkpoint-scope-unverified',409);
   if(raw!==env.WORLD63_POP_COMPACT_CHECKPOINT_INSPECTION||!parseFormalCompactCheckpointInspection(raw,now()))return deny('not-open',404);
   const aggregate={scopeOrdinalCount:total,registeredRangeAdmittedCount:total,reviewedIdentityCount:r.reviewedCount,unreviewedIdentityCount:total-r.reviewedCount,receiptCount:r.receiptCount,lastReviewedWorldVersion:r.lastReviewedWorldVersion,lastReviewedWorldMs:r.lastReviewedWorldMs,materializedRowsStructurallyCounted:r.structuralMaterializedRows,completeGameplayStateVerified:false};
   if(body.op==='summary')return Response.json({ok:true,contract:'formal-compact-checkpoint-inspection-v1',mode:'verified-identity-review-not-gameplay-activation',shard:body.shard,...aggregate,writes:0,identityMembersAdded:0,actualEmploymentAdded:0,authorizesRights:false},{headers});
   const q={...Object.fromEntries(fields.map(k=>[k,c[k]])),ordinal:body.ordinal},w=await ledger.lookup(env,q,formalCompactIdentityReviewAuthority);
   if(w&&(!w.identityReviewed||w.ordinal!==q.ordinal||!await verifyCompactIdentityReviewWitness(w)))return deny('individual-review-unverified',409);
   const member=typeof readAdmittedMember==='function'?await readAdmittedMember(env,q):null,state=stateView(member,q.ordinal,w?.cid,c);
   if(!await currentSummary(C,env,c))return deny('source-unverified',409);
   if(raw!==env.WORLD63_POP_COMPACT_CHECKPOINT_INSPECTION||!parseFormalCompactCheckpointInspection(raw,now()))return deny('not-open',404);
   return Response.json({ok:true,contract:'formal-compact-checkpoint-inspection-v1',mode:'verified-identity-review-not-gameplay-activation',shard:body.shard,ordinal:q.ordinal,identityReviewStatus:w?'durable-reviewed':'unreviewed-or-unverified',witness:w?{ordinal:w.ordinal,cid:w.cid,generation:1,scopeHash:w.scopeHash,receiptId:w.receiptId,firstOrdinal:w.firstOrdinal,count:w.count,merkleRoot:w.merkleRoot,witness:w.witness,reviewedWorldVersion:w.reviewedWorldVersion,reviewedWorldMs:w.reviewedWorldMs}:null,gameplayState:state,writes:0,identityMembersAdded:0,actualEmploymentAdded:0,authorizesRights:false},{headers})
  }catch{return deny('checkpoint-inspection-unavailable',503)}finally{busy=false}
 }
}
// Protected query only. Campaign writing/registration/migration not connected.

