// Original terminal → sealed express → physical apron → registered run.
// Selections hold no stock. Only the first accepted gate transaction can
// reserve a position. Later frames are pure replays of that admission.
import {airAirport,airGate} from '../../../../site/city2d-rebuild-air-airport.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airConnection,airDepartures,nextAirConnection,scheduledJet} from '../../../../site/city2d-rebuild-air-connection.js';
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {jetSeat} from '../../../../site/city2d-rebuild-air-plane.js';
import {verifyAirport} from './airport.mjs';
import {canWork,trialOnly} from './workforce.mjs';
import {airRoles,airQualifications,mayServe} from './crew.mjs';
import {airRun,airScheduleRevision} from './schedule.mjs';
import {channel,quoteFare,admit,counter,validAdmission} from './admission.mjs';
import {airDutyResult,dutyStatus,dutyPreview} from './mission.mjs';
import {requireAir as check,reasonText,whole,equal} from './guard.mjs';

const action=(id,label,fields)=>({id,label,...fields?{fields}:{}});
const desk=()=>action('desk','返回服务台');
const cancel=()=>action('return-express','乘捷运返回');
const atDesk=(from,at)=>({kind:'air',stage:'desk',from,at});
const request=(from,role,at)=>({kind:'air',stage:'departures',from,at,role});
const service=(from,role,runId,stage,at)=>({kind:'air',stage,from,role,runId,at,revision:airScheduleRevision});
const credential=(record,role)=>role===null||mayServe(record,role);
const restriction=(context,record,role)=>!channel(context,role)?'air-supply':
  role&&!canWork(context,record,role)?'air-contract':null;
const stamp=(q,t)=>{if(whole(t))q.refreshMs=t};
const fareText=f=>f.free?'免付':f.amount+' 联邦币';
const stationName=run=>run.service+' · '+airAirport(run.to).name;

export function serviceOptions(context,record){
  const options=[];
  if(channel(context,null))options.push(action('flight-list','客运航班'));
  const book=airQualifications(record);
  for(const role of airRoles)if(canWork(context,record,role)&&channel(context,role)){
    options.push(action('duty-list',book[role].label+(trialOnly(context)?'试岗':'值勤'),{role}));
  }
  return options;
}
export function enterService(context,record,action){
  const role=action.id==='duty-list'?action.fields.role:null;
  check(channel(context,role),'air-supply');
  check(!role||canWork(context,record,role),'air-contract');
  return {trip:request(record.trip.from,role,context.nowMs)};
}
function roster(context,record,blocked){
  const {nowMs}=context,{from,at,role}=record.trip;
  const itinerary=request(from,role,at),duty=!!role;
  const reason=blocked??restriction(context,record,role);
  const schedule=reason?[]:airDepartures(from,nowMs,duty);
  const departures=schedule.map(({run,gate,closeMs,latestDeskMs,lastTrainMs,transfer})=>
    ({run,gate,closeMs,latestDeskMs,lastTrainMs,arriveGateMs:transfer.endMs}));
  const actions=schedule.map(({run})=>action('select-flight',stationName(run),{runId:run.runId}));
  actions.push(desk());
  if(schedule.length)stamp(itinerary,Math.min(...schedule.map(q=>q.latestDeskMs))+1);
  const who=duty?airQualifications(record)[role].label+'值勤':'乘机';
  const notice=reason?reasonText[reason]:schedule.length?'选择'+who+'班次。仅列尚能乘捷运赶到的航班，选择不占用名额。':
    '暂无可衔接的航班，请稍后再查。';
  return {pose:projectAirport(itinerary,nowMs),itinerary,actions,departures,notice};
}
function selection(context,record,run,blocked){
  const {nowMs}=context,{from,role,at,runId}=record.trip;
  const itinerary=service(from,role,runId,'selection',at);
  const connection=airConnection(runId,nowMs,!!role);
  const problem=blocked??restriction(context,record,role)??(!connection?.canReach?'missed-connection':null);
  const actions=[];
  let quote=null;
  if(!problem){
    if(!role)quote=quoteFare(context,run);
    stamp(itinerary,connection.latestDeskMs+1);
    actions.push(action('to-apron','乘捷运前往 G'+connection.gate,{runId}));
  }
  actions.push(action('reselect','重选航班'),desk());
  const notice=problem?reasonText[problem]:role?
    '在登机口签入本班。错过时限由安全系统接替，本次不登记完勤。':
    '到登机口核验余座和票价，确认后才办理乘机。捷运到站另留 15 秒办理。';
  const board={pose:projectAirport(itinerary,nowMs),itinerary,connection,actions,notice,quote};
  if(role&&!problem)board.dutyPlan=dutyPreview(run,role);
  return board;
}
function atStand(run,nowMs){
  const jet=scheduledJet(run.aircraftId,nowMs),gate=airGate(run.from,run.service);
  return jet?.nextRunId===run.runId&&jet.station===run.from&&jet.phase==='parked'&&
    jet.speedMps===0&&airGap(jet.point,gate.stand)<.00001;
}
function gateLabel(q,role,record){
  return role?'签入 · '+airQualifications(record)[role].label:
    '确认登机 '+jetSeat(q.seat).label+' · '+fareText(q.fare);
}
async function gateBoard(context,record,blocked,board){
  const {nowMs}=context,{run,pose}=board,{role}=record.trip,runId=run.runId;
  const actions=[cancel()];
  const reason=blocked??restriction(context,record,role)??(pose.phase==='gate-closed'?'boarding-closed':pose.phase==='gate-open'&&!atStand(run,nowMs)?'aircraft-unavailable':null);
  if(reason)return {...board,notice:reasonText[reason],actions,checkin:{reason}};
  if(role)board.dutyPlan=dutyPreview(run,role);
  if(pose.phase==='wait-gate')return {...board,actions,notice:
    '已到机坪登机口。尚未开始办理，可在此候机或乘原捷运返回。'};
  const q=await counter(context,record,run,role);
  if(!q.reason){
    const label=gateLabel(q,role,record);
    actions.unshift(role?action('sign-duty',label,{runId,role}):action('admit',label,{runId,offer:q.offer}));
  }
  const message=q.reason?reasonText[q.reason]:role&&trialOnly(context)?
    '本次为隔离试岗，不登记完勤或工资。':role?
    '签入后保留岗位至任务结束。每项限时操作须本人完成，未按时确认由安全系统接替。':
    '核对座位和本次实际报价。确认后随该班起降。';
  return {...board,actions,notice:message,checkin:q};
}

function validate(context,record){
  const {trip:q}=record;
  check(credential(record,q.role),'record-unavailable');
  if(q.stage==='departures')return null;
  const run=airRun(q.runId);
  check(run&&run.from===q.from&&run.revision===q.revision,'record-unavailable');
  const start=['selection','express'].includes(q.stage)?q.at:q.transferAt;
  check(whole(start)&&start>=context.ground.motionMs&&start<=q.at,'record-unavailable');
  const link=nextAirConnection(run.service,run.from,start,!!q.role);
  check(link?.canReach&&link.run.runId===q.runId,'record-unavailable');
  if(q.stage==='aboard'){
    check(validAdmission(record,run)&&atStand(run,q.at),'record-unavailable');
    if(!q.role)check(Array.isArray(q.events)&&!q.events.length,'record-unavailable');
  }
  return run;
}

export async function serviceBoard(context,record,blocked){
  const {nowMs}=context,q=record.trip;
  const {stage,from,role,runId,at}=q,run=validate(context,record);
  if(stage==='departures')return roster(context,record,blocked);
  if(stage==='selection')return selection(context,record,run,blocked);
  const itinerary=service(from,role,runId,stage,at);
  if(stage==='back'||stage==='aboard')itinerary.transferAt=q.transferAt;
  if(stage==='aboard')itinerary.seat=q.seat;
  let leg;
  try{leg=airJourney(itinerary)}catch{check(false,'record-unavailable')}
  let mission=null;
  if(stage==='aboard'&&role){
    mission=dutyStatus(record,leg.carriage,nowMs);
    stamp(itinerary,mission.duty.refreshMs);
  }
  const pose=projectAirport(itinerary,nowMs);
  const board={itinerary,run,pose,actions:[],notice:'正在乘机场捷运前往航站楼。'};
  if(pose.stage==='to-gate'){
    board.notice='经'+pose.transfer.name+'前往 G'+pose.transfer.gate+'。到站前不占名额。';
  }
  if(pose.stage==='gate')return gateBoard(context,record,blocked,board);
  if(mission){board.duty=mission.duty;board.dutyPlan=mission.dutyPlan}
  if(pose.stage==='aboard'){
    if(mission){
      board.notice=blocked?reasonText[blocked]:mission.notice;
      if(!blocked)board.actions=mission.actions;
    }else{
      const seat=jetSeat(q.seat).label;
      board.notice=(pose.phase==='queue'?'已核验登机，按机位顺序排队。':'已登记本班实名乘机。')+
        '座位 '+seat+'，目的地 '+airAirport(run.to).name+'。';
    }
  }
  if(pose.stage==='exit')board.notice='捷运已到航站楼。沿实际走廊步行出站。';
  if(pose.stage==='outside'){
    board.actions=[action('ack','回到街道')];
    board.notice='已到'+leg.exit.name+'正门。'+(q.trial?'试岗完毕，不登记完勤或工资。':mission?mission.notice:'');
  }
  return board;
}

async function destinations(context,run){
  for(const id of [run.from,run.to]){
    check(await verifyAirport(context,airAirport(id)),'map-unavailable');
  }
}
async function finish(context,record,board){
  const {role}=record.trip,site=airAirport(role==='ground'?board.run.from:board.run.to);
  check(board.pose.stage==='outside'&&equal(board.pose.point,site.point),'door-required');
  check(await verifyAirport(context,site),'map-unavailable');
  const result={trip:null,land:[...site.point],settledNotice:'已从'+site.name+'回到街道。'};
  if(role&&record.trip.trial!==true){
    result.dutyResult=airDutyResult(record,context.nowMs);
    check(result.dutyResult&&result.dutyResult.passed===board.duty.passed,'record-unavailable');
    result.log={...record.log,airAttendance:{...result.dutyResult,job:{...record.trip.job}}};
  }
  if(result.dutyResult?.passed){
    const {crew}=record.log,slot=crew[role],updated={...slot,duties:slot.duties+1};
    check(whole(updated.duties),'record-unavailable');
    result.log={...result.log,crew:{...crew,[role]:updated}};
    result.settledNotice+=board.duty.label+'完勤已登记。';
  }
  return result;
}
export async function serviceAct(context,record,board,choice,blocked){
  const {nowMs}=context,q=record.trip,{from,role,runId}=q;
  const {id,fields}=choice;
  if(id==='ack')return finish(context,record,board);
  if(id==='desk')return {trip:atDesk(from,nowMs)};
  if(id==='reselect')return {trip:request(from,role,nowMs)};
  if(id==='return-express'){
    check(board.pose.stage==='gate','door-required');
    return {trip:{...service(from,role,runId,'back',nowMs),transferAt:q.at}};
  }
  check(!blocked,blocked);
  if(id.startsWith('duty-')&&q.stage==='aboard'){
    check(role&&board.duty.active&&board.actions.some(a=>a.id===id),'invalid-action');
    return {trip:{...q,events:[...q.events,[id,nowMs]]}};
  }
  check(channel(context,role),'air-supply');
  check(!role||canWork(context,record,role),'air-contract');
  if(id==='select-flight')return {trip:service(from,role,fields.runId,'selection',nowMs)};
  if(id==='to-apron'){
    const {connection}=board;
    check(connection.canReach,'missed-connection');
    await destinations(context,connection.run);
    return {trip:service(from,role,runId,'express',nowMs)};
  }
  check(id==='admit'||id==='sign-duty','invalid-action');
  const {run}=board;
  check(atStand(run,nowMs),'aircraft-unavailable');
  check(equal(board.pose.point,airGate(from,run.service).gate),'door-required');
  await destinations(context,run);
  const place=await admit(context,record,run,board,choice);
  return {trip:{...service(from,role,runId,'aboard',nowMs),transferAt:q.at,...place,events:[]}};
}
