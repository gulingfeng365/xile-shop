import {national} from './city2d-grid.js';
import {cameraGroundFixtures} from './city2d-junction.js';
import {inside,parkLakeSurface,streetFixtureBoxes} from './city2d-geometry.js';
import {onRoad,roadCenter} from './city2d-streets.js';
import {rail} from './city2d-corridors.js';
import {roadVehicleContact,stationaryRoadOverlap} from './city2d-traffic.js';

const tileWater=(tile)=>tile?.water||(tile?.lake?parkLakeSurface:null);
export const driveWater=(tile,u,v)=>{
 const water=tileWater(tile);
 if(!water||![u,v].every(Number.isFinite))return false;
 const x=u-tile.x,y=v-tile.y,[cx,cy,rx,ry]=water;
 return rx>0&&ry>0&&((x-cx)/rx)**2+((y-cy)/ry)**2<1;
};

export const driveSurface=(tile,u,v)=>{
 if(!tile)return null;
 // Lake tiles still carry the surrounding streets. Returning null for the
 // whole park made hull probes fail on the neighbouring block, so cars
 // snagged at the shared road edge even while their centre was still paved.
 if(onRoad(tile,u,v))return 'paved';
 if(driveWater(tile,u,v))return null;
 const x=u-tile.x,y=v-tile.y,center=(tile.dy||0)+280;
 // A raised rail reservation or divided express median is not a low curb.
 // Keep the shared civic bus/tram clearance contract; its geometry is certified.
 if(tile.avenue&&Math.abs(y-rail.mid)<22)return null;
 if(tile.fourLane){
  const h=tile.streetSection?.(0,x).half??144,k=tile.streetSection?.(1,y).half??144;
  return Math.abs(y-center)<=h+34||Math.abs(x-420)<=k+34?'sidewalk':'green'
 }
 if(tile.network?.spine&&Math.abs(x-420)<126&&Math.abs(x-420)>60)return 'sidewalk';
 return Math.abs(y-center)<=123||Math.abs(x-roadCenter(tile,y))<=94?'sidewalk':'green';
};
export const driveSurfaceSpeed=(surface)=>({paved:1,sidewalk:.42,green:.28}[surface]??0);

const driveBoxesByTile=new WeakMap();
const noDriveBoxes=Object.freeze([]);
const sameFixture=(a,b)=>a===b.ref&&a.length===b.values.length&&b.values.every((v,i)=>a[i]===v);
const copyFixture=ref=>({ref,values:ref.slice()});
/** Vehicle ground fixtures, distinct from screen-space lamp and camera artwork. */
export function streetDriveBoxes(tile){
 const boxes=streetFixtureBoxes(tile)??noDriveBoxes;
 const spine=!!tile.network?.spine;
 const lamps=tile.streetLights??noDriveBoxes;
 const stamp=[tile.key,spine,!!tile.avenue,!!tile.avenue?.tram,!!tile.omitted?.lamp,tile.dy,tile.place?.bend,
  !!tile.lake,!!tile.fourLane,!!tile.busCourt,!!tile.rural,!!tile.place,!!tile.place?.promenade,!!tile.network?.tunnel,!!tile.network?.closed].join(':');
 const cached=driveBoxesByTile.get(tile);
 // An updated lamp/fixture array may preserve its length or even mutate a plate in place.
 if(cached?.source===boxes&&cached.stamp===stamp&&cached.refs.length===boxes.length&&
    cached.bases.length===lamps.length&&lamps.every((p,i)=>sameFixture(p.base,cached.bases[i]))&&
    boxes.every((b,i)=>sameFixture(b,cached.refs[i])))return cached.boxes;
 // Core roadside posts include elevated artwork over the lane. Keep their
 // solid feet on the pavement edge, outside the traffic envelope.
 let result=national&&tile.key===0?boxes.map(b=>b[1]===189&&b[2]===19&&b[3]===32?
  [b[0],189,19,19]:b):boxes;
 if(tile.key){
  const dy=tile.dy||0,oldX=spine?583:522;
  result=boxes.flatMap(b=>{
   // The stop sign face is overhead. Only its painted post occupies ground.
   if(b[4]==='bus-sign')return [[b[0]+20,b[1]+40,6,4]];
   if(b[0]!==oldX||b[1]!==dy+169||b[2]!==9||b[3]!==20)return [b];
   // Normal street art anchors the lamp at (526 / 587, dy+188).
   // The collision is its foot, not the invisible rectangle up the post.
   return tile.avenue||tile.omitted?.lamp?[]:[[spine?580:519,dy+182,15,9]];
  });
 }
 if(lamps.length)result=[...result,...lamps.map(q=>q.base)];
 if(national&&!tile.lake)result=[...result,...cameraGroundFixtures(tile)];
 driveBoxesByTile.set(tile,{source:boxes,stamp,refs:boxes.map(copyFixture),bases:lamps.map(p=>copyFixture(p.base)),boxes:result});
 return result
}
function probeGround(world,x,y){
 if(!inside(x,y,[20,world.top+20,world.w-40,world.h-world.top-40]))return null;
 const tile=world.at(x,y);
 if(!driveSurface(tile,x,y))return null;
 // Off-road water stays blocked. Lake-road corridors remain paved so a hull
 // can finish crossing the shared edge instead of catching on the shoreline.
 if(driveWater(tile,x,y)&&!onRoad(tile,x,y))return null;
 return tile
}
function sampleHull(world,model,u,v,a,collect=false){
 const [length,half]=model,c=Math.cos(a),s=Math.sin(a),contacts=collect?new Map():true;
 if(![length,half,u,v,a].every(Number.isFinite)||length<=0||half<=0)return null;
 // Ground can retain the existing curb clearance. Solid props use the whole
 // vehicle footprint; a narrow post needn't coincide with a fixed probe.
 const safeLong=Math.max(0,length-5),safeSide=Math.max(0,half-6);
 for(const i of [-safeLong,0,safeLong])for(const j of [-safeSide,0,safeSide])
  if(!probeGround(world,u+i*c-j*s,v+i*s+j*c))return null;
 const wx=Math.abs(c)*length+Math.abs(s)*half,wy=Math.abs(s)*length+Math.abs(c)*half;
 const body={x:u,y:v,c,s,halfLength:length,halfWidth:half},tiles=new Set();
 for(const x of [u-wx,u,u+wx])for(const y of [v-wy,v,v+wy]){
  const tile=world.at(x,y);if(tile)tiles.add(tile)
 }
 for(const tile of tiles)for(const [left,top,width,height] of streetDriveBoxes(tile)){
  const x=tile.x+left,y=tile.y+top;
  if(x>u+wx||x+width<u-wx||y>v+wy||y+height<v-wy)continue;
  const fixture={x:x+width/2,y:y+height/2,c:1,s:0,halfLength:width/2,halfWidth:height/2};
  if(!stationaryRoadOverlap(body,fixture))continue;
  if(!collect)return null;
  contacts.set([x,y,width,height].join(':'),fixture);
 }
 return contacts
}
export function clearDriveHull(world,model,u,v,heading){
 return sampleHull(world,model,u,v,heading)!==null
}

// Driving assists validate every small movement and turn, including the
// actual final orientation. Testing only the endpoint misses narrow props
// traversed during a diagonal parking or ramp correction.
export function sweptDriveGround(from,to,passable){
 const {x,y,heading}=from??{}, {x:u,y:v,heading:a}=to??{};
 if(![x,y,heading,u,v,a].every(Number.isFinite)||typeof passable!=='function')return false;
 const distance=Math.hypot(u-x,v-y),yaw=Math.atan2(Math.sin(a-heading),Math.cos(a-heading));
 const steps=Math.max(1,Math.ceil(distance/2),Math.ceil(Math.abs(yaw)/.025));
 if(distance>40||steps>64)return false;
 for(let k=1;k<=steps;k++){
  const f=k/steps;
  if(!passable(k===steps?u:x+f*(u-x),k===steps?v:y+f*(v-y),k===steps?a:heading+f*yaw))return false
 }
 return true;
}


/**
 * Compatibility escape for a car already overlapping a street prop after a
 * nearby scene revision. This is one ordinary movement/turn step, never
 * parking, spawning, teleporting or permission to enter a fresh obstacle.
 */
export function easingDriveHull(world,model,from,to){
 const {x,y,heading}=from,{x:u,y:v,heading:angle}=to;
 const yaw=Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading));
 if(![x,y,heading,u,v,angle].every(Number.isFinite)||(x===u&&y===v&&Math.abs(yaw)<1e-7)||
    Math.hypot(u-x,v-y)>4.1||Math.abs(yaw)>.33)return false;
 const old=sampleHull(world,model,x,y,heading,true),next=sampleHull(world,model,u,v,angle,true);
 if(!old?.size||!next)return false;
 const obstacles=[...old.values()],count=Math.max(1,Math.ceil(Math.abs(yaw)*32),Math.ceil(Math.hypot(u-x,v-y)/2));
 const pose=(x,y,a)=>({x,y,c:Math.cos(a),s:Math.sin(a),halfLength:model[0],halfWidth:model[1]});
 let last=pose(x,y,heading);
 for(let n=1;n<=count;n++){
  const f=n/count,a=x+(u-x)*f,b=y+(v-y)*f,turn=heading+yaw*f;
  const boxes=n===count?next:sampleHull(world,model,a,b,turn,true);
  if(!boxes||[...boxes.keys()].some(id=>!old.has(id)))return false;
  const p=pose(a,b,turn);
  // Every intermediate pose must improve or maintain separation; no
  // transient deeper clipping and no turn through the opposite side.
  if(roadVehicleContact(obstacles,last,p,{allowSeparatingTurn:true}))return false;
  last=p
 }
 return true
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
   if(vehicleDoor(parked,p.x,p.y,{halfWidth,walkable,clear})){choices.push(p);break}
  }
 }
 return choices.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]??null
}

export function vehicleDoor(parked,x,y,{halfWidth=20,walkable,clear}){
 if(!parked||![parked.x,parked.y,parked.heading,x,y,halfWidth].every(Number.isFinite)||
    halfWidth<=0||!clear(parked.x,parked.y,parked.heading)||!walkable(x,y))return null;
 const px=x-parked.x,py=y-parked.y,c=Math.cos(parked.heading),s=Math.sin(parked.heading);
 const longitudinal=px*c+py*s,lateral=py*c-px*s;
 const physicalSide=halfWidth+8,maxOut=Math.max(35,halfWidth+9)+16;
 // Only a narrow band along an actual side door, not the bonnet or boot.
 // Never reach through the hull from the far side.
 if(Math.abs(longitudinal)>28||Math.abs(lateral)<physicalSide-2||Math.abs(lateral)>maxOut+4)return null;
 const {x:u,y:v}=vehicleSide(parked,Math.sign(lateral),physicalSide);
 for(let f=.25;f<=1;f+=.25)if(!walkable(x+(u-x)*f,y+(v-y)*f))return null;
 return {x:parked.x,y:parked.y,heading:parked.heading};
}

/**
 * A free car approaching a fixed fixture may use the clear portion of its
 * current physical microstep, never turning, bouncing or crossing the fixture.
 * Call only after the usual drive guard rejected the full step. Unknown ground,
 * shorelines and a pre-existing overlap are not fixed-fixture contacts.
 */
export function approachDriveFixture(world,model,from,to,permitted){
 const {x,y,heading}=from,{x:u,y:v,heading:angle}=to;
 const d=Math.hypot(u-x,v-y);
 if(![x,y,heading,u,v,angle].every(Number.isFinite)||angle!==heading||d<=0||d>4.1)return null;
 if(!sampleHull(world,model,x,y,heading))return null;
 const fixture=sampleHull(world,model,u,v,heading,true);
 if(!fixture?.size)return null;
 let point=from;
 for(const f of [.25,.5,.75]){
  const q={x:x+(u-x)*f,y:y+(v-y)*f,heading};
  if(!sampleHull(world,model,q.x,q.y,heading)||!permitted(q))break;
  point=q
 }
 return point
}
