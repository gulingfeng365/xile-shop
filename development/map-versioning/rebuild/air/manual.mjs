// Service-desk simulator only. The actor stays at the original counter.
// A checkpoint contains short control runs, never client coordinates,
// airborne time, scores, qualifications, occupancy or financial data.
import {metre as m} from '../../../../site/city2d-grid.js';
import {airAirport,airDestination} from '../../../../site/city2d-rebuild-air-airport.js';
import {airFlight} from '../../../../site/city2d-rebuild-air-jet.js';
import {motionSeconds} from '../../../../site/city2d-rebuild-air-kinematics.js';
import {simGuide} from '../../../../site/city2d-rebuild-air-guidance.js';
import {simSeed,simExercises,simTickMs,simTickLimit,simFrameLimit,simFinished,
  simAdvance,simDecode} from '../../../../site/city2d-rebuild-air-sim.js';
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {whole,point,requireAir as check,reasonText} from './guard.mjs';

const at=(from,stage,nowMs)=>({kind:'air',from,stage,at:nowMs});
export const isManual=q=>q?.kind==='air'&&['sim-menu','sim'].includes(q.stage);
const closed={id:'sim-close',label:'返回服务台'};
const phases=['line-up','takeoff-roll','climb','outbound','enroute','inbound','approach',
  'missed','crosswind','downwind','base','landing-roll','parked'];
const states=['ready','roll','flight','landing','landed','aborted','failed'];
const failures=['runway','gear','alignment','touch-speed','sink','stall','overspeed',
  'ceiling','airspace','terrain','missed','fuel'];
const inRange=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const clockMs=t=>Math.floor(motionSeconds(t)*1000+1e-6);
const carryLimit=3000;
const keys=(q,names)=>q&&typeof q==='object'&&!Array.isArray(q)&&
  Object.keys(q).length===names.length&&names.every(name=>Object.hasOwn(q,name));
const validLoop=(s,p)=>s.goArounds===0?s.loop===null:
  keys(s.loop,['atM','elevationM'])&&inRange(s.loop.atM,2700,6500)&&
  inRange(s.loop.elevationM,p.to.deckM+14,8800);
function validTouchdown(s,p){
  if(!s.touchdown)return s.touchdown===null&&s.status!=='landed'&&s.status!=='landing';
  const t=s.touchdown;
  return ['landed','landing','failed'].includes(s.status)&&
    keys(t,['rightM','alongM','speedMps','sinkMps'])&&
    inRange(t.rightM,-12,12)&&inRange(t.alongM,-p.to.lengthM/2,p.to.lengthM/2)&&
    inRange(t.speedMps,36,56)&&inRange(t.sinkMps,0,2.8);
}
function checkedState(record){
  const t=record.trip,s=t.model;
  const plan=airFlight(t.service,t.from),fail='record-unavailable';
  check(plan&&simExercises.includes(t.exercise)&&whole(t.session)&&t.session>0&&t.session<=record.seq&&
    whole(t.startedMs)&&t.startedMs<=t.at&&whole(t.carryMs)&&t.carryMs<=carryLimit,fail);
  const seed=simSeed(plan,t.exercise);
  check(keys(s,Object.keys(seed))&&whole(s.frame)&&s.frame<=simFrameLimit&&
    s.frame*simTickMs+t.carryMs<=clockMs(t.at-t.startedMs)&&
    whole(s.manualTicks)&&s.manualTicks<=s.frame&&whole(s.goArounds)&&s.goArounds<=s.frame&&
    states.includes(s.status)&&phases.includes(s.phase)&&whole(s.aid)&&s.aid<=15&&
    typeof s.gearDown==='boolean'&&point(s.point)&&validLoop(s,plan)&&validTouchdown(s,plan)&&
    (s.status==='failed'?failures.includes(s.reason):s.reason===null)&&
    [s.gear,s.throttle,s.thrust,s.spoiler].every(x=>inRange(x,0,1))&&
    inRange(s.speedMps,0,230)&&inRange(s.verticalMps,-61,61)&&inRange(s.heading,-Math.PI,Math.PI)&&
    inRange(s.elevationM,0,8800)&&inRange(s.topM,s.elevationM,8800)&&
    inRange(s.fuelKg,0,seed.fuelKg)&&inRange(s.bank,-.63,.63)&&
    [s.pitch,s.pitchTarget].every(x=>inRange(x,-.27,.27))&&
    inRange(s.distanceM,0,230*s.frame*simTickMs/1000+.001)&&
    inRange(s.trackM,0,Math.max(50000,plan.lengthM)),fail);
  const guide=simGuide(plan,s);
  check(guide.missM<=4825&&Math.hypot(s.point[0]-seed.point[0],s.point[1]-seed.point[1])
    <=(s.distanceM+.001)*m,fail);
  return plan;
}
function publicModel(s){
  const {loop,touchdown}=s;
  return {...s,point:[...s.point],loop:loop&&{...loop},touchdown:touchdown&&{...touchdown}};
}
export function manualBoard(context,record,blocked){
  const {trip:t}=record,site=airAirport(t.from);
  const actions=[],itinerary=at(t.from,t.stage,t.at);
  let notice;
  if(t.stage==='sim-menu'){
    notice='选一条真实航线在服务台练习。可从起飞开始，也可直接练习最后 2.4 公里。';
    if(!blocked)for(const {service} of site.doors){
      const dest=airAirport(airDestination(service,site.id));
      const label=service+' · '+dest.name;
      for(const id of ['sim-launch','sim-final'])actions.push({id,label,fields:{service}});
    }
  }else{
    checkedState(record);
    const {service,session,exercise,model}=t;
    Object.assign(itinerary,{service,session,exercise,model:publicModel(model)});
    notice='原地模拟，不改变行程和资格。手动接管后，可随时开启教练辅助。';
    if(!blocked){
      if(!simFinished(model))actions.push({id:'sim-save',label:'保存操纵'});
      actions.push({id:'sim-again',label:'重新练习'},{id:'sim-open',label:'换航线'});
    }
  }
  actions.push(closed);
  const pose=projectAirport(itinerary,context.nowMs);
  return {itinerary,pose,actions,notice:blocked?reasonText[blocked]:notice};
}

// Leave every other action under the ordinary strict field whitelist.
// A replay is bounded before decoding, then verified against the stored
// session, owner clock and actor scope by the surrounding air host.
export function manualIntent(record,body,actions){
  if(body?.id!=='sim-save'||record.trip?.stage!=='sim')return actions;
  const input=body.inputs;
  check(typeof input==='string'&&input.length>0&&input.length<=2*simTickLimit,'sim-controls');
  return actions.map(a=>a.id==='sim-save'?{...a,fields:{inputs:input}}:a);
}
function save(context,record,input){
  const t=record.trip,plan=checkedState(record);
  let commands;
  try{commands=simDecode(input)}
  catch{check(false,'sim-controls')}
  // Keep a small network-jitter credit, never a stock of offline time.
  const available=clockMs(Math.min(context.nowMs-t.at,60000))+t.carryMs;
  const spent=commands.length*simTickMs;
  check(spent<=available,'sim-clock');
  let model=t.model;
  for(const flags of commands){
    check(!simFinished(model),'sim-controls');
    model=simAdvance(plan,model,flags);
  }
  return {trip:{...t,model,at:context.nowMs,carryMs:Math.min(carryLimit,available-spent)}};
}
export function manualAct(context,record,action,blocked){
  const {id}=action,{trip:t}=record,{nowMs}=context;
  if(id==='sim-close')return {trip:at(t.from,'desk',nowMs)};
  check(!blocked,blocked);
  if(id==='sim-open')return {trip:at(t.from,'sim-menu',nowMs)};
  if(id==='sim-save')return save(context,record,action.fields.inputs);
  const repeat=id==='sim-again';
  check(repeat||id==='sim-launch'||id==='sim-final','invalid-action');
  const service=repeat?t.service:action.fields.service;
  const exercise=repeat?t.exercise:id==='sim-launch'?'departure':'final';
  const plan=airFlight(service,t.from);
  check(plan&&plan.dispatch.ok,'aircraft-unavailable');
  return {trip:{...at(t.from,'sim',nowMs),session:record.seq+1,service,exercise,startedMs:nowMs,
    carryMs:0,model:simSeed(plan,exercise)}};
}
