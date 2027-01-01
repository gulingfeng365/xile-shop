import {createHash} from 'node:crypto';
// Source-only composition of exact official R1244 packed owner or the exact
// #2352 candidate. No route, writes, grants, network, or alternate runtime.
const originalSha='5098abc8db9eb8680cfc7492f8ea5f44ddfa427750e76e5bee80a03055f50ed7';
const anchorCandidateSha='00719b99d877a1834548a8ad85a6bf6651a725d19d8494f4073975234e7f3777';
const oldReaderSha='25c908c5943a1ed8ab7bd5f0aa6926e2140a2f0b6f82bd1890ad09bf1ba86691';
const previousReaderSha='0e70ecb2a672ea4ecb2068ea77d7bbc3090fb8f73fb13561ea1c3059211e2f90';
const newReaderSha='9bb00bafa91595fabb9afb5c6d3a92898d1fb093a54dced020b27dc696ffbc68';
const previousSoloSha='683dd7157e0dcd259a1ae4a7e8ed600b7437e4187a5aed9bb264ab0d6ab9e0a7',previousCombinedSha='7b4031b09befa6079eb5e80712e8e21a0501a1d522046597731b48b9c3a2ba1f';
const nextSoloSha='b69cfee926fffcf500d844d1f4002ec4ac5e2d827743a5b7266f9d84923e1b92',nextCombinedSha='cecb9b43227ccfb7d2d79af70e3fd6cd993efb278e55567d2096a5f9744baa63';
const sha=x=>createHash('sha256').update(x,'utf8').digest('hex');
const once=(s,a,b)=>{const i=s.indexOf(a);if(i<0||i!==s.lastIndexOf(a))throw Error('exact original current owner marker missing');return s.slice(0,i)+b+s.slice(i+a.length)};
const body=s=>s.slice(s.indexOf('export function createSelectedCompactSceneActivityReader'),s.indexOf('// Private compiled-host linkage only.')<0?s.length:s.indexOf('// Private compiled-host linkage only.')).replace('export function ','function ').trim();
const ownerMarker='return Object.freeze({open,advanceWave,inspect,inspectDurable})';
const privateMethod=`
 // Internal model-only evidence for up to four selected compact partitions.
 // Uses the ORIGINAL private signed approval, exact durable baseline, current
 // tick and hash helpers. Does not open/advance a model or change the clock.
 async function readSelectedCurrentHeads(env,parts,q,deadline,authority){
  const out=new Map(),within=()=>N(deadline,1)&&Date.now()<deadline;
  if(authority!==currentSegmentAuthority||!privateScope||!env?.XILE_DB?.batch||!within()||!Array.isArray(parts)||!N(parts.length,1,4)||new Set(parts.map(p=>p.stateId)).size!==parts.length)return out;
  const s=privateScope,db=env.XILE_DB;
  try{
   if(!same(q,s,['epochId','epochAt'])||!N(q.worldVersion,s.baselineWorldVersion)||!N(q.processedWorldMs,s.baselineWorldMs))return out;
   const baseline=await readBaseline(db,s.scopeId,s),at=now();
   if(!rowMatchesScope(baseline,s)||!N(baseline.opened_real_ms,s.issuedRealMs,s.expiresRealMs-1)||!await approved(env,s,at>=s.expiresRealMs?baseline.opened_real_ms:at)||!within())return out;
   const slots=new Map(s.entries.map(e=>[e.receiptId,e]));
   const selected=parts.filter(p=>slots.has(p.receiptId)&&same(p,slots.get(p.receiptId),['stateId','stateHash','initializationApprovalId','initializationApprovalHash']));
   if(!selected.length)return out;
   const rows=await db.batch([db.prepare(worldSQL),...selected.map(p=>db.prepare(headSQL).bind(p.stateId))]);
   if(!within()||rows.length!==selected.length+1||rows[0]?.results?.length!==1)return out;
   const world=rows[0].results[0];
   if(world.epoch_id!==q.epochId||world.epoch_at!==q.epochAt||world.world_version!==q.worldVersion||world.world_ms!==q.processedWorldMs)return out;
   const valid=[];
   for(let i=0;i<selected.length;i++){
    const p=selected[i],e=slots.get(p.receiptId),r=rows[i+1]?.results?.[0];
    if(!r||rows[i+1].results.length!==1||!validPartition(p,s,e,world)||!same(r,{state_id:p.stateId,receipt_id:p.receiptId,state_hash:p.stateHash,activity_approval_id:s.scopeId,approval_hash:s.scopeDigest,overlay_digest:p.currentOverlayDigest},['state_id','receipt_id','state_hash','activity_approval_id','approval_hash','overlay_digest'])||
     !H(r.tick_hash)||!H(r.previous_hash)||!N(r.sequence,e.currentSequence+1)||!N(r.from_world_ms,e.currentThroughWorldMs)||!N(r.through_world_ms,r.from_world_ms+1,Math.min(s.endWorldMs,q.processedWorldMs))||r.through_world_ms-r.from_world_ms>ACTIVITY_MAX_STEP_MS||q.processedWorldMs-r.through_world_ms>86400000||
     !N(r.world_version,s.baselineWorldVersion,q.worldVersion)||!N(r.processed_world_ms,r.through_world_ms,q.processedWorldMs)||!N(r.clock_revision,s.baselineClockRevision)||!N(r.clock_world_ms,Math.max(s.baselineClockWorldMs,r.processed_world_ms),r.processed_world_ms+300000)||!N(r.approved_real_ms,Math.max(s.issuedRealMs,baseline.opened_real_ms),s.expiresRealMs-1)||
     r.active_count!==p.activeSimulatedActors||r.overlay_count!==p.currentOverlayOrdinals.length||r.current_overlay_ordinals!==JSON.stringify(p.currentOverlayOrdinals)||await rowHash(r,CURRENT_SEGMENT_MODE)!==r.tick_hash)continue;
    let counts,ms;try{counts=JSON.parse(r.current_activity_json);ms=JSON.parse(r.activity_ms_json)}catch{continue}
    if(!Array.isArray(counts)||counts.length!==7||!counts.every(n=>N(n))||counts.reduce((a,b)=>a+b,0)!==r.active_count||!Array.isArray(ms)||ms.length!==7||!ms.every(n=>N(n))||ms.reduce((a,b)=>a+b,0)!==r.active_count*(r.through_world_ms-r.from_world_ms))continue;
    const first=r.sequence===e.currentSequence+1;
    if(first&&(r.previous_hash!==(e.currentHash??s.scopeDigest)||r.from_world_ms!==e.currentThroughWorldMs))continue;
    valid.push({p,e,r,first});
   }
   if(!within()||!valid.length)return out;
   const prior=valid.filter(x=>!x.first),previous=prior.length?await db.batch(prior.map(({r})=>db.prepare('SELECT * FROM world63_pop_current_activity_tick_v1 WHERE state_id=? AND sequence=?').bind(r.state_id,r.sequence-1))):[];
   if(!within()||previous.length!==prior.length)return out;
   const verifiedPrior=new Set();
   for(let i=0;i<prior.length;i++){const {r}=prior[i],v=previous[i]?.results?.[0];if(previous[i]?.results?.length===1&&same(v,r,['state_id','receipt_id','state_hash','activity_approval_id','approval_hash'])&&v.sequence===r.sequence-1&&v.through_world_ms===r.from_world_ms&&v.tick_hash===r.previous_hash&&await rowHash(v,CURRENT_SEGMENT_MODE)===v.tick_hash)verifiedPrior.add(r.state_id)}
   if(!within())return out;
   for(const {p,r,first} of valid)if(first||verifiedPrior.has(r.state_id))out.set(p.stateId,Object.freeze({source:'formal-current-segment-selected-head-v1',scopeDigest:s.scopeDigest,stateId:p.stateId,receiptId:p.receiptId,tickHash:r.tick_hash,sequence:r.sequence,throughWorldMs:r.through_world_ms,worldVersion:r.world_version,currentWorldVersion:q.worldVersion,currentProcessedWorldMs:q.processedWorldMs,currentOverlayDigest:p.currentOverlayDigest,projectionCurrent:true,simulationOnly:true,formalPresence:false,rightsAuthority:false}));
   return out;
  }catch{return new Map()}
 }
`;
const hostOwner='const owner=createCurrentModelSegmentOwner({deploymentApproval,privateScope:s,readVerifiedDatabaseIdentity:verifyDatabase,readInitializedPartition:readPartition,readInitializedPartitions:readPartitions,readClock,now});';
const hostLink=`
 if(bindPrivateSelectedCurrentSceneReader!==null){
  if(typeof bindPrivateSelectedCurrentSceneReader!=='function'||bindPrivateSelectedCurrentSceneReader((env,parts,frame,deadline)=>{
   if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||oldWriteScopes.some(k=>!!env[k]&&env[k]!=='disabled'))return Promise.resolve(new Map());
   return owner.readSelectedCurrentHeads(env,parts,frame,deadline,currentSegmentAuthority);
  })!==true)throw Error('private selected current model composition unavailable');
 }`;
export function composeVerifiedSelectedCurrentActivity(original,oldReaderSource,newReaderSource){
 if(typeof original!=='string'||typeof oldReaderSource!=='string'||typeof newReaderSource!=='string'||sha(newReaderSource)!==newReaderSha)throw Error('exact selected-reader sources required');
 const inputSha=sha(original),finish=(candidate,expected)=>{if(sha(candidate)!==expected)throw Error('selected current model source hash mismatch');return candidate};
 // A source branch that has already composed #2361 replaces only the exact
 // old inline reader; preserve both original host hooks and handler bytes.
 if(inputSha===previousSoloSha||inputSha===previousCombinedSha){
  if(sha(oldReaderSource)!==previousReaderSha)throw Error('exact previous #2361 reader required');
  return finish(once(original,body(oldReaderSource),body(newReaderSource)),inputSha===previousSoloSha?nextSoloSha:nextCombinedSha);
 }
 if(![originalSha,anchorCandidateSha].includes(inputSha)||sha(oldReaderSource)!==oldReaderSha)throw Error('exact original official packed and selected-reader sources required');
 let s=once(original,body(oldReaderSource),body(newReaderSource));
 s=once(s,'export function createFormalSelectedCompactSceneActivityReader({loadC38}={})','export function createFormalSelectedCompactSceneActivityReader({loadC38,readCurrentModelHeads=null}={})');
 s=once(s,'createSelectedCompactSceneActivityReader({loadC38,createState:b1,','createSelectedCompactSceneActivityReader({loadC38,currentSegmentSchemaVerified:true,readCurrentModelHeads,createState:b1,');
 s=once(s,ownerMarker,privateMethod+ownerMarker.replace('inspectDurable','inspectDurable,readSelectedCurrentHeads'));
 const factory=inputSha===anchorCandidateSha?'physicalBindingProof=null,bindPrivateNpcAnchorPreparation=null,now=Date.now}={}){':'physicalBindingProof=null,now=Date.now}={}){';
 s=once(s,factory,factory.replace('now=Date.now','bindPrivateSelectedCurrentSceneReader=null,now=Date.now'));
 return finish(once(s,hostOwner,hostOwner+'\n'+hostLink),inputSha===anchorCandidateSha?nextCombinedSha:nextSoloSha);
}
