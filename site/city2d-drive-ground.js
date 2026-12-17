import {blocker} from './city2d-geometry.js';
import {onRoad,roadCenter} from './city2d-streets.js';
import {rail} from './city2d-corridors.js';

export const driveSurface=(tile,u,v)=>{
 if(!tile||tile.lake)return null;
 if(onRoad(tile,u,v))return 'paved';
 const x=u-tile.x,y=v-tile.y,center=(tile.dy||0)+280;
 // A raised rail reservation or divided express median is not a low curb.
 if(tile.avenue&&Math.abs(y-rail.mid)<22)return null;
 if(tile.network?.spine&&Math.abs(x-420)<126&&Math.abs(x-420)>60)return 'sidewalk';
 return Math.abs(y-center)<=123||Math.abs(x-roadCenter(tile,y))<=94?'sidewalk':'green';
};
export const driveSurfaceSpeed=(surface)=>({paved:1,sidewalk:.42,green:.28}[surface]??0);

export function clearDriveHull(world,model,u,v,heading){
 // Test the front, centre and rear across the full car footprint. Ground
 // material and physical obstruction are independent decisions.
 const [length,half]=model,c=Math.cos(heading),s=Math.sin(heading);
 for(const i of [5-length,0,length-5])for(const j of [6-half,0,half-6]){
  const px=u+i*c-j*s,py=v+i*s+j*c;
  if(!driveSurface(world.at(px,py),px,py)||blocker('street',px,py,world))return false;
 }
 return true;
}

function vehicleSide(parked,side,distance){
 return {x:parked.x-side*distance*Math.sin(parked.heading),
  y:parked.y+side*distance*Math.cos(parked.heading),side};
}

// Offer only a point on the exterior of the hull that the existing door
// rule itself accepts. Reject blocked shoulders or the backing solid wall.
export function pickupDoorPoint(parked,x,y,{halfWidth,walkable,clear}){
 if(!parked||![parked.x,parked.y,parked.heading,x,y,halfWidth].every(Number.isFinite))return null;
 const closest=Math.max(35,halfWidth+9), choices=[];
 for(const side of [-1,1]){
  for(const offset of [closest,closest+8,closest+16]){
   const p=vehicleSide(parked,side,offset);
   if(vehicleDoor(parked,p.x,p.y,{walkable,clear})){choices.push(p);break}
  }
 }
 return choices.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]??null
}

export function vehicleDoor(parked,x,y,{walkable,clear}){
 if(!parked||![parked.x,parked.y,parked.heading,x,y].every(Number.isFinite)||
    Math.hypot(x-parked.x,y-parked.y)>81||!clear(parked.x,parked.y,parked.heading))return null;
 for(const side of [-1,1]){
  const {x:u,y:v}=vehicleSide(parked,side,35);
  if(Math.hypot(x-u,y-v)>56||!walkable(x,y))continue;
  let reachable=true;
  for(let f=.25;f<=1;f+=.25)if(!walkable(x+(u-x)*f,y+(v-y)*f)){reachable=false;break}
  if(reachable)return {x:parked.x,y:parked.y,heading:parked.heading};
 }
 return null;
}
