import {national,blockKey} from './city2d-grid.js';
import {seats} from './city2d-nation-data.js';
import {terminalFor} from './city2d-hubs.js';

export const aircraft=[
 {name:'晴空 · 民用直升机',speed:235,fee:45,color:'#dc882e'},
 {name:'云梯 · 救援直升机',speed:260,branch:2,color:'#ce4838'},
 {name:'松鹰 · 军用运输直升机',speed:285,branch:1,color:'#567252'},
 {name:'凌云 · 战斗机转场',speed:980,branch:1,color:'#466781'}
];
export function flightPlan(origin,destination,model){
 if(!national||![origin,destination,model].every(Number.isInteger)||origin===destination)return;
 const a=terminalFor(origin,'航空'),b=terminalFor(destination,'航空'),spec=aircraft[model];
 if(!a||!b||!spec)return;
 const [x,y]=seats[origin].air,[u,v]=seats[destination].air;
 const km=Math.hypot(x-u,y-v),seconds=Math.ceil((300+3600*km/spec.speed)/50);
 return {fromCity:origin,toCity:destination,from:a.name,to:b.name,gate:'metro-'+blockKey(a.i,a.j)+':1',
  line:{mode:'航空',name:spec.name,color:spec.color,model,km,seconds}}
}
export function dispatchFlight(s,p,a,spot,check){
 const plan=flightPlan(a.origin,a.destination,a.model);
 check(plan&&spot?.room===plan.gate,'请进入出发机场航站楼');
 check(!p.tram&&!p.ride&&!(p.flight?.until>s.now),'已有行程');
 const spec=aircraft[a.model];
 if(spec.branch!=null){
  check(p.unit?.branch===spec.branch&&p.assignment,'请先在所属部门报到值勤');
  check(p.energy>=5,'请先休息');
  p.energy-=5
 }
 const cost=spec.fee||0;
 s.treasury+=cost;
 p.flight={origin:a.origin,destination:a.destination,model:a.model,until:s.now+plan.line.seconds*50000};
 return [-cost,spec.name+' · '+plan.from+' → '+plan.to]
}

// Position relative to the destination, in the national east/south frame.
// Manual detours consume extra world time. Autopilot rejoins from here.
export function pilot(leg){
 const {model,km,seconds}=leg.line,spec=aircraft[model]??{speed:720};
 const coords=name=>seats[leg[name+'City']].air;
 const [x,y]=coords('from'),[u,v]=coords('to');
 const state={dx:x-u,dy:y-v,heading:Math.atan2(v-y,u-x),bank:0,throttle:1,altitude:300,auto:true,remaining:km};
 const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
 function control(key){
  if(key==='auto'){state.auto=true;state.throttle=1;return}
  state.auto=false;
  if(key==='left'||key==='right')state.bank=key==='left'?-.38:.38;
  if(key==='left'||key==='right')state.heading+=(key==='left'?-1:1)*Math.PI/8;
  if(key==='fast'||key==='slow')state.throttle=limit(state.throttle+(key==='fast'?.1:-.1),.3,1);
  if(key==='up'||key==='down')state.altitude=limit(state.altitude+(key==='up'?100:-100),100,3000)
 }
 function step(dt){
  state.bank*=Math.exp(-dt*1.4);
  if(state.auto)state.altitude=Math.max(300,state.altitude-300*dt);
  if(state.auto&&state.remaining)state.heading=Math.atan2(-state.dy,-state.dx);
  const length=dt*Math.hypot(x-u,y-v)/seconds*state.throttle;
  if(state.auto&&length>=state.remaining)state.dx=state.dy=0;
  else{
   state.dx+=length*Math.cos(state.heading);
   state.dy+=length*Math.sin(state.heading)
  }
  state.remaining=Math.hypot(state.dx,state.dy);
  state.speed=Math.round(spec.speed*state.throttle);
  state.bearing=Math.round((Math.atan2(-state.dy,-state.dx)*180/Math.PI+450)%360);
  state.course=Math.round((state.heading*180/Math.PI+450)%360);
  return state.remaining<.15&&state.altitude<=400
 }
 return {state,control,step}
}
