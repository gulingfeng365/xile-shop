// Local, read-only. The renderer owns visibility, pedestrian clearance and
// real lane poses. Feed the existing vehicle list, including family cars.
import {crossPassengerPlatform,projectPassengerQueues,passengerVehicleLoads}
 from './city2d-passenger-flow-scene.js';
import {walkMs} from './world63-household-workday.mjs';
import {supplyChainScene} from './city2d-supply-chain-scene.js';

export function projectDistrictCycle(frame,{nowMs,cross,network,vehicles=[],legacy=[],crowd=[],
 busyCids=[],visible,clearFootway,lanePose,clearRoad,limit=36,platform}={}){
 const blank={people:[],queues:[],loads:[],legacy,overview:[],vehicles:[]};
 if(frame?.scope!=='isolated-world63-district-cycle-v1'||frame.formal!==false||
    !Number.isSafeInteger(nowMs)||frame.nowMs!==nowMs||frame.passengers?.nowMs!==nowMs||
    !Number.isInteger(limit)||limit<1||limit>128||typeof visible!=='function')return blank;
 const passengers=projectPassengerQueues(frame.passengers,{nowMs,visible,clearFootway,
  platform:platform??(g=>cross?crossPassengerPlatform(cross,g):null),crowd,busyCids,limit});
 // The same mapped platform is used for boarding and alighting. Only
 // project the short exit from the stop, never an invented workplace.
 if(frame.arrivals?.length&&cross&&typeof clearFootway==='function'){
  const seen=new Set([...busyCids,...frame.passengers.waiting.flatMap(g=>g.ids)]);
  for(const actor of crowd)for(const id of [actor.id,actor.cid,actor.registeredCid])seen.add(id);
  for(const a of frame.arrivals){
   if(passengers.people.length>=limit)break;
   const age=nowMs-a.atMs;
   if(!Number.isSafeInteger(a.atMs)||age<0||age>=walkMs||seen.has(a.cid))continue;
   const line=cross.lookup(a.stop);
   const stop=line?.stops.find(p=>p.name===a.stop);
   if(!stop||line.id!==a.route||a.service!==line.id+'/'+stop.d)continue;
   const pos=cross.point(stop),dir=stop.d;
   if(!Number.isFinite(pos?.x)||!Number.isFinite(pos.y))continue;
   const x=pos.x+dir*(32+Math.floor(age*48/walkMs)),y=pos.y;
   if(!visible(x,y)||!clearFootway(x,y)||
      [...crowd,...passengers.people].some(p=>(p.x-x)**2+(p.y-y)**2<32**2))continue;
   seen.add(a.cid);
   passengers.people.push({x,y,dir,id:'workday:'+JSON.stringify([a.service,a.stop,a.atMs,passengers.people.length]),
    name:'通勤居民',job:'乘客',travel:a.work?'前往上班':'下班回家',stop:a.stop,
    color:'#37695f',hat:false,step:age/1000,intent:a.work?'model_to_work':'model_to_home',
    interactable:false,solid:false,formalPresence:false});
  }
 }
 const loads=passengerVehicleLoads(frame.passengers,{nowMs,vehicles,legacy});
 const occupiedVehicleIds=vehicles.map(v=>v.vehicleId);
 const freight=network?supplyChainScene(frame.traffic,network,
  {nowMs,visible,occupiedVehicleIds,lanePose,clearRoad,limit}):{};
 return {...blank,...passengers,...loads,...freight};
}
