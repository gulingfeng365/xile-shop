import {national,pixelsPerKm} from './city2d-grid.js';
import {inland,project} from './city2d-nation.js';
import {land} from './city2d-nation-data.js';
import {cameraGroundFixtures} from './city2d-junction.js';
import {inside,parkLakeSurface,streetFixtureBoxes} from './city2d-geometry.js';
import {onRoad,roadCenter} from './city2d-streets.js';
import {rail,section} from './city2d-corridors.js';
import {roadVehicleContact,stationaryRoadOverlap} from './city2d-traffic.js';

// Water and bridge footprints match the painted map; road stripes alone
// cannot confer bridge authority. Park paths (including its wooden footbridge)
// are not driveable bridges. Only the explicitly drawn canal/harbor decks are.
const tileWater=tile=>tile?.lake?(tile.water??parkLakeSurface):tile?.water;
function waterRects(tile){
 if(!tile)return [];
 if(tile.rebuild?.waterRects)return tile.rebuild.waterRects;
 if(tile.lake)return [];
 const list=[];
 if(tile.place?.canal)list.push(...(tile.place.promenade?[[0,0,840,87]]:[[0,0,339,87],[501,0,339,87]]));
 // The animated surf uses 156+13+5 as its maximum shoreline.
 if(tile.harbor&&!tile.place)list.push([0,0,365,174],[475,0,365,174]);
 if(tile.portBasin)list.push([531,537,309,146]);
 return list
}
// Only the measured geometry builder creates this explicit water fixture.
const measuredWaterFixture=(tile,box)=>box?.[4]==='bridge-water'&&Array.isArray(tile?.rebuild?.waterRects);
function paintedBridge(tile,u,v){
 if(!tile||tile.lake)return false;
 const x=u-tile.x,y=v-tile.y;
 return !!(tile.place?.canal&&!tile.place.promenade&&x>=339&&x<=501&&y>=0&&y<=97||
    tile.harbor&&!tile.place&&x>=365&&x<=475&&y>=0&&y<=335)
}
export const driveWater=(tile,u,v)=>{
 if(!tile||![u,v].every(Number.isFinite))return false;
 const x=u-tile.x,y=v-tile.y,water=tileWater(tile);
 if(water){
  const [cx,cy,rx,ry]=water;
  if(rx>0&&ry>0&&((x-cx)/rx)**2+((y-cy)/ry)**2<=1)return true
 }
 if(waterRects(tile).some(([l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h))return true;
 return national&&Number.isSafeInteger(tile.key)&&tile.zone==='coast'&&!paintedBridge(tile,u,v)&&!inland(...project(u,v))
};
function rectHits(body,tile,rect){
 const [l,t,w,h]=rect,{x,y,c,s,L,W}=body,dx=tile.x+l+w/2-x,dy=tile.y+t+h/2-y;
 return Math.abs(dx*c+dy*s)<=L+w/2*Math.abs(c)+h/2*Math.abs(s)&&
  Math.abs(-dx*s+dy*c)<=W+w/2*Math.abs(s)+h/2*Math.abs(c)&&
  Math.abs(dx)<=w/2+L*Math.abs(c)+W*Math.abs(s)&&Math.abs(dy)<=h/2+L*Math.abs(s)+W*Math.abs(c)
}
function ellipseHits(body,tile,water,corners){
 if(!water)return false;
 const [ox,oy,rx,ry]=water,{x,y,c,s,L,W}=body;
 if(!(rx>0&&ry>0))return false;
 const a=tile.x+ox,b=tile.y+oy,dx=a-x,dy=b-y;
 if(Math.abs(dx*c+dy*s)<=L&&Math.abs(-dx*s+dy*c)<=W)return true;
 const vertices=corners.map(([px,py])=>[(px-a)/rx,(py-b)/ry]);
 for(let i=0;i<4;i++){
  const [px,py]=vertices[i],[qx,qy]=vertices[(i+1)%4],vx=qx-px,vy=qy-py;
  const f=Math.max(0,Math.min(1,-(px*vx+py*vy)/(vx*vx+vy*vy||1)));
  if((px+f*vx)**2+(py+f*vy)**2<=1)return true;
 }
 return false
}
const shoreEdges=land.flatMap(p=>p.flatMap(r=>r.map((a,i)=>[a,r[(i+1)%r.length]].map(([x,y])=>[x*pixelsPerKm,y*pixelsPerKm]))));
// A static land cell can be certified only when its entire rectangle is
// disjoint from every national shoreline edge's bounding box and its centre
// is inland. This is conservative even around holes/islands: uncertain
// cells always use the original exact corner/shore/bridge path below.
const dryLandCellSize=2400,dryLandCells=new Map();
const shoreBounds=shoreEdges.map(([p,q])=>[Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])]);
function certifiedDryLand(u,v,wx,wy){
 const l=Math.floor((u-wx)/dryLandCellSize),r=Math.floor((u+wx)/dryLandCellSize),
  t=Math.floor((v-wy)/dryLandCellSize),b=Math.floor((v+wy)/dryLandCellSize);
 if((r-l+1)*(b-t+1)>16)return false;
 for(let i=l;i<=r;i++)for(let j=t;j<=b;j++){
  const key=i+':'+j;
  let dry=dryLandCells.get(key);
  if(dry===undefined){
   const x=i*dryLandCellSize,y=j*dryLandCellSize,endX=x+dryLandCellSize,endY=y+dryLandCellSize;
   dry=!shoreBounds.some(([a,c,d,e])=>a<=endX&&d>=x&&c<=endY&&e>=y)&&
    inland(...project(x+dryLandCellSize/2,y+dryLandCellSize/2));
   if(dryLandCells.size>=512)dryLandCells.delete(dryLandCells.keys().next().value);
   dryLandCells.set(key,dry)
  }
  if(!dry)return false
 }
 return true
}
function clipBody(body,a,b){
 const {x,y,c,s,L,W}=body,p=[(a[0]-x)*c+(a[1]-y)*s,-(a[0]-x)*s+(a[1]-y)*c],
  q=[(b[0]-x)*c+(b[1]-y)*s,-(b[0]-x)*s+(b[1]-y)*c];
 let lo=0,hi=1;
 for(let i=0;i<2;i++){const d=q[i]-p[i],limit=i?W:L;
  if(Math.abs(d)<1e-10){if(Math.abs(p[i])>limit)return null;continue}
  let u=(-limit-p[i])/d,v=(limit-p[i])/d;if(u>v)[u,v]=[v,u];
  lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)return null
 }
 return [lo,hi]
}
// Exact oriented rectangular hull against local ellipse/rectangle water and
// every polygon boundary crossed by the hull. The small national shoreline
// contains only 56 vertices; bbox rejection avoids most segment transforms.
function sampleWaterHull(world,model,u,v,a){
 const [L,W]=model??[],c=Math.cos(a),s=Math.sin(a);
 if(!world?.at||![L,W,u,v,a].every(Number.isFinite)||L<=0||W<=0)return null;
 const body={x:u,y:v,c,s,L,W};
 const corners=[[-L,-W],[L,-W],[L,W],[-L,W]].map(([i,j])=>[u+i*c-j*s,v+i*s+j*c]);
 const wx=Math.abs(c)*L+Math.abs(s)*W,wy=Math.abs(s)*L+Math.abs(c)*W;
 const tiles=new Set();
 for(const x of [u-wx,u,u+wx])for(const y of [v-wy,v,v+wy]){
  const tile=world.at(x,y);if(!tile)return null;tiles.add(tile)
 }
 for(const tile of tiles){
  if(ellipseHits(body,tile,tileWater(tile),corners)||waterRects(tile).some(rect=>rectHits(body,tile,rect)))return null
 }
 // Artificial unit fixtures use small worlds. The formal world is nationwide.
 if(national&&world.w>1000000&&!certifiedDryLand(u,v,wx,wy)){
  const isBridge=(x,y)=>paintedBridge(world.at(x,y),x,y);
  if(corners.some(([x,y])=>!inland(...project(x,y))&&!isBridge(x,y)))return null;
  for(const [p,q] of shoreEdges){
   if(Math.max(p[0],q[0])<u-wx||Math.min(p[0],q[0])>u+wx||
      Math.max(p[1],q[1])<v-wy||Math.min(p[1],q[1])>v+wy)continue;
   const cut=clipBody(body,p,q);if(!cut)continue;
   // An authorized bridge must cover the complete intersecting shore span.
   if(![cut[0],(cut[0]+cut[1])/2,cut[1]].every(f=>isBridge(p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f)))return null
  }
 }
 return {tiles,wx,wy}
}
export function waterHullClear(world,model,u,v,a){
 return sampleWaterHull(world,model,u,v,a)!==null
}
// Presence is not a movement grant. For closely spaced continuous road
// samples also reject a swept hull intersection, including turning.
// Server-side conservative footprint on the exact mapped static parcels.
// Keep all painted solid boxes and lamp bases; no water geometry is an
// implicit solid here because only an authenticated incident calls it.
export function clearWaterAdmissionHull(world,model,u,v,a){
 const [L,W]=model??[],c=Math.cos(a),s=Math.sin(a);
 if(!world?.at||![L,W,u,v,a].every(Number.isFinite)||L<=0||W<=0)return false;
 const wx=Math.abs(c)*L+Math.abs(s)*W,wy=Math.abs(s)*L+Math.abs(c)*W;
 const body={x:u,y:v,c,s,L,W},tiles=new Set();
 for(const x of [u-wx,u,u+wx])for(const y of [v-wy,v,v+wy]){
  if(x<20||x>world.w-20||y<world.top+20||y>world.h-20)return false;
  const tile=world.at(x,y);if(!tile)return false;tiles.add(tile)
 }
 for(const tile of tiles){
  const boxes=[...(tile.boxes??[]),...(tile.streetLights??[]).map(q=>q.base)];
  // A mapped water strip is not a physical wall. It can be entered only
  // through the existing authenticated incident; actual rails remain solid.
  if(boxes.some(box=>Array.isArray(box)&&box.length>=4&&!measuredWaterFixture(tile,box)&&rectHits(body,tile,box)))return false
 }
 return true
}
export function waterSweepClear(world,model,from,to){
 if(!waterHullClear(world,model,to.x,to.y,to.angle))return false;
 if(!from||![from.x,from.y,from.angle].every(Number.isFinite))return true;
 const d=Math.hypot(to.x-from.x,to.y-from.y),turn=Math.atan2(Math.sin(to.angle-from.angle),Math.cos(to.angle-from.angle));
 if(d>4000)return false; // stale or implausibly far continuous local sample; reconnect first
 const n=Math.max(1,Math.ceil(d/4),Math.ceil(Math.abs(turn)/.025));
 for(let i=1;i<n;i++){const f=i/n;if(!waterHullClear(world,model,from.x+(to.x-from.x)*f,from.y+(to.y-from.y)*f,from.angle+turn*f))return false}
 return true
}

export const driveSurface=(tile,u,v)=>{
 if(!tile)return null;
 // Lake tiles still carry the surrounding streets. Returning null for the
 // whole park made hull probes fail on the neighbouring block, so cars
 // snagged at the shared road edge even while their centre was still paved.
 if(driveWater(tile,u,v))return null;
 if(onRoad(tile,u,v))return 'paved';
 if(typeof tile.rebuild?.onFootway==='function')return tile.rebuild.onFootway(u,v)?'sidewalk':'green';
 const x=u-tile.x,y=v-tile.y,center=(tile.dy||0)+280;
 // A raised rail reservation or divided express median is not a low curb.
 // Keep the shared civic bus/tram clearance contract; its geometry is certified.
 // The actual central divider/track rendering is clipped at each
 // avenue end until the taper reaches full width. A fixed rail.mid
 // barrier in that unpainted approach traps long vehicles at its edge.
 // Full-width medians and underpass/road/water guards stay unchanged.
 if(tile.avenue&&section(tile.avenue,x).mix===1&&Math.abs(y-rail.mid)<22)return null;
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
function probeGround(world,x,y,allowWater=false){
 if(!inside(x,y,[20,world.top+20,world.w-40,world.h-world.top-40]))return null;
 const tile=world.at(x,y);
 if(allowWater&&driveWater(tile,x,y))return tile;
 if(!driveSurface(tile,x,y))return null;
 // Exact water footprint is tested for the full hull below.
 if(driveWater(tile,x,y))return null;
 return tile
}
function sampleHull(world,model,u,v,a,collect=false,allowWater=false){
 const [length,half]=model,c=Math.cos(a),s=Math.sin(a),contacts=collect?new Map():true;
 if(![length,half,u,v,a].every(Number.isFinite)||length<=0||half<=0)return null;
 // The water check already visited the identical nine bounding-hull
 // points. Reuse those synchronous tile references for solid fixtures;
 // do not ask the map to look up the same hull a second time.
 const water=allowWater?null:sampleWaterHull(world,model,u,v,a);
 if(!allowWater&&!water)return null;
 // Ground can retain the existing curb clearance. Solid props use the whole
 // vehicle footprint; a narrow post needn't coincide with a fixed probe.
 const safeLong=Math.max(0,length-5),safeSide=Math.max(0,half-6);
 for(const i of [-safeLong,0,safeLong])for(const j of [-safeSide,0,safeSide])
  if(!probeGround(world,u+i*c-j*s,v+i*s+j*c,allowWater))return null;
 const wx=water?.wx??(Math.abs(c)*length+Math.abs(s)*half),wy=water?.wy??(Math.abs(s)*length+Math.abs(c)*half);
 const body={x:u,y:v,c,s,halfLength:length,halfWidth:half},tiles=water?.tiles??new Set();
 if(!water)for(const x of [u-wx,u,u+wx])for(const y of [v-wy,v,v+wy]){
  const tile=world.at(x,y);if(tile)tiles.add(tile)
 }
 for(const tile of tiles)for(const box of streetDriveBoxes(tile)){
  if(allowWater&&measuredWaterFixture(tile,box))continue;
  const [left,top,width,height]=box;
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
// Only the formal manual water incident command may use this solid-ground hull.
// Road planners and ordinary traffic keep clearDriveHull with the water guard.
export function clearManualWaterHull(world,model,u,v,heading){
 return sampleHull(world,model,u,v,heading,false,true)!==null
}
// A stalled driver may step out through an adjacent real side door (including
// shallow water). No shore teleport; if both doors are blocked, remain seated.
export function vehicleWaterExitPoint(pose,model,passable,entry){
 const [length,half]=model??[],{x,y,heading}=pose??{};
 if(![length,half,x,y,heading].every(Number.isFinite)||half<=0||typeof passable!=='function')return null;
 const d=Math.max(35,half+9),result=[];
 for(const side of [-1,1]){
  const u=x-side*d*Math.sin(heading),v=y+side*d*Math.cos(heading);
  if([.25,.5,.75,1].every(f=>passable(x+(u-x)*f,y+(v-y)*f)))result.push({x:u,y:v,side});
 }
 return result.sort((a,b)=>Math.hypot(a.x-(entry?.x??x),a.y-(entry?.y??y))-Math.hypot(b.x-(entry?.x??x),b.y-(entry?.y??y)))[0]??null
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
export function pickupDoorPoint(parked,x,y,{halfWidth,walkable,clear,landing}){
 if(!parked||![parked.x,parked.y,parked.heading,x,y,halfWidth].every(Number.isFinite))return null;
 const closest=Math.max(35,halfWidth+9), choices=[];
 for(const side of [-1,1]){
  for(const offset of [closest,closest+8,closest+16]){
   const p=vehicleSide(parked,side,offset);
   // Approach samples reach the sill. Check the full standing footprint
   // against the vehicle itself only at an actual candidate landing.
   if(vehicleDoor(parked,p.x,p.y,{halfWidth,walkable,clear})&&
      (!landing||landing(p.x,p.y))){choices.push(p);break}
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
export function approachDriveFixture(world,model,from,to,permitted,observeFixtures){
 const {x,y,heading}=from,{x:u,y:v,heading:angle}=to;
 const d=Math.hypot(u-x,v-y);
 if(![x,y,heading,u,v,angle].every(Number.isFinite)||angle!==heading||d<=0||d>4.1)return null;
 if(!sampleHull(world,model,x,y,heading))return null;
 const fixture=sampleHull(world,model,u,v,heading,true);
 if(!fixture?.size)return null;
 // Absolute collision boxes, not tile identity or guessed obstacle position.
 observeFixtures?.(fixture);
 let point=from;
 for(const f of [.25,.5,.75]){
  const q={x:x+(u-x)*f,y:y+(v-y)*f,heading};
  if(!sampleHull(world,model,q.x,q.y,heading)||!permitted(q))break;
  point=q
 }
 return point
}

// Cosmetic contact episodes only. Retain immutable measured rectangles until
// the driver's real hull leaves a small clearance margin; missing samples or
// a clock expiry cannot assert separation. Never alter driving geometry.
export function createDriveFixtureCue(){
 const contacts=new Map();
 return {
  reset:()=>contacts.clear(),
  observe(model,x,y,angle){
   if(!contacts.size)return;
   const [length,width]=model??[];
   if(![length,width,x,y,angle].every(Number.isFinite)||length<=0||width<=0)return;
   const expanded={x,y,c:Math.cos(angle),s:Math.sin(angle),halfLength:length+6,halfWidth:width+6};
   for(const [key,box] of contacts)if(!stationaryRoadOverlap(expanded,box))contacts.delete(key);
  },
  enter(fixtures){
   if(!(fixtures instanceof Map)||!fixtures.size)return false;
   let fresh=false;
   for(const [key,box] of fixtures){
    if(contacts.has(key))continue;
    contacts.set(key,{...box});fresh=true;
   }
   return fresh;
  }
 };
}
