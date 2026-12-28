// Private read-only legal anchor discovery; no anchor/identity/position writes.
// Existing formal-encounter scope authorizes only its one placement target.
// A separate immutable, expiring preview approval allows candidate discovery
// on the same dedicated observer, never placement or greeting.
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max,xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger),same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]);
const pinFields=['mode','verified','approvalId','observerScopeApprovalId','uid','cid','generation','epochId','epochAt','topologyHash','issuedRealMs','expiresRealMs','maxCandidates'];
const strict=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
export function validGeneratedAnchorPreviewPin(pin,scope,now=Date.now()){
 return Object.isFrozen(pin)&&strict(pin,pinFields)&&pin.mode==='formal-npc-anchor-candidate-preview-v1'&&pin.verified===true&&K(pin.approvalId)&&pin.approvalId!==scope?.approvalId&&pin.observerScopeApprovalId===scope?.approvalId&&same(pin,scope,['uid','cid','generation','epochId','epochAt','topologyHash'])&&K(pin.uid)&&K(pin.cid)&&N(pin.generation,1)&&K(pin.epochId)&&N(pin.epochAt,1)&&H(pin.topologyHash)&&N(pin.issuedRealMs)&&N(pin.expiresRealMs,pin.issuedRealMs+1)&&pin.expiresRealMs-pin.issuedRealMs<=21600000&&now>=pin.issuedRealMs&&now<pin.expiresRealMs&&N(pin.maxCandidates,1,12);
}
export const generatedAnchorCompactEligibilitySQL=`SELECT r.origin_district originDistrict,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal,i.state_id stateId
 FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=r.receipt_id
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.allocation_hash=r.allocation_hash AND m.range_plan_hash=r.base_range_plan_hash
 JOIN society_pop_append_tranche_scope v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at AND v.c38_manifest_id=r.manifest_id
 JOIN society_pop_append_tranche_activations x ON x.tranche_id=v.tranche_id AND x.epoch_id=v.epoch_id AND x.epoch_at=v.epoch_at
 WHERE r.epoch_id=?1 AND r.epoch_at=?2 AND r.origin_district=?3 AND ?4 BETWEEN r.first_ordinal AND r.last_ordinal
 AND ((instr('0123456789abcdef',lower(substr(hex(i.initialized_bitmap),2*CAST((?4-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (?4-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1)&(1<<((?4-r.first_ordinal)%4)))<>0
 AND NOT EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=r.epoch_id AND z.epoch_at=r.epoch_at AND (z.ordinal=?4 OR z.cid=?5))
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity z WHERE z.epoch_id=r.epoch_id AND z.epoch_at=r.epoch_at AND z.cid=?5)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_heads z WHERE z.epoch_id=r.epoch_id AND z.epoch_at=r.epoch_at AND z.subject_kind='generated-npc' AND (z.subject_key=CAST(?4 AS TEXT) OR z.cid=?5))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=x.approval_id OR z.tranche_id=v.tranche_id)
 LIMIT 2`;
const deny=code=>({ok:false,code,previewOnly:true,actualPresence:false,writes:0,authorizesPlacement:false,candidates:[]});
export function createGeneratedAnchorCandidatePreview({readObserver,listInitialCandidates,readFixedCandidate,readMotionContext,verifySession,sameReadFrame,now=Date.now}={}){
 return async function read(request,env,{scope,pin,context,uid}={}){
  if(request?.method!=='GET'||!env?.XILE_DB?.prepare||!validGeneratedAnchorPreviewPin(pin,scope,now())||uid!==scope.uid||![readObserver,listInitialCandidates,readFixedCandidate,readMotionContext,verifySession,sameReadFrame].every(f=>typeof f==='function')||context?.uid!==uid||context.actorCid!==scope.cid||context.actorGeneration!==scope.generation||!same(context,scope,['epochId','epochAt','topologyHash'])||context.clockRunning!==true)return deny('preview-scope-unavailable');
  try{
   // Existing original read-only observer verifies actual persisted head and receipt.
   // This scope never authorizes placement; actual place requires a fresh hold/step.
   const observer=await readObserver(env,uid,context,true);
   if(observer?.source!=='server-owned-motion-preview'||observer.uid!==uid||observer.room!=='street'||!same(observer,context,['actorCid','actorGeneration','epochId','epochAt','worldVersion','topologyHash'])||!xy(observer.position)||!K(observer.receiptId)||!N(observer.receiptRevision))return deny('original-observer-preview-receipt-required');
   const list=await listInitialCandidates(env,context,{observer,previewOnly:true});
   if(!Array.isArray(list)||list.length>12)return deny('original-candidate-list-unverified');
   const out=[],seen=new Set();
   for(const x of list){
    if(out.length>=pin.maxCandidates)break;
    if(!N(x?.ordinal,1,25000000)||seen.has(x.ordinal)||x.actualPresence!==false||x.formalMotionPersisted!==false||x.receiptIssued!==false||x.source!=='explicit-new-generated-scene-spawn-candidate-v1'||x.generation!==1||!K(x.cid)||!K(x.originDistrict)||!same(x,context,['epochId','epochAt','worldVersion','topologyHash']))continue;
    seen.add(x.ordinal);
    const a=await env.XILE_DB.prepare(generatedAnchorCompactEligibilitySQL).bind(context.epochId,context.epochAt,x.originDistrict,x.ordinal,x.cid).all();
    if(a?.success!==true||!Array.isArray(a.results))return deny('compact-eligibility-unverified');if(a.results.length!==1)continue;
    const compact=a.results[0];if(compact.originDistrict!==x.originDistrict||!H(compact.stateId)||!N(x.ordinal,compact.firstOrdinal,compact.lastOrdinal))continue;
    // Fixed approved public origin is stricter than an arbitrary model pose.
    // Original fixed owner recomputes all legal geometry/current observer.
    const f=await readFixedCandidate(env,context,{observer,ordinal:x.ordinal,previewOnly:true});
    if(f?.source!=='explicit-new-generated-scene-spawn-candidate-v1'||f.anchorBasis!=='fixed-approved-public-model-origin'||!same(f,x,['ordinal','cid','generation','originDistrict','epochId','epochAt','worldVersion','topologyHash'])||f.actualPresence!==false||f.formalMotionPersisted!==false||f.receiptIssued!==false||f.previewOnly!==true||!xy(f.position))continue;
    // No current formal actor overlap at exact candidate point.
    const existing=await env.XILE_DB.prepare("SELECT 1 ok FROM world63_formal_motion_heads INDEXED BY world63_formal_motion_scene_index WHERE epoch_id=?1 AND epoch_at=?2 AND subject_kind IN ('player','generated-npc') AND x BETWEEN ?3-4 AND ?3+4 AND y BETWEEN ?4-4 AND ?4+4 LIMIT 1").bind(context.epochId,context.epochAt,...f.position).first();if(existing)continue;
    out.push({ordinal:x.ordinal,originDistrict:x.originDistrict,compactInitialized:true,formalPresence:false,positionPersisted:false,requiresSeparateTargetApproval:true});
   }
   const latest=await readMotionContext(env,uid),session=await verifySession(request,env),confirmed=latest&&await readObserver(env,uid,latest,true);
   if(session!==uid||sameReadFrame(context,latest)!==true||confirmed?.source!=='server-owned-motion-preview'||!same(confirmed,observer,['uid','actorCid','actorGeneration','receiptId','receiptRevision','epochId','epochAt','topologyHash'])||!xy(confirmed.position)||confirmed.position.some((x,i)=>x!==observer.position[i])||!validGeneratedAnchorPreviewPin(pin,scope,now()))return deny('preview-context-changed');
   return {ok:true,code:'verified-legal-generated-anchor-candidates',previewOnly:true,actualPresence:false,writes:0,authorizesPlacement:false,requiresSeparateTargetApproval:true,candidates:out};
  }catch{return deny('anchor-preview-unavailable')}
 };
}
