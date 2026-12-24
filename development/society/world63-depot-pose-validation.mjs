import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
const pose=p=>p&&[p.x,p.y,p.heading].every(Number.isFinite);
export function verifiedDepotParkingPose(world,title,bayKey,value){
 if(!pose(value)||!Number.isSafeInteger(value.x)||!Number.isSafeInteger(value.y)||Math.abs(value.heading)>2*Math.PI)return null;
 const selected=chooseRegisteredDepotBay(world,title),bay=selected.pickup,model=models[fleet[title?.model]?.[4]];
 if(!selected.ok||!model||bay.key!==bayKey)return null;
 const {x,y,heading}=value,c=Math.cos(bay.heading),s=Math.sin(bay.heading);
 const yaw=Math.atan2(Math.sin(heading-bay.heading),Math.cos(heading-bay.heading));
 const u=x-bay.x,v=y-bay.y;
 if(Math.abs(yaw)>.25||
    Math.abs(u*c+v*s)+model[0]*Math.abs(Math.cos(yaw))+model[1]*Math.abs(Math.sin(yaw))+1>bay.length/2||
    Math.abs(v*c-u*s)+model[0]*Math.abs(Math.sin(yaw))+model[1]*Math.abs(Math.cos(yaw))+1>bay.width/2||
    !clearDriveHull(world,model,x,y,heading))return null;
 return {x,y,heading};
}
export function privateParkingMarker(world,title,scope,projection){
 if(projection===undefined)return {kind:'unmounted'};
 // Once the authority is present its negative status must not respawn the
 // car at the depot. A legal title is not proof of where it is parked.
 if(projection?.mode!=='private-depot-parking-v1'||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    projection.scope!==scope||!title||projection.title!==title.key||projection.city!==title.city||
    projection.model!==title.model||projection.state!=='parked')return {kind:'awaiting-scene'};
 const point=verifiedDepotParkingPose(world,title,projection.bay,projection.pose);
 return point?{kind:'parked',pose:point}:{kind:'awaiting-scene'};
}

 // Latch the authority for the same map account; a successful unrelated
 // refresh that omits the extension must not spawn a depot fallback.
export function createPrivateParkingProjector(){
 let activeScope=null;
 return (world,title,scope,projection)=>{
  if(typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)){
   if(activeScope!==scope)activeScope=null;
   if(projection?.mode==='private-depot-parking-v1'&&projection.scope===scope)activeScope=scope
  }
  if(activeScope&&projection===undefined)return {kind:'awaiting-scene'};
  return privateParkingMarker(world,title,scope,projection);
 }
}

