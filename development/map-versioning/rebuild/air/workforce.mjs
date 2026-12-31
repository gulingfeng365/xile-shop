// Additional transport occupations for occupationRole(employer,key,roles).
// They carry no rate or vacancy. Only the current authorized employer's
// signed offer can set a positive four-game-hour rate for an individual job.
import {industries,shiftMs} from '../../../../site/city2d-jobs.js';
import {airRoles,airQualifications,mayServe} from './crew.mjs';
import {airScheduleRevision,airRun} from './schedule.mjs';
import {whole} from './guard.mjs';

const titles=airQualifications(null);
const duties={
  captain:'复核签派，操纵起飞、进近和着陆',
  'first-officer':'复核载重与跑道，监控速度、爬升和进场',
  cabin:'组织客舱安全演示、巡检和离机',
  ground:'核验机位加油与行李交接，确认净空并引导滑出'
};
const sector=8;
export const airWorkforce=Object.freeze(airRoles.map(role=>{
  const title=titles[role].label;
  return Object.freeze({role,key:'extra:air-'+role,sector,title,duty:duties[role],proposed:true,
    label:title,industry:industries[sector].name,referenceShiftMs:shiftMs,currency:'联邦币'});
}));
const text=(s,length=160)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=length&&
  !/[\u0000-\u001f\u007f]/.test(s);
const id=s=>text(s)&&/^[A-Za-z0-9._:/-]+$/.test(s);
const employer=v=>whole(v)||id(v);
const amount=v=>whole(v)&&v>0;
const validRate=v=>amount(v)&&v<=500;
const validRates=w=>w&&typeof w==='object'&&!Array.isArray(w)&&
  (Object.getPrototypeOf(w)===Object.prototype||Object.getPrototypeOf(w)===null)&&
  Object.keys(w).every(k=>airRoles.includes(k)&&(w[k]===null||validRate(w[k])));
const quoted=(t,role)=>Object.hasOwn(t?.wages??{},role)&&validRate(t.wages[role])?t.wages[role]:null;
const contractKeys=['revision','employerId','employerName','contractId','role','wage'];
export const sameTerms=(a,b)=>!!(a&&b&&contractKeys.every(k=>a[k]===b[k]));
export const validTerms=q=>q&&id(q.revision)&&employer(q.employerId)&&text(q.employerName,80)&&
  id(q.contractId)&&airRoles.includes(q.role)&&validRate(q.wage);
const validJob=(q,at)=>validTerms(q)&&whole(q.hiredMs)&&q.hiredMs<=at;
export const sameJob=(a,b)=>sameTerms(a,b)&&a.hiredMs===b.hiredMs;
export const trialOnly=({airServices:s})=>s?.trial===true&&!Object.hasOwn(s,'staff');
export function staffTerms({airServices:s}){
  const t=s?.staff;
  if(!t||s.approved!==true||s.revision!==airScheduleRevision||s.revision!==t.revision||
    !employer(t.employerId)||!text(t.employerName,80)||!id(t.contractId)||typeof t.eligible!=='boolean'||
    !Array.isArray(t.openings)||t.openings.length>airRoles.length||new Set(t.openings).size!==t.openings.length||
    !Array.from(t.openings).every(role=>airRoles.includes(role))||!validRates(t.wages))return null;
  return t;
}
export function jobTerms(t,role){
  const wage=quoted(t,role);
  if(!wage||!airRoles.includes(role))return null;
  const {revision,employerId,employerName,contractId}=t;
  return {revision,employerId,employerName,contractId,role,wage};
}
export function canHire(context,record,role){
  const t=staffTerms(context);
  return !!t&&t.eligible&&t.openings.includes(role)&&!!quoted(t,role)&&mayServe(record,role)&&!record.log.airJob;
}
export function canWork(context,record,role){
  if(!mayServe(record,role))return false;
  const job=record.log.airJob;
  if(trialOnly(context))return !job;
  const t=staffTerms(context);
  return !!(t?.eligible&&sameTerms(job,jobTerms(t,role)));
}

// A closed or replaced carrier cannot cancel an already seated crew
// member. Validate the stored agreement from sign-in, not today's offer.
export function validCrewSeat(record){
  const {trip:q,log}=record;
  if(q.trial===true)return !q.job&&!log.airJob;
  return q.trial===false&&validJob(q.job,q.at)&&q.job.revision===q.revision&&
    q.job.role===q.role&&sameJob(q.job,log.airJob);
}
function validAttendance(last,at){
  const run=airRun(last?.runId),job=last?.job;
  return run&&last.revision===run.revision&&last.role===job?.role&&
    validJob(job,last.checkInMs)&&last.id==='air-duty/'+last.runId.slice(4)+'/'+last.role&&
    whole(last.checkInMs)&&whole(last.finishMs)&&last.checkInMs<last.finishMs&&last.finishMs<=at&&
    whole(last.total)&&last.total>0&&whole(last.accepted)&&whole(last.missed)&&
    last.accepted+last.missed===last.total&&last.passed===(last.missed===0);
}
export function validWorkforce(record){
  const {log,anchor}=record;
  return (!Object.hasOwn(log,'airJob')||validJob(log.airJob,anchor?.motionMs)&&mayServe(record,log.airJob.role))&&
    (!Object.hasOwn(log,'airAttendance')||validAttendance(log.airAttendance,anchor?.motionMs));
}
function settlement(record,source){
  const entry=record.log.airAttendance;
  if(!entry)return null;
  const {job,runId,role,passed,accepted,total,missed}=entry;
  const run=airRun(runId);
  const display={service:run.service,role,passed,accepted,total,missed,employerName:job.employerName,
    status:passed?'unverified':'not-earned',amount:0};
  if(!passed||source?.id!==entry.id||source.runId!==runId||source.role!==role||source.passed!==true)return display;
  const {status,rate,workedMs,priorCarry,carry,amount:sum,receiptId}=source;
  if(!validRate(rate)||rate!==job.wage||!amount(workedMs)||!whole(sum)||!whole(priorCarry)||priorCarry>=shiftMs||
    !whole(carry)||carry>=shiftMs)return display;
  // Verify one sealed result without crediting or moving money here.
  // Intermediates may exceed Number's exact integer range even when all
  // individual amounts, the remainder and the final amount are safe.
  const numerator=BigInt(workedMs)*BigInt(rate)+BigInt(priorCarry);
  if(numerator!==BigInt(sum)*BigInt(shiftMs)+BigInt(carry))return display;
  if(status==='paid'){
    if(!sum||!id(receiptId))return display;
  }else if(receiptId!=null||(sum>0?status!=='pending':status!=='accrued'))return display;
  return {...display,status,rate,workedMs,priorCarry,carry,amount:sum};
}
export function staffCard(context,record){
  const t=staffTerms(context),job=record.log.airJob;
  const last=settlement(record,t?.last);
  if(!t&&!job&&!last)return null;
  const roles=airRoles.map(role=>({
    role,label:titles[role].label,wage:quoted(t,role),trained:mayServe(record,role),
    open:!!quoted(t,role)&&t.openings.includes(role),mayApply:canHire(context,record,role)
  }));
  const current=job?{employerName:job.employerName,role:job.role,wage:job.wage,
    local:job.employerId===t?.employerId,eligible:canWork(context,record,job.role)}:null;
  return {employerName:t?.employerName??null,eligible:t?.eligible??false,currency:'联邦币',
    notice:text(t?.notice)?t.notice:null,roles,current,last};
}
