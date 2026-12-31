// Closed isolated bridge. Only the original physical greeting owner may write.
// No route, lifecycle authority export, production binding, or permission grant.
import {createCompactIndividualProvenance,compactIndividualProvenanceAuthority as P} from './world63-pop-compact-individual-provenance.mjs';
import {readCompactIdentityReviewLiveScope,formalCompactIdentityReviewAuthority} from './world63-pop-compact-identity-review.mjs';
import {createFormalSceneEvidenceReader} from './world63-formal-scene-evidence.mjs';
export const isolatedCompactEncounterAuthority=Symbol('isolated compact encounter composition');
const MARK='isolated-compact-encounter-v1',S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const scopeFields=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'];
const pinFields=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const frameFields=['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','source','staticMapRevision','topologyRevision'];
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]),frame=(a,b)=>same(a,b,frameFields)&&a.clockRunning===true&&b.clockRunning===true&&b.worldMs>=a.worldMs&&b.nowMs>=a.nowMs&&JSON.stringify(a.staticMotionFence??null)===JSON.stringify(b.staticMotionFence??null);
const xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
const fail=code=>({ok:false,code,writes:0,formalMutationEligible:false,authorizesMovement:false,authorizesInterior:false,rightsAuthority:false});
const safeResult=r=>({ok:r?.ok===true,...(S(r?.code)?{code:r.code}:{}),...(r?.receiptSaved===true?{receiptSaved:true}:{}),
 ...(r?.recoverable===true?{recoverable:true}:{}),...(r?.lifeEventCommitted===true?{lifeEventCommitted:true}:{}),
 ...(r?.priorLifeStatePreserved===true?{priorLifeStatePreserved:true}:{}),...(r?.replayed===true?{replayed:true}:{}),
 ...(N(r?.revision)?{revision:r.revision}:{}),formalMutationEligible:false,authorizesMovement:false,authorizesInterior:false,rightsAuthority:false});
function approved(env){try{const a=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);return env.WORLD63_FORMAL_ENCOUNTER_ACTIVE==='owner-approved-formal-encounter-v1'&&keys(a,scopeFields)&&[a.approvalId,a.uid,a.cid,a.epochId].every(S)&&N(a.generation)&&a.generation>0&&N(a.epochAt)&&a.epochAt>0&&xy(a.anchorPosition)&&H(a.topologyHash)&&N(a.targetOrdinal)&&a.targetOrdinal>0&&a.targetOrdinal<=25000000?a:null}catch{return null}}
const qOk=(q,a)=>q?.uid===a.uid&&q.actorCid===a.cid&&q.actorGeneration===a.generation&&q.epochId===a.epochId&&q.epochAt===a.epochAt&&q.topologyHash===a.topologyHash&&q.clockRunning===true&&N(q.worldVersion)&&q.worldVersion>0&&N(q.nowMs)&&N(q.worldMs)&&N(q.processedMs)&&q.processedMs>=a.epochAt&&q.worldMs>=q.processedMs;
const scopeSame=(a,b)=>same(a,b,scopeFields.filter(x=>x!=='anchorPosition'))&&a.anchorPosition.every((x,i)=>x===b.anchorPosition[i]);
// #1271 room-local extensions use this source marker on the existing motion
// receipt chain, even when represented by an outdoor doorway coordinate.
// No room proof grants a street encounter; conservative exclusion of all
// extension-owned latest receipts until the original street owner has moved.
const currentMotionSQL=`SELECT r.source_receipt source,r.kind,r.request_id requestId,h.cid,h.generation,h.seq
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON
 (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind=? AND h.subject_key=? AND h.topology_hash=?
 AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.topology_hash=h.topology_hash`;
const motionHead=async(db,q,kind,key)=>db.prepare(currentMotionSQL).bind(q.epochId,q.epochAt,kind,key,q.topologyHash).first();
const originalStreet=x=>x&&S(x.source)&&!x.source.startsWith('interior-v1:')&&S(x.requestId)&&S(x.cid)&&N(x.generation)&&N(x.seq);
const exactProvenance=(r,p)=>r?.ok===true&&r.contract==='formal-compact-individual-provenance-v1'&&same(r,p,[...pinFields,'ordinal','originDistrict','worldVersion','processedWorldMs'])&&
 /^npc-cid-[a-f0-9]{64}$/.test(r.cid)&&r.generation===1&&r.compactAdmissionVerified===true&&r.readOnly===true&&r.writes===0&&r.actorAuthority===false&&r.rightsAuthority===false&&r.materializationAuthority===false;
// An already verified immutable preselection is rechecked cheaply before the
// 2s physical receipt window; no C38 RPC or 512-merkle reread after walking.
// Any newer tick, member materialization or revoked source refuses this
// preselection. The true action still requires the original owner transaction.
const freshSelectionSQL=`SELECT 1 ok FROM world63_pop_compact_identity_review_v1 r
 JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
 JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=a.receipt_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=p.state_id AND t.receipt_id=p.receipt_id AND t.state_hash=p.state_hash
 WHERE r.receipt_id=? AND p.state_id=? AND p.state_hash=? AND p.source_digest=? AND t.tick_hash=? AND t.through_world_ms=?
 AND r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.origin_district=? AND r.first_ordinal<=? AND r.last_ordinal>=?
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=p.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 z WHERE z.state_id=t.state_id AND z.sequence>t.sequence)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND (m.ordinal=? OR m.cid=?))`;
const projectionReady=r=>r.status==='compact-committed-model-activity'&&r.explicitMemberPresent===false&&
 r.reservedByCanonicalOwner===false&&r.compactInitialized===true&&r.committedModelActivity?.coverageThroughCurrentProcessedWorld===true;
export function createIsolatedCompactEncounter({env,db,authority,c38,motionRuntime,authorize,readMotionContext,readProvenanceScope,authorizeIndividualRead}={}){
 if(authority!==isolatedCompactEncounterAuthority||env?.WORLD63_COMPACT_ENCOUNTER_FIXTURE!==MARK||env?.XILE_DB!==db||
 !db?.prepare||!db?.batch||![authorize,readMotionContext,readProvenanceScope,authorizeIndividualRead].every(x=>typeof x==='function')||
 typeof motionRuntime?.greetFormalNpc!=='function'||typeof motionRuntime?.readOwnEncounterRecovery!=='function'||
 typeof motionRuntime?.readVerifiedFormalObserver!=='function'||typeof motionRuntime?.formalMotionEncounterAuthority!=='symbol')return null;
 const motionAuthority=motionRuntime.formalMotionEncounterAuthority;
 const scene=createFormalSceneEvidenceReader({motionRuntime,readMotionContext,authorize});
 const enabled=next=>next===env&&next.XILE_DB===db&&next.WORLD63_COMPACT_ENCOUNTER_FIXTURE===MARK;
 const prepared=new WeakMap();
 async function selection(request,next,input){
   if(!enabled(next)||!keys(input,['ordinal','requestId'])||!S(input.requestId)||!N(input.ordinal)||input.ordinal<1)return null;
   const a=approved(env);if(!a||a.targetOrdinal!==input.ordinal||await authorize(request,env)!==a.uid)return null;
   const q=await readMotionContext(env,a.uid);if(!qOk(q,a))return null;
   const scope=await readProvenanceScope(env,{uid:a.uid,cid:a.cid,generation:a.generation,ordinal:input.ordinal,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,processedWorldMs:q.processedMs});
   if(!keys(scope,[...pinFields,'originDistrict'])||!same(scope,q,['epochId','epochAt'])||!pinFields.slice(2).every(k=>H(scope[k]))||!S(scope.originDistrict))return null;
   return {a,q,p:{...scope,ordinal:input.ordinal,worldVersion:q.worldVersion,processedWorldMs:q.processedMs}};
 }
 async function resolve(request,p){
   const resolver=createCompactIndividualProvenance({c38,authorizeIndividualRead:(next,selected)=>authorizeIndividualRead(request,next,selected)});
   const r=await resolver.resolve(env,p,P);return exactProvenance(r,p)?r:null;
 }
 async function freshSelection(p,r){
   const live=await readCompactIdentityReviewLiveScope(env,p,p.originDistrict,formalCompactIdentityReviewAuthority);if(!live||live.worldVersion!==p.worldVersion||live.processedMs!==p.processedWorldMs)return false;
   const c=r.compactStateReceipt,m=r.committedModelActivity;
   const row=await db.prepare(freshSelectionSQL).bind(r.identityReviewReceipt,c.stateId,c.stateHash,c.sourceDigest,m.tickHash,p.processedWorldMs,p.epochId,p.epochAt,p.manifestId,p.originDistrict,p.ordinal,p.ordinal,p.ordinal,r.cid).first();
   return row?.ok===1;
 }
 async function prepare(request,next,input){
  try{
   const f=await selection(request,next,input);if(!f)return fail('explicit-encounter-scope-required');
   const resolved=await resolve(request,f.p);if(!resolved||!projectionReady(resolved)||!await freshSelection(f.p,resolved))return fail('not-current-unreserved-compact-person');
   if(await motionRuntime.readOwnEncounterRecovery(db,f.q,f.a.uid,input.ordinal,motionAuthority))return fail('existing-encounter-recovery-required');
   const now=Date.now(),ticket=Object.freeze({});prepared.set(ticket,{...f,request,requestId:input.requestId,resolved,expires:now+30000});
   // This private ticket has zero movement or materialization authority. It
   // just avoids redoing a slow C38 archive read after a fresh causal walk.
   return Object.freeze({ok:true,ticket,writes:0,formalMutationEligible:false,authorizesMovement:false,authorizesInterior:false,rightsAuthority:false});
  }catch{return fail('isolated-encounter-source-unavailable')}
 }
 async function greet(request,next,input,ticket){
  if(!enabled(next))return fail('isolated-owner-required');
  let entered=false;
  try{
   const f=await selection(request,next,input);if(!f)return fail('explicit-encounter-scope-required');
   const {a,q,p}=f,recovery=await motionRuntime.readOwnEncounterRecovery(db,q,a.uid,input.ordinal,motionAuthority);
   if(recovery&&recovery.requestId!==input.requestId)return fail('encounter-already-recorded');
   let resolved;
   if(recovery)resolved=await resolve(request,p);
   else{
    const pre=prepared.get(ticket);
    if(!pre||pre.request!==request||pre.requestId!==input.requestId||Date.now()>pre.expires||!scopeSame(a,pre.a)||
      !frame(pre.q,q)||!same(pre.p,p,[...pinFields,'originDistrict','ordinal','worldVersion','processedWorldMs']))return fail('fresh-preselection-required');
    // Consume before any delegated write; cannot replay the same preselection.
    prepared.delete(ticket);resolved=pre.resolved;
    if(!projectionReady(resolved)||!await freshSelection(p,resolved))return fail('preselected-identity-changed');
   }
   if(!exactProvenance(resolved,p))return fail('compact-identity-unverified');
   if(recovery){
    const receipt=await db.prepare(`SELECT npc_cid cid,npc_generation generation,manifest_id manifestId
       FROM world63_formal_encounter_receipts WHERE epoch_id=? AND epoch_at=? AND actor_uid=? AND actor_cid=? AND actor_generation=? AND ordinal=? AND request_id=?`)
      .bind(q.epochId,q.epochAt,a.uid,a.cid,a.generation,input.ordinal,input.requestId).first();
    if(!receipt||!same(receipt,resolved,['cid','generation','manifestId']))return fail('saved-encounter-identity-conflict');
   }
   // Fresh street evidence is not itself an approach or authorization.
   // The original greet owner repeats all physical tests and commits the
   // motion+encounter CAS transaction before calling the C38 identity owner.
   let proof=null;
   async function refresh(next,uid){
    if(!enabled(next)||uid!==a.uid||!scopeSame(a,approved(next))||await authorize(request,next)!==uid)return null;
    const fresh=await readMotionContext(next,uid);if(!qOk(fresh,a))return null;
    const selected={...p,worldVersion:fresh.worldVersion,processedWorldMs:fresh.processedMs},permission=await authorizeIndividualRead(request,next,selected);
    if(permission?.verified!==true||permission.readOnly!==true||!keys(permission.scope,Object.keys(selected))||!same(permission.scope,selected,Object.keys(selected)))return null;
    if(!recovery){
     if(!frame(q,fresh)||!await freshSelection(p,resolved))return null;
     const player=await motionHead(db,fresh,'player',uid),target=await motionHead(db,fresh,'generated-npc',String(input.ordinal));
     if(!originalStreet(player)||!originalStreet(target)||player.cid!==a.cid||player.generation!==a.generation||
       target.cid!==resolved.cid||target.generation!==resolved.generation||target.kind!=='generated-scene-anchor')return null;
    }
    return fresh;
   }
   if(!recovery){
    proof=await scene.readOwnStreetEvidence(request,env);
    if(!proof||proof.receiptKind!=='walk'||proof.arrivalVerified!==false||proof.formalMutationEligible!==false||
       !same(proof,p,['epochId','epochAt','worldVersion'])||proof.processedMs!==p.processedWorldMs||
       proof.uid!==a.uid||proof.cid!==a.cid||proof.generation!==a.generation||!await scene.verifyEvidence(proof,request,env))return fail('fresh-street-walk-evidence-required');
   }
   const fresh=await refresh(env,a.uid);if(!fresh||!frame(q,fresh))return fail('encounter-context-changed');
   if(proof){const h=await motionHead(db,fresh,'player',a.uid);if(h?.requestId!==proof.receiptId||h.seq!==proof.receiptRevision)return fail('street-head-changed');}
   // Sole write delegate. Do not invoke the materializer directly or return
   // the provenance, coordinates, canonical CID, or private archive source.
   entered=true;const result=await motionRuntime.greetFormalNpc(env,a.uid,{ordinal:input.ordinal,requestId:input.requestId},fresh,motionAuthority,{refreshMotionContext:refresh});
   return safeResult(result);
  }catch{return entered?{...fail('encounter-owner-outcome-unavailable'),writes:null,recoverable:true}:fail('isolated-encounter-source-unavailable')}
 }
 return Object.freeze({prepare,greet});
}
