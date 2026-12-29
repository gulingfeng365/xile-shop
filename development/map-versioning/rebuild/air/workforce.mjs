// The five existing transport jobs belong to the established economy.
// Their grades are useful for a carrier's contract proposal; they do not
// establish an airline job, a four-hour shift, or an approved amount.
import {industries,shiftMs} from '../../../../site/city2d-jobs.js';
import {airRoles,airQualifications,mayServe} from './crew.mjs';
import {airScheduleRevision,airRun} from './schedule.mjs';
import {whole} from './guard.mjs';

const titles=airQualifications(null);
const grades={captain:4,'first-officer':3,cabin:1,ground:0};
const sector=8;
export const airWorkforce=Object.freeze(airRoles.map(role=>{
  const grade=grades[role],job=industries[sector].jobs[grade];
  return Object.freeze({role,key:'extra:air-'+role,label:titles[role].label,sector,
    industry:industries[sector].name,grade,referencePay:job.pay,referenceShiftMs:shiftMs,currency:'联邦币'});
}));
const text=(s,length=160)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=length&&
  !/[\u0000-\u001f\u007f]/.test(s);
const id=s=>text(s)&&/^[A-Za-z0-9._:/-]+$/.test(s);
const employer=v=>whole(v)||id(v);
const amount=v=>whole(v)&&v>0;
const contractKeys=['revision','employerId','employerName','contractId','role','wage'];
export const sameTerms=(a,b)=>!!(a&&b&&contractKeys.every(k=>a[k]===b[k]));
export const validTerms=q=>q&&id(q.revision)&&employer(q.employerId)&&text(q.employerName,80)&&
  id(q.contractId)&&airRoles.includes(q.role)&&amount(q.wage);
const validJob=(q,at)=>validTerms(q)&&whole(q.hiredMs)&&q.hiredMs<=at;
export const sameJob=(a,b)=>sameTerms(a,b)&&a.hiredMs===b.hiredMs;
export const trialOnly=({airServices:s})=>s?.trial===true&&!Object.hasOwn(s,'staff');
export function staffTerms({airServices:s}){
  const t=s?.staff;
  if(!t||s.approved!==true||s.revision!==airScheduleRevision||s.revision!==t.revision||
    !employer(t.employerId)||!text(t.employerName,80)||!id(t.contractId)||typeof t.eligible!=='boolean'||
    !Array.isArray(t.openings)||t.openings.length>airRoles.length||new Set(t.openings).size!==t.openings.length||
    !t.openings.every(role=>airRoles.includes(role))||
    !airRoles.every(role=>Object.hasOwn(t.wages??{},role)&&amount(t.wages[role])))return null;
  return t;
}
export function jobTerms(t,role){
  if(!t||!airRoles.includes(role))return null;
  const {revision,employerId,employerName,contractId,wages}=t;
  return {revision,employerId,employerName,contractId,role,wage:wages[role]};
}
export function canHire(context,record,role){
  const t=staffTerms(context);
  return !!t&&t.eligible&&t.openings.includes(role)&&mayServe(record,role)&&!record.log.airJob;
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
  if(source.status==='pending'&&(source.amount===0||source.amount===job.wage))display.status='pending';
  if(source.status==='paid'&&source.amount===job.wage&&id(source.receiptId)){
    display.status='paid';display.amount=job.wage;
  }
  return display;
}
export function staffCard(context,record){
  const t=staffTerms(context),job=record.log.airJob;
  const last=settlement(record,context.airServices?.staff?.last);
  if(!t&&!job&&!last)return null;
  const roles=airRoles.map(role=>({
    role,label:titles[role].label,wage:t?.wages[role]??null,trained:mayServe(record,role),
    open:t?.openings.includes(role)??false,mayApply:canHire(context,record,role)
  }));
  const current=job?{employerName:job.employerName,role:job.role,wage:job.wage,
    local:job.employerId===t?.employerId,eligible:canWork(context,record,job.role)}:null;
  return {employerName:t?.employerName??null,eligible:t?.eligible??false,currency:'联邦币',
    notice:text(t?.notice)?t.notice:null,roles,current,last};
}
