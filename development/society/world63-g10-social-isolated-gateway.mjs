// Explicitly unmounted two-synthetic-player isolation adapter. It reads the
// existing formal identity and motion owners and only writes the independently
// verified isolated receipt store. It does not enable any official path or NPC
// decision, and is not an atomic transaction over the formal database.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {formalMotionContextAuthority,readFormalMotionContext} from './world63-pop-formal-local-scene-feed.mjs';
import {formalMotionEncounterAuthority,readVerifiedFormalObserver} from './world63-formal-motion-encounter.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {createIsolatedSocialStore,g10IsolatedHash,isolatedSocialStoreAuthority} from './world63-g10-social-isolated-store.mjs';

export const isolatedSocialPath='/api/world/world63/society/g10-community-isolated';
const rollout='g10-two-synthetic-participants-v1';
const H={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const reply=(body,status=200)=>Response.json(body,{status,headers:H});
const fail=(code,status=409)=>reply({ok:false,code,isolatedOnly:true},status);
const n=x=>Number.isSafeInteger(x)&&x>=0;
const textKey=x=>typeof x==='string'&&/^[A-Za-z0-9_.:@/-]{1,128}$/.test(x);
const digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const requestKey=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(x);
const plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
const same=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const scopeKeys=['epochId','epochAt','worldVersion','processedMs','topologyHash'];
const memberKeys=['uid','cid','generation'];
const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const personSql="SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?";
const officialContext=async(env,uid)=>readFormalMotionContext(env,uid,await readAuthority(env,uid),formalMotionContextAuthority);
function allowedScope(s,env,now){
 return plain(s)&&s.verified===true&&s.source==='verified-physical-isolation-owner'&&s.approvalType===rollout&&s.syntheticActors===true&&
 s.store===env.G10_SOCIAL_ISOLATED_DB&&s.store!==env.XILE_DB&&s.store?.prepare&&textKey(s.approvalId)&&
 digest(s.isolatedDatabaseIdentity)&&digest(s.formalDatabaseIdentity)&&s.isolatedDatabaseIdentity!==s.formalDatabaseIdentity&&
 textKey(s.epochId)&&n(s.epochAt)&&s.epochAt>0&&digest(s.topologyHash)&&n(s.validUntilRealMs)&&s.validUntilRealMs>now&&
 Array.isArray(s.members)&&s.members.length===2&&s.members.every(p=>plain(p)&&p.synthetic===true&&textKey(p.uid)&&textKey(p.cid)&&n(p.generation)&&p.generation>0)&&
 s.members[0].uid!==s.members[1].uid&&s.members[0].cid!==s.members[1].cid;
}
function contextOK(q,p,s,now){
 return q?.source==='formal-motion-context-v1'&&q.uid===p.uid&&q.actorCid===p.cid&&q.actorGeneration===p.generation&&q.epochId===s.epochId&&q.epochAt===s.epochAt&&q.topologyHash===s.topologyHash&&
 n(q.worldVersion)&&q.worldVersion>0&&n(q.processedMs)&&q.processedMs>=s.epochAt&&n(q.worldMs)&&q.worldMs>=q.processedMs&&
 n(q.nowMs)&&q.nowMs<=now&&now-q.nowMs<=2500&&q.clockRunning===true&&typeof q.map?.at==='function';
}
function segmentClear(map,a,b){
 const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
 if(length>155)return false;
 try{
  const steps=Math.max(1,Math.ceil(length/2));
  for(let i=0;i<=steps;i++){
   const x=Math.round(a[0]+(b[0]-a[0])*i/steps),y=Math.round(a[1]+(b[1]-a[1])*i/steps),tile=map.at(x,y);
   if(!tile||tile.lake||tile.water||tile.network?.tunnel||blocker('street',x,y,map,true)||pedestrianRoadPlace(tile,x,y)==='road')return false;
  }
  return true;
 }catch{return false}
}
async function participant(env,p,q,observe){
 const saved=await one(env.XILE_DB,personSql,p.uid),r=JSON.parse(saved?.body??'null');
 if(!plain(r)||r.cid!==p.cid||r.generation!==p.generation||!n(saved.revision)||r.deceased||r.suspended)return null;
 const id={actorKey:p.uid,cid:p.cid,generation:p.generation,kind:'player'};
 const obs=await observe(env.XILE_DB,p.uid,q,formalMotionEncounterAuthority);
 const verified=obs?.source==='server-owned-motion-receipt'&&obs.uid===p.uid&&obs.actorCid===p.cid&&obs.actorGeneration===p.generation&&
  obs.epochId===q.epochId&&obs.epochAt===q.epochAt&&obs.worldVersion===q.worldVersion&&obs.topologyHash===q.topologyHash&&
  obs.room==='street'&&Array.isArray(obs.position)&&obs.position.length===2&&obs.position.every(Number.isSafeInteger)&&
  n(obs.receiptRevision)&&textKey(obs.receiptId);
 const presence=verified?{...id,verified:true,room:'street',vehicle:false,x:obs.position[0],y:obs.position[1],observedRealMs:q.nowMs}:null;
 // Never project the raw role body, motion evidence or identity keys.
 return {subject:{...id,verified:true,record:r,presence},obs:verified?obs:null,revision:saved.revision,recordHash:await g10IsolatedHash(saved.body)};
}
function commandOK(x){
 if(!plain(x)||!requestKey(x.request))return false;
 const offer=x.op==='offer';
 const fields=offer?['op','request','kind']:['op','request','offer'];
 return Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k))&&
  (offer?['accompany','deescalate'].includes(x.kind):['accept','decline','withdraw','confirm','stop'].includes(x.op)&&requestKey(x.offer));
}
async function limitedJSON(request){
 const size=request.headers.get('content-length');
 if(size!==null&&!(/^\d+$/.test(size)&&Number(size)<=1024))return null;
 const reader=request.body?.getReader();if(!reader)return null;
 try{
  let count=0,out='';const decode=new TextDecoder('utf-8',{fatal:true});
  for(;;){const {done,value}=await reader.read();if(done)break;count+=value.length;
   if(count>1024){await reader.cancel();return null;}
   out+=decode.decode(value,{stream:true});
  }
  out+=decode.decode();return JSON.parse(out);
 }catch{return null}
}
function proof(actor,peer,command,clock){
 return {verified:true,actorKey:actor.actorKey,cid:actor.cid,generation:actor.generation,actorKind:'player',
  peerActorKey:peer.actorKey,peerCid:peer.cid,peerGeneration:peer.generation,peerKind:'player',source:'game-session',
  epochId:clock.epochId,epochAt:clock.epochAt,op:command.op,request:command.request,kind:command.kind,
  offer:command.offer,observedRealMs:clock.realMs};
}
function priorState(head){return head===null?{offer:null,revision:null,digest:null}:{offer:head.offer,revision:head.revision,digest:head.digest}}
const samePrior=(a,b)=>same(a,b,['offer','revision','digest']);
const partyKeys=['actorKey','cid','generation','kind'];
const stages=new Set(['pending','active','declined','withdrawn','stopped','completed','expired']);
const ops=new Set(['accept','decline','withdraw','confirm','stop']);
function safeView(v){
 if(!plain(v)||!requestKey(v.offer)||!['accompany','deescalate'].includes(v.kind)||!stages.has(v.stage)||!['incoming','outgoing'].includes(v.direction)||
    typeof v.ownConfirmed!=='boolean'||typeof v.counterpartConfirmed!=='boolean'||!Array.isArray(v.availableActions)||v.availableActions.length>2||
    new Set(v.availableActions).size!==v.availableActions.length||!v.availableActions.every(x=>ops.has(x)))return null;
 return {offer:v.offer,kind:v.kind,stage:v.stage,direction:v.direction,ownConfirmed:v.ownConfirmed,counterpartConfirmed:v.counterpartConfirmed,availableActions:[...v.availableActions]};
}
function pairBound(next,actor,peer,command,clock){
 const from=same(next?.from,actor,partyKeys),to=same(next?.to,actor,partyKeys),side=from?'from':to?'to':null,
  last=next?.receipts?.at(-1);
 return !!side&&same(side==='from'?next.to:next.from,peer,partyKeys)&&last?.side===side&&last.request===command.request&&last.op===command.op&&
  next.epochId===clock.epochId&&next.epochAt===clock.epochAt&&next.lastWorldMs===clock.worldMs&&next.updatedAt===clock.realMs&&
  (command.op==='offer'?next.kind===command.kind:next.offer===command.offer);
}
const readKeys=['epochId','epochAt','worldVersion','processedMs','topologyHash'];
const motionKey=x=>x.obs?[x.obs.receiptId,x.obs.receiptRevision,x.obs.position]:null;
function receiptForActor(head,actor,command){
 return head?.state?.receipts?.some(r=>r.request===command.request&&r.side===(actor.actorKey===head.state.from?.actorKey?'from':'to'))===true;
}

/**
 * The host passes the exact #1081 module; no reconstructed planner is included.
 * verifyIsolation is a TRUSTED infrastructure owner: it must verify physical
 * DB identities/binding and the dedicated synthetic test scope afresh (not JS
 * object inequality only). No public client supplies these data. The exported
 * gateway is intentionally not mounted anywhere in the repository.
 */
export function createIsolatedSocialGateway({protocol,verifyIsolation,authorize=authorizeWorld63,
 readMotionContext=officialContext,observe=readVerifiedFormalObserver,now=()=>Date.now()}={}){
 if(typeof protocol?.communityRequestAuthority!=='symbol'||typeof protocol?.createCommunityRequestAction!=='function'||
    typeof protocol?.communityRequestView!=='function'||typeof verifyIsolation!=='function'||typeof authorize!=='function'||
    typeof readMotionContext!=='function'||typeof observe!=='function')throw new TypeError('exact consent protocol and trusted isolation owners required');
 const auth=protocol.communityRequestAuthority;
 async function loadContext(request,env){
  const uid=await authorize(request,env);
  if(typeof uid!=='string')return {denied:true};
  // An unsigned request cannot trigger the infrastructure owner's proof read.
  const time=now(),s=await verifyIsolation(env);
  if(!n(time)||!allowedScope(s,env,time))return null;
  const me=s.members.find(p=>p.uid===uid);
  if(!me)return {denied:true};
  const peer=s.members.find(p=>p.uid!==uid);
  const q=await readMotionContext(env,me.uid),q2=await readMotionContext(env,peer.uid),at=now();
  if(!n(at)||!allowedScope(s,env,at)||!contextOK(q,me,s,at)||!contextOK(q2,peer,s,at)||!same(q,q2,scopeKeys))return null;
  const a=await participant(env,me,q,observe),b=await participant(env,peer,q2,observe),realMs=now();
  if(!a||!b||!n(realMs)||!allowedScope(s,env,realMs)||realMs-at>2000||
     !contextOK(q,me,s,realMs)||!contextOK(q2,peer,s,realMs))return null;
  const close=!!(a.obs&&b.obs&&a.obs.city===b.obs.city&&segmentClear(q.map,a.obs.position,b.obs.position));
  if(!close){a.subject.presence=null;b.subject.presence=null;}
  const ordered=s.members.map(x=>memberKeys.map(k=>x[k])).sort((x,y)=>x[0].localeCompare(y[0]));
  const slot=await g10IsolatedHash([rollout,s.approvalId,s.isolatedDatabaseIdentity,s.formalDatabaseIdentity,s.epochId,s.epochAt,s.topologyHash,ordered]);
  const actorKey=await g10IsolatedHash([slot,me.uid,me.cid,me.generation]);
  const snapshot=await g10IsolatedHash([slot,...readKeys.map(k=>q[k]),me.uid,a.revision,a.recordHash,motionKey(a),peer.uid,b.revision,b.recordHash,motionKey(b),close]);
  const store=createIsolatedSocialStore({db:s.store,formalDb:env.XILE_DB,slot},isolatedSocialStoreAuthority);
  const head=await store.read();
  const clock={verified:true,epochId:q.epochId,epochAt:q.epochAt,worldMs:q.processedMs,realMs,paused:false};
  return {actor:a.subject,peer:b.subject,clock,close,slot,actorKey,snapshot,store,head};
 }
 return async function fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!==isolatedSocialPath||env?.WORLD63_G10_SOCIAL_ISOLATED!==rollout||!env?.XILE_DB?.prepare||!env?.G10_SOCIAL_ISOLATED_DB?.prepare||
     env.G10_SOCIAL_ISOLATED_DB===env.XILE_DB)return fail('not-open',404);
  if(url.search||request.headers.get('X-Xile-Map-Mode')!=='national-63')return fail('invalid-scope',400);
  if(!['GET','POST'].includes(request.method))return fail('invalid-method',405);
  if(['cross-site','same-site'].includes(request.headers.get('sec-fetch-site'))||
     request.method==='POST'&&(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json'))return fail('invalid-origin',403);
  let command=null;
  if(request.method==='POST'){command=await limitedJSON(request);if(!commandOK(command))return fail('invalid-action',400);}
  try{
   const loaded=await loadContext(request,env);
   if(loaded?.denied)return fail('not-authorized',403);
   if(!loaded)return fail('scope-unavailable',503);
   const ownView=loaded.head===null?null:safeView(protocol.communityRequestView(auth,loaded.head.state,loaded.actor,loaded.clock));
   if(loaded.head!==null&&!ownView)return fail('scope-changed');
   if(request.method==='GET')return reply({ok:true,isolatedOnly:true,nearby:loaded.close,view:ownView});
   if(await loaded.store.hasRequest(loaded.actorKey,command.request)&&!receiptForActor(loaded.head,loaded.actor,command))return fail('request-already-recorded');
   const fence=Object.freeze({snapshot:loaded.snapshot,actorKey:loaded.actorKey,slot:loaded.slot,expected:priorState(loaded.head)});
   const bridge=protocol.createCommunityRequestAction({
    load:async()=>({...loaded,actor:{...loaded.actor,decision:proof(loaded.actor,loaded.peer,command,loaded.clock)},
     prior:loaded.head?.state??null,fence,newOffer:'offer-'+crypto.randomUUID()}),
    commit:async({fence:given,request:requestId,next,expectedOffer,expectedRevision})=>{
     if(given!==fence||requestId!==command.request||expectedOffer!==fence.expected.offer||expectedRevision!==fence.expected.revision||
        !pairBound(next,loaded.actor,loaded.peer,command,loaded.clock))
      return {status:'changed'};
     // Re-authenticate and reread both roles, current world, actual position
     // receipts and the dedicated physical binding before the isolated commit.
     // This is not cross-D1 atomic and gives no authority for formal writes.
     const current=await loadContext(request,env);
     if(!current||current.denied||current.slot!==fence.slot||current.actorKey!==fence.actorKey||
        current.snapshot!==fence.snapshot||!samePrior(priorState(current.head),fence.expected))return {status:'changed'};
     if(['offer','accept','confirm'].includes(command.op)&&!current.close)return {status:'changed'};
     if(current.clock.realMs-loaded.clock.realMs>3500||loaded.head&&current.clock.realMs>=loaded.head.state.expiresAt&&
       ['accept','confirm','decline','withdraw','stop'].includes(command.op))return {status:'changed'};
     return current.store.commit({actorKey:current.actorKey,request:requestId,operation:command.op,expected:fence.expected,next});
    }
   });
   const result=await bridge(auth,null,command);
   if(!result?.ok)return fail(result?.code??'state-unavailable',result?.code==='write-outcome-unconfirmed'?503:409);
   // Return only the existing sanitized planner projection, plus coarse local
   // availability. The caller cannot read other actors, rows, or receipts.
   const publicView=safeView(result.view);if(!publicView)return fail('write-outcome-unconfirmed',503);
   return reply({ok:true,isolatedOnly:true,nearby:loaded.close,code:result.code,changed:result.changed,view:publicView});
  }catch{return fail('isolated-source-unavailable',503)}
 };
}
