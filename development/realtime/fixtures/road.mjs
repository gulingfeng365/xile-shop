// In-process, instrumented R849 street sample for protocol tests. This
// never issues vehicle rights or applies an incident. Production stepping
// remains with the shared traffic owner, including non-street exceptions.
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {streetStops} from '../../../site/city2d-geometry.js';
import {streetTop,localLane} from '../../../site/city2d-grid.js';
import {roadCenter,followLane} from '../../../site/city2d-streets.js';
import {driveSurface,driveSurfaceSpeed,clearDriveHull} from '../../../site/city2d-drive-ground.js';
import {steerStreet,streetMotion,laneStepWithinDistance} from '../../../site/city2d-steering.js';
import {models} from '../../../site/city2d-vehicles.js';
import {fleet} from '../../../site/city2d-fleet.js';
import {roadVehicleContact,roadVehicleFootprint} from '../../../site/city2d-traffic.js';

let map;
export function roads(){
 if(!map){
  map=region(simulate(0));
  map.at(...streetStops.home.slice(0,2)).stops=streetStops;
  expand(map,0,()=>{});
 }
 return map;
}

export function startPoint(){
 const w=roads(),tile=w.at(8349*840+420,streetTop(10885)+300);
 return {x:tile.x+roadCenter(tile,90)-localLane/2,y:tile.y+90,angle:Math.PI/2,speed:0,style:'compact'};
}
export const hull=(p)=>({...roadVehicleFootprint({...p,shape:p.style}),level:'surface'});
export function sampler({world,bodies=()=>[],contact=()=>{},index=1}){
 const [,top,accel,turn,style]=fleet[index],model=models[style],states=new WeakMap();
 return (c,q,ms,at)=>{
  const p=c.actor;
  if(!p.vehicle||!p.canRide||style!==p.style||p.room!=='street'||!world.at(p.x,p.y))throw Error('invalid driver');
  const s=states.get(c)??{heading:p.angle,yawRate:0,wheelTurn:0,laneYaw:0};
  states.set(c,s);
  const dt=ms/1000,reverse=q.throttle<0;
  const control={direct:true,target:null,steer:q.steer,strength:Math.abs(q.throttle),brake:q.brake};
  const steer=steerStreet(control,dt,s.heading,p.speed,turn,reverse,s.yawRate,s.wheelTurn);
  let x=p.x,y=p.y,angle=p.angle;
  const dynamic=bodies(c,at);
  const fits=(a,b,r)=>clearDriveHull(world,model,a,b,r)&&!roadVehicleContact(dynamic,hull({x,y,angle,style}),hull({x:a,y:b,angle:r,style}));
  if(fits(x,y,steer.heading+s.laneYaw))Object.assign(s,steer);
  else s.yawRate=0;
  angle=s.heading+s.laneYaw;
  const surface=driveSurface(world.at(x,y),x,y),factor=driveSurfaceSpeed(surface);
  if(!factor)throw Error('outside verified street');
  const motion=streetMotion(p.speed,dt,control,q.brake,(reverse?Math.min(156,top):top)*factor,accel,s.heading);
  let speed=motion.speed,tangent=s.heading;
  for(let left=motion.distance;left>0;left-=4){
   const step=(reverse?-1:1)*Math.min(left,4);
   const dx=step*Math.cos(s.heading),dy=step*Math.sin(s.heading),r=world.at(x,y);
   const [u,v]=driveSurface(r,x,y)==='paved'?laneStepWithinDistance(dx,dy,(a,b)=>followLane(r,x-r.x,y-r.y,a,b)):[dx,dy];
   if(!fits(x+u,y+v,angle)){speed=0;contact(c,{at,x,y,angle});break}
   x+=u;y+=v;
   tangent=Math.atan2(v*Math.sign(step),u*Math.sign(step));
  }
  const yaw=Math.atan2(Math.sin(tangent-s.heading),Math.cos(tangent-s.heading));
  const next=s.laneYaw+(yaw-s.laneYaw)*(1-Math.exp(-22*dt));
  if(fits(x,y,s.heading+next))s.laneYaw=next;
  return {world:p.world,epoch:p.epoch,trip:p.trip,seatVersion:p.seatVersion,number:(p.vehicleFrame??0)+1,
   pose:{x,y,angle:s.heading+s.laneYaw},speed,at,brake:q.brake};
 };
}
