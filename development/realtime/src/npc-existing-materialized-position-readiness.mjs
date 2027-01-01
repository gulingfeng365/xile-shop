// Existing, exactly approved materialized NPC position reuse. Source only.
// Never call place-npc/greet/reverify-npc, the initializer, or a new grant.
// The sole original formal encounter target and session remain the authority.
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from '../../society/world63-pop-unified-generated-admission.mjs';
import {readFormalC38Bridge} from '../../society/world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from '../../society/world63-c38-identity-bridge.mjs';
import {npcOriginalAnchorReadContract as C,existingFormalTargetHeadSQL} from './npc-formal-anchor-status.mjs';

export const npcExistingMaterializedPositionReadAuthority=Symbol('private existing materialized target position readiness');
const path='/api/world/world63/society/formal-encounter';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=160,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const eq=(a,b,fields)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]),xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
const identityFields=['epochId','epochAt','ordinal','cid','generation','originDistrict','worldVersion','overlayRevision','manifestId','rangeApprovalId','baseRangePlanHash','admissionSource','trancheId','activationId'];
// Final exact actor/frame/alias fence in the same D1 batch as the exact
// existing motion head. All columns and joins reuse original admission
// owner checks; no population/coordinate scan and no writes.
export const existingMaterializedPositionFinalFenceSQL=`SELECT 1 ok
 FROM society_pop_members m JOIN society_world w ON w.singleton=1
 JOIN society_pop_generated_policy p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at
 JOIN world63_c38_allocation_manifest c ON c.manifest_id=?9 AND c.epoch_id=m.epoch_id AND c.epoch_at=m.epoch_at AND c.range_plan_hash=p.plan_hash
 JOIN world63_c38_alias_index a ON a.manifest_id=c.manifest_id AND a.formal_ordinal=m.ordinal AND a.formal_cid=m.cid AND a.generation=m.generation AND a.origin_district=?10
 WHERE m.epoch_id=?1 AND m.epoch_at=?2 AND m.ordinal=?3 AND m.cid=?4 AND m.generation=1 AND m.source_kind='generated-npc' AND m.revision=?5
 AND w.version=?6 AND json_extract(w.body,'$.now')=?7 AND json_extract(w.body,'$.format')=2 AND m.world_version<=w.version AND p.world_version<=w.version AND p.plan_hash=?8
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=c.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity z WHERE z.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members z WHERE z.cid=m.cid AND (z.epoch_id<>m.epoch_id OR z.epoch_at<>m.epoch_at OR z.ordinal<>m.ordinal OR z.generation<>m.generation))
 AND NOT EXISTS(SELECT 1 FROM society_entities z WHERE z.kind IN ('people','npcs') AND json_type(z.body,'$.cid')='text' AND json_extract(z.body,'$.cid')=m.cid)
 AND ((?11='first-batch-range-v1' AND p.approval_id=?12) OR (?11='append-only-tranche-v1' AND EXISTS(
 SELECT 1 FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope t ON t.tranche_id=v.tranche_id
 WHERE v.activation_id=?13 AND v.approval_id=?12 AND v.tranche_id=?14 AND v.epoch_id=m.epoch_id AND v.epoch_at=m.epoch_at AND t.c38_manifest_id=c.manifest_id
 AND v.world_version<=w.version AND t.old_range_plan_hash=p.plan_hash AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=v.tranche_id))))`;
// The original observer's exact current player head and immutable receipt,
// independently re-fenced in the same snapshot as the selected NPC's head.
// No new viewer query, arbitrary user, or authority beyond the existing scope.
export const exactExistingMaterializedObserverFenceSQL=`SELECT 1 ok
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r
 ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.cid,r.generation,r.request_id,r.expected_seq+1,r.x,r.y,r.topology_hash,r.world_ms,r.real_ms,r.world_version)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.last_request,h.seq,h.x,h.y,h.topology_hash,h.world_ms,h.real_ms,h.world_version)
 JOIN users u ON u.id=h.subject_key JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 WHERE h.epoch_id=?1 AND h.epoch_at=?2 AND h.subject_kind='player' AND h.subject_key=?3 AND h.cid=?4 AND h.generation=?5 AND h.seq=?6 AND h.last_request=?7 AND h.topology_hash=?8 AND h.x=?9 AND h.y=?10
 AND json_extract(e.body,'$.cid')=h.cid AND json_extract(e.body,'$.generation')=h.generation
 AND COALESCE(json_extract(e.body,'$.suspended'),0)=0 AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept')
 AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND COALESCE(json_extract(e.body,'$.tram'),0)=0 AND COALESCE(json_extract(e.body,'$.railJourney'),0)=0
 AND length(r.payload_hash)=64 AND r.payload_hash NOT GLOB '*[^0-9a-f]*'`;
const headFields=['cid','generation','seq','lastRequest','topologyHash','x','y','realMs','worldMs','worldVersion','kind','receiptHash'];
const output=(ok,code,flags={})=>Object.freeze({ok,code,source:'existing-materialized-original-position-readiness-v1',readOnly:true,writes:0,authorizesAnyWrite:false,authorizesPlacement:false,authorizesMovement:false,authorizesAttendance:false,authorizesAssets:false,actualPresence:false,publicPresenceAuthority:false,requiresSeparateMotionGrant:true,...flags});

// Read the exact already-authorized canonical identity with a verified
// durable overlay. Unified admission checks first/append owner, active
// membership, materialization and exact world. C38 is alias-only, never
// financial/work authority. The original lookup supplies no arbitrary IDs.
async function existingIdentity(env,scope,frame){
 const ad=await readUnifiedGeneratedAdmission(env.XILE_DB,{epochId:scope.epochId,epochAt:scope.epochAt,ordinal:scope.targetOrdinal,generation:1,worldVersion:frame.worldVersion},unifiedGeneratedAdmissionAuthority);
 if(!ad||ad.formalRangeAdmitted!==true||ad.registeredRangeAdmitted!==true||ad.materializationOpen!==true||ad.materialized!==true||ad.sourceKind!=='generated-npc'||
   ad.epochId!==scope.epochId||ad.epochAt!==scope.epochAt||ad.ordinal!==scope.targetOrdinal||ad.worldVersion!==frame.worldVersion||ad.registeredGeneration!==1||!K(ad.registeredCid)||!K(ad.originDistrict)||!K(ad.rangeApprovalId)||!N(ad.overlayRevision,1)||!H(ad.baseRangePlanHash)||
   !((ad.admissionSource==='first-batch-range-v1'&&ad.admissionStatus==='first-range-active')||(ad.admissionSource==='append-only-tranche-v1'&&ad.admissionStatus==='append-active')))return null;
 const b=await readFormalC38Bridge(env);
 if(!b?.bridge?.lookup||!H(b.manifestId)||b.manifest?.epochId!==scope.epochId||b.manifest?.epochAt!==scope.epochAt||b.manifest?.rangePlanHash!==ad.baseRangePlanHash)return null;
 const m=await b.bridge.lookup({formalOrdinal:scope.targetOrdinal},identityBridgeAuthority);
 if(!m?.admitted||m.manifestId!==b.manifestId||m.formalOrdinal!==ad.ordinal||m.formalCid!==ad.registeredCid||m.generation!==1||m.originDistrict!==ad.originDistrict||m.materialized!==true||m.aliasOnly!==true||m.authorizesAssets!==false||m.authorizesEmployment!==false||m.addedPopulation!==0||
   ad.admissionSource==='append-only-tranche-v1'&&(!H(ad.trancheId)||!K(ad.activationId)||m.admissionSource!=='append-only-tranche-v1'||m.materializationOpen!==true||m.rangeApprovalId!==ad.rangeApprovalId))return null;
 return Object.freeze({epochId:scope.epochId,epochAt:scope.epochAt,ordinal:scope.targetOrdinal,cid:ad.registeredCid,generation:1,originDistrict:ad.originDistrict,worldVersion:frame.worldVersion,overlayRevision:ad.overlayRevision,manifestId:b.manifestId,rangeApprovalId:ad.rangeApprovalId,baseRangePlanHash:ad.baseRangePlanHash,admissionSource:ad.admissionSource,trancheId:ad.trancheId??null,activationId:ad.activationId??null});
}
const exactHead=(h,i,c)=>h&&h.cid===i.cid&&h.generation===i.generation&&N(h.seq)&&K(h.lastRequest)&&H(h.topologyHash)&&N(h.worldVersion,1,c.worldVersion)&&N(h.worldMs,c.epochAt,c.worldMs)&&N(h.realMs,0,c.nowMs)&&xy([h.x,h.y])&&H(h.receiptHash)&&['generated-scene-anchor','walk','hold'].includes(h.kind);
const exactCurrent=(p,h,i,c)=>p?.source==='authoritative-scene-read'&&p.formalPresence===true&&p.positionAuthority==='formal-motion-owner'&&p.cid===i.cid&&p.generation===i.generation&&h.topologyHash===c.topologyHash&&p.topologyHash===c.topologyHash&&p.lastRequest===h.lastRequest&&p.seq===h.seq&&p.worldVersion===h.worldVersion&&p.worldMs===h.worldMs&&xy(p.position)&&p.position[0]===h.x&&p.position[1]===h.y;

// The host must supply genuine original scene and motion encounter modules,
// the same session authority and authorization callbacks already used by the
// existing official formal-encounter GET. No HTTP registration is added.
export function createExistingMaterializedPositionReadiness({loadOriginalScene,loadOriginalEncounter,readAuthority,authorize,now=Date.now}={}){
 const ready=[loadOriginalScene,loadOriginalEncounter,readAuthority,authorize,now].every(f=>typeof f==='function');
 return Object.freeze({async read(request,env,authority){
  if(!ready||authority!==npcExistingMaterializedPositionReadAuthority||request?.method!=='GET'||!env?.XILE_DB?.prepare||!env.XILE_DB.batch)return output(false,'private-existing-materialized-owner-required');
  try{
   const url=new URL(request.url),scope=C.readOriginalScope(env);
   if(!scope||url.pathname!==path||url.search||request.headers.get('X-Xile-Map-Mode')!=='national-63'||await authorize(request,env)!==scope.uid)return output(false,'original-approved-target-or-session-required');
   const [scene,motion]=await Promise.all([loadOriginalScene(),loadOriginalEncounter()]);
   if(typeof scene?.readFormalMotionContext!=='function'||typeof scene.formalMotionContextAuthority!=='symbol'||typeof scene.staticMotionReleaseRuntime?.contextFence!=='function'||typeof motion?.readVerifiedFormalObserver!=='function'||typeof motion?.readFormalScenePosition!=='function'||typeof motion?.readHistoricalGeneratedSceneStatus!=='function'||typeof motion.formalMotionEncounterAuthority!=='symbol')return output(false,'original-owner-capability-unavailable');
   const db=env.XILE_DB,ctx=async()=>scene.readFormalMotionContext(env,scope.uid,await readAuthority(env,scope.uid),scene.formalMotionContextAuthority),
    observer=c=>motion.readVerifiedFormalObserver(db,scope.uid,c,motion.formalMotionEncounterAuthority,true),
    head=()=>db.prepare(existingFormalTargetHeadSQL).bind(scope.epochId,scope.epochAt,scope.targetOrdinal).first(),
    current=c=>motion.readFormalScenePosition(db,c,'generated-npc',String(scope.targetOrdinal),motion.formalMotionEncounterAuthority),
    historical=c=>motion.readHistoricalGeneratedSceneStatus(db,c,scope.targetOrdinal,motion.formalMotionEncounterAuthority);
   const a=await ctx();if(!C.frameValid(a,scope,now()))return output(false,'original-current-frame-unavailable');
   const obs=await observer(a);if(!C.goodObserver(obs,a))return output(false,'original-persisted-observer-required');
   const i=await existingIdentity(env,scope,a);if(!i)return output(false,'active-materialized-canonical-identity-unverified');
   const h=await head();
   let mode='materialized-position-owner-required';
   if(h){
    if(!exactHead(h,i,a))return output(false,'existing-head-or-receipt-unverified');
    if(h.topologyHash===a.topologyHash){
     if(!exactCurrent(await current(a),h,i,a))return output(false,'existing-position-not-current-or-unverified');
     mode=Math.hypot(h.x-obs.position[0],h.y-obs.position[1])<=1500?'existing-authoritative-position-reusable':'existing-authoritative-position-outside-observer-viewport';
    }else{
     const p=await historical(a);
     if(p?.status!=='historical-position-reverification-required'||p.historicalOnly!==true||p.formalPresence!==false||p.authorizesMotion!==false)return output(false,'existing-historical-position-unverified');
     mode='existing-historical-position-reverification-required';
    }
   }
   // The official placement owner explicitly rejects a materialized target
   // with no head. Do not call the fixed preview or suggest place-npc here.
   // Re-read the original frame, observer, canonical overlay and exact head.
   const b=await ctx(),scope2=C.readOriginalScope(env);
   if(env.XILE_DB!==db||!C.scopeSame(scope,scope2)||!C.frameValid(b,scope,now())||!C.frameSame(a,b)||await authorize(request,env)!==scope.uid)return output(false,'original-frame-or-session-changed');
   const obs2=await observer(b),i2=await existingIdentity(env,scope,b),h2=await head();
   if(!C.goodObserver(obs2,b)||!C.observerSame(obs,obs2)||!eq(i,i2,identityFields)||(h?!eq(h,h2,headFields):!!h2))return output(false,'original-observer-identity-or-head-changed');
   if((mode==='existing-authoritative-position-reusable'||mode==='existing-authoritative-position-outside-observer-viewport')&&!exactCurrent(await current(b),h2,i2,b))return output(false,'existing-position-changed');
   if(mode==='existing-historical-position-reverification-required'){
    const p=await historical(b);if(p?.status!=='historical-position-reverification-required'||p.historicalOnly!==true||p.formalPresence!==false||p.authorizesMotion!==false)return output(false,'existing-historical-position-changed');
   }
   const final=await ctx();
   if(env.XILE_DB!==db||!C.scopeSame(scope,C.readOriginalScope(env))||!C.frameValid(final,scope,now())||!C.frameSame(b,final)||await authorize(request,env)!==scope.uid)return output(false,'original-frame-or-session-changed');
   // Use the original released-map geometry/revision predicate, not a copied
   // approximation. v2 active release is mandatory for this advisory.
   const mapFence=scene.staticMotionReleaseRuntime.contextFence(final);
   if(final.staticMotionFence?.phase!=='active'||typeof mapFence?.sql!=='string'||!Array.isArray(mapFence.bind))return output(false,'original-active-map-fence-unavailable');
   const rows=await db.batch([
    db.prepare(existingMaterializedPositionFinalFenceSQL).bind(i.epochId,i.epochAt,i.ordinal,i.cid,i.overlayRevision,final.worldVersion,final.processedMs,i.baseRangePlanHash,i.manifestId,i.originDistrict,i.admissionSource,i.rangeApprovalId,i.activationId,i.trancheId),
    db.prepare(existingFormalTargetHeadSQL).bind(scope.epochId,scope.epochAt,scope.targetOrdinal),
    db.prepare(exactExistingMaterializedObserverFenceSQL).bind(scope.epochId,scope.epochAt,scope.uid,obs2.actorCid,obs2.actorGeneration,obs2.receiptRevision,obs2.receiptId,obs2.topologyHash,...obs2.position),
    db.prepare('SELECT 1 ok WHERE '+mapFence.sql).bind(...mapFence.bind)]);
   if(env.XILE_DB!==db||!C.scopeSame(scope,C.readOriginalScope(env))||!Array.isArray(rows)||rows.length!==4||rows.some(r=>r?.success===false)||[0,2,3].some(i=>rows[i]?.results?.length!==1||rows[i].results[0].ok!==1)||!Array.isArray(rows[1]?.results)||rows[1].results.length>1)return output(false,'existing-materialized-final-fence-changed');
   const last=rows[1].results[0];
   if(h?!eq(h,last,headFields):!!last)return output(false,'existing-head-changed');
   return output(true,mode,{materializedIdentityVerified:true,existingPositionVerified:mode==='existing-authoritative-position-reusable'||mode==='existing-authoritative-position-outside-observer-viewport',originalObserverViewportMatched:mode==='existing-authoritative-position-reusable',observerAndActiveMapVerifiedAtReadBatch:true,historicalPositionVerified:mode==='existing-historical-position-reverification-required',requiresOriginalStaticReverification:mode==='existing-historical-position-reverification-required',requiresSeparateMaterializedPositionOwner:mode==='materialized-position-owner-required',mayRequestNewAnchor:false});
  }catch{return output(false,'existing-materialized-position-source-unavailable')}
 }});
}
