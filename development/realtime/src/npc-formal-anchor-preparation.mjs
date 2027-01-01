// Bounded owner-authorization preparation only, not a spawn/placement API.
// Reuses original formal observer/map, original initialized partition owner,
// and original identity bridge. Current original gateway remains ONE target.
// A separately verified, explicit read-only preview approval is REQUIRED;
// ordinary encounter scope is not approval to enumerate different targets.
import {createVerifiedGeneratedNpcMotionIdentity} from './npc-formal-generated-identity.mjs';
import {npcOriginalAnchorReadContract as C,existingFormalTargetHeadSQL,originalTargetPointOverlapSQL} from './npc-formal-anchor-status.mjs';

export const npcAnchorPreparationAuthority=Symbol('private bounded original NPC anchor approval preparation');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max,xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger),eq=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),sameXY=(a,b)=>xy(a)&&xy(b)&&a[0]===b[0]&&a[1]===b[1];
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const refFields=[...pins,'originDistrict','receiptId','stateId'];
const pinFields=['mode','verified','approvalId','observerScopeApprovalId','uid','cid','generation','epochId','epochAt','topologyHash','issuedRealMs','expiresRealMs','maxCandidates'];
const path='/api/world/world63/society/formal-encounter',maxWave=4;
const strict=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const none=code=>Object.freeze({ok:false,code,readOnly:true,authorizesAnyWrite:false,authorizesPlacement:false,authorizesMovement:false,authorizesAttendance:false,actualPresence:false,completeRegionalClearance:false,writes:0,candidates:[]});
const one=(db,sql,...a)=>db.prepare(sql).bind(...a).first(),bit=(b,i)=>!!(b[i>>3]&(1<<(i%8))),bitmapOK=(b,n)=>b instanceof Uint8Array&&b.length===Math.ceil(n/8);

// Preserve #1507's distinct exact preview pin contract. Its verified flag is
// not authority by itself: caller must additionally check the original
// owner approval over this pin and the exact requested compact receipts.
function previewPinOK(pin,scope,now){
 return Object.isFrozen(pin)&&strict(pin,pinFields)&&pin.mode==='formal-npc-anchor-candidate-preview-v1'&&pin.verified===true&&K(pin.approvalId)&&pin.approvalId!==scope.approvalId&&pin.observerScopeApprovalId===scope.approvalId&&eq(pin,scope,['uid','cid','generation','epochId','epochAt','topologyHash'])&&K(pin.uid)&&K(pin.cid)&&N(pin.generation,1)&&K(pin.epochId)&&N(pin.epochAt,1)&&H(pin.topologyHash)&&N(pin.issuedRealMs)&&N(pin.expiresRealMs,pin.issuedRealMs+1)&&pin.expiresRealMs-pin.issuedRealMs<=21600000&&now>=pin.issuedRealMs&&now<pin.expiresRealMs&&N(pin.maxCandidates,1,12);
}
const refOK=(r,p)=>strict(r,refFields)&&Object.isFrozen(r)&&eq(r,p,['epochId','epochAt'])&&pins.slice(2).every(k=>H(r[k]))&&K(r.originDistrict)&&H(r.receiptId)&&H(r.stateId);
function prepOK(a,s,now){
 return Object.isFrozen(a)&&strict(a,['pin','refs'])&&previewPinOK(a.pin,s,now)&&Array.isArray(a.refs)&&Object.isFrozen(a.refs)&&N(a.refs.length,1,3)&&a.refs.every(r=>refOK(r,a.pin)&&eq(r,a.refs[0],pins))&&new Set(a.refs.map(r=>r.receiptId)).size===a.refs.length&&new Set(a.refs.map(r=>r.stateId)).size===a.refs.length;
}
const samePrep=(a,b)=>eq(a.pin,b.pin,pinFields)&&a.refs.length===b.refs.length&&a.refs.every((r,i)=>eq(r,b.refs[i],refFields));
const partitionFields=[...refFields,'firstOrdinal','lastOrdinal','count','stateHash','sourceDigest','currentOverlayDigest','worldVersion','processedWorldMs','baselineCity'];
function partitionOK(p,r,c){
 return p?.ok===true&&p.contract==='formal-population-simulation-partition-v1'&&p.rightsAuthority===false&&eq(p,r,refFields)&&H(p.stateHash)&&H(p.sourceDigest)&&H(p.currentOverlayDigest)&&N(p.firstOrdinal,1,25000000)&&N(p.lastOrdinal,p.firstOrdinal,25000000)&&N(p.count,1,512)&&p.lastOrdinal-p.firstOrdinal+1===p.count&&p.worldVersion===c.worldVersion&&p.processedWorldMs===c.processedMs&&N(p.baselineCity,0,62)&&[p.initializedBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap,p.activityBitmap].every(b=>bitmapOK(b,p.count));
}
const compactEligible=(p,o)=>{const i=o-p.firstOrdinal;return N(i,0,p.count-1)&&bit(p.initializedBitmap,i)&&bit(p.activityBitmap,i)&&!bit(p.reservedOverlayBitmap,i)&&!bit(p.currentOverlayBitmap,i)};
const rawOK=(x,c)=>x?.source==='explicit-new-generated-scene-spawn-candidate-v1'&&x.actualPresence===false&&x.formalMotionPersisted===false&&x.receiptIssued===false&&x.writes===0&&x.generation===1&&N(x.ordinal,1,25000000)&&K(x.cid)&&K(x.originDistrict)&&eq(x,c,['epochId','epochAt','worldVersion','topologyHash']);
const nearOther=(p,chosen)=>chosen.some(x=>Math.abs(x.preview.position[0]-p[0])<=8&&Math.abs(x.preview.position[1]-p[1])<=8);

export function createNpcAnchorApprovalPreparation({loadOriginalScene,loadOriginalEncounter,readOriginalInitializedPartitions,readAuthority,authorize,readApprovedPreparation,verifyApprovedPreparation,readVerifiedIdentity=createVerifiedGeneratedNpcMotionIdentity(),now=Date.now}={}){
 const ready=[loadOriginalScene,loadOriginalEncounter,readOriginalInitializedPartitions,readAuthority,authorize,readApprovedPreparation,verifyApprovedPreparation,readVerifiedIdentity,now].every(f=>typeof f==='function');
 return Object.freeze({async read(request,env,authority){
  if(authority!==npcAnchorPreparationAuthority||!ready||request?.method!=='GET'||!env?.XILE_DB?.prepare)return none('preparation-private-owner-required');
  try{
   const uri=new URL(request.url),s=C.readOriginalScope(env);
   if(!s||uri.pathname!==path||uri.search||request.headers.get('X-Xile-Map-Mode')!=='national-63'||await authorize(request,env)!==s.uid)return none('original-approved-observer-required');
   // Request input never contains a preview pin, target ordinal or scope. A
   // verified existing separate owner approval supplies exact refs in-private.
   const approval=await readApprovedPreparation(env,s);
   if(!prepOK(approval,s,now())||await verifyApprovedPreparation(env,approval,s)!==true)return none('separate-preview-approval-unavailable');
   const [scene,motion]=await Promise.all([loadOriginalScene(),loadOriginalEncounter()]);
   if(typeof scene?.readFormalMotionContext!=='function'||typeof scene.readFixedInitialSceneCandidate!=='function'||typeof scene.listInitialSceneCandidates!=='function'||typeof scene.formalMotionContextAuthority!=='symbol'||typeof motion?.readVerifiedFormalObserver!=='function'||typeof motion.formalMotionEncounterAuthority!=='symbol')return none('original-owners-unavailable');
   // The packed current owner supplies a private, bounded read closure;
   // the raw initializer, its private authority Symbol and write methods never
   // leave the lexical current-segment owner.
   const db=env.XILE_DB,ctx=async()=>scene.readFormalMotionContext(env,s.uid,await readAuthority(env,s.uid),scene.formalMotionContextAuthority),ob=(c,preview)=>motion.readVerifiedFormalObserver(db,s.uid,c,motion.formalMotionEncounterAuthority,preview),
    parts=async c=>{const refs=approval.refs;
     const rows=await readOriginalInitializedPartitions(env,refs,c);
     if(!Array.isArray(rows)||rows.length!==refs.length||!rows.every((p,i)=>partitionOK(p,approval.refs[i],c)))return null;
     const ranges=rows.slice().sort((x,y)=>x.firstOrdinal-y.firstOrdinal);return ranges.every((r,i)=>!i||ranges[i-1].lastOrdinal<r.firstOrdinal)?rows:null;
    },head=o=>one(db,existingFormalTargetHeadSQL,s.epochId,s.epochAt,o),overlap=p=>one(db,originalTargetPointOverlapSQL,s.epochId,s.epochAt,...p),
    fixed=(c,o,ordinal)=>scene.readFixedInitialSceneCandidate(env,c,{observer:o,ordinal,previewOnly:true},scene.formalMotionContextAuthority);
   const c=await ctx();if(!C.frameValid(c,s,now()))return none('original-current-frame-unavailable');
   const partitions=await parts(c);if(!partitions)return none('original-initialized-compact-receipts-unverified');
   // R1244 original list MUST consume the actual fresh original motion
   // receipt, not a fabricated hold or a persisted-observer preview.
   const fresh=await ob(c,false),previewObserver=await ob(c,true);
   if(!C.goodObserver(fresh,c,'server-owned-motion-receipt')||!C.goodObserver(previewObserver,c)||!C.observerSame(fresh,previewObserver))return none('original-fresh-observer-required-for-list');
   const list=await scene.listInitialSceneCandidates(env,c,{observer:fresh},scene.formalMotionContextAuthority);
   if(!Array.isArray(list)||list.length>12||!list.every(x=>rawOK(x,c))||new Set(list.map(x=>x.ordinal)).size!==list.length||new Set(list.map(x=>x.cid)).size!==list.length)return none('original-bounded-list-unverified');
   // Only candidates already in the separately approved exact compact refs.
   // Read up to four per preparation, never scan the population or fill from a
   // model/reference list. More require the next separately verified scope.
   const eligible=list.map(x=>({x,p:partitions.find(p=>p.originDistrict===x.originDistrict&&compactEligible(p,x.ordinal))})).filter(v=>v.p).slice(0,Math.min(maxWave,approval.pin.maxCandidates));
   const attempts=await Promise.all(eligible.map(async({x,p})=>{
    const q={...Object.fromEntries(pins.map(k=>[k,p[k]])),originDistrict:p.originDistrict,ordinal:x.ordinal,receiptId:p.receiptId,stateId:p.stateId,worldVersion:c.worldVersion},i=await readVerifiedIdentity(env,q);
    if(!C.identityOK(i,q,c)||i.cid!==x.cid||await head(x.ordinal))return null;
    const f=await fixed(c,previewObserver,x.ordinal);
    if(!C.fixedPreviewOK(f,i,c,previewObserver)||await overlap(f.position))return null;
    return {q,i,preview:f};
   }));
   const chosen=[];for(const r of attempts)if(r&&!nearOther(r.preview.position,chosen))chosen.push(r);
   const latest=await ctx(),scope2=C.readOriginalScope(env),approval2=scope2?await readApprovedPreparation(env,scope2):null;
   if(!C.frameValid(latest,s,now())||!C.frameSame(c,latest)||!C.scopeSame(s,scope2)||!prepOK(approval2,s,now())||!samePrep(approval,approval2)||await verifyApprovedPreparation(env,approval2,scope2)!==true||await authorize(request,env)!==s.uid)return none('original-frame-or-preview-approval-changed');
   const refreshed=await parts(latest),obs2=await ob(latest,true);
   // Final persisted read is only continuity of the same genuine observer:
   // never upgrade it to freshness or placement approval.
   if(!refreshed||!refreshed.every((p,i)=>eq(p,partitions[i],partitionFields))||!C.goodObserver(obs2,latest)||!C.observerSame(previewObserver,obs2))return none('original-compact-or-observer-changed');
   const verified=[];
   for(const r of chosen){
    const p=refreshed.find(p=>p.receiptId===r.q.receiptId);
    if(!p||!compactEligible(p,r.q.ordinal)||await head(r.q.ordinal))continue;
    const second=await fixed(latest,obs2,r.q.ordinal);
    if(!C.fixedPreviewOK(second,r.i,latest,obs2)||second.candidateKey!==r.preview.candidateKey||!sameXY(second.position,r.preview.position)||await overlap(second.position)||await head(r.q.ordinal)||nearOther(second.position,verified))continue;
    verified.push(r);
   }
   // Candidate checks themselves are asynchronous. Re-read exactly the
   // original bounded compact proofs and persisted observer after them,
   // then re-read the actual authoritative frame LAST. A same old local
   // object is not evidence that the world remained unchanged.
   const finalParts=await parts(latest),finalObserver=await ob(latest,true);
   if(!finalParts||!finalParts.every((p,i)=>eq(p,partitions[i],partitionFields))||
      !C.goodObserver(finalObserver,latest)||!C.observerSame(obs2,finalObserver))return none('original-compact-or-observer-changed');
   const scope3=C.readOriginalScope(env),approval3=scope3?await readApprovedPreparation(env,scope3):null;
   if(!C.scopeSame(scope3,s)||!prepOK(approval3,s,now())||!samePrep(approval,approval3)||await verifyApprovedPreparation(env,approval3,scope3)!==true||await authorize(request,env)!==s.uid)return none('original-authority-expired-or-session-changed');
   const final=await ctx();
   if(env.XILE_DB!==db||!C.scopeSame(C.readOriginalScope(env),s)||!prepOK(approval3,s,now())||
      !C.frameValid(final,s,now())||!C.frameSame(latest,final))return none('original-frame-or-preview-approval-changed');
   const candidates=verified.map(({q})=>Object.freeze({ordinal:q.ordinal,originDistrict:q.originDistrict,compactReceiptId:q.receiptId,stateId:q.stateId,candidateOnly:true,formalPresence:false,positionPersisted:false,requiresSeparateExactTargetApproval:true,requiresOriginalPlacementOwner:true,requiresCompleteRegionalClearance:true,requiresSeparateMotionGrant:true}));
   return Object.freeze({ok:true,code:'bounded-original-target-authorization-preparation-only',readOnly:true,writes:0,authorizesAnyWrite:false,authorizesPlacement:false,authorizesMovement:false,authorizesAttendance:false,actualPresence:false,completeRegionalClearance:false,candidateOnly:true,originalPlacementScopeUnchanged:true,moreRequiresSeparateReview:true,candidates:Object.freeze(candidates)});
  }catch{return none('original-preparation-source-unavailable')}
 }});
}

// The host's original current-segment factory can be composed once with this
// private binding. A failed/missing bind never substitutes a different owner;
// no raw read function or token is exposed on the consumer. The existing
// preparation still enforces its own separate exact preview authorization.
// This is a private source composition API, not a route registration.
export function createNpcAnchorPreparationPrivateBinding(options={}){
 if(!options||Object.hasOwn(options,'readOriginalInitializedPartitions')||!['loadOriginalScene','loadOriginalEncounter','readAuthority','authorize','readApprovedPreparation','verifyApprovedPreparation'].every(k=>typeof options[k]==='function'))throw TypeError('private composition requires original scene, session and separate approval owner');
 let readOriginal=null;
 const owner=createNpcAnchorApprovalPreparation({...options,readOriginalInitializedPartitions:(env,refs,frame)=>readOriginal?readOriginal(env,refs,frame):null});
 return Object.freeze({
  bindPrivateNpcAnchorPreparation(read){if(readOriginal||typeof read!=='function')return false;readOriginal=read;return true;},
  read(request,env,authority){return readOriginal?owner.read(request,env,authority):Promise.resolve(none('original-current-owner-not-bound'));}
 });
}
