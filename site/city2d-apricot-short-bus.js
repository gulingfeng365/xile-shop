import {streetBusStandingPoint} from './city2d-traffic.js';
import {physicalBusWork} from './city2d-physical-bus.js';
import {certifiedCityBusSpecs} from './city2d-city-bus-certified.js';
import {bindCertifiedBusSchedule,scheduledBusAt,sharedBusVariant} from './city2d-bus-schedule.js';

// Only the newly available Apricot neighbourhood routes. The existing 6,
// the City Hall feeder, Qinghe single-bus lines and fares have separate owners.
export const apricotShortSpecs=Object.freeze(certifiedCityBusSpecs.filter(s=>
 /^杏花北苑 [1-578] 路$/.test(s.name)).map(sharedBusVariant));
const simTime=t=>Number.isFinite(t)&&t>=0;
function near(s,x,y,margin){
 const {west,east,north,south}=s.bounds;
 return x>=west-margin&&x<=east+margin&&y>=north-margin&&y<=south+margin
}
function arrivals(service){
 const other=service.dwell+service.route.legs[0].travel;
 return {physical:[0,other],board:[service.layoverAt===0?service.extra:0,
  other+(service.layoverAt===1?service.extra:0)]};
}
// The paint anchor sits only five units from the door. Sample the certified
// dwell even after a late frame, just as manual alighting uses the live door.
function standingPoint(service,name){
 const index=service?.route.stations.findIndex(p=>p.name===name);
 if(index!==0&&index!==1)return null;
 const bus=scheduledBusAt(service.offset+arrivals(service).board[index]+1,service);
 return bus?.atStop===name?streetBusStandingPoint(bus):null;
}
export function apricotShortBus({specs=apricotShortSpecs,work=physicalBusWork,timer=()=>performance.now()}={}){
 let scope=null,revision,task=null,taskSpec=null,tables=new Map(),requested=null;
 const checked=new Set();
 const leafKey=spec=>spec.stops[1]?.name;
 function finderCandidate(name){return specs.find(s=>leafKey(s)===name)}
 const routeKeys=new Set(specs.map(q=>q.key));
 function reset(world){
  const stamp=world?.busGroundRevision?.()??0;
  if(world===scope&&stamp===revision)return;
  scope=world;revision=stamp;task=taskSpec=requested=null;tables.clear();checked.clear();
 }
 function busAt(world,t,key){
  reset(world);
  const service=tables.get(key);
  if(!service||!simTime(t))return null;
  const bus=scheduledBusAt(t,service);
  if(!bus)return null;
  const base=bus.cycle*service.period+service.offset;
  const first=bus.nextStop===service.route.stations[1].name;
  const arrivalPhase=base+(first?arrivals(service).physical[1]:service.period);
  const hold=service.extra>0&&service.layoverAt===1;
  const elapsed=t-base-service.holdStart;
  return {...bus,passengerLayover:hold&&elapsed>=0&&elapsed<service.extra?{...service.route.stations[1],elapsed}:null,
   departureOnly:hold&&!first,arrivalPhase,groundRevision:revision,vehicleId:service.route.key};
 }
 return {
  owns:key=>routeKeys.has(key),
  pendingOrigin(world,i,j){
   reset(world);
   // A Finder destination can finish before the line serving our own block.
   return specs.find(s=>s.stops[1]?.i===i&&s.stops[1]?.j===j&&!checked.has(s.key))?.key??null;
  },
  pendingRoute(world,key){
   reset(world);
   return routeKeys.has(key)&&!checked.has(key);
  },
  requestFinderStop(world,name){
   reset(world);
   requested=finderCandidate(name)??null;
   if(!requested)return null;
   return tables.has(requested.key)?'ready':checked.has(requested.key)?'unavailable':'validating';
  },
  finderPlatform(world,name){
   reset(world);
   const spec=finderCandidate(name),service=spec&&tables.get(spec.key);
   return standingPoint(service,name)
  },
  pump(world,{x,y,radius=1400,budgetMs=2,maxSteps=160,finder=false,priority=null}={}){
   reset(world);
   const nearArea=specs.some(s=>near(s,x,y,radius));
   const active=priority&&!checked.has(priority)?specs.find(s=>s.key===priority):null;
   const wanted=active??(finder&&requested&&!checked.has(requested.key)?requested:null);
   if(!world||!nearArea&&!wanted)return false;
   const deadline=timer()+budgetMs;
   let changed=false;
   for(let n=0;n<maxSteps&&(n===0||timer()<deadline);n++){
    if(!task){
     taskSpec=wanted&&!checked.has(wanted.key)?wanted:nearArea?specs.find(s=>!checked.has(s.key)):null;
     if(!taskSpec)break;
     task=work(world,taskSpec);
    }
    const part=task.next();
    if(part.done){
     const key=taskSpec.key,schedule=bindCertifiedBusSchedule(part.value);
     if(schedule){tables.set(key,schedule);changed=true}
     checked.add(key);task=taskSpec=null;
     if(key===wanted?.key)return true; // Picker must also hear a failed survey.
    }
   }
   return changed;
  },
  state(world,x,y){
   reset(world);
   if(!specs.some(s=>near(s,x,y,1400)))return 'out-of-area';
   return tables.size?'operating':checked.size>=specs.length?'unavailable':'validating';
  },
  services(world){
   reset(world);
   return Array.from(tables.values()).flatMap(({route})=>{
    const names=route.stations.map(s=>s.name);
    const line={name:route.name,label:route.name,mode:'公交',route:route.key,path:names,color:route.color};
    return names.map((from,i)=>({from,to:names[1-i],line}));
   })
  },
  at:busAt,
  nextArrival(world,t,key,station){
   reset(world);
   const s=tables.get(key);
   if(!s||!simTime(t))return null;
   const i=s.route.stations.findIndex(p=>p.name===station);
   if(i===-1)return null;
   const phase=arrivals(s).board[i]+s.offset;
   const first=Math.floor((t-phase)/s.period)*s.period+phase;
   return t<first+s.dwell?t:first+s.period;
  },
  arrived(world,t,ride){
   reset(world);
   if(!simTime(t)||!simTime(ride?.arrivalPhase)||t<ride.arrivalPhase||ride.serviceRevision!==revision)return null;
   return standingPoint(tables.get(ride.key),ride.to);
  },
  nearby(world,t,x,y,radius=1700){
   reset(world);
   return specs.filter(s=>tables.has(s.key)&&near(s,x,y,radius)).map(s=>busAt(world,t,s.key))
    .filter(q=>q&&Math.abs(q.x-x)<=radius&&Math.abs(q.y-y)<=radius)
  }
 };
}
