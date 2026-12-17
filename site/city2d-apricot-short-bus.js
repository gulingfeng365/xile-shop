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
export function apricotShortBus({specs=apricotShortSpecs,work=physicalBusWork,timer=()=>performance.now()}={}){
 let scope=null,revision,index=0,task=null,tables=new Map();
 const routeKeys=new Set(specs.map(q=>q.key));
 function reset(world){
  const stamp=world?.busGroundRevision?.()??0;
  if(world===scope&&stamp===revision)return;
  scope=world;revision=stamp;index=0;task=null;tables.clear();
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
  return {...bus,arrivalPhase,groundRevision:revision,vehicleId:service.route.key};
 }
 return {
  owns:key=>routeKeys.has(key),
  pump(world,{x,y,radius=1400,budgetMs=2,maxSteps=160}={}){
   reset(world);
   if(!world||index>=specs.length||!specs.some(s=>near(s,x,y,radius)))return false;
   const deadline=timer()+budgetMs;
   let changed=false;
   for(let n=0;n<maxSteps&&(n===0||timer()<deadline)&&index<specs.length;n++){
    const spec=specs[index];
    task??=work(world,spec);
    const part=task.next();
    if(part.done){
     const schedule=bindCertifiedBusSchedule(part.value);
     if(schedule){tables.set(spec.key,schedule);changed=true}
     index++;task=null;
    }
   }
   return changed;
  },
  state(world,x,y){
   reset(world);
   if(!specs.some(s=>near(s,x,y,1400)))return 'out-of-area';
   return tables.size?'operating':index>=specs.length?'unavailable':'validating';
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
   const stop=tables.get(ride.key)?.route.stations.find(p=>p.name===ride.to);
   return stop?{x:stop.footX,y:stop.footY}:null;
  },
  nearby(world,t,x,y,radius=1700){
   reset(world);
   return specs.filter(s=>tables.has(s.key)&&near(s,x,y,radius)).map(s=>busAt(world,t,s.key))
    .filter(q=>q&&Math.abs(q.x-x)<=radius&&Math.abs(q.y-y)<=radius)
  }
 };
}
