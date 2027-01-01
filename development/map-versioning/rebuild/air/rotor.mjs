import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airSite,districtSite} from '../../../../site/city2d-rebuild-air-sites.js';
import {reachableSites,rotorPlan} from '../../../../site/city2d-rebuild-air-space.js';
import {stillRotor,parkedRotor,rotorMotion,rotorAnchor} from '../../../../site/city2d-rebuild-air-flight.js';
import {projectRotor} from '../../../../site/city2d-rebuild-air-trip.js';
import {blockClear} from '../../../../site/city2d-rebuild-physics.js';
import {verifyPad} from './pad.mjs';
import {requireAir as check,whole,equal,reasonText} from './guard.mjs';

export const rotorLog=()=>({lessons:0,journeys:0,metres:0});
const marks={lift:1,hover:2,left:4,right:4,forward:8,back:8,land:16};
const requirements=[
  [1,'垂直起飞'],[2,'稳定悬停'],[4,'调整航向'],[8,'前后微移'],[16,'对正着陆']
];
const labels={
  lift:'垂直起飞',hover:'制动悬停',left:'左转 30°',right:'右转 30°',forward:'前移',back:'后移',
  align:'对正机坪',rise:'上升',lower:'下降',land:'着陆',depart:'爬升至航路',course:'朝向终点',
  fast:'巡航 235 km/h',slow:'慢飞 60 km/h',navigate:'教练领航',return:'安全返场',approach:'进近'
};
const controlIds=Object.keys(labels);
const validStage=new Set(['entry','desk','brief','board','cabin','start','flight','stop','alight','exit']);
const clear=site=>({kind:'helicopter',from:site.id,to:site.id,siteId:site.id,purpose:null});
const shell=(site,stage,at)=>({...clear(site),stage,at});
export const choice=(id,label,fields)=>({id,label,...fields?{fields}:{}});
const canEnter=(site,ground)=>site&&ground.scene==='street'&&ground.district===site.district&&
  airGap(site.point,ground.point)<=1.5;

export function rotorDoors(context){
  const {ground}=context,site=districtSite(ground.district);
  return canEnter(site,ground)?[choice('enter','乘公共电梯去通航层',{siteId:site.id})]:[];
}
async function inspect(context,site){
  check(await verifyPad(context.view,context.pin,site),'map-unavailable');
}
async function enter(context,siteId){
  const {view,pin,ground,nowMs}=context;
  const site=airSite(siteId);
  check(canEnter(site,ground),'door-required');
  await inspect(context,site);
  const district=await view.district(site.district,pin),block=district.at(...site.point);
  check(view.districtAt(...ground.point)===site.district&&
    blockClear(block,ground.point,site.point)&&blockClear(block,site.point,ground.point),'blocked-door');
  return {...shell(site,'entry',nowMs),access:[...ground.point]};
}
export function validateRotorLog(log){
  const q=log?.rotor;
  check(whole(q?.lessons)&&whole(q?.journeys)&&whole(q?.metres)&&(!q.journeys||q.lessons),'record-unavailable');
}
function validateTrip(trip,lock,log){
  const {from,to,siteId,purpose,stage}=trip;
  const plan=rotorPlan(from,to);
  check(trip.kind==='helicopter'&&validStage.has(stage)&&plan&&(siteId===from||siteId===to),'record-unavailable');
  if(stage==='entry')check(equal(trip.access,lock.point),'record-unavailable');
  if(['entry','desk','exit'].includes(stage)){
    check(purpose===null&&plan.local,'record-unavailable');
  }else{
    check((purpose==='lesson'&&plan.local||purpose==='practice'&&!plan.local&&log.rotor.lessons)&&
      whole(trip.marks)&&trip.marks<=31&&Number.isFinite(trip.metres)&&trip.metres>=0,'record-unavailable');
    if(stage==='brief')check([0,1,2].includes(trip.step),'record-unavailable');
    if(stage==='flight')check(controlIds.includes(trip.command),'record-unavailable');
    if(stage==='flight'||stage==='start')check(trip.secured===true,'record-unavailable');
  }
  return plan;
}

// Deliberate allow-list. Never copy a private trip, owner payload or grade
// receipt wholesale into a response or use a client's projection as a command.
function publish(trip){
  const {kind,from,to,siteId,purpose,stage,at}=trip;
  const q={kind,from,to,siteId,purpose,stage,at,secured:!!trip.secured};
  if(stage==='entry')q.access=[...trip.access];
  if(stage==='flight'){q.origin=rotorAnchor(trip.origin);q.command=trip.command}
  return q;
}
function earned(trip,p){
  if(trip.stage!=='flight'||!p.complete)return trip.marks??0;
  return trip.marks|(marks[trip.command]??0);
}
function grades(trip,p,blocked){
  if(!trip.purpose)return null;
  const value=earned(trip,p),local=trip.purpose==='lesson';
  const reached=p.siteId===trip.to;
  const credited=!blocked&&!trip.interrupted&&reached&&(local?value===31:(value&17)===17);
  return {local,credited,checks:requirements.filter(([k])=>local||k===1||k===16)
    .map(([k,label])=>({label,done:!!(value&k)})),reached,metres:Math.round(trip.metres+(p.distanceM??0))};
}

function controls(plan,pose,blocked,grade){
  const commands=[],training=plan.local;
  if(pose.stage==='ready'){
    if(!blocked)commands.push('lift');
  }else if(pose.stage==='flight'){
    const over=!!pose.above;
    if(!pose.complete){
      if(pose.command!=='hover'&&pose.command!=='land'&&!blocked)commands.push('hover');
      if(!training&&pose.command!=='return'&&pose.command!=='land')commands.push('return');
    }else if(blocked){
      if(!training)commands.push('return');
      if(pose.above===plan.from.id)commands.push('align','approach','land');
    }else{
      if(training)commands.push('hover','left','right','forward','back','rise','lower','align','land');
      else{
        if(over)commands.push('depart','align','approach','land');
        commands.push('navigate','return','hover','left','right','course','fast','slow','forward','back','rise','lower');
      }
    }
  }
  const origin=pose.stage==='ready'?parkedRotor(plan.from):pose;
  const out=[];
  for(const id of commands){
    if(training&&id==='rise'&&pose.deckM>=11)continue;
    if(!rotorMotion(plan,origin,id))continue;
    const label=id==='hover'&&stillRotor(origin)?'悬停 3 秒':labels[id];
    const incomplete=id==='land'&&training&&grade.checks.slice(0,4).some(q=>!q.done);
    out.push(choice(id,incomplete?'提前着陆':label));
  }
  return out;
}
function flightHelp(plan,pose,grade){
  if(!pose.complete)return pose.command==='land'?'降至机坪，等待确认接地。':'按当前操纵继续飞行。切换悬停会先制动。';
  if(plan.local){
    const step=grade.checks.find(q=>!q.done)?.label;
    if(step==='稳定悬停')return '选择悬停，保持三秒。所有动作均由机上教练监护。';
    if(step==='调整航向')return '向左或向右转动机头，保持位置稳定。';
    if(step==='前后微移')return '沿机头前进或后退，练习在起降区内保持位置。';
    return pose.deckM>8?'先下降至距机坪 8 米以内，再对正机坪。':'对正机坪并着陆。落稳后关车，等旋翼停稳再离机。';
  }
  if(pose.above===plan.to.id)return pose.deckM>8?'已至目的地上方。执行进近，再对正着陆。':'已至目的地上方。对正机坪并着陆。';
  if(pose.elevationM<plan.levelM)return '先爬升到航路高度，或选择教练领航。';
  return '转向终点后巡航，或交给教练。偏离航路将自动制动。';
}

export function rotorBoard(context,record,blocked){
  const {trip,log,lock}=record;
  const plan=validateTrip(trip,lock,log),itinerary=publish(trip);
  const pose=projectRotor(itinerary,context.nowMs);
  const site=airSite(pose.siteId),grade=grades(trip,pose,blocked);
  const actions=[],add=(...args)=>actions.push(choice(...args));
  let notice='';
  switch(pose.stage){
    case 'entry':notice='沿公共门厅前往电梯，从楼顶专用出口到安全线后等候。';break;
    case 'desk':
      notice=log.rotor.lessons?'教练机可带飞转场。请按航路飞行，在指定通航坪着陆。':
        '教练机已停稳。先完成带飞训练，熟悉悬停、转向和着陆。';
      if(!blocked){
        add('lesson',log.rotor.lessons?'复训起降':'申请双控带飞');
        if(log.rotor.lessons)for(const {site:q,distanceM} of reachableSites(site.id))
          add('practice',q.name+' · '+(distanceM/1000).toFixed(1)+' 公里',{siteId:q.id});
      }
      add('exit','乘电梯下楼');break;
    case 'brief':
      if(trip.step===0){
        notice=site.reserve?'训练题 • 红色救援坪收到任务，通航人员怎么做？':
          '训练题 • 如果客舱门已打开，但旋翼尚未停稳，应当怎么做？';
        if(!blocked){
          add('unsafe',site.reserve?'穿过救援坪':'立即靠近舱门');
          add('yield',site.reserve?'留在通航侧，救援优先':'在安全线外等机组指令');
        }
      }else if(trip.step===1){
        notice='核对通航标记和任务终点。教练已关车，等候线至舱门的通道已清空。';
        if(!blocked)add('inspect','核对机型与起降区');
      }else{
        notice='收到教练登机指令。沿引导线走向右侧舱门，登机后系好安全带。';
        if(!blocked)add('board','从右舱门登机');
      }
      add('cancel','取消训练');break;
    case 'board':notice='正在通过停稳的教练机舱门。';break;
    case 'cabin':
      notice='等教练关舱，先系安全带，再启动发动机。';
      if(!blocked)add(pose.secured?'start':'secure',pose.secured?'启动发动机':'系安全带');
      add('alight',pose.secured?'解带并离机':'放弃并离机');break;
    case 'start':notice='发动机启动中，等待旋翼转速稳定。';break;
    case 'ready':case 'flight':case 'touchdown':
      notice=pose.stage==='ready'?'操纵总距垂直起飞，先在机坪上方悬停。':
        pose.stage==='touchdown'?'确认接地后关车，等待旋翼完全停止。':flightHelp(plan,pose,grade);
      actions.push(...controls(plan,pose,blocked,grade));
      if(pose.stage!=='flight')add('stop','关车');break;
    case 'stop':notice='旋翼减速中，请保持就座。';break;
    case 'parked':notice='旋翼已停稳。请解开安全带，从右舱门离机。';add('alight','解带并离机');break;
    case 'alight':notice='机门已打开，沿引导线返回等候区。';break;
    case 'review':
      notice=grade.credited?grade.local?'起降训练已通过，可申请转场带飞。':'已抵达任务终点，转场训练完成。':
        '本次训练未满足全部要求，已安全结束。可在通航层重新申请。';
      add('finish','结束训练');break;
    case 'exit':notice='沿公共电梯和门厅返回原楼门。';break;
    case 'outside':notice='已抵达地面。确认后恢复街道步行。';add('ack','回到街道');break;
    default:check(false,'record-unavailable');
  }
  if(blocked)notice=reasonText[blocked]+' 先按教练指引安全返场。';
  return {pose,itinerary,actions,notice,grade};
}

export async function rotorAct(context,record,board,action,blocked){
  const {nowMs:at}=context;
  const {id,fields}=action;
  if(id==='enter')return {trip:await enter(context,fields.siteId)};
  const {pose,grade}=board;
  const site=airSite(pose.siteId),old=record.trip;
  const advance={...old,at,marks:earned(old,pose),metres:(old.metres??0)+(pose.distanceM??0),
    interrupted:!!(old.interrupted||blocked)};
  const step=(stage,extras)=>({trip:{...advance,stage,...extras}});
  switch(id){
    case 'lesson':case 'practice':{
      const target=id==='lesson'?site:airSite(fields.siteId);
      await inspect(context,site);
      if(target!==site)await inspect(context,target);
      return {trip:{...shell(site,'brief',at),to:target.id,purpose:id,marks:0,metres:0,step:0}};
    }
    case 'unsafe':check(false,site.reserve?'priority-required':'rotor-safety');break;
    case 'yield':return step('brief',{step:1});
    case 'inspect':return step('brief',{step:2});
    case 'cancel':return {trip:shell(site,'desk',at)};
    case 'board':return step('board');
    case 'secure':return step('cabin',{secured:true});
    case 'start':return step('start');
    case 'stop':return step('stop',{siteId:site.id});
    case 'alight':return step('alight',{secured:false});
    case 'finish':{
      const log={...record.log},rotor={...log.rotor};
      if(grade.credited){
        rotor[grade.local?'lessons':'journeys']++;
        rotor.metres+=grade.metres;
      }
      log.rotor=rotor;
      return {trip:shell(site,'desk',at),log};
    }
    case 'exit':return {trip:shell(site,'exit',at)};
    case 'ack':
      await inspect(context,site);
      check(equal(pose.point,site.point),'door-required');
      return {trip:null,land:[...site.point]};
    default:{
      const plan=rotorPlan(old.from,old.to);
      const origin=pose.stage==='ready'?parkedRotor(site):rotorAnchor(pose);
      check(controlIds.includes(id)&&rotorMotion(plan,origin,id),'invalid-action');
      return step('flight',{origin,command:id});
    }
  }
}
