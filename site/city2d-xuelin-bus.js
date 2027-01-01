// Xuelin local service shares one intersection with the previously approved
// civic feeder. Certify time envelopes under the existing shared cycle.
import {originY,width} from './city2d-region.js';
import {compiledPhysicalBusAt,physicalBusWork} from './city2d-physical-bus.js';
import {civicFeederAt} from './city2d-apricot-civic-bus.js?v=rideContinuity1341-1388';
import {stationaryRoadOverlap} from './city2d-traffic.js';
import {transitSize} from './city2d-vehicles.js';
const W=[-1,0],E=[1,0],N=[0,-1],S=[0,1],dwell=9000;
const slots=Object.freeze([0,110000,220000,330000]);
const [length,breadth]=transitSize['公交'];
const hullRadius=Math.hypot(length/2,breadth/2);
export const xuelinBus=Object.freeze({
 key:'xuelin-civic:03',name:'学林 3 路',mode:'公交',color:'#27717d',
 stops:[
  {name:'学林路站',i:9405,j:11602,city:0,busCurb:{id:'stop-xuelin',u:650,v:364,entrance:'road-966709853',entranceName:'杏花庭'}},
  {name:'市政厅东站',i:9404,j:11598,city:0,busCurb:{id:'stop-xuelin-civic',u:600,v:364,entrance:'road-966376585',entranceName:'杏花商街雅苑32号楼'}}
 ],
 bounds:{west:9402*width,east:9408*width,north:originY(11596),south:originY(11604)},
 // The current paved northwest corner only clears the full bus at
 // surveyed radii 75–90. Use 80, away from the former 92 hull collision.
 turns:[[[9405,11602,W,N],[9405,11598,N,W]],[[9403,11598,W,N,80],[9403,11597,N,E],[9406,11597,E,S],[9406,11602,S,W]]]
});
export const isXuelinFinderStop=name=>xuelinBus.stops.some(s=>s.name===name);
const unitAngle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function motionBound(route){
 let bound=0;
 for(const [n,l] of route.legs.entries()){
  const points=l.poses;
  const end=points.at(-1),next=route.legs[1-n].poses[0];
  if(!end||!next||Math.hypot(end.x-next.x,end.y-next.y)>.001||Math.abs(unitAngle(end.angle,next.angle))>.002)return Infinity;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],dt=b.travel-a.travel;
   if(!(dt>0))return Infinity;
   bound=Math.max(bound,(Math.hypot(b.x-a.x,b.y-a.y)+Math.abs(unitAngle(b.angle,a.angle))*hullRadius)/dt)
  }
 }
 return bound
}
const body=(p,pad)=>({x:p.x,y:p.y,c:Math.cos(p.angle),s:Math.sin(p.angle),halfLength:length/2+pad,halfWidth:breadth/2+pad});
function sample(phase,table){
 if(!Number.isFinite(phase)||phase<0||!table)return null;
 const {period,local,departures}=table,cycle=Math.floor(phase/period),base=cycle*period,t=phase-base;
 const n=departures.findLastIndex(at=>at<=t),offset=departures[n],q=t-offset;
 if(!Number.isFinite(q))return null;
 const underway=q<local.cycleMs, bus=compiledPhysicalBusAt(underway?q:0,local);
 if(!bus)return null;
 return {...bus,passengerLayover:underway?null:{...local.stations[0],elapsed:q-local.cycleMs},
  departureOnly:bus.atStop===local.stations[0].name,vehicleId:xuelinBus.key+':vehicle',cycle:cycle*departures.length+n,
  stopped:underway&&bus.stopped,atStop:underway?bus.atStop:null,doorX:underway?bus.doorX:undefined,doorY:underway?bus.doorY:undefined,
  arrivalPhase:base+offset+(bus.nextStop===local.stations[1].name?dwell+local.legs[0].travel:local.cycleMs)};
}
// Whole-hull proof across one periodic timeline including the parked layover.
// The farthest body point has a finite speed bound for every interpolation
// segment. Inflate by that displacement for each interval, so no untested
// between-sample overlap can occur. Both time sources repeat exactly modulo
// the already-authorized civic feeder; neither ordinary route is retimed.
export function* certifyXuelinSchedule(local,civic,departures=slots){
 if(local?.key!==xuelinBus.key||!civic?.route||!Number.isFinite(civic.period)||civic.period<400000||civic.period>450000||
    !Array.isArray(departures)||departures[0]!==0||!departures.every((t,i)=>Number.isFinite(t)&&t>=0&&t+local.cycleMs<=(departures[i+1]??civic.period)))return null;
 const a=motionBound(local),b=motionBound(civic.route);
 if(!Number.isFinite(a+b))return null;
 const period=civic.period,table={period,local,departures:departures.slice()};
 const span=25,localPad=2+a*span,civicPad=2+b*span;
 if(localPad>45||civicPad>45)return null;
 const reach=Math.hypot(length/2+localPad,breadth/2+localPad)+Math.hypot(length/2+civicPad,breadth/2+civicPad);
 let checkpoints=0;
 for(let t=0;t<period;t+=span){
  const x=sample(t,table),y=civicFeederAt(t,civic);
  if(!x||!y)return null;
  if(Math.abs(x.x-y.x)<=reach&&Math.abs(x.y-y.y)<=reach&&stationaryRoadOverlap(body(x,localPad),body(y,civicPad)))return null;
  if(++checkpoints%48===0)yield;
 }
 return Object.freeze({...table,proof:{checkpoints,span,localPad,civicPad,refCycle:civic.period}});
}
export function xuelinBusAt(phase,verified){
 return verified?.proof?sample(phase,verified):null
}
export function xuelinCivicBusRegistry(){
 let scope,revision,reference,work,certificate;
 function sync(world,civic){
  const stamp=world?.busGroundRevision?.()??0;
  if(scope!==world||revision!==stamp||reference!==civic){
   scope=world;revision=stamp;reference=civic;work=null;certificate=undefined
  }
 }
 function active(world){
  if(world!==scope||world?.busGroundRevision?.()!==revision)return null;
  return certificate
 }
 function* validate(world,civic){
  const local=yield* physicalBusWork(world,xuelinBus);
  return yield* certifyXuelinSchedule(local,civic)
 }
 const near=(x,y,pad=1200)=>{
  const s=xuelinBus.bounds;return x>s.west-pad&&x<s.east+pad&&y>s.north-pad&&y<s.south+pad
 };
 return {
  pump(world,civic,{x,y,ms=3,maxSteps=128,finderStop}){
   sync(world,civic);
   if(!world||(!near(x,y)&&!isXuelinFinderStop(finderStop))||!civic||certificate!==undefined)return false;
   work??=validate(world,civic);
   const limit=performance.now()+ms;
   for(let i=0;i<maxSteps&&(i===0||performance.now()<limit);i++){
    const part=work.next();
    if(part.done){certificate=part.value;work=null;return true}
   }
   return false
  },
  state(world,civic,x,y,feederChecked=false){
   sync(world,civic);
   return !near(x,y)?'out-of-area':certificate===null||!civic&&feederChecked?'unavailable':certificate?'operating':'validating';
  },
  finderState(world,civic,name,feederChecked=false){
   if(!isXuelinFinderStop(name))return null;
   sync(world,civic);
   if(!world||certificate===null||!civic&&feederChecked)return 'unavailable';
   return certificate?'ready':'validating';
  },
  services(world){
   const route=active(world)?.local;if(!route)return [];
   const names=route.stations.map(s=>s.name),line={path:names,name:xuelinBus.name,label:xuelinBus.name,mode:'公交',route:xuelinBus.key,color:xuelinBus.color};
   return names.map((from,i)=>({from,to:names[1-i],line}))
  },
  at(world,t,key){
   if(key&&key!==xuelinBus.key)return null;
   const bus=xuelinBusAt(t,active(world));
   return bus?{...bus,groundRevision:revision}:null
  },
  nearby(world,t,x,y){
   const p=this.at(world,t);
   return p&&Math.hypot(p.x-x,p.y-y)<1500?[p]:[]
  },
  nextArrival(world,t,key,stop){
   const ref=active(world);if(key!==xuelinBus.key||!Number.isFinite(t)||!ref)return null;
   const i=ref.local.stations.findIndex(p=>p.name===stop);if(i<0)return null;
   const cyc=Math.floor(t/ref.period),base=cyc*ref.period,leg=i?dwell+ref.local.legs[0].travel:0;
   for(const off of ref.departures){
    const at=base+off+leg;if(at+dwell>t)return Math.max(t,at)
   }
   return base+ref.period+leg;
  },
  arrived(world,t,ride){
   const ref=active(world);if(!ref||ride?.key!==xuelinBus.key||ride.serviceRevision!==revision||
    !Number.isFinite(t)||!Number.isFinite(ride.arrivalPhase)||t<ride.arrivalPhase)return null;
   const p=ref.local.stations.find(q=>q.name===ride.to);return p?{x:p.footX,y:p.footY}:null
  },
 }
}
