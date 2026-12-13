// Private scheduler adapter. A chunk is a single bounded idempotent application
// transaction. Do NOT call it for a player's real-time API or from an HTTP handler.
import {priority} from './quota-reservations.mjs';
export async function runBudgetedChunk(quota, ticket, applyAndCheckpoint) {
 if(priority(ticket.kind)==='preserve')return {state:'preserve',started:false};
 if(typeof applyAndCheckpoint!=='function')throw Error('Checkpoint callback required');
 let held,permit;
 try {
  held=await quota.reserve(ticket);
  if(!held.reserved)return {state:held.state,started:false,level:held.budget.level};
  permit=await quota.claim(ticket.job);
 } catch {return {state:'verify-lease',started:false}} // no blind retries of unknown claims
 if(!permit.start)return {state:'not-claimed',started:false};
 try{
  // Callback must durably persist output, job id and private receipt together,
  // including conservative complete meter totals for retrying finish() only.
  const actual=await applyAndCheckpoint({job:ticket.job,claim:permit.token});
  const settled=await quota.finish(ticket.job,permit.token,actual);
  return {state:'finished',started:true,level:settled.budget.level,exceeded:settled.exceeded};
 }catch{return {state:'verify-checkpoint',started:true}} // never release or re-run a started job
}
