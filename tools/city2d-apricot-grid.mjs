// Candidate stops only. Do not bind to the certified production table.
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {apricotBus,compilePhysicalBus,surveyBusBerth} from '../site/city2d-physical-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {roadVehicleFootprint,stationaryRoadOverlap,streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {installation} from '../site/city2d-junction.js';
import {crossings,crossingBox,timetable,compatible} from './city2d-bus-slot.mjs';
import {makeBusSchedule} from '../site/city2d-bus-schedule.js';
export function build(){
 const w=region(simulate(0)),seen=new Map(),all=new Map();
 w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(w,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,w,true);
 const plans=[];
 for(const spec of [apricotBus,...apricotShortSpecs]){
  const copy={...spec,stops:spec.stops.map(s=>{
   const tile=w.at(s.i*width,originY(s.j)),n=installation(tile);
   if(!n)throw Error('unverified station junction '+s.name);
   if(seen.has(n.key)){
    if(seen.get(n.key).name!==s.name)throw Error('different station at shared berth');
    return seen.get(n.key)
   }
   const t={...s,surveyedFoot:[n.x-tile.x-298,n.y-tile.y-74]},q=surveyBusBerth(w,t);
   if(!q)throw Error('inaccessible curb '+s.name);
   const b={...q,bus:true,route:spec.key,stopped:true,atStop:s.name};
   const body={...roadVehicleFootprint(b),route:b.route,kind:'bus'},p=streetBusStandingPoint(b);
   if(!p||!walkable(p.x,p.y)||pedestrianRoadPlace(w.at(p.x,p.y),p.x,p.y)||stationaryRoadOverlap(crossingBox(n),body)||!visibleStreetBusBoarding(b,b,p.x,p.y,{walkable,bodies:[body]}))throw Error('bad door');
   seen.set(n.key,t);return t
  })};
  const route=compilePhysicalBus(w,copy);
  if(!route)throw Error('unverified road path '+spec.name);
  const service=makeBusSchedule(route,route.cycleMs);
  if(!service)throw Error('unverified route seam');
  const near=new Map();
  for(const l of route.legs)for(const p of l.poses){
   const tile=w.at(p.x,p.y);
   if(near.has(tile.key))continue;
   const n=installation(tile);near.set(tile.key,n);if(n?.signal)all.set(n.key,n)
  }
  const rows=crossings(service,[...near.values()].filter(n=>n?.signal));
  plans.push({service,rows,copy})
 }
 return {world:w,plans,all}
}
export const loop=528000;
const phases=new Map([[1,54000],[2,34000],[3,110000],[4,246000],[5,150000],[6,2000],[7,138000],[8,234000]]);
function lineNumber(p){
 const n=Number(/^杏花北苑 ([1-8]) 路$/.exec(p.service.route.name)?.[1]);
 if(!phases.has(n))throw Error('unexpected line');
 return n
}
const interval=n=>loop/(n===2?4:n===6?3:2);
export function candidate(plans,search=false){
 const byNumber=new Map(plans.map(p=>[lineNumber(p),p]));
 if(byNumber.size!==8||plans.length!==8)throw Error('missing or duplicate line');
 const selected=[];
 for(const n of [2,6,8,1,7,3,4,5]){
  const duration=interval(n),plan=byNumber.get(n);
  const start=search?duration*(n===6?0:n>6?n-1:n)/8:phases.get(n);
  let match;
  for(let shift=0;shift<(search?duration:1);shift+=250){
   const q=timetable(plan,duration,(start+shift)%duration);
   if(q&&selected.every(c=>compatible(q,c))){match=q;break}
  }
  if(!match)throw Error('no compatible slot for line '+n);
  selected.push(match)
 }
 return selected
}
