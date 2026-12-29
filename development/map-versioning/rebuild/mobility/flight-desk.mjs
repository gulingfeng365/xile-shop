import {airOperatorSite} from '../../../../site/city2d-rebuild-air-airport.js';
import {airRun,airScheduleRevision} from '../air/schedule.mjs';
import {airWorkforce,sameJob} from '../air/workforce.mjs';
import {airDutyResult} from '../air/mission.mjs';
import {airLeg,cityIndex,normalize,whole,ensure,firmFor} from './economy.mjs';

import {carrierOpenings,holdFor,closeDuty} from './crew-pay.mjs';

const roles=airWorkforce.map(j=>j.role);
const lastCrew=`SELECT role,passed,paid,wage AS rate,worked_ms AS workedMs,
 prior_carry AS priorCarry,carry,earned AS amount FROM world63_transit_crews_v1
 WHERE scope=?1 AND epoch=?2 AND run=?3 AND role=?4 AND contract=?5 AND result IS NOT NULL`;
const currentCrew=`SELECT c.role,c.run,c.contract,c.held,c.prior_carry AS priorCarry,c.wage AS rate,
 o.world_ms AS worldMs,o.motion_ms AS motionMs FROM world63_transit_crews_v1 c
 JOIN world63_transit_operations_v1 o ON o.event=c.duty
 WHERE c.scope=?1 AND c.epoch=?2 AND c.run=?3 AND c.result IS NULL`;
const staffing=`SELECT role,COUNT(*) AS n FROM world63_transit_jobs_v1
 WHERE firm=?1 AND resigned IS NULL GROUP BY role`;
const dispatched=`SELECT firm,mode,vehicle,service FROM world63_transit_runs_v1 WHERE epoch=?1 AND run=?2`;
export function dutyAffordable(cash,work,leg,prior){
 if(!whole(cash)||!whole(work.held)||!work.held)return false;
 if(prior&&(prior.firm!==leg.firm||prior.mode!=='air'||prior.vehicle!==leg.vehicleId||
     prior.service!==(leg.dispatchService??leg.service)))return false;
 return cash>=work.held+(prior?0:leg.dispatch+leg.maintenance);
}
const held=`SELECT (SELECT COUNT(*) FROM world63_transit_tickets_v1 WHERE epoch=?1 AND run=?2) AS used,
 (SELECT json_group_array(role) FROM world63_transit_crews_v1 WHERE epoch=?1 AND run=?2) AS taken`;
const signed=`SELECT contract,firm,role,wage FROM world63_transit_jobs_v1 WHERE scope=?1 AND resigned IS NULL`;
async function attendance(db,key,epoch,entry){
 if(!entry?.job)return null;
 const {role,runId,id,job}=entry;
 const q=await db.prepare(lastCrew).bind(key,epoch,runId,role,job.contractId).first();
 if(!q||q.rate!==job.wage)return null;
 const {rate,workedMs,amount,carry,priorCarry}=q;
 return {id,role,runId,passed:q.passed===1,rate,workedMs,carry,priorCarry,amount,
   status:!q.passed?'not-earned':!amount?'accrued':q.paid?'paid':'pending',
   ...q.paid?{receiptId:q.paid}:{}};
}
export async function flightDesk({db,key,epoch,available,firmAt,enabled,clock,stage,staged,rights,record,ground}){
 const city=airOperatorSite(record?.trip,ground)?.city??null;
 const job=record?.log?.airJob,proposed=record?.trip?.proposed;
 const firm=cityIndex(city)?firmAt(city):null;
 const jobHere=job?.employerId===firm?.id;
 const [last,active,duty,counts]=await Promise.all([attendance(db,key,epoch,record?.log?.airAttendance),
  db.prepare(signed).bind(key).first(),
  record?.trip?.role&&record.trip.stage==='aboard'&&record.trip.trial===false?
   db.prepare(currentCrew).bind(key,epoch,record.trip.runId).first():null,
  firm?db.prepare(staffing).bind(firm.id).all():null]);
 const {wages,vacancies}=carrierOpenings(firm,city,counts?.results);
 const registered=job&&active&&active.contract===job.contractId&&active.firm===job.employerId&&
  active.wage===job.wage&&active.role===job.role;
 if(registered&&jobHere)wages[job.role]=job.wage;
 const eligible=!!(firm&&enabled(city)&&!rights?.assigned&&!rights?.vehicle&&available!==null&&
  (registered&&jobHere||!job&&!active));
 const contractId=(jobHere&&job?.contractId)||(firm&&firm.id===proposed?.employerId&&proposed.contractId)
  ||'air-contract/'+crypto.randomUUID();
 const staff=firm?{revision:airScheduleRevision,employerId:firm.id,employerName:firm.name,contractId,
  wages,openings:eligible?Object.keys(vacancies):[],eligible,last,
  notice:eligible?'按每 4 游戏小时报价，签到至最后一项核验按时计薪，完勤后到账。':'请核对工作安排、原雇主及账户状态。'}:null;

 const airServices={
  approved:true,revision:airScheduleRevision,staff,
  async confirm(input){
   const run=airRun(input.runId);
   if(!run||run.from!==input.from||run.to!==input.to||run.capacity!==input.capacity||
     !firm||!enabled(city)||airLeg(run).operatorData.originCity!==city)return null;
   const q=await db.prepare(held).bind(epoch,run.runId).first();
   if(!q||!whole(q.used)||q.used>run.capacity)return null;
   const taken=new Set(JSON.parse(q.taken));
   const remaining=run.capacity-q.used;
   return {ok:true,runId:run.runId,nextSeat:remaining?q.used+1:null,remaining,roles:roles.filter(r=>!taken.has(r))};
  },
  async reserve(input){
   const q=staged();
   if(!q||q.action!=='ride'||q.leg.mode!=='air'||q.leg.runId!==input.runId||q.event!==input.receiptId||
     !whole(input.seat)||!input.seat||input.seat>q.leg.capacity||q.seat!=null)return null;
   q.seat=input.seat;
   return {ok:true,runId:input.runId,seat:input.seat};
  },
  async reserveDuty(input){
   const run=airRun(input.runId);
   if(!eligible||!registered||!jobHere||!run||input.role!==job.role||input.wage!==job.wage||
    input.employerId!==job.employerId||input.contractId!==job.contractId||staged())return null;
   const leg=normalize(airLeg(run));
   ensure(leg.firm===job.employerId);
   const work=holdFor(run,clock.motionMs,job);
   // A passenger or another member of this exact crew may already
   // have funded departure. The final batch rechecks the current run.
   const prior=await db.prepare(dispatched).bind(epoch,leg.dispatchId??leg.runId).first();
   if(!dutyAffordable(firm.cash,work,leg,prior))return null;
   stage({action:'duty',leg,job,work});
   return {ok:true,runId:run.runId,role:job.role};
  }
 };
 function result(step){
  const entry=staged();
  if(step.jobChange){
   const {action,...terms}=step.jobChange;
   const hire=action==='hire';
   ensure((hire||action==='leave')&&!entry);
   if(hire)ensure(eligible&&!active&&sameJob(terms,step.state.log.airJob)&&terms.employerId===firm.id&&
    terms.contractId===contractId&&vacancies[terms.role]&&terms.wage===wages[terms.role]);
   else ensure(registered&&sameJob(terms,job)&&!step.state.log.airJob);
   const originCity=(terms.employerId-8)/12;
   ensure(firmFor(originCity)===terms.employerId);
   stage({action,job:terms,vacancy:vacancies[terms.role],leg:{mode:'air',originCity,firm:terms.employerId,service:'air-job',runId:terms.contractId}});
  }else if(step.dutyResult){
   const proof=airDutyResult(record,clock.motionMs);
   ensure(!entry&&registered&&proof&&JSON.stringify(proof)===JSON.stringify(step.dutyResult)&&
    sameJob(step.state.log.airAttendance.job,job)&&proof.role===job.role);
   const leg=normalize(airLeg(airRun(proof.runId)));
   const work=closeDuty(duty,proof,record,job);
   const action=!proof.passed?'miss':!work.amount?'accrued':
     available==null||!whole(available+work.amount)?'pending':'wage';
   stage({action,leg,job,work});
  }else if(entry?.action==='duty'){
   ensure(step.state.trip?.runId===entry.leg.runId&&sameJob(step.state.trip.job,entry.job));
  }
 }
 return {airServices,result};
}
