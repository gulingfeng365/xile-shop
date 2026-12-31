// Geometry-only helpers for the existing surveyed two-stop cab route.
// A geometrically plausible point is not a physical arrival, a reservation,
// an authoritative position, or a payment receipt.
import {cabLegs} from './city2d-cab-route.js';
import {vehicleDoor} from './city2d-drive-ground.js';
import {models} from './city2d-vehicles.js';

export function cabStopPose(index){
 if(![0,1].includes(index))return null;
 const path=cabLegs[1-index].path,a=path.at(-2),b=path.at(-1);
 if(!a||!b||![a[1],a[2],b[1],b[2]].every(Number.isFinite)||a[1]===b[1]&&a[2]===b[2])return null;
 return {x:b[1],y:b[2],heading:Math.atan2(b[2]-a[2],b[1]-a[1])};
}
export function cabDoorGeometry(index,point){
 const pose=cabStopPose(index),stop=cabLegs[index]?.point;
 if(!pose||!stop||![point?.x,point?.y].every(Number.isFinite)||
    Math.hypot(point.x-stop.x,point.y-stop.y)>=29)return false;
 // Reuse the original vehicle-side aperture geometry. The server and real
 // map host independently verify the actual hull and walkable ground.
 return !!vehicleDoor(pose,point.x,point.y,{halfWidth:models.sedan[1],walkable:()=>true,clear:()=>true});
}
