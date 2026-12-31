// Internal source-only simulation state initialization. No legal/civil/economic
// writer, no owner proof issuer, no public route. The synthetic baseline is
// distinct from canonical lifecycle, residency, employment, money and location.
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {planGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {formalCompactIdentityReviewAuthority,readCompactIdentityReviewLiveScope,compactIdentityReviewScopeHash,buildCompactIdentityReviewCommitment} from './world63-pop-compact-identity-review.mjs';
export const formalPopulationStateAuthority=Symbol('independently approved synthetic population state owner');
export const initialSimulationPolicyId='formal-initial-synthetic-activity-baseline-v1';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x);
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),districts=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const bytes=x=>x instanceof Uint8Array?new Uint8Array(x):Array.isArray(x)||x instanceof ArrayBuffer?new Uint8Array(x):null,hex=x=>Array.from(x,b=>b.toString(16).padStart(2,'0')).join('');
const bit=(b,i)=>!!(b[i>>3]&(1<<(i%8))),set=(b,i)=>{b[i>>3]|=1<<(i%8)},blank=n=>new Uint8Array(Math.ceil(n/8));
const countBits=b=>{let n=0;for(const x of b){let y=x;while(y){n++;y&=y-1}}return n};
const validBitmap=(b,n)=>b&&b.length===Math.ceil(n/8)&&(n%8===0||b[b.length-1]>>>(n%8)===0);
const fullBitmap=n=>{const b=blank(n);for(let i=0;i<n;i++)set(b,i);return b};
const row=(db,s,...a)=>db.prepare(s).bind(...a).first();
const f=(code,extra={})=>({ok:false,code,initializedSimulationActors:0,newInitializedSimulationActors:0,canonicalMemberWrites:0,actualActiveResidentsAdded:0,actualEmploymentAdded:0,lifeEventsAdded:0,assetWrites:0,occupancyWrites:0,rightsAuthority:false,...extra});
const scopeValid=q=>q&&K(q.epochId)&&N(q.epochAt)&&q.epochAt>0&&pins.slice(2).every(k=>H(q[k]));
const hasQ=q=>scopeValid(q)&&H(q.receiptId);
const approvalKeys=['initializationApprovalId','receiptId','approvalReceipt','policyId','targetKind','selectionBitmapHex','selectedCount'];
export async function formalInitializationApprovalHash(a){
 if(!a||!approvalKeys.every(k=>Object.hasOwn(a,k))||!K(a.initializationApprovalId)||!H(a.receiptId)||!K(a.approvalReceipt)||a.policyId!==initialSimulationPolicyId||!['canonical-first-600k','explicit-approved-national-range'].includes(a.targetKind)||typeof a.selectionBitmapHex!=='string'||!/^(?:[a-f0-9]{2}){1,64}$/.test(a.selectionBitmapHex)||!N(a.selectedCount)||a.selectedCount<1||a.selectedCount>512)return null;
 return sha(['formal-initial-simulation-approval-v1',...approvalKeys.map(k=>a[k])]);
}
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const activeAdmissionSQL=`SELECT r.*,a.approval_id eligibility_approval_id,a.approval_hash eligibility_approval_hash,a.admitted_world_version,a.admitted_world_ms FROM world63_pop_compact_identity_review_v1 r
 JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=a.approval_id AND sa.approval_hash=a.approval_hash AND sa.origin_district=r.origin_district AND sa.campaign_id=r.campaign_id AND sa.campaign_hash=r.campaign_hash
 WHERE r.receipt_id=? AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)`;
const approvalSQL=`SELECT * FROM world63_pop_initial_simulation_approval_v1 a WHERE receipt_id=? AND initialization_approval_id=? AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=a.initialization_approval_id)`;
const partitionSQL='SELECT * FROM world63_pop_initial_simulation_partition_v1 WHERE receipt_id=?';
const overlaySQL=`SELECT cm.ordinal,cm.cid,cm.generation,cm.revision,cm.state_hash,cm.source_kind
 FROM society_pop_members cm JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=? AND cm.epoch_id=r.epoch_id AND cm.epoch_at=r.epoch_at AND cm.ordinal BETWEEN r.first_ordinal AND r.last_ordinal ORDER BY cm.ordinal`;
// All three committed owners and current formal source epoch are checked in
// the same DB snapshot as dynamic member-overlay enumeration. Never use a
// cached baseline in place of current canonical actor rows.
const activeStateSQL=`SELECT b.*,r.epoch_id,r.epoch_at,r.manifest_id,r.source_identity_root,r.allocation_hash,r.base_range_plan_hash,r.append_tranche_id,r.origin_district,r.first_ordinal,r.last_ordinal,r.reviewed_count,r.reviewed_bitmap,r.identity_scope_hash,r.merkle_root,r.observed_world_version review_world_version,r.observed_world_ms review_world_ms,
 a.approval_id eligibility_approval_id,a.approval_hash eligibility_approval_hash,a.admitted_world_version,a.admitted_world_ms,i.approval_receipt initialization_approval_receipt,i.target_kind,i.selection_bitmap,i.selected_count,i.approval_hash current_approval_hash,w.version world_version,json_extract(w.body,'$.now') processed_world_ms
 FROM world63_pop_initial_simulation_partition_v1 b JOIN world63_pop_initial_simulation_approval_v1 i ON i.receipt_id=b.receipt_id AND i.initialization_approval_id=b.initialization_approval_id AND i.approval_hash=b.initialization_approval_hash AND i.policy_id=b.policy_id
 JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=b.receipt_id JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=a.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=a.approval_id AND sa.approval_hash=a.approval_hash AND sa.origin_district=r.origin_district AND sa.campaign_id=r.campaign_id AND sa.campaign_hash=r.campaign_hash
 CROSS JOIN (${epochSQL}) e JOIN society_world w ON w.singleton=1
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=r.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=r.append_tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=r.origin_district
 WHERE b.receipt_id=? AND e.request_id=r.epoch_id AND e.world_ms=r.epoch_at AND json_extract(w.body,'$.format')=2 AND w.version>=b.initialization_world_version AND w.version>=p.world_version AND w.version>=v.world_version AND json_extract(w.body,'$.now')>=b.initialization_world_ms
 AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND r.first_ordinal>=s.ordinal_first AND r.last_ordinal<=s.ordinal_last
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)`;
const canonicalPins=r=>({epochId:r.epoch_id,epochAt:r.epoch_at,manifestId:r.manifest_id,sourceIdentityRoot:r.source_identity_root,allocationHash:r.allocation_hash,baseRangePlanHash:r.base_range_plan_hash,appendTrancheId:r.append_tranche_id});
async function admittedReceipt(r,q){
 if(!r||!same(canonicalPins(r),q,pins)||!H(r.receipt_id)||!H(r.merkle_root)||!H(r.identity_scope_hash)||await compactIdentityReviewScopeHash(q)!==r.identity_scope_hash||!K(r.eligibility_approval_id)||!H(r.eligibility_approval_hash))return false;
 const d=districts.get(r.origin_district),n=r.reviewed_count;
 return !!d&&N(n)&&n>0&&n<=512&&r.first_ordinal>=d.ordinalFirst&&r.last_ordinal<=d.ordinalLast&&r.last_ordinal-r.first_ordinal+1===n&&
  validBitmap(bytes(r.reviewed_bitmap),n)&&hex(bytes(r.reviewed_bitmap))===hex(fullBitmap(n))&&r.receipt_id===q.receiptId&&r.receipt_id===await sha(['formal-compact-review-slice-v1',r.identity_scope_hash,r.origin_district,r.first_ordinal,n]);
}
const approvalView=(a,receipt)=>a?{initializationApprovalId:a.initialization_approval_id,receiptId:a.receipt_id,approvalReceipt:a.approval_receipt??a.initialization_approval_receipt,policyId:a.policy_id,targetKind:a.target_kind,selectionBitmapHex:hex(bytes(a.selection_bitmap)??[]),selectedCount:a.selected_count,approvalHash:a.approval_hash??a.current_approval_hash}:null;
async function validApproval(a,r,verified){
 const n=r?.reviewed_count,s=approvalView(a);if(!s||!validBitmap(bytes(a.selection_bitmap),n)||countBits(bytes(a.selection_bitmap))!==s.selectedCount||s.receiptId!==r.receipt_id||await formalInitializationApprovalHash(s)!==s.approvalHash)return null;
 return verified?.verified===true&&same(s,verified,[...approvalKeys,'approvalHash'])?s:null;
}
const stateHash=async (s,a)=>sha(['formal-initial-simulation-partition-v1',s.state_id,s.receipt_id,s.initialization_approval_id,s.initialization_approval_hash,s.policy_id,s.source_digest,s.observed_world_version,s.observed_world_ms,s.initialization_world_version,s.initialization_world_ms,hex(bytes(s.initialized_bitmap)),hex(bytes(s.adult_bitmap)),hex(bytes(s.reserved_overlay_bitmap)),s.initialized_count,s.adult_count,s.reserved_count,hex(bytes(a.selection_bitmap))]);
async function validState(s,r,a){
 if(!s||!r||!a||s.receipt_id!==r.receipt_id||s.initialization_approval_id!==a.initialization_approval_id||s.initialization_approval_hash!==(a.approval_hash??a.current_approval_hash)||s.policy_id!==initialSimulationPolicyId||!H(s.source_digest)||!H(s.state_hash)||s.state_id!==await sha(['formal-initial-simulation-state-id-v1',s.receipt_id,s.initialization_approval_hash,s.policy_id]))return false;
 const n=r.reviewed_count,b=bytes(s.initialized_bitmap),u=bytes(s.adult_bitmap),o=bytes(s.reserved_overlay_bitmap),sel=bytes(a.selection_bitmap);
 if(![b,u,o,sel].every(x=>validBitmap(x,n))||countBits(b)!==s.initialized_count||countBits(u)!==s.adult_count||countBits(o)!==s.reserved_count||countBits(sel)!==a.selected_count||!b.every((x,i)=>(x&o[i])===0&&(x|o[i])===sel[i]&&(u[i]&~x)===0))return false;
 if(!N(s.observed_world_version)||!N(s.initialization_world_version)||s.observed_world_version>s.initialization_world_version||!N(s.observed_world_ms)||!N(s.initialization_world_ms)||s.observed_world_ms<s.initialization_world_ms||s.initialization_world_version<r.admitted_world_version||s.observed_world_ms<(r.review_world_ms??r.observed_world_ms))return false;
 return s.state_hash===await stateHash(s,a);
}
const bridgeOK=async(C,env,q)=>{const b=await C.readFormalC38Bridge(env),v=await b?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);return !!v&&same(v,q,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])&&v.rangePlanHash===q.baseRangePlanHash&&v.aliasOnly===true&&v.authorizesAssets===false&&v.authorizesEmployment===false};
const receiptQuery=(r,q,h)=>({...Object.fromEntries(pins.map(k=>[k,q[k]])),originDistrict:r.origin_district,firstOrdinal:r.first_ordinal,count:r.reviewed_count,worldVersion:h.worldVersion,worldMs:h.processedMs});
const checkQ=(q,r)=>({...q,receiptId:r.receipt_id,originDistrict:r.origin_district,firstOrdinal:r.first_ordinal,count:r.reviewed_count,eligibilityApprovalId:r.eligibility_approval_id});
const verifiedConfig=(supplied,q)=>supplied?.verified===true&&supplied.initializationApprovalId===q.initializationApprovalId;
const utc8Date=ms=>Math.floor((ms+8*3600000)/86400000);
// Existing calibrated C38 household projection national modeled group counts;
// deterministic household-group sampling, not person revenue or legal household.
// These are model input weights only. No income amount or account is created.
export const simulationIncomeGroupLabels=Object.freeze(['低收入','中低收入','中等收入','中高收入','高收入','极高收入']);
const householdModelWeights=Object.freeze([2391599,2279796,4617650,1916108,1871217,151464]),householdModelTotal=13227834;
export function modelIncomeGroupForHousehold(reference){
 if(typeof reference!=='string'||!reference)return null;let h=2166136261;
 for(let i=0;i<reference.length;i++)h=Math.imul(h^reference.charCodeAt(i),16777619)>>>0;
 const n=Math.floor(h*householdModelTotal/4294967296);let s=0;for(let i=0;i<householdModelWeights.length;i++){s+=householdModelWeights[i];if(n<s)return {modelGroup:simulationIncomeGroupLabels[i],modelGroupIndex:i,source:'synthetic-household-class-sampled-from-initial-calibrated-c38-aggregate-v1',model:true,actualIncome:null,actualWealth:null}}
 return null;
}

// Exact pure first-batch structural plan, never a production count. Original
// generation policy is nationally proportional, complete model household blocks.
export async function planInitialNationalSimulation600k(q){
 const p=planGeneratedAdmission(q,[]),ds=populationIndexInfo().districts;let people=0,singles=0,families=0,ranges=0;
 for(const d of p.districts){let prior=0;for(const [a,b]of d.ranges){if(a<=prior||a<d.ordinalFirst||b>d.ordinalLast||b<a)throw Error('initial population overlap');prior=b;ranges++;people+=b-a+1;for(let n=a;n<=b;){const x=resolveGeneratedPopulation(n,q);if(!x||x.baselineDistrict!==d.originDistrict||x.household.position!==0||n+x.household.modelSize-1>b)throw Error('partial household baseline');if(x.household.modelSize===1)singles++;else families++;n+=x.household.modelSize}}}
 if(people!==600000||p.districts.length!==296)throw Error('initial population conservation');
 const cities=new Set(p.districts.filter(d=>d.ranges.length).map(d=>ds.find(x=>x.district===d.originDistrict).city)).size;if(cities!==63)throw Error('city coverage');
 return {contract:'formal-initial-national-600k-structural-plan-v1',source:'original-generated-range-policy-pure-no-old-legacy-fixture',people,districts:p.districts.length,cities,ranges,modeledSingleHouseholds:singles,modeledFamilyHouseholds:families,planHash:await sha([q.epochId,q.epochAt,p.districts.map(d=>[d.originDistrict,d.ranges])]),rangesByDistrict:p.districts.map(d=>({originDistrict:d.originDistrict,ranges:d.ranges})),initializedSimulationActors:0,writes:0};
}
export function selectionBitmapForCanonical600k(plan,originDistrict,firstOrdinal,count){
 if(plan?.contract!=='formal-initial-national-600k-structural-plan-v1'||!N(firstOrdinal)||!N(count)||count<1||count>512)return null;
 const ranges=plan.rangesByDistrict.find(d=>d.originDistrict===originDistrict)?.ranges;if(!ranges)return null;
 const b=blank(count);for(const [l,r] of ranges){if(r<firstOrdinal)continue;if(l>=firstOrdinal+count)break;for(let n=Math.max(l,firstOrdinal);n<=Math.min(r,firstOrdinal+count-1);n++)set(b,n-firstOrdinal)}
 return b;
}
export function createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope}={}){
 const busy=new Set();let active=0,groupActive=false;const preparationToken=Symbol("verified internal group preparation");
 async function activeSnapshot(env,q){
  if(!hasQ(q)||!C||!env?.XILE_DB?.batch)return null;const db=env.XILE_DB;
  // Fresh source archive verification, then one atomic local SQL read snapshot.
  if(!await bridgeOK(C,env,q))return null;
  const result=await db.batch([db.prepare(activeStateSQL).bind(q.receiptId),db.prepare(overlaySQL).bind(q.receiptId)]);
  return projectActiveSnapshot(q,result);
 }
 // Validate the exact same local admission/state/overlay record for every
 // lane; no cache and no group-level substitution for a lane receipt.
 async function projectActiveSnapshot(q,result){
  const s=result?.[0]?.results?.[0],members=result?.[1]?.results;
  if(result?.length!==2||result[0]?.results?.length!==1||!Array.isArray(members)||!await admittedReceipt(s,q)||!N(s.world_version)||!N(s.processed_world_ms)||members.length>s.reviewed_count)return null;
  const a=approvalView(s);if(!a||await formalInitializationApprovalHash(a)!==a.approvalHash||!await validState(s,s,s))return null;
  const n=s.reviewed_count,currentOverlayBitmap=blank(n),overlay=[];
  for(const m of members){if(!N(m.ordinal)||m.ordinal<s.first_ordinal||m.ordinal>s.last_ordinal||!N(m.revision)||m.revision<1||!H(m.state_hash)||m.generation!==1||m.source_kind!=='generated-npc'||m.cid!==await generatedFormalCidProposal({...q,ordinal:m.ordinal})||bit(currentOverlayBitmap,m.ordinal-s.first_ordinal))return null;set(currentOverlayBitmap,m.ordinal-s.first_ordinal);overlay.push([m.ordinal,m.cid,m.generation,m.revision,m.state_hash])}
  const initializedBitmap=bytes(s.initialized_bitmap),reservedOverlayBitmap=bytes(s.reserved_overlay_bitmap),adultBitmap=bytes(s.adult_bitmap),activityBitmap=bytes(initializedBitmap);for(let i=0;i<activityBitmap.length;i++)activityBitmap[i]&=~currentOverlayBitmap[i];
  const currentOverlayDigest=await sha(['formal-initial-simulation-overlay-v1',s.receipt_id,overlay]);
  return {ok:true,contract:'formal-population-simulation-partition-v1',...canonicalPins(s),receiptId:s.receipt_id,stateId:s.state_id,stateHash:s.state_hash,sourceDigest:s.source_digest,policyId:s.policy_id,initializationApprovalId:s.initialization_approval_id,initializationApprovalHash:s.initialization_approval_hash,eligibilityApprovalId:s.eligibility_approval_id,
   originDistrict:s.origin_district,baselineCity:districts.get(s.origin_district).city,firstOrdinal:s.first_ordinal,lastOrdinal:s.last_ordinal,count:n,initializedBitmap,adultBitmap,reservedOverlayBitmap,currentOverlayBitmap,currentOverlayDigest,currentOverlayOrdinals:overlay.map(x=>x[0]),activityBitmap,activeSimulatedActors:countBits(activityBitmap),initializedSimulationActors:s.initialized_count,canonicalOverlayReservedAtInitialization:s.reserved_count,initializationWorldMs:s.initialization_world_ms,initializationWorldVersion:s.initialization_world_version,observedWorldVersion:s.observed_world_version,sourceObservedWorldMs:s.observed_world_ms,worldVersion:s.world_version,processedWorldMs:s.processed_world_ms,formalLifecycleEventCount:0,rightsAuthority:false};
 }
 async function readInitializedPartition(env,q,authority){if(authority!==formalPopulationStateAuthority)return null;try{return await activeSnapshot(env,q)}catch{return null}}
 // Exact wave finishing only: one fresh shared historical authority check
 // for identical source pins, followed by one atomic D1 snapshot containing
 // all lane-specific state and current-overlay checks. No partial result
 // or proof can escape on a missing, revoked or changed lane.
 async function readInitializedPartitions(env,qs,authority){
  if(authority!==formalPopulationStateAuthority||!Array.isArray(qs)||qs.length<2||qs.length>3||!qs.every(q=>hasQ(q)&&same(q,qs[0],pins))||new Set(qs.map(q=>q.receiptId)).size!==qs.length||!C||!env?.XILE_DB?.batch)return null;
  try{const db=env.XILE_DB;if(!await bridgeOK(C,env,qs[0]))return null;
   const all=await db.batch(qs.flatMap(q=>[db.prepare(activeStateSQL).bind(q.receiptId),db.prepare(overlaySQL).bind(q.receiptId)]));if(!Array.isArray(all)||all.length!==qs.length*2)return null;
   const values=await Promise.all(qs.map((q,i)=>projectActiveSnapshot(q,all.slice(i*2,i*2+2))));return values.every(Boolean)?values:null;
  }catch{return null}
 }
 async function readState(env,q,authority){
  if(authority!==formalPopulationStateAuthority||!scopeValid(q)||!N(q.ordinal)||q.ordinal<1||q.ordinal>25000000)return null;
  try{const b=resolveGeneratedPopulation(q.ordinal,q);if(!b)return null;let receiptId=q.receiptId;
   if(!receiptId){const rows=(await env.XILE_DB.prepare(`SELECT p.receipt_id FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id WHERE r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.append_tranche_id=? AND r.origin_district=? AND r.first_ordinal<=? AND r.last_ordinal>=? LIMIT 2`).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,b.baselineDistrict,q.ordinal,q.ordinal).all()).results;if(rows.length!==1)return null;receiptId=rows[0].receipt_id}
   const p=await activeSnapshot(env,{...q,receiptId});if(!p||q.ordinal<p.firstOrdinal||q.ordinal>p.lastOrdinal)return null;const i=q.ordinal-p.firstOrdinal,selected=bit(p.initializedBitmap,i)||bit(p.reservedOverlayBitmap,i);if(!selected)return null;
   const reserved=bit(p.reservedOverlayBitmap,i)||bit(p.currentOverlayBitmap,i),adult=reserved?null:bit(p.adultBitmap,i),qualification=adult===null||p.processedWorldMs<p.sourceObservedWorldMs?null:adult===true?true:utc8Date(p.processedWorldMs)===utc8Date(p.sourceObservedWorldMs)?false:null;
   const cid=await generatedFormalCidProposal({...q,ordinal:q.ordinal});
   return {ok:true,contract:'formal-population-simulation-state-v1',...Object.fromEntries(pins.map(k=>[k,q[k]])),ordinal:q.ordinal,cid,generation:1,originDistrict:p.originDistrict,baselineCity:p.baselineCity,receiptId:p.receiptId,stateId:p.stateId,stateHash:p.stateHash,sourceDigest:p.sourceDigest,initializationWorldMs:p.initializationWorldMs,observedWorldVersion:p.observedWorldVersion,worldVersion:p.worldVersion,processedWorldMs:p.processedWorldMs,
    simulationState:{status:reserved?'canonical-overlay-reserved':'initialized-synthetic-baseline',lifecycle:reserved?'canonical-overlay-required':'simulated-active',age:null,adultAtInitialization:adult,adultQualification:{adult:qualification,source:'verified-c38-at-initialization',worldMs:p.sourceObservedWorldMs},
      household:reserved?null:{modelReference:b.household.reference,modelSize:b.household.modelSize,position:b.household.position,kind:b.household.modelSize===1?'single':'family',actualHousehold:null,actualHome:null,model:true},incomeGroup:reserved?null:modelIncomeGroupForHousehold(b.household.reference),occupation:null,location:null,actualHousing:null,actualEmployment:null,actualPresence:null,rightsAuthority:false},
    allowActivityPlanning:!reserved&&p.processedWorldMs>=p.initializationWorldMs,canonicalActualState:null,actualActiveResident:null,rightsAuthority:false};
  }catch{return null}
 }
 async function initialize(env,q,authority,prepared=null){
  if(authority!==formalPopulationStateAuthority||!hasQ(q)||!K(q.initializationApprovalId)||typeof readApprovedInitializationScope!=='function'||!C?.readFormalPopIdentityBatch||!C?.verifyFormalPopIdentityBatchReceipt||!env?.XILE_DB?.prepare)return f('independent-initialization-owner-required');
  if(active>=4||busy.has(q.receiptId))return f('initialization-busy');active++;busy.add(q.receiptId);
  let candidate=null,attempted=false;
  try{
   const db=env.XILE_DB,r=await row(db,activeAdmissionSQL,q.receiptId);if(!await admittedReceipt(r,q))return f('formal-admission-not-active');
   const qx=checkQ(q,r),a=await row(db,approvalSQL,q.receiptId,q.initializationApprovalId),trusted=await readApprovedInitializationScope(env,qx),s=await validApproval(a,r,trusted);if(!s||!verifiedConfig(trusted,q))return f('initialization-approval-required');
   const old=await row(db,partitionSQL,q.receiptId);if(old){if(old.initialization_approval_hash!==s.approvalHash||!await validState(old,r,a)||!await activeSnapshot(env,q))return f('initialization-receipt-conflict');return {...f('existing'),ok:true,initializedSimulationActors:old.initialized_count,newInitializedSimulationActors:0,canonicalOverlayReserved:old.reserved_count,stateId:old.state_id,receiptId:q.receiptId,replayed:true,writes:0}}
   const h=await readCompactIdentityReviewLiveScope(env,q,r.origin_district,formalCompactIdentityReviewAuthority);if(!h||!same(h,q,pins)||h.worldVersion<r.admitted_world_version)return f('formal-state-source-unavailable');
   const usePrepared=prepared?.token===preparationToken&&prepared.query?.receiptId===q.receiptId&&same(prepared.query,q,pins)&&prepared.query.worldVersion<=h.worldVersion&&prepared.result?.scope?.worldVersion<=h.worldVersion&&prepared.result?.scope?.worldMs>=h.processedMs;
   if(prepared?.token===preparationToken&&!usePrepared)return f("initialization-group-source-stale");
   const planned=usePrepared?prepared.planned:receiptQuery(r,q,h),v=usePrepared?prepared.result:await C.readFormalPopIdentityBatch(env,planned,C.formalPopIdentityBatchAuthority);
   const proof=await buildCompactIdentityReviewCommitment(C,v,planned,formalCompactIdentityReviewAuthority);if(!proof||proof.receiptId!==r.receipt_id||proof.scopeHash!==r.identity_scope_hash||proof.merkleRoot!==r.merkle_root||proof.reviewedCount!==r.reviewed_count)return f('current-identity-proof-mismatch');
   const n=r.reviewed_count,selected=bytes(a.selection_bitmap),init=blank(n),adult=blank(n),reserved=blank(n);
   for(let i=0;i<n;i++){if(!bit(selected,i))continue;const x=v.rows[i],age=x?.adultQualification;if(typeof x?.materialized!=='boolean'||!age||typeof age.adult!=='boolean'||age.source!=='verified-c38-current-birth'||age.worldMs!==v.scope.worldMs||!x.materialized&&x.lifeState!=='unknown'||s.targetKind==='canonical-first-600k'&&x.admissionSource!=='first-batch-range-v1')return f('selected-state-source-or-age-unverified');
    if(x.materialized)set(reserved,i);else{set(init,i);if(age.adult)set(adult,i)}}
   const again=await readApprovedInitializationScope(env,qx);if(!verifiedConfig(again,q)||!same(s,again,[...approvalKeys,'approvalHash']))return f('initialization-approval-changed');
   // C38 batch already rechecked private source; fresh independent bridge and
   // final live scope protect a source revoked after the prior opaque read.
   if(!await bridgeOK(C,env,q))return f('identity-source-revoked');
   const h2=await readCompactIdentityReviewLiveScope(env,q,r.origin_district,formalCompactIdentityReviewAuthority);if(!h2||!same(h2,q,pins)||h2.worldVersion<v.scope.worldVersion||h2.processedMs>v.scope.worldMs)return f('world-advanced-after-source');
   const id=await sha(['formal-initial-simulation-state-id-v1',q.receiptId,s.approvalHash,s.policyId]);
   candidate={state_id:id,receipt_id:q.receiptId,initialization_approval_id:s.initializationApprovalId,initialization_approval_hash:s.approvalHash,policy_id:s.policyId,source_digest:proof.sourceBatchReceipt,observed_world_version:v.scope.worldVersion,observed_world_ms:v.scope.worldMs,initialization_world_version:h2.worldVersion,initialization_world_ms:h2.processedMs,initialized_bitmap:init,adult_bitmap:adult,reserved_overlay_bitmap:reserved,initialized_count:countBits(init),adult_count:countBits(adult),reserved_count:countBits(reserved)};candidate.state_hash=await stateHash(candidate,a);
   if(!await validState(candidate,r,a))return f('invalid-state-partition');
   const finalApproval=await readApprovedInitializationScope(env,qx);if(!verifiedConfig(finalApproval,q)||!same(s,finalApproval,[...approvalKeys,'approvalHash']))return f('initialization-approval-changed-before-sink');
   const fields=Object.keys(candidate);attempted=true;
   try{await db.prepare('INSERT INTO world63_pop_initial_simulation_partition_v1('+fields.join(',')+') VALUES('+fields.map(()=>'?').join(',')+')').bind(...fields.map(k=>candidate[k])).run()}catch{return await reconcile(env,q,candidate)}
   const saved=await row(db,partitionSQL,q.receiptId);if(!saved||saved.state_hash!==candidate.state_hash||!await validState(saved,r,a))return f('initialization-result-unknown',{writes:null,quarantined:true});
   return {...f('initialized'),ok:true,receiptId:q.receiptId,stateId:id,initializedSimulationActors:candidate.initialized_count,newInitializedSimulationActors:candidate.initialized_count,canonicalOverlayReserved:candidate.reserved_count,replayed:false,writes:1};
  }catch{if(attempted&&candidate)return await reconcile(env,q,candidate);return f('initialization-source-unavailable')}
  finally{busy.delete(q.receiptId);active--}
 }
 // Batch fresh C38 reads across independently approved exact receipts. Each
 // state partition remains independently committed and idempotent; no source
 // traffic or writes if any preflight is unverified.
 async function initializeGroup(env,qs,authority){
  if(authority!==formalPopulationStateAuthority||!Array.isArray(qs)||qs.length<2||qs.length>3||groupActive||active||!C?.readFormalPopIdentityBatches||!qs.every(q=>hasQ(q)&&K(q.initializationApprovalId)))return f('initialization-group-not-authorized');
  const db=env?.XILE_DB;if(!db?.batch||new Set(qs.map(q=>q.receiptId)).size!==qs.length||qs.some(q=>!same(q,qs[0],pins)))return f('initialization-group-invalid');
  groupActive=true;
  try{
   const statements=qs.flatMap(q=>[db.prepare(activeAdmissionSQL).bind(q.receiptId),db.prepare(approvalSQL).bind(q.receiptId,q.initializationApprovalId),db.prepare(partitionSQL).bind(q.receiptId)]),p=await db.batch(statements);
   if(p.length!==statements.length)return f('initialization-group-preflight');
   const rs=qs.map((q,i)=>[p[i*3]?.results?.[0],p[i*3+1]?.results?.[0],p[i*3+2]?.results?.[0]]);
   if(new Set(rs.map(x=>x[0]?.origin_district)).size!==qs.length||rs.some(x=>x[2]))return f('initialization-group-existing-or-invalid');
   const prep=await Promise.all(qs.map(async(q,i)=>{const [r,a]=rs[i];if(!await admittedReceipt(r,q))return null;const t=await readApprovedInitializationScope(env,checkQ(q,r));if(!await validApproval(a,r,t)||!verifiedConfig(t,q))return null;const h=await readCompactIdentityReviewLiveScope(env,q,r.origin_district,formalCompactIdentityReviewAuthority);if(!h||!same(h,q,pins)||h.worldVersion<r.admitted_world_version)return null;return receiptQuery(r,q,h)}));
   if(prep.some(x=>!x)||!await bridgeOK(C,env,qs[0]))return f('initialization-group-preflight');
   const vv=await C.readFormalPopIdentityBatches(env,prep,C.formalPopIdentityBatchAuthority);
   if(!Array.isArray(vv)||vv.length!==qs.length||vv.some(x=>!x?.ok))return f('initialization-group-source-unavailable');
   const results=await Promise.all(qs.map((q,i)=>initialize(env,q,authority,{token:preparationToken,query:{...q,worldVersion:prep[i].worldVersion},planned:prep[i],result:vv[i]})));
   return {...f(results.every(x=>x.ok)?'group-initialized':'group-incomplete'),ok:results.every(x=>x.ok),results,initializedSimulationActors:results.reduce((n,x)=>n+x.initializedSimulationActors,0),newInitializedSimulationActors:results.every(x=>Number.isSafeInteger(x.newInitializedSimulationActors))?results.reduce((n,x)=>n+x.newInitializedSimulationActors,0):null};
  }catch{return f('initialization-group-unavailable')}finally{groupActive=false}
 }
 // Ambiguous commits never trigger a second write or source read. Read exact
 // persisted row and immutable alpha scope; no fabricated novelty after loss.
 async function reconcile(env,q,candidate){
  try{const db=env.XILE_DB,saved=await row(db,partitionSQL,q.receiptId),r=await row(db,activeAdmissionSQL,q.receiptId),a=await row(db,approvalSQL,q.receiptId,q.initializationApprovalId);
   if(saved?.state_hash===candidate?.state_hash&&await admittedReceipt(r,q)&&await validState(saved,r,a))return {...f('initialized-durable-recovered-no-resubmit'),ok:true,stateId:saved.state_id,receiptId:q.receiptId,initializedSimulationActors:saved.initialized_count,newInitializedSimulationActors:null,canonicalOverlayReserved:saved.reserved_count,commitDisposition:'durable-recovered-no-resubmit',writes:null};
  }catch{}return f('initialization-result-unknown',{writes:null,quarantined:true});
 }
 return Object.freeze({initialize,initializeGroup,readInitializedPartition,readInitializedPartitions,readState});
}
