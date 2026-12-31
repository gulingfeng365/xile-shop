// One private owner transaction. Reads derive a pose without generating
// travel credit, writes return a prospective record for the owner's CAS.
// There is no database access, ambient identity or wall clock in this module.
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {Refused,requireAir,reasonText,selectAction,whole,flightRights,verifyMap,
  readAirRecord,saveAirRecord} from './guard.mjs';
import {manualIntent} from './manual.mjs';
import {validWorkforce,staffCard} from './workforce.mjs';
import {carrier,gateIntent} from './admission.mjs';
import {terminalDoors,terminalBoard,terminalAct} from './terminal-host.mjs';
import {airQualifications,validCrewProgress} from './crew.mjs';
import {rotorDoors,rotorLog,validateRotorLog,rotorBoard,rotorAct} from './rotor.mjs';

async function boardFor(context,record,blocked){
  validateRotorLog(record.log);
  requireAir(!Object.hasOwn(record.log,'crew')||validCrewProgress(record.log.crew),'record-unavailable');
  requireAir(validWorkforce(record),'record-unavailable');
  if(!record.trip){
    const reason=blocked??(context.ground.scene==='street'?null:'ground-required');
    const actions=reason?[]:[...rotorDoors(context),...terminalDoors(context)];
    const notice=reason?reasonText[reason]:actions[0]?.id==='enter-airport'?'已到原机场正门，可进入航站楼。':actions.length?'已到通航入口，请从公共门厅进入。':
      '可前往公共通航点学习直升机起降。先选入口开始步行导览。';
    return {pose:null,actions,notice};
  }
  if(record.trip.kind==='air')return terminalBoard(context,record,blocked);
  requireAir(record.trip.kind==='helicopter','record-unavailable');
  return rotorBoard(context,record,blocked);
}
function publicReply(context,record,board,blocked){
  const {paused,revision}=context.clock;
  const {lessons,journeys,metres}=record.log.rotor;
  const reply={...board,ok:true,seq:record.seq,pin:airPin,nowMs:context.nowMs,
    revision,paused,blocked,commercial:carrier(context),crew:airQualifications(record),training:{lessons,journeys,metres}};
  if(!record.trip||board.pose?.kind==='air'){
    const staff=staffCard(context,record);
    if(staff)reply.staff=staff;
  }
  if(paused){reply.actions=[];reply.notice=reasonText.paused}
  return reply;
}
export async function airStep(context={}){
  const {body=null,record:prior=null}=context;
  let snapshot=null;
  try{
    const record=readAirRecord(context,{rotor:rotorLog()});
    const blocked=flightRights(context.rights,context.journeyBusy);
    const board=await boardFor(context,record,blocked);
    snapshot=publicReply(context,record,board,blocked);
    if(body===null)return {ok:true,state:prior,reply:snapshot};
    if(!record.trip){
      requireAir(!blocked,blocked);
      requireAir(context.ground.scene==='street','ground-required');
      requireAir(!['enter','enter-airport'].includes(body?.id)||board.actions.some(a=>a.id===body.id),'door-required');
    }
    if(!context.clock.paused&&record.trip?.kind==='air'&&body.seq===record.seq){
      gateIntent(body,record,board);
      if(body.id==='to-apron'&&board.pose.stage==='selection'&&!board.connection?.canReach){
        requireAir(false,'missed-connection');
      }
    }
    const legal=manualIntent(record,body,board.actions);
    const action=selectAction(body,record.seq,legal,context.clock.paused);
    const apply=record.trip?.kind==='air'||action.id==='enter-airport'?terminalAct:rotorAct;
    const {land,settledNotice,dutyResult,jobChange,...next}=await apply(context,record,board,action,blocked);
    verifyMap(context);
    const state=saveAirRecord(context,record,next);
    const after=land?{pose:null,actions:[],settled:true,notice:settledNotice??'已从楼门回到街道。'}:
      await boardFor(context,state,blocked);
    const reply=publicReply(context,state,after,blocked);
    return {ok:true,state,reply,...land?{land}:{},...dutyResult?{dutyResult}:{},...jobChange?{jobChange}:{}};
  }catch(error){
    const reason=error instanceof Refused?error.message:'air-unavailable';
    const base=snapshot??{pin:airPin,seq:0,
      nowMs:whole(context.nowMs)?context.nowMs:null,paused:true,pose:null,actions:[]};
    const reply={...base,ok:false,reason,notice:reasonText[reason]??reasonText['air-unavailable']};
    return {ok:false,reason,state:prior,reply};
  }
}
