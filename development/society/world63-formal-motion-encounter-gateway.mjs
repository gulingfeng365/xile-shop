// Protected, default-off formal movement/encounter HTTP adapter. Only a
// specifically authorized test scope or a future real arrival owner may start;
// ordinary account/browser coordinates never authorize this owner.
import {readOwnEncounterRecovery,readHistoricalGeneratedSceneStatus,initializeFormalPlayerMotion,stepFormalPlayerMotion,stepExplicitFormalDirection,initializeFormalNpcScene,greetFormalNpc,readFormalScenePosition,readNearbyFormalNpcPositions,readVerifiedFormalObserver,formalMotionEncounterAuthority as A} from './world63-formal-motion-encounter.mjs';
export const formalEncounterPath='/api/world/world63/society/formal-encounter';
const H={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const reply=(body,status=200)=>Response.json(body,{status,headers:H});
const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const keys=(q,allowed)=>q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).length===allowed.length&&allowed.every(k=>Object.hasOwn(q,k));
function approvedScope(env){try{const x=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);return keys(x,['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'])&&S(x.approvalId)&&S(x.uid)&&S(x.cid)&&N(x.generation)&&x.generation>0&&S(x.epochId)&&N(x.epochAt)&&Array.isArray(x.anchorPosition)&&x.anchorPosition.length===2&&x.anchorPosition.every(Number.isSafeInteger)&&/^[0-9a-f]{64}$/.test(x.topologyHash)&&N(x.targetOrdinal)&&x.targetOrdinal>0&&x.targetOrdinal<=25000000?x:null}catch{return null}}
const sameReadFrame=(a,b)=>{
 if(!a||!b||a.clockRunning!==true||b.clockRunning!==true||!N(a.worldMs)||!N(b.worldMs)||b.worldMs<a.worldMs||!N(a.nowMs)||!N(b.nowMs)||b.nowMs<a.nowMs)return false;
 const fields=['source','uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];
 if(!fields.every(k=>a[k]===b[k]))return false;
 const x=a.staticMotionFence,y=b.staticMotionFence;
 if(x===undefined||y===undefined)return x===undefined&&y===undefined;
 return !!x&&!!y&&['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'].every(k=>x[k]===y[k]);
};
export function createFormalEncounterGateway({authorize,readMotionContext,readInitialSceneCandidate,listInitialSceneCandidates=async()=>[],readFixedInitialSceneCandidate=async()=>null}){
 if(typeof authorize!=='function'||typeof readMotionContext!=='function'||typeof readInitialSceneCandidate!=='function')throw Error('formal owner missing');
 return async(request,env)=>{
  const url=new URL(request.url);if(url.pathname!==formalEncounterPath||env.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1')return reply({error:'not-open'},404);
  const allowed=approvedScope(env);if(!allowed||!env.XILE_DB?.prepare)return reply({error:'not-open'},404);
  if(url.search||request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({error:'invalid-scope'},400);
  const uid=await authorize(request,env);if(typeof uid!=='string')return uid;if(uid!==allowed.uid)return reply({error:'not-authorized'},403);
  const q=await readMotionContext(env,uid);if(!q||q.epochId!==allowed.epochId||q.epochAt!==allowed.epochAt||q.topologyHash!==allowed.topologyHash||q.actorCid!==allowed.cid||q.actorGeneration!==allowed.generation)return reply({error:'current-motion-scope-unavailable'},503);
  if(request.method==='GET'){const historicalNpc=await readHistoricalGeneratedSceneStatus(env.XILE_DB,q,allowed.targetOrdinal,A),pos=await readFormalScenePosition(env.XILE_DB,q,'player',uid,A),npcs=pos?(await readNearbyFormalNpcPositions(env.XILE_DB,uid,q,A)).filter(x=>x.ordinal===allowed.targetOrdinal):[],observer=pos?await readVerifiedFormalObserver(env.XILE_DB,uid,q,A,true):null,fixed=observer&&!historicalNpc&&!npcs.some(n=>n.ordinal===allowed.targetOrdinal)?await readFixedInitialSceneCandidate(env,q,{observer,ordinal:allowed.targetOrdinal,previewOnly:true}):null,candidates=fixed?[fixed]:[];const pendingEncounter=await readOwnEncounterRecovery(env.XILE_DB,q,uid,allowed.targetOrdinal,A);let confirmed,session;try{confirmed=await readMotionContext(env,uid);session=await authorize(request,env)}catch{return reply({error:'current-motion-scope-unavailable'},503)}if(session!==uid)return reply({error:'session-changed'},401);if(!sameReadFrame(q,confirmed))return reply({error:'scene-changed'},409);return reply({ok:true,scope:'approved-test-only-formal-motion',position:pos,npcs,candidates:candidates.slice(0,12).filter(x=>x.ordinal===allowed.targetOrdinal&&!npcs.some(n=>n.ordinal===x.ordinal)).map(x=>({ordinal:x.ordinal,position:x.position,originDistrict:x.originDistrict,formalPresence:false})),writes:0,...(historicalNpc?{historicalNpc}:{}),pendingEncounter})}
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site'))||request.headers.get('content-type')!=='application/json')return reply({error:'invalid-origin'},403);
  let input;try{const length=request.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>2048))return reply({error:'request-too-large'},413);const reader=request.body?.getReader();if(!reader)return reply({error:'invalid-body'},400);const chunks=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return reply({error:'request-too-large'},413)}chunks.push(value)}const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.byteLength}input=JSON.parse(new TextDecoder().decode(bytes))}catch{return reply({error:'invalid-body'},400)}
  let r;
  if(input?.op==='start'&&keys(input,['op','requestId']))r=await initializeFormalPlayerMotion(env,{uid,requestId:input.requestId},q,{readApprovedAnchor:async a=>a.uid===allowed.uid&&a.cid===allowed.cid&&a.generation===allowed.generation&&a.epochId===allowed.epochId&&a.epochAt===allowed.epochAt?{...a,kind:'approved-test-anchor',receiptId:allowed.approvalId,position:allowed.anchorPosition,topologyHash:allowed.topologyHash}:null,refreshMotionContext:readMotionContext},A);
  else if(input?.op==='step'&&keys(input,['op','requestId','expectedSeq','direction']))r=await (input.direction==='hold'?stepFormalPlayerMotion:stepExplicitFormalDirection)(env,uid,{requestId:input.requestId,expectedSeq:input.expectedSeq,direction:input.direction},q,A);
  else if(input?.op==='place-npc'&&input.ordinal===allowed.targetOrdinal&&keys(input,['op','requestId','ordinal']))r=await initializeFormalNpcScene(env,uid,{requestId:input.requestId,ordinal:input.ordinal},q,{readFixedInitialSceneCandidate:x=>readFixedInitialSceneCandidate(env,x.context??q,x),refreshMotionContext:readMotionContext},A);
  else if(input?.op==='greet'&&input.ordinal===allowed.targetOrdinal&&keys(input,['op','requestId','ordinal']))r=await greetFormalNpc(env,uid,{requestId:input.requestId,ordinal:input.ordinal},q,A,{refreshMotionContext:readMotionContext});
  else return reply({error:'invalid-action'},400);
  return reply(r,r.ok?200:r.receiptSaved||r.recoverable?202:409);
 }
}
