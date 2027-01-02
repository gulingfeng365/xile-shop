// Private, source-only preflight on the ORIGINAL approved formal encounter
// target. Does not install a route, open an encounter, grant motion, place an
// NPC, expose coordinates, or write data. Requires original current owners.
import {createVerifiedGeneratedNpcMotionIdentity} from './npc-formal-generated-identity.mjs';
import {npcRoutineGrantProposalAuthority} from './npc-formal-life-grant-proposal.mjs';

export const npcExistingTargetAnchorReadAuthority=Symbol('private original target anchor readiness');
export const existingFormalTargetHeadSQL=`SELECT h.cid,h.generation,h.seq,h.last_request lastRequest,h.topology_hash topologyHash,h.x,h.y,h.real_ms realMs,h.world_ms worldMs,h.world_version worldVersion,r.kind,r.payload_hash receiptHash
 FROM world63_formal_motion_heads h LEFT JOIN world63_formal_motion_receipts r
 ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.cid,r.generation,r.request_id,r.expected_seq+1,r.x,r.y,r.topology_hash,r.world_ms,r.real_ms,r.world_version)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.last_request,h.seq,h.x,h.y,h.topology_hash,h.world_ms,h.real_ms,h.world_version)
 WHERE h.epoch_id=?1 AND h.epoch_at=?2 AND h.subject_kind='generated-npc' AND h.subject_key=CAST(?3 AS TEXT)`;
export const originalTargetPointOverlapSQL=`SELECT 1 ok FROM world63_formal_motion_heads INDEXED BY world63_formal_motion_scene_index WHERE epoch_id=?1 AND epoch_at=?2 AND subject_kind IN ('player','generated-npc') AND x BETWEEN ?3-4 AND ?3+4 AND y BETWEEN ?4-4 AND ?4+4 LIMIT 1`;
const path='/api/world/world63/society/formal-encounter',mode='owner-approved-formal-encounter-v1';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max,xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger),eq=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]),sameXY=(a,b)=>xy(a)&&xy(b)&&a[0]===b[0]&&a[1]===b[1];
const pins=['manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const scopeFields=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'];
const frameFields=['source','uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];
const staticFields=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];
const headFields=['cid','generation','seq','lastRequest','topologyHash','x','y','realMs','worldMs','worldVersion','kind','receiptHash'];
const result=(ok,code,more={})=>Object.freeze({ok,code,source:'existing-original-target-anchor-readiness-v1',readOnly:true,writes:0,authorizesAnyWrite:false,authorizesPlacement:false,authorizesMovement:false,authorizesAttendance:false,authorizesPurchase:false,publicPresenceAuthority:false,...more});
function readOriginalScope(env){
 if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE!==mode)return null;
 try{
  // Same exact fields and owner enable flag as the current original gateway.
  // The gate is not widened, and this read never supplies a new target.
  const s=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);
  return s&&Object.keys(s).length===scopeFields.length&&scopeFields.every(k=>Object.hasOwn(s,k))&&K(s.approvalId)&&K(s.uid)&&K(s.cid)&&N(s.generation,1)&&K(s.epochId)&&N(s.epochAt,1)&&xy(s.anchorPosition)&&H(s.topologyHash)&&N(s.targetOrdinal,1,25000000)?s:null;
 }catch{return null}
}
const scopeMatches=(s,q)=>s&&s.approvalId===q.encounterApprovalId&&s.targetOrdinal===q.ordinal&&eq(s,q,['epochId','epochAt','topologyHash']);
const scopeSame=(a,b)=>eq(a,b,scopeFields.filter(k=>k!=='anchorPosition'))&&sameXY(a.anchorPosition,b.anchorPosition);
const frameValid=(c,s,now)=>c?.source==='formal-motion-context-v2'&&c.uid===s.uid&&c.actorCid===s.cid&&c.actorGeneration===s.generation&&eq(c,s,['epochId','epochAt','topologyHash'])&&N(c.worldVersion,1)&&N(c.processedMs,c.epochAt)&&N(c.worldMs,c.processedMs)&&c.worldMs-c.processedMs<=300000&&N(c.nowMs,0,now)&&now-c.nowMs<=8000&&c.clockRunning===true&&!!c.map?.at;
const frameSame=(a,b)=>eq(a,b,frameFields)&&a.clockRunning===true&&b.clockRunning===true&&b.nowMs>=a.nowMs&&b.worldMs>=a.worldMs&&(a.staticMotionFence===undefined||b.staticMotionFence===undefined?a.staticMotionFence===b.staticMotionFence:eq(a.staticMotionFence,b.staticMotionFence,staticFields));
const goodObserver=(o,c,source='server-owned-motion-preview')=>o?.source===source&&o.room==='street'&&eq(o,c,['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','topologyHash'])&&xy(o.position)&&N(o.receiptRevision)&&K(o.receiptId);
const observerSame=(a,b)=>eq(a,b,['uid','actorCid','actorGeneration','epochId','epochAt','topologyHash','receiptRevision','receiptId'])&&sameXY(a.position,b.position);
const identityOK=(i,q,c)=>i?.verified===true&&i.source==='formal-generated-motion-identity-v1'&&i.active===true&&i.canonicalOverlay===false&&eq(i,q,['epochId','epochAt','originDistrict','ordinal','receiptId','stateId'])&&i.worldVersion===c.worldVersion&&i.generation===1&&K(i.cid);
const identitySame=(a,b)=>eq(a,b,['cid','generation','epochId','epochAt','originDistrict','ordinal','receiptId','stateId','worldVersion']);
const validCurrentPoint=(p,h,i,c,now)=>p?.source==='authoritative-scene-read'&&p.formalPresence===true&&p.positionAuthority==='formal-motion-owner'&&eq(p,i,['cid','generation'])&&p.lastRequest===h.lastRequest&&p.seq===h.seq&&p.topologyHash===c.topologyHash&&h.topologyHash===c.topologyHash&&h.cid===i.cid&&h.generation===i.generation&&p.worldVersion===h.worldVersion&&p.worldMs===h.worldMs&&N(h.worldVersion,1,c.worldVersion)&&N(h.worldMs,c.epochAt,c.worldMs)&&N(h.realMs,0,now)&&sameXY(p.position,[h.x,h.y])&&H(h.receiptHash)&&['generated-scene-anchor','walk','hold'].includes(h.kind);
const fixedPreviewOK=(p,i,c,o)=>p?.source==='explicit-new-generated-scene-spawn-candidate-v1'&&p.anchorBasis==='fixed-approved-public-model-origin'&&p.previewOnly===true&&p.actualPresence===false&&p.formalMotionPersisted===false&&p.receiptIssued===false&&p.writes===0&&eq(p,i,['ordinal','cid','generation','originDistrict'])&&eq(p,c,['epochId','epochAt','worldVersion','topologyHash'])&&H(p.candidateKey)&&p.receiptId==='candidate:'+p.candidateKey&&xy(p.position)&&c.resolveDistrict?.(p.position)===i.originDistrict&&c.resolveCity?.(p.position)===o.city&&Math.hypot(p.position[0]-o.position[0],p.position[1]-o.position[1])<=420;
const one=(db,sql,...a)=>db.prepare(sql).bind(...a).first();

export function createNpcExistingTargetAnchorReadiness({loadOriginalScene,loadOriginalEncounter,readAuthority,authorize,readVerifiedIdentity=createVerifiedGeneratedNpcMotionIdentity(),proposal,now=Date.now}={}){
 // Host supplies only the exact current original scene/encounter capability,
 // authority and session readers already used by the formal encounter gateway.
 const ready=[loadOriginalScene,loadOriginalEncounter,readAuthority,authorize,readVerifiedIdentity,now].every(f=>typeof f==='function');
 return Object.freeze({async read(request,env,q,authority){
  if(authority!==npcExistingTargetAnchorReadAuthority||!ready||!env?.XILE_DB?.prepare||request?.method!=='GET'||!q||!N(q.ordinal,1,25000000)||!K(q.encounterApprovalId)||!K(q.epochId)||!N(q.epochAt,1)||!H(q.topologyHash)||!K(q.originDistrict)||!H(q.receiptId)||!H(q.stateId)||!pins.every(k=>H(q[k])))return result(false,'original-target-read-authority-required');
  try{
   const url=new URL(request.url),s=readOriginalScope(env);
   if(url.pathname!==path||url.search||request.headers.get('X-Xile-Map-Mode')!=='national-63'||!scopeMatches(s,q)||await authorize(request,env)!==s.uid)return result(false,'original-approved-target-or-session-required');
   const [scene,motion]=await Promise.all([loadOriginalScene(),loadOriginalEncounter()]);
   if(typeof scene?.readFormalMotionContext!=='function'||typeof scene?.readFixedInitialSceneCandidate!=='function'||typeof scene.formalMotionContextAuthority!=='symbol'||typeof motion?.readVerifiedFormalObserver!=='function'||typeof motion?.readFormalScenePosition!=='function'||typeof motion.formalMotionEncounterAuthority!=='symbol')return result(false,'original-owner-capability-unavailable');
   const db=env.XILE_DB,ctx=async()=>scene.readFormalMotionContext(env,s.uid,await readAuthority(env,s.uid),scene.formalMotionContextAuthority),ob=c=>motion.readVerifiedFormalObserver(db,s.uid,c,motion.formalMotionEncounterAuthority,true),head=()=>one(db,existingFormalTargetHeadSQL,q.epochId,q.epochAt,q.ordinal),position=c=>motion.readFormalScenePosition(db,c,'generated-npc',String(q.ordinal),motion.formalMotionEncounterAuthority),fixed=(c,o)=>scene.readFixedInitialSceneCandidate(env,c,{observer:o,ordinal:q.ordinal,previewOnly:true},scene.formalMotionContextAuthority),overlap=p=>one(db,originalTargetPointOverlapSQL,q.epochId,q.epochAt,...p);
   const c=await ctx();if(!frameValid(c,s,now())||(q.worldVersion!==undefined&&q.worldVersion!==c.worldVersion))return result(false,'original-current-world-unavailable');
   const o=await ob(c);if(!goodObserver(o,c))return result(false,'original-persisted-observer-required');
   const iq={...q,worldVersion:c.worldVersion},i=await readVerifiedIdentity(env,iq);if(!identityOK(i,iq,c))return result(false,'original-nonoverlay-compact-identity-required');
   const h=await head();
   let code,authoritativeHeadVerified=false,proposalAvailable=false,preview=null,privateProposal=null;
   if(h){
    const p=await position(c);
    if(!validCurrentPoint(p,h,i,c,now()))return result(false,'existing-head-not-current-or-unverified');
    authoritativeHeadVerified=true;code=h.seq===0&&h.kind==='generated-scene-anchor'?'original-anchor-present':'original-motion-head-present';
    if(code==='original-anchor-present'&&proposal?.read&&proposal?.isPrivateFreshProposal){
     privateProposal=await proposal.read(env,iq,npcRoutineGrantProposalAuthority);
     proposalAvailable=privateProposal?.ok===true&&proposal.isPrivateFreshProposal(privateProposal,npcRoutineGrantProposalAuthority)===true&&eq(privateProposal.privateEvidence,iq,['epochId','epochAt','ordinal','stateId','topologyHash','worldVersion'])&&privateProposal.privateEvidence?.cid===i.cid&&privateProposal.privateEvidence?.anchorReceipt===h.lastRequest&&privateProposal.privateEvidence?.activityReceipt===q.receiptId;
    }
   }else{
    // R1244 listInitialSceneCandidates still requires a *fresh* original
    // motion receipt. Do not borrow #1507's candidate-list modification or
    // promote a preview to that receipt: the exact fixed target already
    // supports genuine persisted-observer preview.
    const f=await fixed(c,o);
    if(fixedPreviewOK(f,i,c,o)&&!await overlap(f.position)){preview=f;code='fixed-preview-separate-placement-approval-required'}
    else code='no-eligible-fixed-preview';
   }
   const latest=await ctx(),session=await authorize(request,env),scope2=readOriginalScope(env);
   if(session!==s.uid||!scopeMatches(scope2,q)||!scopeSame(scope2,s)||!frameValid(latest,s,now())||!frameSame(c,latest))return result(false,'original-target-frame-or-session-changed');
   const o2=await ob(latest),i2=await readVerifiedIdentity(env,iq),h2=await head();
   if(!goodObserver(o2,latest)||!observerSame(o,o2)||!identityOK(i2,iq,latest)||!identitySame(i,i2)||(h?!eq(h,h2,headFields):!!h2))return result(false,'target-observer-identity-or-head-changed');
   if(preview){const f2=await fixed(latest,o2);if(!fixedPreviewOK(f2,i2,latest,o2)||f2.candidateKey!==preview.candidateKey||!sameXY(f2.position,preview.position)||await overlap(f2.position)||await head())return result(false,'preview-geometry-or-head-changed')}
   if(!frameValid(latest,s,now())||!scopeSame(readOriginalScope(env),s))return result(false,'original-target-scope-expired');
   if(proposalAvailable&&proposal.isPrivateFreshProposal(privateProposal,npcRoutineGrantProposalAuthority)!==true)proposalAvailable=false;
   // Return status only. No CID, UID, position, area list, identity assignment,
   // candidate receipt or grant material can escape this preflight. A preview
   // collision check is only on existing formal heads, not complete clearance.
   return result(true,code,{authoritativeHeadVerified,proposalAvailable,previewFound:!!preview,requiresSeparatePlacementApproval:!h,requiresSeparateMotionGrant:true,completeClearance:false});
  }catch{return result(false,'original-target-source-unavailable')}
 }});
}

// Internal source composition only. Shared exact original owner frame checks
// for the separately authorized read-only preparation wave; not a new route.
export const npcOriginalAnchorReadContract=Object.freeze({readOriginalScope,scopeSame,frameValid,frameSame,goodObserver,observerSame,identityOK,fixedPreviewOK});
