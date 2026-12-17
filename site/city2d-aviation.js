import {streetInset} from './city2d-grid.js';
import {project} from './city2d-nation.js';
import {originY} from './city2d-region.js';
import {national,blockKey} from './city2d-grid.js';
import {seats} from './city2d-nation-data.js';
import {terminalFor} from './city2d-hubs.js';

export const flightGate=Object.freeze({x:420,y:220,radius:29});
export const aircraft=[
 {name:'晴空 · 民用直升机',speed:235,fee:45,color:'#dc882e'},
 {name:'云梯 · 救援直升机',speed:260,branch:2,color:'#ce4838'},
 {name:'松鹰 · 军用运输直升机',speed:285,branch:1,color:'#567252'},
 {name:'凌云 · 战斗机转场',speed:980,branch:1,color:'#466781'}
];
// Helicopters serve the urban terminal roof. Runway flights use the
// separate national airfield, which can be kilometres outside the city.
export function airPoint(city,model){
 if(!(model<3))return seats[city].air;
 const {i,j}=terminalFor(city,'航空');
 return project(i*840+640,originY(j)+streetInset(j)+105)
}
export function flightPlan(origin,destination,model,{civilDualPhase=false}={}){
 if(!national||![origin,destination,model].every(Number.isInteger)||origin===destination)return;
 const a=terminalFor(origin,'航空'),b=terminalFor(destination,'航空'),spec=aircraft[model];
 if(!a||!b||!spec)return;
 const [x,y]=airPoint(origin,model),[u,v]=airPoint(destination,model);
 const km=Math.hypot(x-u,y-v),worldSeconds=300+3600*km/spec.speed;
 const civil=civilDualPhase===true&&model===0,denominator=civil?1.5:50;
 const durationMs=civil?Math.ceil(worldSeconds*1000/denominator):null;
 const seconds=civil?durationMs/1000:Math.ceil(worldSeconds/denominator);
 return {fromCity:origin,toCity:destination,from:a.name,to:b.name,gate:'metro-'+blockKey(a.i,a.j)+':1',
  line:{mode:'航空',name:spec.name,color:spec.color,model,km,seconds,...(civil?{motionRate:denominator,durationMs}:{})}}
}
export const civilAirMotionProtocol='world63-dual-phase-v1';
const ms=n=>Number.isSafeInteger(n)&&n>=0;
const requestId=id=>typeof id==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(id);
const civilClock=c=>c?.protocol===civilAirMotionProtocol&&ms(c.motionMs)&&ms(c.worldMs)&&
 c.paused===false&&c.rate===1.5&&ms(c.revision);
export function civilAirPassage(issued,generation){
 if(issued?.motionProtocol!==civilAirMotionProtocol||issued.model!==0||!requestId(issued.id)||
  !ms(generation)||generation===0||issued.generation!==generation||
  ![issued.dispatchedAt,issued.until,issued.departMotion,issued.arriveMotion].every(ms))return null;
 const plan=flightPlan(issued.origin,issued.destination,issued.model,{civilDualPhase:true});
 return plan&&issued.arriveMotion-issued.departMotion===plan.line.durationMs&&
  issued.until-issued.dispatchedAt===Math.ceil(plan.line.durationMs*1.5)?plan:null;
}
// Existing legacy or special-duty flights retain their exact saved deadline.
// A new civil dispatch stays reserved until its verified arrival is recorded.
export const flightPending=(f,now)=>!!f&&(Object.hasOwn(f,'motionProtocol')||f.until>now);

// Only the current player's confirmed server dispatch may open a national flight scene.
export function confirmedFlight(reply,command,{allowElapsed=false}={}){
 const issued=reply?.me?.flight;
 if(!issued||reply.error||!ms(reply.now)||issued.origin!==command.origin||
    issued.destination!==command.destination||issued.model!==command.model)return null;
 if(Object.hasOwn(issued,'motionProtocol')){
  const plan=civilAirPassage(issued,reply.me.generation),clock=reply.trafficClock;
  if(!plan||!civilClock(clock)||clock.worldMs!==reply.now||
   clock.motionMs<issued.departMotion||!allowElapsed&&clock.motionMs>=issued.arriveMotion||
   command.request&&command.request!==issued.id)return null;
  return {...plan,civilAuthorization:{id:issued.id,generation:issued.generation,
   departMotion:issued.departMotion,arriveMotion:issued.arriveMotion}};
 }
 if(!ms(issued.until)||issued.until<=reply.now)return null;
 return flightPlan(issued.origin,issued.destination,issued.model)||null
}
function acceptedCivilDispatch(f,proof){
 if(proof?.request_id!==f.id||proof.world_ms!==f.dispatchedAt||proof.delta!==-aircraft[0].fee)return false;
 let stored;
 try{stored=JSON.parse(proof.command)}catch{return false}
 return stored?.type==='flight'&&(stored.op===undefined||stored.op==='dispatch')&&stored.request===f.id&&
  stored.model===0&&stored.origin===f.origin&&stored.destination===f.destination;
}
export function dispatchFlight(s,p,a,spot,check,{clock,formal,proof}={}){
 if(a.op==='arrive'){
  const f=p.flight;
  check(formal&&civilClock(clock)&&clock.worldMs===s.now&&civilAirPassage(f,p.generation)&&
    a.journey===f.id&&a.destination===f.destination,'未找到本人已确认的民用航行');
  check(acceptedCivilDispatch(f,proof),'未核对到原民用起飞付款记录');
  check(clock.motionMs>=f.arriveMotion,'民用航行尚未到达最早落地时间');
  p.civilAirArrival={id:f.id,generation:f.generation,origin:f.origin,destination:f.destination,at:s.now,arriveMotion:f.arriveMotion};
  delete p.flight;
  return [0,'民用航行已完成到站确认']
 }
 check(a.op===undefined||a.op==='dispatch','未知飞行操作');
 const plan=flightPlan(a.origin,a.destination,a.model);
 check(plan&&spot?.room===plan.gate&&Math.hypot(spot.x-flightGate.x,spot.y-flightGate.y)<flightGate.radius,'请走到出发机场登机口');
 check(!p.metro2Journey||p.metro2Journey.generation!==(p.generation??0),'请先结束地铁行程');
 check(!p.tram&&!p.ride&&!flightPending(p.flight,s.now),'已有行程');
 const civil=formal===true&&a.model===0&&clock?.protocol===civilAirMotionProtocol;
 if(civil)check(civilClock(clock)&&clock.worldMs===s.now&&requestId(a.request)&&
  ms(p.generation)&&p.generation>0&&!p.railJourney,'尚未核对民用航行时钟或其他行程');
 const spec=aircraft[a.model];
 if(spec.branch!=null){
  check(p.unit?.branch===spec.branch&&p.assignment,'请先在所属部门报到值勤');
  check(p.energy>=5,'请先休息');
  p.energy-=5
 }
 const cost=spec.fee||0;
 s.treasury+=cost;
 if(civil){
  const {durationMs}=flightPlan(a.origin,a.destination,0,{civilDualPhase:true}).line;
  const arriveMotion=clock.motionMs+durationMs,until=s.now+Math.ceil(durationMs*1.5);
  check(ms(arriveMotion)&&ms(until),'航行时间超出范围');
  p.flight={origin:a.origin,destination:a.destination,model:0,until,motionProtocol:civilAirMotionProtocol,
   id:a.request,generation:p.generation,dispatchedAt:s.now,departMotion:clock.motionMs,arriveMotion};
 }else p.flight={origin:a.origin,destination:a.destination,model:a.model,until:s.now+plan.line.seconds*50000};
 return [-cost,spec.name+' · '+plan.from+' → '+plan.to]
}

// Position relative to the destination, in the national east/south frame.
// Manual detours consume extra world time. Autopilot rejoins from here.
export function pilot(leg){
 const {model,km,seconds}=leg.line,spec=aircraft[model]??{speed:720};
 const rate=leg.line.motionRate??50;
 const rotor=model<3,coords=name=>airPoint(leg[name+'City'],model);
 const [x,y]=coords('from'),[u,v]=coords('to');
 let departure=rotor?3:0,approach=rotor?3:0;
 const state={target:[u,v],local:rotor,hover:false,creep:0,dx:x-u,dy:y-v,heading:Math.atan2(v-y,u-x),bank:0,throttle:1,altitude:300,auto:true,remaining:km};
 const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
 function control(key){
  if(key==='auto'){state.auto=true;state.hover=false;state.throttle=1;return}
  state.auto=false;
  if(rotor&&key==='hover'){
   state.hover=!state.hover;state.creep=0;return
  }
  if(key==='left'||key==='right')state.bank=key==='left'?-.38:.38;
  if(key==='left'||key==='right')state.heading+=(key==='left'?-1:1)*Math.PI/8;
  if(state.hover&&(key==='fast'||key==='slow'))state.creep=limit(state.creep+(key==='fast'?.2:-.2),0,1);
  else if(key==='fast'||key==='slow')state.throttle=limit(state.throttle+(key==='fast'?.1:-.1),.3,1);
  if(key==='up'||key==='down')state.altitude=limit(state.altitude+(key==='up'?100:-100),100,3000)
 }
 function step(dt){
  state.bank*=Math.exp(-dt*1.4);
  if(state.auto)state.altitude=Math.max(300,state.altitude-300*dt);
  if(state.auto&&state.remaining)state.heading=Math.atan2(-state.dy,-state.dx);
  // Only new civil dispatches use the formal 1.5x physical-time plan.
  const hold=Math.min(dt,departure);
  dt-=hold;departure-=hold;
  const velocity=state.hover?state.creep*rate/3600:Math.hypot(x-u,y-v)/Math.max(1,seconds-(rotor?6:0))*state.throttle;
  const length=dt*velocity;
  // A manual approach must cross the landing radius. Large frame deltas
  // cannot hop across it or capture a craft that is flying away.
  const along=-state.dx*Math.cos(state.heading)-state.dy*Math.sin(state.heading);
  const closest=Math.min(length,Math.max(0,along));
  const capture=!state.auto&&!state.hover&&state.altitude<=400&&along>=0&&
   Math.hypot(state.dx+closest*Math.cos(state.heading),state.dy+closest*Math.sin(state.heading))<.15;
  if(rotor&&capture){state.auto=true;state.dx=state.dy=state.remaining=0}
  if(rotor&&state.auto&&length>=state.remaining){
   approach=Math.max(0,approach-(dt-state.remaining/velocity))
  }
  if(capture||state.auto&&length>=state.remaining)state.dx=state.dy=0;
  else{
   state.dx+=length*Math.cos(state.heading);
   state.dy+=length*Math.sin(state.heading)
  }
  state.remaining=Math.hypot(state.dx,state.dy);
  state.local=rotor&&(departure>0||state.hover||!state.remaining);
  state.speed=departure>0||!state.remaining?0:state.hover?+state.creep.toFixed(1):Math.round(velocity*3600/rate);
  state.phase=departure>0?'垂直起飞':state.hover?state.creep?'低速巡视':'悬停':rotor&&!state.remaining?'降落':'巡航';
  state.bearing=Math.round((Math.atan2(-state.dy,-state.dx)*180/Math.PI+450)%360);
  state.course=Math.round((state.heading*180/Math.PI+450)%360);
  return (rotor?!state.remaining&&approach<=1e-6&&!state.hover:state.remaining<.15)&&state.altitude<=400
 }
 return {state,control,step}
}
