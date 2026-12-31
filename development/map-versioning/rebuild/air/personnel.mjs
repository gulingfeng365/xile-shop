// One signed appointment per actor. Training, reviewing a vacancy, duty
// admission and settling a run are distinct decisions. Even a departure
// at a different city must release the original contract, not a local one.
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {airQualifications} from './crew.mjs';
import {requireAir as check,reasonText} from './guard.mjs';
import {staffTerms,staffCard,canHire,jobTerms,validTerms,sameTerms,sameJob} from './workforce.mjs';

const at=(from,stage,nowMs)=>({kind:'air',from,stage,at:nowMs});
const profiles=['jobs','contract'];
export const isPersonnel=q=>q&&profiles.includes(q.stage);
export const jobsOption=(context,record)=>staffCard(context,record)?{id:'jobs',label:'岗位与考勤'}:null;
export const startPersonnel=(record,nowMs)=>({trip:at(record.trip.from,'jobs',nowMs)});

function canConfirm(context,record){
  const {action,proposed:p}=record.trip;
  return action==='leave'?sameJob(p,record.log.airJob):
    action==='hire'&&canHire(context,record,p.role)&&sameTerms(p,jobTerms(staffTerms(context),p.role));
}
function details(t){
  return {role:t.proposed.role,wage:t.proposed.wage,employerName:t.proposed.employerName,action:t.action};
}
export function personnelBoard(context,record,blocked){
  const q=record.trip,{nowMs}=context,staff=staffCard(context,record);
  const itinerary=at(q.from,q.stage,q.at),pose=projectAirport(itinerary,nowMs);
  const actions=[];
  let notice,proposal=null;
  if(q.stage==='contract'){
    check(['hire','leave'].includes(q.action)&&validTerms(q.proposed),'record-unavailable');
    const leaving=q.action==='leave';
    proposal=details(q);
    const ready=canConfirm(context,record);
    if(!blocked&&ready){
      const title=airQualifications(record)[proposal.role].label;
      actions.push({id:leaving?'leave-job':'accept-job',label:(leaving?'确认离职 · ':'确认签约 · ')+title});
    }
    actions.push({id:'jobs',label:'暂不变更'});
    notice=!ready?reasonText['air-contract']:leaving?'确认离开原雇主。保留已登记的训练和考勤记录。':
      '合同按 4 游戏小时报价，完勤后按实际工时核算。漏做或被接替不计薪。';
  }else{
    const job=staff?.current;
    if(job){
      if(!blocked)actions.push({id:'review-leave',label:'办理离职'});
      notice=!job.local?'当前服务台与原雇主不同。可查看原岗位或办理离职，不会自动调岗。':
        job.eligible?'已签约，可在航空服务台选择排班。':staff.notice??'原岗位暂不可签入，请核对岗位条件。';
    }else{
      if(!blocked)for(const row of staff?.roles??[]){
        if(row.mayApply)actions.push({id:'apply-'+row.role,label:'应聘'+row.label,fields:{role:row.role}});
      }
      notice=staff?.notice??(!staff?.eligible?'暂不能办理新签约。':
        actions.length?'请选择已通过实操的岗位，再核对合同。':
        staff.roles.every(r=>r.wage===null)?'用人单位尚未核价，可先返回服务台完成岗位实操。':
        '当前没有符合条件的空缺。可返回服务台完成岗位实操。');
    }
    actions.push({id:'close-jobs',label:'返回服务台'});
  }
  return {itinerary,pose,proposal,actions,notice:blocked?reasonText[blocked]:notice};
}
export function personnelAct(context,record,choice,blocked){
  const q=record.trip,{nowMs}=context;
  if(choice.id==='close-jobs')return {trip:at(q.from,'desk',nowMs)};
  if(choice.id==='jobs')return startPersonnel(record,nowMs);
  check(!blocked,blocked);
  if(q.stage==='jobs'){
    const leave=choice.id==='review-leave';
    const proposed=leave?record.log.airJob:jobTerms(staffTerms(context),choice.fields?.role);
    check(proposed&&(leave||canHire(context,record,proposed.role)),'air-contract');
    return {trip:{...at(q.from,'contract',nowMs),action:leave?'leave':'hire',proposed:{...proposed}}};
  }
  check(q.stage==='contract'&&canConfirm(context,record),'air-contract');
  const log={...record.log},action=q.action;
  const job=action==='leave'?log.airJob:{...q.proposed,hiredMs:nowMs};
  if(action==='leave')delete log.airJob;
  else log.airJob=job;
  return {trip:at(q.from,'desk',nowMs),log,jobChange:{action,...job}};
}
