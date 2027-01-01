// Only the scene owner can supply these callbacks. They are read-only
// probes or staged intents, committed together with the resulting actor
// record. There is no payment, wallet, inventory or duty write here.
import {airScheduleRevision,dutyClose} from './schedule.mjs';
import {canWork,staffTerms,trialOnly,validCrewSeat} from './workforce.mjs';
import {airRoles,mayServe} from './crew.mjs';
import {requireAir as check,whole} from './guard.mjs';

const token=s=>typeof s==='string'&&s.length>0&&s.length<=240&&!/[\u0000-\u001f]/.test(s);
const validSeat=(run,n)=>whole(n)&&n>0&&n<=run.capacity;
const requestOf=({service,runId,from,to,km})=>({mode:'air',service,runId,from,to,km});
const forRun=(r,run)=>!!r&&token(r.id)&&whole(r.amount)&&r.mode==='air'&&
  ['runId','service','from','to'].every(k=>r[k]===run[k]);
const digest=async parts=>{
  const input=new TextEncoder().encode(JSON.stringify(parts));
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',input));
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
};
const offer=(record,run,seat,fare)=>digest(['xl-air-fare-v1',record.scope,record.pin.manifestDigest,
  record.seq,airScheduleRevision,requestOf(run),seat,fare.amount,fare.currency,fare.free]);

export function carrier({airServices:s}){
  return s?.approved===true&&s.revision===airScheduleRevision&&typeof s.confirm==='function';
}
export function channel(context,role){
  if(!carrier(context))return false;
  const {tickets,airServices:s}=context;
  return role===null?typeof s.reserve==='function'&&typeof tickets?.quote==='function'&&
    typeof tickets.authorize==='function':airRoles.includes(role)&&typeof s.reserveDuty==='function'&&
    !!(staffTerms(context)||trialOnly(context));
}
export function quoteFare({tickets},run){
  try{
    const q=tickets?.quote?.(requestOf(run));
    if(q&&whole(q.amount)&&q.currency==='联邦币'&&typeof q.payable==='boolean'&&
      (q.amount>0?q.free!==true:q.free===true)){
      const fare={amount:q.amount,currency:q.currency,payable:q.payable,free:q.free===true};
      if(token(q.notice))fare.notice=q.notice;
      for(const key of ['base','transfer','cap'])if(whole(q[key]))fare[key]=q[key];
      return fare;
    }
  }catch{}
  return {payable:false,notice:'未取得本班有效报价，请先核实票务。'};
}
async function availability({airServices:s},run){
  try{
    const v=await s.confirm({...run});
    if(v?.ok!==true||v.runId!==run.runId)return null;
    const {remaining,nextSeat,roles=[]}=v;
    if(!whole(remaining)||remaining>run.capacity||
      !(remaining===0?nextSeat===null:validSeat(run,nextSeat))||
      !Array.isArray(roles)||roles.length>airRoles.length||new Set(roles).size!==roles.length||
      !roles.every(r=>airRoles.includes(r)))return null;
    return {remaining,nextSeat,roles:[...roles]};
  }catch{return null}
}
// Read only this flight. An open channel is not a real-time stock result.
// A failed read cannot imply an available seat or a free crew position.
export async function counter(context,record,run,role){
  const {nowMs}=context;
  const fail=reason=>({reason});
  if(!channel(context,role))return fail('air-supply');
  if(role&&!canWork(context,record,role))return fail('air-contract');
  if(nowMs>=(role?dutyClose(run):run.boardCloseMs))return fail('boarding-closed');
  const stock=await availability(context,run);
  if(!stock)return fail('air-inventory');
  const open=nowMs>=run.boardOpenMs;
  if(role){
    const available=stock.roles.includes(role);
    return {role,open,available,...available?{}:fail('role-unavailable')};
  }
  const {remaining,nextSeat}=stock,fare=quoteFare(context,run);
  const result={remaining,seat:nextSeat,open,fare};
  if(!remaining)return {...result,...fail('seat-unavailable')};
  if(!fare.payable)return {...result,...fail('ticket-unavailable')};
  if(open)result.offer=await offer(record,run,nextSeat,fare);
  return result;
}

// The guard is a price and assigned-seat acknowledgement. It is not an
// authorization token. The real ticket owner rechecks and stages the fare.
export function gateIntent(body,record,board){
  if(!body||body.seq!==record.seq||!['admit','sign-duty'].includes(body.id)||
    board.pose?.stage!=='gate'||body.runId!==record.trip.runId)return;
  const q=board.checkin;
  check(!!q&&board.pose.phase==='gate-open',board.pose.phase==='wait-gate'?'boarding-early':'boarding-closed');
  if(q.reason)check(false,q.reason);
  if(body.id==='admit'&&record.trip.role===null)check(token(body.offer)&&body.offer===q.offer,'air-price');
}

export async function admit(context,record,run,board,action){
  const {nowMs,tickets,airServices:s}=context,{role}=record.trip,q=board.checkin;
  check(channel(context,role),'air-supply');
  check(nowMs>=run.boardOpenMs&&nowMs<(role?dutyClose(run):run.boardCloseMs),'boarding-closed');
  check(q?.open&&!q.reason&&board.pose.stage==='gate'&&board.pose.phase==='gate-open','air-inventory');
  if(role!==null){
    check(action.id==='sign-duty'&&q.role===role&&q.available&&canWork(context,record,role),'air-contract');
    const trial=trialOnly(context),job=trial?null:{...record.log.airJob};
    const terms=job?{contractId:job.contractId,wage:job.wage,employerId:job.employerId}:{};
    let hold;
    try{hold=await s.reserveDuty({...run,role,...terms})}catch{}
    check(hold?.ok===true&&hold.runId===run.runId&&hold.role===role,'role-unavailable');
    return {seat:null,receipt:null,job,trial};
  }
  const {seat}=q;
  check(action.id==='admit'&&validSeat(run,seat)&&q.remaining>0,'seat-unavailable');
  const fresh=quoteFare(context,run);
  check(fresh.payable,'ticket-unavailable');
  check(action.fields.offer===await offer(record,run,seat,fresh),'air-price');
  let ticket;
  try{ticket=tickets.authorize(requestOf(run))}catch{}
  check(ticket?.ok===true,'ticket-unavailable');
  const r=ticket.receipt;
  check(ticket.amount===fresh.amount&&ticket.free===fresh.free&&forRun(r,run)&&r.amount===fresh.amount,
    'air-receipt');
  const receipt={id:r.id,amount:r.amount,mode:r.mode,service:r.service,runId:r.runId,from:r.from,to:r.to};
  let hold;
  try{hold=await s.reserve({...run,seat,receiptId:receipt.id})}catch{}
  check(hold?.ok===true&&hold.runId===run.runId&&hold.seat===seat,'seat-unavailable');
  return {seat,receipt};
}

// Called only on the authenticated private record. A later loss of
// operator authority must not strand a previously admitted actor.
export function validAdmission(record,run){
  const {runId,from,role,at,receipt,seat,revision}=record.trip;
  if(revision!==run.revision||runId!==run.runId||from!==run.from||at<run.boardOpenMs)return false;
  if(role===null)return at<run.boardCloseMs&&forRun(receipt,run)&&validSeat(run,seat);
  return at<dutyClose(run)&&mayServe(record,role)&&validCrewSeat(record)&&receipt===null&&seat===null;
}
