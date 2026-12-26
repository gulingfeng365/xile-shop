// Ground-only proof for the explicitly surveyed pilot corridor. No claims
// about live vehicle-to-vehicle occupancy; an active production fleet
// still needs the shared authoritative swept collision service.
import {cabLegs} from './city2d-cab-route.js';
import {region,simulate} from './city2d-region.js';
import {expand} from './city2d-roam.js';
import {onRoad} from './city2d-streets.js';
import {blocker} from './city2d-geometry.js';
export function pilotCabRoadWorld(s){
 if(!Array.isArray(s?.firms))return null;
 const w=expand(region(simulate(0)),0,()=>{});
 w.syncWorks(s.works);w.syncSites(s.development);w.syncFronts(s.firms);
 return w;
}
export function proveCabCorridor(world,passable=(x,y)=>!blocker('street',x,y,world,false),road=(x,y)=>onRoad(world.at(x,y),x,y),foot=(x,y)=>!blocker('street',x,y,world,true)){
 if(!world)return null;
 const routes=[];
 for(const l of cabLegs){
  if(!foot(l.point.x,l.point.y)||l.path.length<2)return null;
  let metres=0,maxSpeed=0;
  for(let i=0;i<l.path.length;i++){
   const [t,x,y]=l.path[i];if(![t,x,y].every(Number.isFinite)||!road(x,y)||!passable(x,y))return null;
   if(!i){if(t!==0)return null;continue}
   const [u,a,b]=l.path[i-1],dt=t-u,d=Math.hypot(x-a,y-b);
   if(!(dt>0))return null;
   const samples=Math.max(1,Math.ceil(d/3));
   for(let j=1;j<samples;j++)if(!road(a+(x-a)*j/samples,b+(y-b)*j/samples)||!passable(a+(x-a)*j/samples,b+(y-b)*j/samples))return null;
   metres+=d/24;maxSpeed=Math.max(maxSpeed,d/dt*150);
  }
  if(l.path.at(-1)[0]!==l.duration||maxSpeed>60)return null;
  routes.push({name:l.name,metres,maxSpeed,duration:l.duration})
 }
 return routes;
}
