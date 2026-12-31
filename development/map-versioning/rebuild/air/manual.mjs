// Only a return to the original desk is allowed for a saved legacy session.
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {requireAir as check,reasonText} from './guard.mjs';

export const isManual=q=>q?.kind==='air'&&['sim-menu','sim'].includes(q.stage);
export function manualBoard(context,record,blocked){
  const {from,at,stage}=record.trip;
  const itinerary={kind:'air',from,stage:'desk',at};
  const pose=projectAirport(itinerary,context.nowMs);
  const actions=[{id:stage==='trainer'?'stop-training':'sim-close',label:'返回服务台'}];
  return {itinerary,pose,actions,notice:blocked?reasonText[blocked]:'请返回原机场服务台。'};
}
export function manualIntent(record,body,actions){return actions}
export function manualAct(context,record,action){
  const {from,stage}=record.trip;
  check(action.id===(stage==='trainer'?'stop-training':'sim-close'),'invalid-action');
  return {trip:{kind:'air',from,stage:'desk',at:context.nowMs}};
}
