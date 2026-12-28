import {apricotLines} from './city2d-apricot-lines.js';
import {apricotTiming} from './city2d-apricot-timing.js';
import {physicalBusWork,compiledPhysicalBusAt} from './city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint} from './city2d-traffic.js';
import {busGeometryStamp} from './city2d-bus-schedule.js';
import {blocker} from './city2d-geometry.js';
import {roadSignalGround,pedestrianRoadPlace} from './city2d-streets.js';
import {metre} from './city2d-grid.js';
const dwell=9000;
export const headway=1260000;
export function fleet(table,t,revision=0){
 if(!table||!valid(t))return [];
 const {period}=table.policy,result=[];
 for(let lag=0;lag<period;lag+=headway){
  const shifted={...table,policy:{...table.policy,offset:table.policy.offset+lag}};
  const b=cityRunAt(shifted,t,revision);
  if(b)result.push({...b,...(b.layover?{route:b.route+'#rest'}:{}),vehicleId:lag?table.line.key+'#'+lag/headway:b.vehicleId})
 }
 return result
}
const valid=t=>Number.isFinite(t)&&t>=0;
const close=(s,x,y,r)=>x>=s.bounds.west-r&&x<=s.bounds.east+r&&y>=s.bounds.north-r&&y<=s.bounds.south+r;
function platform(w,b){
 const p=streetBusStandingPoint(b);
 if(!p||pedestrianRoadPlace(w.at(p.x,p.y),p.x,p.y))return null;
 const body={...roadVehicleFootprint(b),kind:'bus',route:b.route};
 return visibleStreetBusBoarding(b,b,p.x,p.y,{walkable:(x,y)=>!blocker('street',x,y,w,true),bodies:[body]})?p:null
}
// Every edge is surveyed in both directions before any part of the line opens.
export function* surveyLine(w,line,cache=new Map(),policy=apricotTiming[line.number-1]){
 const sections=[],points=new Map();
 for(const spec of line.runs){
  const id=spec.stops.map(p=>p.n).join('/');
  if(!cache.has(id)){
   const route=yield* physicalBusWork(w,{...spec,corridor:!!spec.extension});
   if(!route||route.legs.some(l=>l.viaOriginal||l.length<400*metre))return null;
   cache.set(id,{route,stamp:busGeometryStamp(route)})
  }
  const {route,stamp}=cache.get(id);
  const r={...route,key:spec.key,name:spec.name};
  for(const t of [1,dwell+r.legs[0].travel+1]){
   const b=compiledPhysicalBusAt(t,r),p=platform(w,b);
   if(!p)return null;
   const previous=points.get(b.atStop);
   if(previous&&Math.hypot(p.x-previous.x,p.y-previous.y)>.001)return null;
   points.set(b.atStop,p)
  }
  sections.push({r,stamp});yield
 }
 const runs=[],index=new Map();
 let end=0;
 for(const dir of [0,1])for(const section of dir?sections.slice().reverse():sections){
  const {stamp}=section,r=dir?{...section.r,key:section.r.key+'/back'}:section.r;
  const [expected,holds]=policy.runs[runs.length];
  if(stamp!==expected||holds.length%2)return null;
  const leg=r.legs[dir],prior=runs.at(-1)?.leg.poses.at(-1),first=leg.poses[0];
  if(prior&&Math.hypot(prior.x-first.x,prior.y-first.y)>.001)return null;
  const start=end,board=start+(runs.length===sections.length?policy.turn:0);
  let delay=0;
  for(let k=0;k<holds.length;k+=2){
   if(holds[k]<dwell||holds[k]>=leg.travel+dwell||!(holds[k+1]>0)||k&&holds[k]<=holds[k-2])return null;
   delay+=holds[k+1]
  }
  end=board+dwell+leg.travel+delay;
  const from=r.stations[dir].name,to=r.stations[1-dir].name;
  // Use part of the stationary window on each side of the berth for
  // constant acceleration. Never shift a scheduled signal hold.
  const ground=roadSignalGround(w.at(first.x,first.y));
  const clearance=(ground.x-first.x)*Math.sign(Math.cos(first.angle))-ground.bars[0]-
   roadVehicleFootprint({...first,bus:true}).halfLength;
  // If we start just before a stop line, return to the reserved timetable
  // before the front bumper enters. Westbound departures past it are clear.
  const room=clearance>0?Math.max(0,Math.floor((clearance-1)/.18)):1000;
  const launch=Math.min(room,1000,holds.length?holds[0]-dwell:leg.travel/2);
  const settle=Math.min(1000,holds.length?dwell+leg.travel-holds.at(-2):leg.travel/2);
  const run={r,dir,leg,from,to,start,board,end,holds,launch,settle};
  if(!index.has(r.key))index.set(r.key,new Map());
  index.get(r.key).set(from,run);
  runs.push(run)
 }
 if(Math.abs(end+policy.tail-policy.period)>.001||policy.tail<0||policy.turn<0)return null;
 for(const dir of [0,1]){
  const metres=runs.filter(r=>r.dir===dir).reduce((n,r)=>n+r.leg.length/metre,0);
  if(metres<12000||metres>20000)return null
 }
 if(policy.period%headway||runs.some(r=>r.end-r.board>=headway))return null;
 for(const [k,run] of runs.entries()){
  const prev=runs.at(k-1);
  run.open=run.board+(run.board===run.start?prev.settle:0);
  run.close=run.board+dwell-run.launch;
  run.arrival=run.end+run.settle;
 }
 return {line,runs,index,points,policy}
}
export function cityRunAt(table,t,revision=0){
 if(!table||!valid(t))return null;
 const {line,policy,runs}=table,{offset,period}=policy;
 const cycle=Math.floor((t-offset-table.runs.at(-1).settle)/period),base=cycle*period+offset,u=t-base;
 const run=runs.find(s=>t<base+s.arrival);
 // The final sub-cycle residue is at the origin, never carried through a light.
 const {r,dir,board,start,end,holds}=run??runs[0];
 const elapsed=run?t-(base+board):u-period;
 let nominal=Math.max(0,elapsed),brake=false;
 for(let k=0;k<holds.length;k+=2){
  if(nominal<holds[k])break;
  if(nominal<holds[k]+holds[k+1]){nominal=holds[k];brake=true;break}
  nominal-=holds[k+1]
 }
 const leg=r.legs[dir];
 if(run&&elapsed>=dwell-run.launch&&elapsed<dwell+run.launch){
  nominal=dwell+(elapsed-dwell+run.launch)**2/(4*run.launch)
 }
 if(run&&run.settle>0&&t>=base+end-run.settle){
  nominal=dwell+leg.travel-(base+run.arrival-t)**2/(4*run.settle);
  brake=true
 }
 const begin=dir?dwell+r.legs[0].travel:0;
 const bus=compiledPhysicalBusAt(begin+Math.min(nominal,dwell+r.legs[dir].travel-1e-5),r);
 if(!bus)return null;
 const rest=elapsed<0;
 return {...bus,cycle:run?cycle:cycle+1,vehicleId:line.key,groundRevision:revision,
  arrivalPhase:base+(run?0:period)+end+(run??runs[0]).settle,brake:rest||brake||bus.brake,
  ...(rest?{layover:true,alightOnly:true,stopped:false,atStop:null}:{}),
  segmentMetres:r.legs[dir].length/metre}
}
export function apricotNetwork({now=()=>performance.now()}={}){
 const byKey=new Map(apricotLines.flatMap(line=>line.runs.flatMap(r=>[[r.key,line],[r.key+'/back',line]])));
 const tables=new Map(),checked=new Set(),cache=new Map(),jobs=new Map();
 let scope,revision,request;
 function reset(w){
  const v=w?.busGroundRevision?.()??0;
  if(w!==scope||revision!==v){
   scope=w;revision=v;request=null;
   tables.clear();checked.clear();cache.clear();jobs.clear()
  }
 }
 const forStop=name=>byKey.has(name)?[byKey.get(name)]:apricotLines.filter(l=>l.stops.some(s=>s.name===name));
 function pump(w,{x,y,radius=1400,priority,finder=false,budgetMs=finder||priority?5:3,maxSteps=1536}={}){
  reset(w);
  const forced=byKey.get(priority);
  const line=forced&&!checked.has(forced)?forced:
   (finder&&request?forStop(request).find(l=>!checked.has(l)):null)??
   apricotLines.find(l=>!checked.has(l)&&close(l,x,y,radius));
  if(!w||!line)return false;
  if(!jobs.has(line))jobs.set(line,surveyLine(w,line,cache));
  const task=jobs.get(line),until=now()+budgetMs;
  for(let i=0;i<maxSteps&&(i===0||now()<until);i++){
   const q=task.next();
   if(q.done){
    if(q.value)tables.set(line,q.value);
    checked.add(line);jobs.delete(line);return true
   }
  }
  return false
 }
 return {
  owns:key=>byKey.has(key),pump,
  pendingRoute(w,key){reset(w);return byKey.has(key)&&!checked.has(byKey.get(key))},
  pendingOrigin(w,i,j){reset(w);return apricotLines.find(l=>!checked.has(l)&&l.stops.some(s=>s.i===i&&s.j===j))?.runs[0].key??null},
  requestFinderStop(w,name){
   reset(w);const lines=forStop(name);request=lines.length?name:null;
   return !request?null:lines.some(l=>tables.has(l))?'ready':lines.some(l=>!checked.has(l))?'validating':'unavailable'
  },
  finderPlatform(w,name){
   reset(w);
   for(const table of tables.values())if(table.points.has(name))return table.points.get(name);
   return null
  },
  state(w,x,y){
   reset(w);const lines=apricotLines.filter(l=>close(l,x,y,1400));
   return !lines.length?'out-of-area':lines.some(l=>!checked.has(l))?'validating':lines.some(l=>tables.has(l))?'operating':'unavailable'
  },
  journey(w,key,from,destination){
   reset(w);
   const table=tables.get(byKey.get(key)),first=table?.index.get(key)?.get(from);
   if(!first)return null;
   let metres=0,count=0;
   for(const run of table.runs.slice(table.runs.indexOf(first))){
    if(run.dir!==first.dir)break;
    metres+=run.leg.length/metre;count++;
    if(run.to===destination)return {metres,count,seconds:Math.ceil((run.arrival-first.close)/1000)}
   }
   return null
  },
  services(w){
   reset(w);
   return [...tables.values()].flatMap(t=>t.runs.map(({r,from,to,leg})=>({from,to,
    line:{name:r.name,label:r.name,route:r.key,mode:'公交',path:[from,to],color:r.color,metres:leg.length/metre}})))
  },
  at(w,t,key){
   reset(w);return fleet(tables.get(byKey.get(key)),t,revision).find(b=>b.route===key)??null
  },
  nearby(w,t,x,y,radius=1700){
   reset(w);const out=[];
   for(const table of tables.values()){
    if(!close(table.line,x,y,radius))continue;
    for(const b of fleet(table,t,revision))
    if(b&&Math.abs(b.x-x)<=radius&&Math.abs(b.y-y)<=radius)out.push(b)
   }
   return out
  },
  nextArrival(w,t,key,name){
   reset(w);
   const table=tables.get(byKey.get(key)),run=table?.index.get(key)?.get(name);
   if(!run||!valid(t))return null;
   const {offset}=table.policy,period=headway;
   const base=Math.floor((t-offset-run.board+.001)/period)*period+offset;
   const board=base+run.open;
   return t<board?board:t<base+run.close?t:base+period+run.open
  },
  reconcile(w,ride){
   reset(w);
   const table=tables.get(byKey.get(ride?.key)),run=table?.index.get(ride?.key)?.get(ride?.from);
   if(!run||run.to!==ride.to||ride.serviceRevision!==revision||!valid(ride.arrivalPhase))return;
   // An occupied pre-upgrade seat keeps its vehicle and waits for braking.
   const delta=ride.arrivalPhase-table.policy.offset-run.end;
   if(Math.abs(delta-Math.round(delta/headway)*headway)<=.005)ride.arrivalPhase+=run.settle
  },
  arrived(w,t,ride){
   reset(w);
   const table=tables.get(byKey.get(ride?.key)),run=table?.index.get(ride?.key)?.get(ride?.from);
   if(!run||run.to!==ride.to||ride.serviceRevision!==revision||!valid(t)||!valid(ride.arrivalPhase)||t<ride.arrivalPhase)return null;
   const {offset}=table.policy,period=headway,delta=ride.arrivalPhase-offset-run.arrival;
   if(Math.abs(delta-Math.round(delta/period)*period)>.005)return null;
   return table.points.get(ride.to)??null
  }
 }
}
