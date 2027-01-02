import {sessionActor} from '../society/world63-shared-confirmed-bus-seat.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {metre} from '../../site/city2d-grid.js';
// Private read of an existing explicitly issued waiting offer; the original
// quote POST registers an offer. Search/revisit must NOT call that POST or wait,
// capture/advance, buy, board, reserve or transfer any funds here.
export const choicePaidWaitingAuthority=Symbol('existing paid seat owner read projection');
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const roleScope=async(a,regionId)=>({epochId:a.worldEpoch,worldVersion:a.expectedVersion,worldMs:a.clock.worldMs,regionId,
 actorScope:'role:'+await digest([a.uid,a.cid,a.generation,a.worldEpoch]),motionMs:a.clock.motionMs,clockRevision:a.clock.revision});
export async function readPaidChoiceScope({request,env,regionId}={},authority){
 if(authority!==choicePaidWaitingAuthority||!key(regionId))return null;
 try{const a=await sessionActor(request,env);return a.ok&&nat(a.clock.motionMs)&&nat(a.clock.revision)?await roleScope(a,regionId):null}catch{return null}
}
export async function readPaidWaitingChoice({request,env,owner,scope,offerId,surveyedTable}={},authority){
 if(authority!==choicePaidWaitingAuthority||!/^[a-f0-9-]{36}$/.test(offerId??'')||!key(scope?.regionId)||
    typeof owner?.handle!=='function'||typeof owner?.passengerLoad!=='function'||!apricotLines.includes(surveyedTable?.line))return null;
 try{
  const a=await sessionActor(request,env);
  if(!a.ok||!same(scope,await roleScope(a,scope.regionId))||a.clock.paused!==false)return null;
  const stateResponse=await owner.handle(request,env);
  const waiting=await stateResponse.json();
  if(!stateResponse.ok||waiting.ok!==true||waiting.state!=='waiting'||!key(waiting.route)||!nat(waiting.seq)||waiting.seq<1)return null;
  const run=surveyedTable.index.get(waiting.route)?.get(waiting.from);
  if(!run||run.to!==waiting.to||!Number.isFinite(run.leg?.length)||run.leg.length<=0)return null;
  // The original offer, waiting foot and active tariff are queried exactly
  // rather than trusting a client price or issuing a replacement offer.
  const row=await env.XILE_DB.prepare(`SELECT o.id,o.rate_id,o.route,o.sequence,o.expires,o.revision,r.amount,r.line,buyer.deposit AS buyerDeposit,buyer.frozen AS buyerFrozen
    FROM bus_wait_offer o JOIN bus_active_rate r USING(rate_id)
    JOIN world63_bus_motion m ON m.uid=o.uid AND m.cid=o.cid AND m.generation=o.generation AND m.world_epoch=o.epoch
      AND m.receipt=o.foot AND m.seq=o.sequence AND m.revision=o.revision AND m.lease IS NULL
    JOIN world63_bus_wait w ON w.receipt=m.receipt AND w.route=o.route
    JOIN bank_accounts b ON b.user_id=r.payee AND b.frozen=0
    JOIN bank_accounts buyer ON buyer.user_id=o.uid
    WHERE o.id=? AND o.uid=? AND o.cid=? AND o.generation=? AND o.epoch=? AND o.route=? AND o.sequence=?
      AND o.revision=? AND o.issued<=? AND o.expires>? AND r.approved_at<=? AND r.payee<>o.uid
      AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)`)
   .bind(offerId,a.uid,a.cid,a.generation,a.worldEpoch,waiting.route,waiting.seq,a.clock.revision,a.clock.motionMs,a.clock.motionMs,a.clock.worldMs,a.expectedVersion).first();
  if(!row||row.line!==surveyedTable.line.key||!nat(row.amount)||row.amount<1||!nat(row.expires))return null;
  const load=await owner.passengerLoad(request,env,waiting.route);
  // Same committed run and actual owner gate, not scheduled riders or
  // inferred vacancy. Even space is only a candidate for original atomic seat.
  const live=load?.ok===true&&load.status==='sealed-owner-inventory'&&load.serviceRun?.route===waiting.route&&
    load.serviceRun.worldVersion===scope.worldVersion&&load.serviceRun.revision===scope.clockRevision&&nat(load.serviceRun.motionMs)&&
    load.serviceRun.motionMs<=scope.motionMs&&scope.motionMs-load.serviceRun.motionMs<=100;
  const space=live&&load.boardingGate==='space'&&nat(load.boardableSeatCount)&&load.boardableSeatCount>0;
  const full=live&&load.boardingGate==='full'&&load.boardableSeatCount===0;
  const current=await readPaidChoiceScope({request,env,regionId:scope.regionId},authority);
  if(!same(scope,current))return null;
  const buyerKnown=nat(row.buyerDeposit)&&[0,1].includes(row.buyerFrozen),buyerAble=buyerKnown&&row.buyerFrozen===0&&row.buyerDeposit>=row.amount;
  return {id:'paid-bus:'+waiting.route,version:await digest([row.id,row.rate_id,row.route,row.sequence,row.amount,row.revision]),source:'original-paid-bus-wait-offer',
   label:surveyedTable.line.name+' · '+waiting.from+' → '+waiting.to+'（单段）',scope,updatedAt:scope.worldMs,expiresAt:null,expiresMotionMs:row.expires,
   availability:buyerKnown&&!buyerAble?'unavailable':!buyerKnown?'unknown':space?'available':full?'unavailable':'unknown',reason:buyerKnown&&!buyerAble?'paid-waiting-buyer-budget-unavailable':!buyerKnown?'paid-waiting-buyer-budget-unverified':space?'paid-waiting-quote':full?'paid-waiting-full':'paid-waiting-frame-unknown',
   metrics:{totalCost:row.amount,rideMetres:run.leg.length/metre}};
 }catch{return null}
}
