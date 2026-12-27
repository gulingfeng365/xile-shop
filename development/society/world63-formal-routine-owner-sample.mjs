// Source-only single-NPC sample owner. No autonomous ticker and no anchor creation.
// Public model route is used solely to prove identity; actual motion comes only
// from an existing formal motion head and independently approved movement grant.
import {createFormalRoutineBehavior,formalRoutineBehaviorAuthority} from './world63-formal-routine-behavior.mjs';
import {createFormalRoutineMotionOwner,formalRoutineMotionAuthority} from './world63-formal-routine-motion-candidate.mjs';
import {observeRegionalApproach} from './world63-occupation-commute.mjs';
import {column,row,width,originY} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
export const routineSampleFeed='formal-routine-motion-owner-sample-v1';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society',mode='owner-approved-formal-routine-sample-v1';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const fields=['mode','approvalId','migrationReceipt','grantId','observerUid','ordinal','cid','generation','stateId','receiptId','originDistrict','city','topologyHash','priorMotionReceipt','expectedSeq','issuedRealMs','expiresRealMs',...pins];
const N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l,K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
const eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),strict=(a,ks)=>a&&Object.getPrototypeOf(a)===Object.prototype&&Object.keys(a).length===ks.length&&ks.every(k=>Object.hasOwn(a,k));
const take=(a,ks)=>Object.fromEntries(ks.map(k=>[k,a[k]]));
const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),v=>v.toString(16).padStart(2,'0')).join('');
export const routineSampleScopeDigest=s=>hash([mode,...fields.map(k=>s[k])]);
export async function parseRoutineSampleScope(raw,now=Date.now()){
 try{const s=JSON.parse(raw);if(!strict(s,[...fields,'scopeDigest'])||s.mode!==mode||![s.approvalId,s.migrationReceipt,s.grantId,s.observerUid,s.cid,s.originDistrict,s.epochId,s.priorMotionReceipt].every(K)||s.approvalId===s.migrationReceipt||![s.stateId,s.receiptId,s.topologyHash,s.scopeDigest,...pins.slice(2).map(k=>s[k])].every(H)||!N(s.ordinal,1)||s.ordinal>25000000||s.generation!==1||!N(s.expectedSeq)||!N(s.city)||s.city>=63||!N(s.epochAt,1)||!N(s.issuedRealMs)||!N(s.expiresRealMs,s.issuedRealMs+1)||s.expiresRealMs-s.issuedRealMs>3600000||now<s.issuedRealMs||now>=s.expiresRealMs||s.scopeDigest!==await routineSampleScopeDigest(s))return null;return Object.freeze(s)}catch{return null}
}
const pk=['verified','scopeDigest','approvalId','migrationReceipt','grantId','observerUid','ordinal','cid','generation','stateId','receiptId','originDistrict','city','topologyHash','priorMotionReceipt','expectedSeq','issuedRealMs','expiresRealMs',...pins];
const goodPin=(p,s)=>Object.isFrozen(p)&&strict(p,pk)&&p.verified===true&&eq(p,s,pk.slice(1));
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store','Vary':'Cookie, Accept','X-Content-Type-Options':'nosniff'}});
const no=code=>({ok:false,code,actualMovementCommitted:false,writes:0});
const publicUses={learning:['education','library'],livelihood_planning:['civic'],provisioning_planning:['retail'],social:['civic','park'],leisure:['park','recreation']};
const kinds={learning:'education-visit',livelihood_planning:'job-information',provisioning_planning:'retail-visit',social:'public-social',leisure:'public-leisure'};
function safe(map,p){try{const t=map.at(...p);return !!t&&t.key&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(t,...p)===null}catch{return false}}
export async function readRoutinePublicMapTargets(context,input){
 const {map,resolveCity,resolveDistrict}=context??{};if(!map?.at||!xy(input?.from)||typeof resolveCity!=='function'||typeof resolveDistrict!=='function'||!H(context.topologyHash)||context.topologyHash!==input.topologyHash||context.worldVersion!==input.worldVersion||context.processedMs!==input.worldMs||resolveCity(input.from)!==input.city||resolveDistrict(input.from)!==input.originDistrict)return [];
 const use=publicUses[input.activity],kind=kinds[input.activity];if(!use||!kind)return [];
 const i=column(input.from[0]),j=row(input.from[1]),out=[],seen=new Set();
 for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
  const tile=map.at((i+u)*width+width/2,originY(j+v)+220);if(!tile?.lots?.length)continue;
  for(const lot of tile.lots){
   if(out.length>=32)return out;
   if(!use.includes(lot.use)||lot.closed||lot.site||lot.privateAccess===true||lot.restricted===true||!K(lot.plotId)||seen.has(lot.plotId))continue;
   // Public ground-side door, not a private building room or shop transaction.
   const stop=tile.stops?.[lot.plotId]?.slice(0,2);if(!xy(stop))continue;
   const positions=[[0,0],[8,0],[-8,0],[0,8],[0,-8]].map(([a,b])=>[stop[0]+a,stop[1]+b]);
   const p=positions.find(p=>safe(map,p)&&map.at(...p)?.key===tile.key&&resolveCity(p)===input.city&&resolveDistrict(p)===input.originDistrict);
   if(!p)continue;seen.add(lot.plotId);
   out.push(Object.freeze({verified:true,epochId:input.epochId,epochAt:input.epochAt,worldVersion:input.worldVersion,worldMs:input.worldMs,topologyHash:input.topologyHash,city:input.city,venueId:lot.plotId,kind,position:Object.freeze(p),publicEntrance:true,privateAccess:false,mapReceipt:await hash(['formal-routine-public-entrance-v1',input.topologyHash,input.city,input.originDistrict,lot.plotId,lot.use,tile.key,p])}));
  }
 }
 return out
}
function mapMatches(a,b){return a&&b&&eq(a,b,['epochId','epochAt','worldVersion','processedMs','topologyHash'])&&a.clockRunning===true&&b.clockRunning===true}
function candidateProof(b,s){return b&&eq(b,s,['ordinal','cid','generation','originDistrict','stateId','receiptId'])&&H(b.tickHash)&&b.formalPresence===false&&b.rightsAuthority===false}
const grantSQL=`SELECT g.* FROM world63_formal_routine_motion_grant_v1 g WHERE g.grant_id=? AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=g.grant_id)`;
const grantDTO=g=>g?{verified:true,grantId:g.grant_id,epochId:g.epoch_id,epochAt:g.epoch_at,ordinal:g.ordinal,cid:g.cid,generation:g.generation,topologyHash:g.topology_hash,receiptId:g.activity_receipt,stateId:g.state_id,startWorldMs:g.start_world_ms,endWorldMs:g.end_world_ms,issuedRealMs:g.issued_real_ms,expiresRealMs:g.expires_real_ms,approvalReceipt:g.approval_receipt}:null;
function browserPage(){
 const nonce=crypto.randomUUID();
 function run(){const t=document.getElementById('status'),o=document.getElementById('result'),b=document.getElementById('step'),r=document.getElementById('refresh');let active=false;async function request(op){if(active)return;active=true;b.disabled=r.disabled=true;t.textContent=op?'执行一次已授权的NPC步进…':'核查当前NPC…';try{const v=await fetch(location.pathname+location.search,{method:op?'POST':'GET',credentials:'same-origin',headers:{Accept:'application/json',...(op?{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}:{})},...(op?{body:JSON.stringify({op:'step'})}:{})});const j=await v.json();o.textContent=JSON.stringify(j,null,2);if(!v.ok||!j.ok){t.textContent='停止：'+(j.code||v.status);return}t.textContent=op?'已核对实际移动回执。':'当前锚点已核对。';}catch(e){t.textContent='停止：结果未知，不自动重发。'}finally{active=false;r.disabled=false;b.disabled=op===true||!o.textContent.includes('"stepReady": true')}}r.onclick=()=>request(false);b.onclick=()=>request(true);request(false)}
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>正式NPC单次移动验收</title><h1>正式NPC单次移动验收</h1><p id="status" role="status">核查状态…</p><button id="refresh">核查状态</button> <button id="step" disabled>执行一次步进</button><pre id="result" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><script nonce="'+nonce+'">('+run.toString()+')();</script></html>';
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie, Accept','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}
export function createRoutineOwnerSample({authorize,readMotionContext,readProcessedClock,committedSceneReader,committedLocalSceneAuthority,activityScheduler,readRegionalSurface,verifyRegionalSurface,deploymentApproval,now=Date.now}={}){
 const busy=new Set();
 return async function handle(request,env){
  const url=new URL(request.url);if(url.origin!==host||url.pathname!==path||url.searchParams.get('feed')!==routineSampleFeed||url.searchParams.getAll('feed').length!==1||[...url.searchParams.keys()].length!==1)return reply(no('not-found'),404);
  if(env?.WORLD63_FORMAL_ROUTINE_SAMPLE_MODE!==mode||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||!env.XILE_OWNER_UID||!env.XILE_DB?.batch||![authorize,readMotionContext,readProcessedClock,readRegionalSurface,verifyRegionalSurface].every(x=>typeof x==='function')||!committedSceneReader?.open||!activityScheduler?.readIndividualActivity)return reply(no('not-open'),404);
  if(['WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE'].some(k=>!!env[k]&&env[k]!=='disabled'))return reply(no('previous-writer-open'),409);
  const s=await parseRoutineSampleScope(env.WORLD63_FORMAL_ROUTINE_SAMPLE_SCOPE,now());if(!s||!goodPin(deploymentApproval,s))return reply(no('not-open'),404);
  if(await authorize(request,env)!==env.XILE_OWNER_UID)return reply(no('owner-required'),403);
  let op='status';if(request.method==='POST'){if(request.headers.get('Origin')!==url.origin||request.headers.get('X-Xile-Map-Mode')!=='national-63'||['cross-site','same-site'].includes(request.headers.get('Sec-Fetch-Site')))return reply(no('same-origin-required'),403);
   try{const reader=request.body.getReader();let chunks=[],size=0;for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>64){await reader.cancel();throw Error('too long')}chunks.push(r.value)}const bytes=new Uint8Array(size);let pos=0;for(const b of chunks){bytes.set(b,pos);pos+=b.length}const q=JSON.parse(new TextDecoder().decode(bytes));if(!strict(q,['op'])||q.op!=='step')throw Error('invalid');op='step'}catch{return reply(no('invalid-body'),400)}
  }else if(request.method!=='GET')return reply(no('method-invalid'),405);
  if(busy.has(s.grantId))return reply(no('in-flight'),409);busy.add(s.grantId);
  try{
   const context=await readMotionContext(env,s.observerUid),clock=await readProcessedClock(env);
   if(!context||context.source!=='formal-motion-context-v1'||context.uid!==s.observerUid||!eq(context,s,['epochId','epochAt','topologyHash'])||context.clockRunning!==true||clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.readyForActualActivities!==true||clock.paused!==false||!eq(clock,context,['epochId','epochAt','worldVersion'])||clock.processedWorldMs!==context.processedMs)return reply(no('current-world-or-map-unavailable'),409);
   const scope={epochId:s.epochId,epochAt:s.epochAt,worldVersion:context.worldVersion,worldMs:context.processedMs};
   const scene=committedSceneReader.open(env,scope,committedLocalSceneAuthority),proof=await scene?.find(s.ordinal,{district:s.originDistrict,city:s.city});
   if(!candidateProof(proof,s)||proof.asOfWorldMs!==scope.worldMs||!await scene.stillActive(proof))return reply(no('current-committed-actor-unavailable'),409);
   const db=env.XILE_DB,readGrant=async()=>{const g=grantDTO(await db.prepare(grantSQL).bind(s.grantId).first());return g&&g.approvalReceipt===s.approvalId&&eq(g,s,['grantId','epochId','epochAt','ordinal','cid','generation','topologyHash','receiptId','stateId'])&&now()>=g.issuedRealMs&&now()<g.expiresRealMs?g:null};
   if(!await readGrant())return reply(no('grant-unavailable'),409);
   let targetInput=null;
   const behavior=createFormalRoutineBehavior({activityScheduler,
    readMapTargets:async(_env,input)=>{targetInput={...input,originDistrict:s.originDistrict};return readRoutinePublicMapTargets(context,targetInput)},
    verifyMapTarget:async(_env,t)=>{const fresh=await readMotionContext(env,s.observerUid);if(!mapMatches(context,fresh)||!await scene.stillActive(proof)||!targetInput)return false;return (await readRoutinePublicMapTargets(fresh,targetInput)).some(x=>x.mapReceipt===t.mapReceipt&&x.venueId===t.venueId)},
    readCurrentClock:readProcessedClock,now,
    readDynamicClearance:async(_env,step)=>{
     const fresh=await readMotionContext(env,s.observerUid);if(!mapMatches(context,fresh)||!await scene.stillActive(proof))return null;
     const req={scope,step,city:s.city,topologyHash:context.topologyHash,observerUid:s.observerUid};
     const evidence=await readRegionalSurface(env,req);if(evidence?.verified!==true||!K(evidence.receiptId)||!N(evidence.fromMotionMs)||!N(evidence.motionMs,evidence.fromMotionMs+1)||!N(evidence.sceneRevision,1)||!N(evidence.clockRevision)||!await verifyRegionalSurface(env,evidence,req))return null;
     const n=Math.max(1,Math.ceil(Math.hypot(step.to[0]-step.from[0],step.to[1]-step.from[1])/2)),swept=Array.from({length:n+1},(_,i)=>step.from.map((x,j)=>x+(step.to[j]-x)*i/n));
     const approach={scope:'isolated-occupation-approach-v1',id:String(step.ordinal),cid:step.cid,generation:step.generation,epochId:s.epochId,city:s.city,worldVersion:scope.worldVersion,sceneRevision:evidence.sceneRevision,worldMs:scope.worldMs,motionMs:evidence.motionMs,fromMotionMs:evidence.fromMotionMs,swept};
     const clear=observeRegionalApproach(fresh.map,approach,{epochAt:s.epochAt,clockRevision:evidence.clockRevision,surface:evidence.surface,regional:evidence.regional});
     if(clear?.complete!==true||clear.clear!==true)return null;return {verified:true,complete:true,clear:true,receiptId:evidence.receiptId,input:step}
    }});
   const q={...take(s,pins),ordinal:s.ordinal,receiptId:s.receiptId,worldVersion:scope.worldVersion,worldMs:scope.worldMs,topologyHash:context.topologyHash,map:context.map};
   const plan=await behavior.read(env,q,formalRoutineBehaviorAuthority);
   if(plan?.ok!==true||plan.cid!==s.cid||plan.stateId!==s.stateId||plan.tickHash!==proof.tickHash)return reply(no(plan?.code||'motion-plan-unavailable'),409);
   const ready=plan.head.seq===s.expectedSeq&&plan.head.receiptId===s.priorMotionReceipt&&plan.route.length>=2;
   if(op==='status'){if((request.headers.get('Accept')||'').includes('text/html'))return browserPage();return reply({ok:true,stepReady:ready,ordinal:s.ordinal,routine:plan.routine,position:plan.actualPosition,target:plan.target.venueId,lastMotionReceipt:plan.head.receiptId,motionSequence:plan.head.seq,worldMs:scope.worldMs,writes:0,actualPurchase:null,actualEmployment:null})}
   if(!ready)return reply(no('sample-anchor-already-moved-or-target-reached'),409);
   const mover=createFormalRoutineMotionOwner({behavior,readApprovedGrant:readGrant,now});
   const result=await mover.advance(env,{plan,grantId:s.grantId},formalRoutineMotionAuthority);
   return reply(result,result.ok?200:409)
  }catch{return reply({...no('sample-unconfirmed'),noResubmit:true},409)}finally{busy.delete(s.grantId)}
 }
}
