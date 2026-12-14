// Private scheduled path. Process one frozen shard under a signed real-world
// billing allowance; this does not grant a route or permit new official polls.
import {checkNpcQuota} from './npc-v2-quota-gate.mjs';
import {LIMITS} from '../../v40/budget/ops/quota-reservations.mjs';
const GOOD=/^c38-ref-[A-Za-z0-9_-]{1,54}$/;
const fields=Object.keys(LIMITS);
const metered=(v)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===fields.length
 &&fields.every(k=>Object.hasOwn(v,k)&&Number.isSafeInteger(v[k])&&v[k]>=0);
const stop=status=>Object.freeze({status});
export function newOfficialC38MeteredScheduler({quota,readNeed,runMeteredShard,readNow=Date.now,phase}={}){
 // Private preparation and formal close are independent trust boundaries.
 // The caller selects the phase before asking any provider for a ticket.
 if(phase!==undefined&&!['profile','roll','partition'].includes(phase))throw Error('official-c38-wrong-phase');
 const scope=phase===undefined?'official-c38-closed':'official-c38-preparation';
 if(!['status','reserve','claim','finish'].every(k=>typeof quota?.[k]==='function')
  ||[readNeed,runMeteredShard,readNow].some(f=>typeof f!=='function'))throw Error('official-c38-scheduler-unconfigured');
 return async function run(contestId){
  if(typeof contestId!=='string'||!GOOD.test(contestId))return stop('not-scheduled');
  let next;
  try{next=await readNeed(contestId);}catch{return stop('schedule-unavailable');}
  if(next?.status!=='ready'||next?.verified!==true||next.contestId!==contestId||next.scope!==scope||next.phase!==phase)
   return stop('not-scheduled');
  const decision=await checkNpcQuota(quota,next,readNow);
  if(!decision.admit)return stop(decision.reason);
  let reservation,claim;
  try{
   reservation=await quota.reserve(decision.ticket);
   if(reservation?.reserved!==true)return stop('reservation-deferred');
   claim=await quota.claim(decision.ticket.job);
   if(claim?.start!==true||typeof claim.token!=='string'||!claim.token)return stop('claim-deferred');
  }catch{return stop('reservation-unconfirmed');}
  let outcome;
  try{outcome=await runMeteredShard(Object.freeze({
   contestId,part:next.part,expectedRows:decision.expectedRows,job:decision.ticket.job,
  }));}catch{return stop('metering-reconciliation');}
  // A bounded invocation is not a meter reading. It may keep the entire
  // reservation charged; this branch must never call finish() or set actual.
  if(outcome?.hold!==undefined){
   if(outcome.job!==decision.ticket.job||outcome.verifiedMeter!==undefined||outcome.actual!==undefined||
      typeof quota.holdAtCeiling!=='function')return stop('metering-reconciliation');
   const checkpointed=outcome.result?.status==='checkpointed'&&outcome.result?.part===next.part;
   try{
    const ack=await quota.holdAtCeiling(decision.ticket.job,claim.token,outcome.hold,checkpointed);
    if(ack?.held===true)return Object.freeze({status:'ceiling-held',checkpointed});
   }catch{}
   return stop('metering-reconciliation');
  }
  // Never treat wall time as CPU or claim unused quota on missing telemetry.
  if(outcome?.verifiedMeter!==true||outcome.job!==decision.ticket.job||!metered(outcome.actual))
   return stop('metering-reconciliation');
  let settlement;
  try{settlement=await quota.finish(decision.ticket.job,claim.token,outcome.actual);}
  catch{return stop('metering-reconciliation');}
  if(!Array.isArray(settlement?.exceeded))return stop('metering-reconciliation');
  return Object.freeze({status:settlement.exceeded.length?'metered-overage':'metered',
   checkpointed:outcome.result?.status==='checkpointed'&&outcome.result?.part===next.part});
 };
}
