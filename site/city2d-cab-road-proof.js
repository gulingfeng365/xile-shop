// Ground-only proof for the explicitly surveyed pilot corridor. No claims
// about live vehicle-to-vehicle occupancy; an active production fleet
// still needs the shared authoritative swept collision service.
import {cabLegs} from './city2d-cab-route.js';
import {region,simulate} from './city2d-region.js';
import {expand} from './city2d-roam.js';
import {onRoad} from './city2d-streets.js';
import {blocker} from './city2d-geometry.js';
import {clearDriveHull,sweptDriveGround,vehicleDoor} from './city2d-drive-ground.js';
import {models} from './city2d-vehicles.js';
import {cabStopPose,cabDoorGeometry} from './city2d-cab-physical.js';
export function pilotCabRoadWorld(s){
 if(!Array.isArray(s?.firms))return null;
 const w=expand(region(simulate(0)),0,()=>{});
 w.syncWorks(s.works);w.syncSites(s.development);w.syncFronts(s.firms);
 return w;
}
// The stop marker is a waiting/search anchor, not a car door. Find the
// nearest existing legal point within the original waiting radius, without
// moving station geometry. A supplied spot must itself be physically valid.
export function cabPhysicalDoor(world,index,spot=null){
 const pose=cabStopPose(index),origin=cabLegs[index]?.point;
 if(!world||!pose||!origin)return null;
 const clear=(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a);
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const valid=p=>cabDoorGeometry(index,p)&&!!vehicleDoor(pose,p.x,p.y,{halfWidth:models.sedan[1],walkable,clear});
 if(spot)return valid(spot)?{x:spot.x,y:spot.y}:null;
 // Test nearest points first, tie-break by coordinate, so presentation and
 // transaction use a stable witness. All candidate points remain near the curb.
 const candidates=[];
 for(let dx=-28;dx<=28;dx+=2)for(let dy=-28;dy<=28;dy+=2){
  if(Math.hypot(dx,dy)>=29)continue;
  const p={x:origin.x+dx,y:origin.y+dy};
  candidates.push({...p,d:dx*dx+dy*dy});
 }
 candidates.sort((a,b)=>a.d-b.d||a.x-b.x||a.y-b.y);
 const point=candidates.find(valid);
 return point?{x:point.x,y:point.y}:null;
}

export function proveCabCorridor(world,passable=(x,y)=>!blocker('street',x,y,world,false),road=(x,y)=>onRoad(world.at(x,y),x,y),foot=(x,y)=>!blocker('street',x,y,world,true)){
 if(!world)return null;
 const routes=[];
 const clear=(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a);
 for(const [index,l] of cabLegs.entries()){
  if(!foot(l.point.x,l.point.y)||l.path.length<2||!cabPhysicalDoor(world,index))return null;
  let metres=0,maxSpeed=0,prevPose=null;
  for(let i=0;i<l.path.length;i++){
   const [t,x,y]=l.path[i];if(![t,x,y].every(Number.isFinite)||!road(x,y)||!passable(x,y))return null;
   if(!i){if(t!==0)return null;continue}
   const [u,a,b]=l.path[i-1],dt=t-u,d=Math.hypot(x-a,y-b);
   if(!(dt>0)||d<=0)return null;
   const heading=Math.atan2(y-b,x-a),from={x:a,y:b,heading},to={x,y,heading};
   if(!clear(a,b,heading)||!clear(x,y,heading)||prevPose&&!sweptDriveGround(prevPose,from,clear)||!sweptDriveGround(from,to,clear))return null;
   prevPose=to;
   const samples=Math.max(1,Math.ceil(d/3));
   for(let j=1;j<samples;j++)if(!road(a+(x-a)*j/samples,b+(y-b)*j/samples)||!passable(a+(x-a)*j/samples,b+(y-b)*j/samples))return null;
   metres+=d/24;maxSpeed=Math.max(maxSpeed,d/dt*150);
  }
  if(l.path.at(-1)[0]!==l.duration||maxSpeed>60)return null;
  routes.push({name:l.name,metres,maxSpeed,duration:l.duration})
 }
 return routes;
}
