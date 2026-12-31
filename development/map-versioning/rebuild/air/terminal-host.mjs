import {airOperatorSite,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {commercialStages} from '../../../../site/city2d-rebuild-air-journey.js';
import {isManual,manualBoard,manualAct} from './manual.mjs';
import {isPersonnel,jobsOption,startPersonnel,personnelBoard,personnelAct} from './personnel.mjs';
import {serviceOptions,enterService,serviceBoard,serviceAct} from './commercial.mjs';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {airQualifications,mayServe} from './crew.mjs';
import {verifyAirport} from './airport.mjs';
import {startTraining,trainingBoard,trainingAct} from './training.mjs';
import {requireAir as check,reasonText,equal} from './guard.mjs';

const begin=(site,stage,at)=>({kind:'air',stage,from:site.id,at});
export function terminalDoors({ground,original}){
  const site=original?.at&&airOperatorSite(null,ground);
  return site?[{id:'enter-airport',label:'进入'+site.name,fields:{siteId:site.id}}]:[];
}
function trainingOptions(record){
  const book=airQualifications(record);
  return ['first-officer','captain','cabin','ground'].map(role=>{
    const {label,qualified}=book[role],locked=role==='captain'&&!mayServe(record,'first-officer');
    return {id:'train-'+role,label:label+(locked?' · 先通过副驾':qualified?'复训':'训练'),
      fields:{role},...locked?{disabled:true}:{}};
  });
}
export async function terminalBoard(context,record,blocked){
  const {trip,lock}=record,site=airAirport(trip.from);
  check(site&&site.district===lock.district&&airGap(lock.point,site.point)<=1.5,'record-unavailable');
  if(isManual(trip))return manualBoard(context,record,blocked);
  if(isPersonnel(trip))return personnelBoard(context,record,blocked);
  if(trip.stage==='trainer')return trainingBoard(context,record,blocked);
  let itinerary,pose;
  if(commercialStages.includes(trip.stage)){
    const board=await serviceBoard(context,record,blocked);
    if(board.pose.stage!=='desk')return board;
    ({itinerary,pose}=board);
  }else{
    check(['entry','desk','exit'].includes(trip.stage)&&
      (trip.stage!=='entry'||equal(lock.point,trip.access)),'record-unavailable');
    itinerary={...trip};pose=projectAirport(itinerary,context.nowMs);
  }
  const actions=[];
  let notice='从原航站楼正门进入一层，沿公共走廊前往航空服务台。';
  if(pose.stage==='desk'){
    notice='现场模拟训练不收费，不产生客票或工资。请先选择岗位。';
    if(!blocked){
      const list=serviceOptions(context,record);
      const jobs=jobsOption(context,record);
      if(list.length)notice=jobs?'选择乘机、岗位训练或查看招聘。实班按合同签入。':
        '选择实班乘机或岗位训练。就地模拟训练不收费。';
      if(jobs)list.push(jobs);
      actions.push(...list,{id:'sim-open',label:'全程驾驶模拟'},...trainingOptions(record));
    }
    actions.push({id:'exit',label:'离开航站楼'});
  }else if(pose.stage==='exit')notice='正在沿公共走廊返回原机场门口。';
  else if(pose.stage==='outside'){
    actions.push({id:'ack',label:'回到街道'});notice='已到航站楼门口。';
  }
  return {pose,itinerary,actions,notice:blocked?reasonText[blocked]:notice};
}
export async function terminalAct(context,record,board,action,blocked){
  const {nowMs,ground}=context;
  if(action.id==='enter-airport'){
    const site=airAirport(action.fields.siteId);
    check(site&&site===airOperatorSite(null,ground),'door-required');
    check(await verifyAirport(context,site,ground.point),'blocked-door');
    return {trip:{...begin(site,'entry',nowMs),access:[...ground.point]}};
  }
  const site=airAirport(record.trip.from);
  if(isManual(record.trip)||action.id==='sim-open')return manualAct(context,record,action,blocked);
  if(isPersonnel(record.trip))return personnelAct(context,record,action,blocked);
  if(record.trip.stage==='trainer'){
    return trainingAct(context,record,board,action,blocked,begin(site,'desk',nowMs));
  }
  if(commercialStages.includes(record.trip.stage)&&board.pose.stage!=='desk'){
    return serviceAct(context,record,board,action,blocked);
  }
  if(action.id==='exit')return {trip:begin(site,'exit',nowMs)};
  if(action.id==='ack'){
    check(board.pose.stage==='outside'&&equal(board.pose.point,site.point),'door-required');
    check(await verifyAirport(context,site),'map-unavailable');
    return {trip:null,land:[...site.point]};
  }
  check(!blocked,blocked);
  if(action.id==='jobs')return startPersonnel(record,nowMs);
  if(action.id==='flight-list'||action.id==='duty-list')return enterService(context,record,action);
  if(action.id.startsWith('train-')){
    return {trip:startTraining(record,site,action.fields.role,nowMs)};
  }
  check(false,'invalid-action');
}
