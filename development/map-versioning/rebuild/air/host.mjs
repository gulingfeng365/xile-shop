// One private owner transaction. Reads derive a pose without generating
// travel credit, writes return a prospective record for the owner's CAS.
// There is no database access, ambient identity or wall clock in this module.
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {Refused,requireAir,reasonText,selectAction,whole,flightRights,verifyMap,
  readAirRecord,saveAirRecord} from './guard.mjs';
import {rotorDoors,rotorLog,validateRotorLog,rotorBoard,rotorAct} from './rotor.mjs';

function boardFor(context,record,blocked){
  validateRotorLog(record.log);
  if(!record.trip){
    const reason=blocked??(context.ground.scene==='street'?null:'ground-required');
    const actions=reason?[]:rotorDoors(context);
    const notice=reason?reasonText[reason]:actions.length?'已到通航入口，请从公共门厅进入。':
      '可前往公共通航点学习直升机起降。先选入口开始步行导览。';
    return {pose:null,actions,notice};
  }
  requireAir(record.trip.kind==='helicopter','record-unavailable');
  return rotorBoard(context,record,blocked);
}
function publicReply(context,record,board,blocked){
  const {paused,revision}=context.clock;
  const {lessons,journeys,metres}=record.log.rotor;
  const reply={...board,ok:true,seq:record.seq,pin:airPin,nowMs:context.nowMs,
    revision,paused,blocked,training:{lessons,journeys,metres}};
  if(paused){reply.actions=[];reply.notice=reasonText.paused}
  return reply;
}
export async function airStep(context={}){
  const {body=null,record:prior=null}=context;
  let snapshot=null;
  try{
    const record=readAirRecord(context,{rotor:rotorLog()});
    const blocked=flightRights(context.rights,context.journeyBusy);
    const board=boardFor(context,record,blocked);
    snapshot=publicReply(context,record,board,blocked);
    if(body===null)return {ok:true,state:prior,reply:snapshot};
    if(!record.trip){
      requireAir(!blocked,blocked);
      requireAir(context.ground.scene==='street','ground-required');
      requireAir(body?.id!=='enter'||board.actions.length,'door-required');
    }
    const action=selectAction(body,record.seq,board.actions,context.clock.paused);
    const {land,...next}=await rotorAct(context,record,board,action,blocked);
    verifyMap(context);
    const state=saveAirRecord(context,record,next);
    const after=land?{pose:null,actions:[],settled:true,notice:'已从楼门回到街道。'}:
      boardFor(context,state,blocked);
    const reply=publicReply(context,state,after,blocked);
    return {ok:true,state,reply,...land?{land}:{}};
  }catch(error){
    const reason=error instanceof Refused?error.message:'air-unavailable';
    const base=snapshot??{pin:airPin,seq:0,
      nowMs:whole(context.nowMs)?context.nowMs:null,paused:true,pose:null,actions:[]};
    const reply={...base,ok:false,reason,notice:reasonText[reason]??reasonText['air-unavailable']};
    return {ok:false,reason,state:prior,reply};
  }
}
