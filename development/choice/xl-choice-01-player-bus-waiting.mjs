// Original player's existing authenticated wait and previously explicit offer.
// Same authored platform pair alternatives are only static source references;
// no automatic wait, quote, capture, switch, boarding or payment.
import {readPaidChoiceScope,readPaidWaitingChoice,choicePaidWaitingAuthority as P} from './xl-choice-01-paid-waiting.mjs';
import {apricotPairSourceAuthority as S} from './xl-choice-01-apricot-pair-source.mjs';
import {sessionActor} from '../society/world63-shared-confirmed-bus-seat.mjs';
import {createChoiceReader,choiceReadAuthority as C} from './xl-choice-01-core.mjs';
export const playerBusWaitingAuthority=Symbol('original authenticated paid waiting user and original survey source');
export const playerBusWaitingQuery='原当前候车单段';
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const token=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
const same=(a,b)=>!!a&&!!b&&['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a[k]===b[k]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stateTerms=s=>s?.ok===true?Object.fromEntries(['state','route','seq','from','to','x','y','leaseId','stop'].map(k=>[k,s[k]??null])):null;
const contextValid=r=>r?.authorized===true&&r.source==='original-player-paid-waiting-owner-v1'&&r.request?.method==='GET'&&r.env?.XILE_DB&&typeof r.owner?.handle==='function'&&
 typeof r.owner?.passengerLoad==='function'&&(r.offerId===null||token(r.offerId))&&key(r.ownerReceipt);
async function status(r){const response=await r.owner.handle(r.request,r.env),s=await response.json();return response.ok&&s?.ok===true?s:null}
export function createOriginalPlayerBusWaitingReader({readContext,pairSource}={},authority){
 if(authority!==playerBusWaitingAuthority||typeof readContext!=='function'||typeof pairSource?.read!=='function'||typeof pairSource?.tableFor!=='function')throw Error('original paid player wait and survey owners required');
 async function collect({domain,scope,query,signal},target=null){
  if(domain!=='transport'||query!==playerBusWaitingQuery||!key(scope?.actorScope)||signal?.aborted)return null;
  const read=()=>readContext({scope,query,signal}),r=await read();if(!contextValid(r)||signal?.aborted)return null;
  const actualScope=await readPaidChoiceScope({request:r.request,env:r.env,regionId:scope.regionId},P);
  if(!same(actualScope,scope))return null;
  const initial=await status(r);if(!initial||signal?.aborted)return null;
  const first=stateTerms(initial),options=[],intents=new Map();let source=null,scopeReason=null,paidFrameRead=false,initialPaid=null;
  if(initial.state==='waiting'){
   if(!key(initial.route)||!nat(initial.seq)||initial.seq<1||!key(initial.from)||!key(initial.to)||!Number.isFinite(initial.x)||!Number.isFinite(initial.y))return null;
   source=pairSource.read(initial,S);
   if(!source||source.sourceOnly!==true||source.authorizesNavigation!==false||source.authorizesTickets!==false||!Array.isArray(source.rows)||source.rows.length>8||!source.rows.some(x=>x.route===initial.route&&x.verifiedSamePlatformPair))return null;
   for(const item of source.rows){
    if(signal?.aborted)return null;
    const active=item.route===initial.route,id=active?'paid-bus:'+item.route:'static-pair:'+item.route;if(target!==null&&id!==target)continue;
    let paid=null;
    if(active&&r.offerId){
     const table=pairSource.tableFor(item.route,S);
     paid=table?await readPaidWaitingChoice({request:r.request,env:r.env,owner:r.owner,scope,offerId:r.offerId,surveyedTable:table},P):null;paidFrameRead=true;initialPaid=paid;
    }
    if(paid){
     const offerDigest=await hash([scope.actorScope,r.ownerReceipt,r.offerId,initial.route,initial.seq,paid.version,source.sourceDigest]);
     const version=await hash([paid.version,offerDigest]);
     const row={...paid,version,source:'original-player-paid-waiting-choice-v1',confirmationPolicy:'original-paid-waiting',routeStatus:'static-only',
      metrics:{...paid.metrics,staticRouteMetres:item.staticLegMetres}};
     options.push(row);
     if(row.availability==='available')intents.set(row.id,{id:row.id,version,offerDigest,route:initial.route,sequence:initial.seq,offer:r.offerId});
    }else{
     options.push({id,version:await hash([source.sourceDigest,scope.actorScope,initial.route,initial.seq,item.route]),source:'original-apricot-static-pair-review',confirmationPolicy:'review-only',label:item.lineName+' · '+item.from+' → '+item.to+'（单段原来源）',
      scope,updatedAt:scope.worldMs,expiresAt:null,availability:'unknown',routeStatus:item.verifiedSamePlatformPair?'static-only':'unverified',
      reason:active?'original-active-wait-no-current-offer':item.verifiedSamePlatformPair?'original-alternative-static-pair-no-offer':'original-alternative-platform-unverified',
      metrics:{staticRouteMetres:item.staticLegMetres,totalCost:null,durationMs:null,rideMetres:null}});
    }
   }
   scopeReason=initialPaid?'original-active-wait-only':'original-active-wait-no-current-offer';
  }else if(['riding','awaiting-exit','arrived'].includes(initial.state))scopeReason='original-current-trip-protected';
  else if(['walking','none'].includes(initial.state))scopeReason='original-no-waiting-intent';
  else return null;
  const latest=await read();if(signal?.aborted||!contextValid(latest)||latest.offerId!==r.offerId||latest.ownerReceipt!==r.ownerReceipt||latest.owner!==r.owner||latest.env!==r.env)return null;
  const latestScope=await readPaidChoiceScope({request:latest.request,env:latest.env,regionId:scope.regionId},P);
  const again=await status(latest);
  if(signal?.aborted||!same(scope,latestScope)||!eq(first,stateTerms(again)))return null;
  if(paidFrameRead){
   const table=pairSource.tableFor(initial.route,S),current=table?await readPaidWaitingChoice({request:latest.request,env:latest.env,owner:latest.owner,scope,offerId:latest.offerId,surveyedTable:table},P):null;
   if(signal?.aborted||!eq(initialPaid,current))return null;
  }
  if(source){const p=pairSource.read(again,S);if(!p||p.sourceDigest!==source.sourceDigest)return null}
  // Even a complete authored pair cannot establish all actual operator fares
  // or a complete journey. No lowest fare or fastest journey is asserted.
  return {authorized:true,scope,query,complete:false,version:await hash([scope.actorScope,r.ownerReceipt,initial.state,initial.route??null,initial.seq??null,r.offerId,source?.sourceDigest??null]),options,intents,scopeReason};
 }
 const reader=createChoiceReader({readSnapshot:collect,readCurrentOption:async q=>{const r=await collect(q,q.id);return r?{authorized:true,option:r.options.find(o=>o.id===q.id)}:null}},C);
 return Object.freeze({reader,async prepareOriginalIntent(q,auth){
  if(auth!==authority||!key(q?.id)||!key(q.version))return {ok:false,readyToConfirm:false};
  const r=await collect(q,q.id),x=r?.intents.get(q.id);if(!x||x.version!==q.version)return {ok:false,readyToConfirm:false};
  return {ok:true,readyToConfirm:true,review:{id:x.id,version:x.version,offerDigest:x.offerDigest,route:x.route,sequence:x.sequence},originalCommand:{op:'confirm',route:x.route,sequence:x.sequence,offer:x.offer},authorizesWrite:false,requiresOriginalPaidWaitingOwner:true};
 }});
}
// Read one existing original issued ticket by the exact original wait offer.
// No POST, no recreation, no native quote issuance. Return only same-role
// receipt and amount after current session and original receipt validation.
export async function readOriginalPaidWaitingReceipt({request,env,scope,command}={},authority){
 if(authority!==playerBusWaitingAuthority||request?.method!=='GET'||!token(command?.offer)||!key(command.route)||!nat(command.sequence)||command.sequence<1)return null;
 try{
  const a=await sessionActor(request,env),current=await readPaidChoiceScope({request,env,regionId:scope.regionId},P);
  if(!a.ok||!current||!scope||scope.actorScope!==current.actorScope||scope.epochId!==current.epochId)return null;
  const row=await env.XILE_DB.prepare(`SELECT t.lease,t.amount FROM bus_ticket t JOIN bus_quote q ON q.id=t.quote
    JOIN bus_wait_offer o ON o.id=q.offer WHERE t.uid=? AND t.cid=? AND t.generation=? AND t.epoch=?
    AND t.route=? AND o.sequence=? AND o.id=?`).bind(a.uid,a.cid,a.generation,a.worldEpoch,command.route,command.sequence,command.offer).first();
  if(!row||!key(row.lease)||!nat(row.amount)||row.amount<1)return null;
  return {status:'owner-confirmed',receipt:row.lease,amount:row.amount,authorizesWrite:false};
 }catch{return null}
}
