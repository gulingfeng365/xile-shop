// Existing event/POP, canonical original motion read and B source readers.
// No routine or movement controller, boarding, reservation, ticket or payment.
import {readFormalScenePosition,formalMotionEncounterAuthority} from '../society/world63-formal-motion-encounter.mjs';
import {createBChoiceRouteReader,applyBRouteChoice,projectBPositionFromOriginalScene,choiceBRouteAuthority as B} from './xl-choice-01-b-route.mjs';
import {createBIntercitySourceReader,applyBIntercitySourceChoice,choiceIntercityAuthority as I} from './xl-choice-01-b-intercity.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {npcChoiceReviewAuthority,reviewCoalescedNpcChoiceBatch,reviewNpcChoiceBatch} from './xl-choice-01-npc-bridge.mjs';
import {npcPopScopeKeys as scopeKeys,npcKey as key,npcNat as nat,npcSame as same,validNpcCheckpoint,readCurrentNpcPopEvent,npcAbortableReadDb} from './xl-choice-01-npc-pop-event.mjs';
export const npcOriginalTransportReadAuthority=Symbol('existing isolated current motion and travel event read owner');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const pt=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const pref=x=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length>0&&Object.entries(x).every(([k,v])=>['durationMs','walkingMetres'].includes(k)&&nat(v)&&v<=100)&&Object.values(x).some(v=>v>0);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const sameScope=(a,b)=>same(a,b,['epochId','worldVersion','worldMs','regionId','actorScope']);
export async function reviewOriginalNpcTransportEvents(events,{db,readOwnedEvent,readTravelNeed,readMotionContext,readCurrentFooting,readOriginalEntrance,readOriginalDestination,readCurrentMapPins,readCurrentDynamicWalkingRoute,readCandidateScope,localService,graphService,intercityService,signal,alreadyCoalesced=false}={},authority){
 if(authority!==npcOriginalTransportReadAuthority||!db?.prepare||[readOwnedEvent,readTravelNeed,readMotionContext,readCurrentFooting,readOriginalEntrance,readOriginalDestination,readCurrentMapPins,readCandidateScope].some(f=>typeof f!=='function')||
    typeof localService?.query!=='function'||typeof localService?.prove!=='function'||typeof localService?.verifyPrior!=='function'||!Array.isArray(events)||events.some(e=>e?.domain!=='transport'))return {ok:false,code:'original-npc-travel-read-owners-required',outcomes:[],writes:0};
 db=npcAbortableReadDb(db,signal);
 // Read a real original current motion head and exact latest receipt; never
 // use nearby/legacy visuals or interpolate a departed role. In v2 the
 // original static release fence is mandatory. v1 is its legacy contract.
 async function currentMotion(q){
  if(signal?.aborted)return null;const context=await readMotionContext(q,{signal});if(signal?.aborted)return null;
  if(!same(context,q,['epochId','epochAt','worldVersion','worldMs'])||context.processedMs!==q.worldMs||context.clockRunning!==true||
     !['formal-motion-context-v1','formal-motion-context-v2'].includes(context.source)||context.source==='formal-motion-context-v2'&&(context.staticMotionFence?.phase!=='active'||context.staticMapRevision!==context.staticMotionFence.staticMapRevision)||!sha(context.topologyHash))return null;
  const h=await readFormalScenePosition(db,context,'generated-npc',q.ordinal,formalMotionEncounterAuthority);
  if(h?.source!=='authoritative-scene-read'||h.positionAuthority!=='formal-motion-owner'||h.formalPresence!==true||h.cid!==q.cid||h.generation!==q.generation||h.worldVersion!==q.worldVersion||h.worldMs!==q.worldMs||h.topologyHash!==context.topologyHash||!nat(h.seq)||!key(h.lastRequest)||!point(h.position))return null;
  if(signal?.aborted)return null;const r=await db.prepare('SELECT cid,generation,expected_seq,kind,source_receipt,world_version,world_ms,topology_hash,x0,y0,x,y,payload_hash FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind=\'generated-npc\' AND subject_key=? AND request_id=?').bind(q.epochId,q.epochAt,String(q.ordinal),h.lastRequest).first();
  if(!r||r.cid!==q.cid||r.generation!==q.generation||r.expected_seq+1!==h.seq||r.world_version!==q.worldVersion||r.world_ms!==q.worldMs||r.topology_hash!==h.topologyHash||!pt([r.x,r.y],h.position)||!sha(r.payload_hash)||await hash([q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,h.lastRequest,r.expected_seq,r.kind,r.source_receipt,[r.x0,r.y0],[r.x,r.y],h.topologyHash])!==r.payload_hash)return null;
  return h;
 }
 async function position(p,scope,asked){
  if(!sameScope(p,scope)||asked!==p.originId)return null;
  const h=await currentMotion(p.q);if(!h||await hash([h.seq,h.lastRequest,h.topologyHash,h.position])!==p.motionPin)return null;
  const [footing,entrance]=await Promise.all([readCurrentFooting({q:p.q,scope,head:h},{signal}),readOriginalEntrance({q:p.q,scope,originId:asked},{signal})]);
  if(signal?.aborted)return null;
  return projectBPositionFromOriginalScene({scope,actor:{authorized:true,scope,id:String(p.q.ordinal),cid:p.q.cid,generation:p.q.generation},
   scene:{source:'authoritative-scene',id:String(p.q.ordinal),cid:p.q.cid,generation:p.q.generation,epochId:scope.epochId,worldVersion:scope.worldVersion,sampleWorldMs:scope.worldMs,sceneRevision:h.seq+1,room:'street',position:h.position},footing,entrance},B);
 }
 const readOwnedDecision=async e=>{
  if(signal?.aborted)return null;
  const x=await readOwnedEvent(e,{signal});if(signal?.aborted)return null;
  if(!validNpcCheckpoint(x,e)||!pref(x.preferences))return null;
  const [member,need]=await Promise.all([readCurrentNpcPopEvent(db,x),readTravelNeed(x.q,{signal})]);
  if(signal?.aborted||!member||need?.committed!==true||need.source!=='isolated-original-npc-travel-need-owner'||!same(need,x.q,scopeKeys)||!key(need.receiptId)||typeof need.seekingTravel!=='boolean'||!key(need.originId))return null;
  const p={...e,ownerVerified:true,roleKind:'npc',ownerReceipt:x.ownerReceipt,processedRevision:x.processedRevision,cooldownUntilWorldMs:x.cooldownUntilWorldMs,needActive:need.seekingTravel,regionId:x.regionId,query:'original-npc-transport-review',preferences:x.preferences,filters:{},q:Object.fromEntries(scopeKeys.map(k=>[k,x.q[k]])),memberRevision:x.memberRevision,memberEventRequestId:x.memberEventRequestId,candidateScopeVersion:x.candidateScopeVersion,needReceipt:need.receiptId,originId:need.originId};
  if(p.processedRevision>=e.revision||p.cooldownUntilWorldMs>e.worldMs||!p.needActive)return p;
  const motion=await currentMotion(p.q);if(!motion)return null;
  return {...p,actorScope:'npc-role:'+await hash([p.q.epochId,p.q.epochAt,p.q.ordinal,p.q.cid,p.q.generation]),motionTopologyHash:motion.topologyHash,motionPin:await hash([motion.seq,motion.lastRequest,motion.topologyHash,motion.position])};
 };
 const reviewed=new Map();
 const createAuthorizedReader=async p=>createChoiceReader({readSnapshot:async({domain,scope,query})=>{
  if(signal?.aborted)return {authorized:false};
  const request={q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId:p.regionId,originId:p.originId,motionPin:p.motionPin};
  const result=await readCandidateScope(request,{signal});
  if(signal?.aborted||result?.authorized!==true||result.complete!==true||result.scopeKind!=='owner-enumerated-exact-destinations'||result.version!==p.candidateScopeVersion||!same(result.q,p.q,scopeKeys)||result.ownerReceipt!==p.ownerReceipt||result.needReceipt!==p.needReceipt||result.originId!==p.originId||result.regionId!==p.regionId||result.motionPin!==p.motionPin||
     !Array.isArray(result.candidates)||result.candidates.length>16||new Set(result.candidates.map(r=>r?.id)).size!==result.candidates.length||
     domain!=='transport'||query!==p.query||!sameScope(scope,p))return {authorized:false};
  const snapshot=canon(result),candidates=structuredClone(result.candidates),options=[],evidencePins=new Map();
  const readCurrentOriginalPosition=({scope,originId})=>position(p,scope,originId);
  const readCurrentOriginalDestination=async({scope,optionId,optionVersion,destinationId})=>{
   if(signal?.aborted||!sameScope(scope,p)||!candidates.some(c=>c.id===optionId&&c.version===optionVersion&&c.destinationId===destinationId))return null;
   return readOriginalDestination({q:p.q,scope,optionId,optionVersion,destinationId,needReceipt:p.needReceipt},{signal});
  };
  const readPins=async({scope,districtIds})=>{if(signal?.aborted)return null;const pins=await readCurrentMapPins({q:p.q,scope,districtIds,motionTopologyHash:p.motionTopologyHash},{signal});return pins?.motionTopologyHash===p.motionTopologyHash?pins:null};
  const route=createBChoiceRouteReader({localService,graphService,readCurrentOriginalPosition,readCurrentOriginalDestination,readCurrentMapPins:readPins,
   ...(typeof readCurrentDynamicWalkingRoute==='function'?{readCurrentDynamicWalkingRoute:q=>signal?.aborted?null:readCurrentDynamicWalkingRoute({...q,actor:p.q,needReceipt:p.needReceipt},{signal})}:{})},B);
  const intercity=intercityService?createBIntercitySourceReader({service:intercityService,readCurrentOriginalPosition,readCurrentOriginalDestination,readCurrentMapPins:readPins},I):null;
  for(const c of candidates){
   if(signal?.aborted)return {authorized:false};
   if(!key(c?.id)||!key(c.version)||!key(c.destinationId)||c.originId!==p.originId||!['walking-graph','intercity-station'].includes(c.kind)||!nat(c.expiresAt)||c.expiresAt<=scope.worldMs)return {authorized:false};
   const base={id:c.id,version:c.version,source:'original-npc-travel-review-only',label:'原出行候选 '+c.id,scope,updatedAt:scope.worldMs,expiresAt:c.expiresAt,availability:'available',metrics:{totalCost:null,durationMs:null}};
   if(c.kind==='walking-graph'){
    const r=await route.readRoute({scope,domain:'transport',optionId:c.id,optionVersion:c.version,originId:c.originId,destinationId:c.destinationId,graphRequired:true},B);
    options.push(applyBRouteChoice({domain:'transport',option:base,route:r},B));
    if(r.ok===true)evidencePins.set(c.id,{proofDigest:r.proofDigest,pathDigest:r.pathDigest});
   }else{
    const r=intercity?await intercity.readIntercitySource({scope,optionId:c.id,optionVersion:c.version,originId:c.originId,destinationId:c.destinationId,lineId:c.lineId,fromStopIndex:c.fromStopIndex,toStopIndex:c.toStopIndex},I):null;
    options.push(applyBIntercitySourceChoice({option:base,evidence:r},I));
    if(r?.ok===true)evidencePins.set(c.id,{proofDigest:r.proofDigest,sourcePathDigest:r.sourcePathDigest});
   }
  }
  if(signal?.aborted)return {authorized:false};const after=await readCandidateScope(request,{signal});if(!eq(canon(after),snapshot))return {authorized:false};
  reviewed.set(p.eventId,{p,options,evidencePins});
  // All static-only or missing dynamic complete journey candidates are
  // uncertainty, not an available fastest option. No ticket/fare inferred.
  if(signal?.aborted)return {authorized:false};
  return {authorized:true,query,scope,version:result.version,complete:options.every(o=>o?.routeStatus==='current-verified'&&o.availability==='available'),options};
 },readCurrentOption:async()=>null},choiceReadAuthority);
 const result=await (alreadyCoalesced?reviewNpcChoiceBatch:reviewCoalescedNpcChoiceBatch)(events,{readOwnedDecision,createAuthorizedReader,signal},npcChoiceReviewAuthority);
 if(!result.ok||signal?.aborted)return result;
 for(const row of result.outcomes){
  const review=reviewed.get(row.eventId);if(!review)continue;
  // Generic bridge rechecks owner on proposal; if not proposed, explicitly
  // verify same owner checkpoint before returning any static observations.
  if(row.status!=='proposal-only'){try{if(!eq(await readOwnedDecision(review.p),review.p))continue}catch{continue}}
  row.sourceReview=review.options.map(o=>({id:o.id,status:o.routeStatus??'unverified',reason:o.reason??null,...(review.evidencePins.get(o.id)??{}),staticRouteMetres:o.metrics.staticRouteMetres??null,stationAccessMetres:o.metrics.stationAccessMetres??null,
   currentWalkingMetres:o.routeStatus==='current-verified'?o.metrics.walkingMetres:null,estimatedDurationMs:o.routeStatus==='current-verified'?o.metrics.durationMs:null,actualTravelTime:null,seatAvailability:null,boardingPermission:null,formalArrival:false,authorizesDeparture:false,authorizesPayment:false}));
 }
 return result;
}
