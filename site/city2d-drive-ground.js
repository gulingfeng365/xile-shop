import {localLane,national} from './city2d-grid.js';
import {cameraGroundFixtures} from './city2d-junction.js';
import {inside,parkLakeSurface,streetFixtureBoxes,streetFixtureFoot} from './city2d-geometry.js';
import {boulevardZebraOffset,localFootwaySpan,onLocalFootway,onRoad,parkingBays,roadCenter} from './city2d-streets.js';
import {rail} from './city2d-corridors.js';
import {occupiedLanding,roadVehicleContact,stationaryRoadOverlap} from './city2d-traffic.js';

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
 if(tile.avenue&&roadDividers(tile).some(box=>inside(x,y,box)))return null;
 if(tile.fourLane){
  const h=tile.streetSection?.(0,x).half??144,k=tile.streetSection?.(1,y).half??144;
  return Math.abs(y-center)<=h+34||Math.abs(x-420)<=k+34?'sidewalk':'green'
 }
 if(tile.network?.spine&&Math.abs(x-420)<126&&Math.abs(x-420)>60)return 'sidewalk';
 if(Math.abs(y-center)<=123||Math.abs(x-roadCenter(tile,y))<=94)return 'sidewalk';
 return national&&onLocalFootway(tile,u,v)?'sidewalk':'green';
};
export const driveSurfaceSpeed=(surface)=>({paved:1,sidewalk:.42,green:.28}[surface]??0);

// The boulevard painter clips the raised track and planted median at
// the taper. Keep the full cross street (including a collector underpass)
// open up to the inner stop bars, including under footbridges. A platform
// occupies the outside of the reservation beyond its accessible end.
function roadDividers(tile){
 const road=tile.avenue;
 const throat=tile.network?.spine?2*localLane:localLane;
 const gap=Math.max(throat,boulevardZebraOffset(tile)+10),half=road.tram?74:8;
 const boxes=[];
 for(const side of [-1,1]){
  if(road.edge*side>0)continue;
  const x=side<0?0:420+gap,w=420-gap;
  boxes.push([x,rail.mid-half,w,2*half]);
  if(side>0&&road.tram&&road.station){
   for(const d of [-1,1])boxes.push([x,rail.mid+d*rail.platform-12,819-x,23]);
  }
 }
 return boxes;
}

const driveBoxesByTile=new WeakMap();
const noBoxes=[];
/** Vehicle ground fixtures, distinct from screen-space lamp and camera artwork. */
export function streetDriveBoxes(tile){
 const boxes=streetFixtureBoxes(tile)??noBoxes;
 const spine=!!tile.network?.spine;
 const lamps=tile.streetLights??noBoxes;
 const stamp=[spine,!!tile.avenue,!!tile.avenue?.tram,!!tile.omitted?.lamp,tile.dy,tile.place?.bend,
  !!tile.lake,!!tile.fourLane,!!tile.busCourt,!!tile.network?.tunnel,!!tile.network?.closed].join(':');
 const cached=driveBoxesByTile.get(tile);
 // A refresh may replace a fixture in the same array, or keep the
 // number of lamps while installing new bases. Never retain ghost posts.
 if(cached?.source===boxes&&cached.stamp===stamp&&cached.refs.length===boxes.length&&
    cached.bases.length===lamps.length&&lamps.every((p,i)=>p.base===cached.bases[i])&&
    boxes.every((b,i)=>b===cached.refs[i])&&
    cached.converted.every(({box,prior})=>prior.every((n,i)=>n===box[i])))return cached.boxes;
 // Core roadside posts include elevated artwork over the lane. Keep their
 // solid feet on the pavement edge, outside the traffic envelope.
 let result=national&&tile.key===0?boxes.map(b=>b[1]===189&&b[2]===19&&b[3]===32?
  [b[0],189,19,19]:b):boxes;
 if(tile.key){
  const dy=tile.dy||0,oldX=spine?583:522;
  result=boxes.flatMap(b=>{
   // The stop sign face is overhead. Only its painted post occupies ground.
   if(b[4]==='bus-sign')return [streetFixtureFoot(b)];
   if(b[0]!==oldX||b[1]!==dy+169||b[2]!==9||b[3]!==20)return [b];
   // Normal street art anchors the lamp at (526 / 587, dy+188).
   // The collision is its foot, not the invisible rectangle up the post.
   return tile.avenue||tile.omitted?.lamp?[]:[[spine?580:519,dy+182,15,9]];
  });
 }
 if(lamps.length)result=[...result,...lamps.map(q=>q.base)];
 if(national&&!tile.lake)result=[...result,...cameraGroundFixtures(tile)];
 const converted=boxes.filter(b=>!result.includes(b)).map(box=>({box,prior:box.slice()}));
 driveBoxesByTile.set(tile,{source:boxes,stamp,refs:boxes.slice(),bases:lamps.map(p=>p.base),converted,boxes:result});
 return result
}
// Clip an oriented footprint to one side of a tunnel wall. Only a
// portion of a lake hull outside BOTH paved corridors can be submerged.
function outside(points,axis,edge,sign){
 const result=[];
 let a=points.at(-1);
 for(const b of points){
  const da=sign*(a[axis]-edge),db=sign*(b[axis]-edge);
  if((da>0)!==(db>0)){
   const f=da/(da-db);
   result.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]);
  }
  if(db>0)result.push(b);
  a=b;
 }
 return result;
}
function shoreDepth(tile,body,wx,wy){
 const water=tileWater(tile);
 if(!water)return 0;
 const [cx,cy,rx,ry]=water,x=body.x-tile.x,y=body.y-tile.y;
 if(!(rx>0&&ry>0)||Math.abs(cx-x)>=wx+rx||Math.abs(cy-y)>=wy+ry)return 0;
 const {c,s,halfLength:l,halfWidth:w}=body;
 if(Math.abs((cx-x)*c+(cy-y)*s)<=l&&Math.abs((cy-y)*c-(cx-x)*s)<=w&&
    !onRoad(tile,tile.x+cx,tile.y+cy))return 1;
 const point=(i,j)=>[x+i*c-j*s,y+i*s+j*c];
 const hull=[point(l,w),point(-l,w),point(-l,-w),point(l,-w)];
 const polygons=[];
 if(tile.lake){
  const mid=280+(tile.dy||0);
  for(const h of [-1,1])for(const v of [-1,1]){
   const side=outside(hull,0,420+h*localLane,h);
   polygons.push(outside(side,1,mid+v*localLane,v));
  }
 }else polygons.push(hull);
 // Scale the ellipse to a unit circle and project its centre onto every
 // clipped segment. A narrow shore can fit entirely between point probes.
 let depth=0;
 for(const polygon of polygons){
  let a=polygon.at(-1);
  for(const b of polygon){
   const u=(a[0]-cx)/rx,v=(a[1]-cy)/ry,dx=(b[0]-a[0])/rx,dy=(b[1]-a[1])/ry;
   const t=Math.max(0,Math.min(1,-(u*dx+v*dy)/(dx*dx+dy*dy||1)));
   const penetration=1-(u+t*dx)**2-(v+t*dy)**2;
   if(penetration>depth&&(tile.lake||!onRoad(tile,tile.x+a[0]+t*(b[0]-a[0]),tile.y+a[1]+t*(b[1]-a[1]))))
    depth=penetration;
   a=b;
  }
 }
 return depth;
}

function sampleHull(world,model,u,v,a,collect=false){
 if(!world||!Array.isArray(model))return null;
 const [length,half]=model,c=Math.cos(a),s=Math.sin(a),contacts=collect?new Map():true;
 if(![length,half,u,v,a,world.w,world.top,world.h].every(Number.isFinite)||length<=0||half<=0)return null;
 const wx=Math.abs(c)*length+Math.abs(s)*half,wy=Math.abs(s)*length+Math.abs(c)*half;
 const body={x:u,y:v,c,s,halfLength:length,halfWidth:half},tiles=new Set();
 // The complete rotated body stays within the same map margin as a
 // pedestrian. Remember legacy overhangs only for a separating manoeuvre.
 const limits=[20-u+wx,world.top+20-v+wy,u+wx-world.w+20,v+wy-world.h+20];
 for(let i=0;i<4;i++)if(limits[i]>1e-7){
  if(!collect||limits[i]>8)return null;
  contacts.set('edge'+i,{depth:limits[i]});
 }
 for(const i of [-length,0,length])for(const j of [-half,0,half]){
  const tile=world.at(u+i*c-j*s,v+i*s+j*c);
  if(!tile)return null;
  tiles.add(tile);
 }
 // A corner of the adjacent tile can fall inside the body even when
 // none of the rotated vertices lies on that tile.
 for(const x of [u-wx,u+wx])for(const y of [v-wy,v+wy]){
  const tile=world.at(x,y);if(tile)tiles.add(tile)
 }
 for(const tile of tiles){
  const depth=shoreDepth(tile,body,wx,wy);
  if(depth>1e-10){
   if(!collect)return null;
   contacts.set('water:'+tile.x+':'+tile.y,{depth});
  }
  const boxes=streetDriveBoxes(tile);
  const fixtures=tile.avenue?boxes.concat(roadDividers(tile)):boxes;
  for(const [left,top,width,height] of fixtures){
   const x=tile.x+left,y=tile.y+top;
   if(x>u+wx||x+width<u-wx||y>v+wy||y+height<v-wy)continue;
   const fixture={x:x+width/2,y:y+height/2,c:1,s:0,halfLength:width/2,halfWidth:height/2};
   if(!stationaryRoadOverlap(body,fixture))continue;
   if(!collect)return null;
   contacts.set([x,y,width,height].join(':'),fixture);
  }
 }
 return contacts
}
export function clearDriveHull(world,model,u,v,heading){
 return sampleHull(world,model,u,v,heading)!==null
}

// Lake streets are separate tunnels. A car below the park cannot turn
// onto the overlapping route, touch a tree above it or clip a side wall.
export function clearLakeTunnel(tile,model,from,to,drivingStep=false){
 if(!tile?.lake||!Array.isArray(model)||!from||!to||
    ![tile.x,tile.y,from.x,from.y,from.heading,to.x,to.y,to.heading,model[0],model[1]].every(Number.isFinite)||
    model[0]<=0||model[1]<=0)return false;
 const vertical=Math.abs(Math.sin(from.heading))>.7;
 const mid=vertical?tile.x+420:tile.y+280+(tile.dy??160);
 const depth=(x,y,a)=>{
  const along=Math.abs(vertical?Math.cos(a):Math.sin(a));
  const across=Math.abs(vertical?Math.sin(a):Math.cos(a));
  return Math.abs((vertical?x:y)-mid)+model[0]*along+model[1]*across-localLane;
 };
 let previous=depth(from.x,from.y,from.heading);
 const inside=from.x>=tile.x&&from.x<tile.x+840&&from.y>=tile.y&&from.y<tile.y+560+(tile.dy??160);
 const check=(x,y,a)=>{
  if(vertical!==(Math.abs(Math.sin(a))>.7))return false;
  const next=depth(x,y,a);
  // A save made under the older centre-only rule may already overhang.
  // Allow it to proceed straight out or reduce the overhang, never add to it.
  if(next>1e-7&&(!inside||!drivingStep||next>previous+1e-7))return false;
  previous=next;
  return true;
 };
 return drivingStep?sweptDriveGround(from,to,check):check(to.x,to.y,to.heading);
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

// Turning in place can send a front corner through a fixture even when
// both end poses are clear. Reuse the parking sweep on manual steps.
export function clearDriveStep(world,model,from,to){
 return sweptDriveGround(from,to,(u,v,a)=>clearDriveHull(world,model,u,v,a))||
  easingDriveHull(world,model,from,to);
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
 const obstacles=[...old.values()].filter(b=>b.depth==null),count=Math.max(1,Math.ceil(Math.abs(yaw)*32),Math.ceil(Math.hypot(u-x,v-y)/2));
 const pose=(x,y,a)=>({x,y,c:Math.cos(a),s:Math.sin(a),halfLength:model[0],halfWidth:model[1]});
 let last=pose(x,y,heading),previous=old;
 for(let n=1;n<=count;n++){
  const f=n/count,a=x+(u-x)*f,b=y+(v-y)*f,turn=heading+yaw*f;
  const boxes=n===count?next:sampleHull(world,model,a,b,turn,true);
  if(!boxes||[...boxes.keys()].some(id=>!old.has(id)))return false;
  for(const [id,hit] of boxes){
   if(hit.depth!=null&&!(hit.depth<previous.get(id)?.depth))return false;
  }
  previous=boxes;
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
export function pickupDoorPoint(parked,x,y,{halfWidth,walkable,clear}={}){
 if(!parked||![parked.x,parked.y,parked.heading,x,y,halfWidth].every(Number.isFinite)||halfWidth<=0)return null;
 const closest=Math.max(35,halfWidth+9), choices=[];
 for(const side of [-1,1]){
  for(const offset of [closest,closest+8,closest+16]){
   const p=vehicleSide(parked,side,offset);
   if(vehicleDoor(parked,p.x,p.y,{halfWidth,walkable,clear})){choices.push(p);break}
  }
 }
 return choices.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]??null
}

export function vehicleDoor(parked,x,y,{halfWidth=20,walkable,clear}={}){
 if(!parked||![parked.x,parked.y,parked.heading,x,y,halfWidth].every(Number.isFinite)||
    typeof walkable!=='function'||typeof clear!=='function'||
    halfWidth<=0||!clear(parked.x,parked.y,parked.heading)||!walkable(x,y))return null;
 const px=x-parked.x,py=y-parked.y,c=Math.cos(parked.heading),s=Math.sin(parked.heading);
 const longitudinal=px*c+py*s,lateral=py*c-px*s;
 const physicalSide=halfWidth+8,maxOut=Math.max(35,halfWidth+9)+16;
 // Only a narrow band along an actual side door, not the bonnet or boot.
 // Never reach through the hull from the far side.
 if(Math.abs(longitudinal)>28||Math.abs(lateral)<physicalSide-2||Math.abs(lateral)>maxOut+4)return null;
 const {x:u,y:v}=vehicleSide(parked,Math.sign(lateral),physicalSide);
 const steps=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
 for(let i=1;i<=steps;i++)if(!walkable(x+(u-x)*i/steps,y+(v-y)*i/steps))return null;
 return {x:parked.x,y:parked.y,heading:parked.heading};
}

// Resolve both ends of an NPC's walk from the same marked bay. The person
// approaches the exterior side door from the bypass behind the parked car.
// Recheck occupancy separately in the caller, including registered vehicles.
export function streetParkingAccess(world,tile,parked,model,clearFootway){
 if(!tile?.key||!parked||!Array.isArray(model)||typeof clearFootway!=='function'||
    !world?.at||world.at(parked.x,parked.y)!==tile)return null;
 const bays=parkingBays(tile);
 const bay=bays.find(q=>tile.x+q.x===parked.x&&tile.y+q.y===parked.y);
 if(!bay||model[0]*2>bay.length||model[1]>22||
    parked.heading!==(bay.dir===1?0:Math.PI))return null;
 const door={x:parked.x,y:parked.y+bay.dir*(model[1]+9)};
 if(!vehicleDoor(parked,door.x,door.y,{halfWidth:model[1],walkable:clearFootway,
    clear:(x,y,a)=>clearDriveHull(world,model,x,y,a)}))return null;
 for(const dx of [-40,40,-24,24,0]){
  const x=bay.x+dx*bay.dir;
  const span=localFootwaySpan(tile,'horizontal',x,bay.dir,bays);
  if(!span)continue;
  const curb={x:tile.x+x,y:tile.y+(span[0]+span[1])/2};
  if(!onLocalFootway(tile,curb.x,curb.y))continue;
  const steps=Math.ceil(Math.hypot(dx,door.y-curb.y)/2);
  let open=true;
  for(let n=0;n<steps;n++){
   const t=n/steps;
   if(!clearFootway(curb.x+(door.x-curb.x)*t,curb.y+(door.y-curb.y)*t)){open=false;break}
  }
  if(open)return {door,curb};
 }
 return null;
}

// Static parking reservations carry headings, unlike the c/s pairs used
// by moving traffic. Reject incomplete reservations instead of guessing.
export function parkingBodies(reserved){
 if(!Array.isArray(reserved))return null;
 const bodies=[];
 for(const p of reserved){
  if(!p||typeof p.key!=='string'||![p.x,p.y,p.heading,p.halfLength,p.halfWidth].every(Number.isFinite)||
     p.halfLength<=0||p.halfWidth<=0)return null;
  bodies.push({...p,c:Math.cos(p.heading),s:Math.sin(p.heading)});
 }
 return bodies;
}

export function parkingSpaceFree(p,model,bodies){
 if(!p||!bodies||![p.x,p.y,p.heading,model?.[0],model?.[1]].every(Number.isFinite)||
    model[0]<=0||model[1]<=0)return false;
 const body={x:p.x,y:p.y,c:Math.cos(p.heading),s:Math.sin(p.heading),
  halfLength:model[0]+4,halfWidth:model[1]+4};
 return bodies.every(other=>(p.key===undefined||other.key!==p.key)&&!stationaryRoadOverlap(body,other));
}

// For an unmarked, axis-aligned pickup, point the nose at the closest
// lane of the cross street. The entire straight sweep is one rectangle,
// including both bumpers. A junction bend can move the road centreline.
function driveOut(tile,x,y,vertical,halfLength,halfWidth){
 if(!tile||tile.lake||tile.avenue||tile.network?.tunnel)return null;
 const middle=vertical?tile.y+(tile.dy||0)+280:tile.x+roadCenter(tile,y-tile.y);
 const delta=middle-(vertical?y:x),sign=Math.sign(delta);
 const distance=Math.abs(delta)-localLane/2;
 if(!(distance>0))return null;
 const c=vertical?0:sign,s=vertical?sign:0;
 const access={x:x+c*distance,y:y+s*distance};
 if(!onRoad(tile,access.x,access.y))return null;
 const corridor={x:x+c*distance/2,y:y+s*distance/2,c,s,
  halfLength:halfLength+distance/2,halfWidth};
 return {access,corridor,heading:Math.atan2(s,c)};
}

export function parkingDriveway(world,tile,x,y,vertical,model,bodies){
 const route=driveOut(tile,x,y,vertical,model[0],model[1]);
 if(!route)return null;
 const {corridor:q,access,heading}=route;
 if(!parkingSpaceFree({...q,heading},[q.halfLength,q.halfWidth],bodies)||
    !clearDriveHull(world,[q.halfLength,q.halfWidth],q.x,q.y,heading))return null;
 return {heading,access};
}

// A later arrival must not close a previously allocated door or driveway.
// Reconstruct from the saved pose, so no new persistence field is needed.
export function parkingClearances(world,bodies){
 const keep=[];
 for(const b of bodies){
  // Preserve the outermost usable door and the standing person's feet.
  keep.push({...b,halfWidth:Math.max(35,b.halfWidth+9)+16+12});
  const tile=world.at(b.x,b.y);
  if(!tile||driveSurface(tile,b.x,b.y)!=='green'||Math.min(Math.abs(b.s),Math.abs(b.c))>1e-6)continue;
  const out=driveOut(tile,b.x,b.y,Math.abs(b.s)>.5,b.halfLength,b.halfWidth);
  if(out)keep.push(out.corridor);
 }
 return keep;
}

// Cheap local rejection before a full world hull/door check. This is
// for new, axis-aligned off-road spots only, never authored bays or saves.
export function parkingGroundProbe(tile){
 // Only share static data within this synchronous scan. The next search
 // must see any rebuilt entrances, lamp bases or construction fences.
 const boxes=streetDriveBoxes(tile),entrances=Object.values(tile.stops??{});
 return (x,y,hx,hy)=>openParkingGround(tile,x,y,hx,hy,boxes,entrances);
}
export function openParkingGround(tile,x,y,hx,hy,boxes,entrances){
 if(!tile||tile.lake||tile.avenue||tile.network?.tunnel||tile.harbor||
    ![x,y,hx,hy].every(Number.isFinite)||hx<=0||hy<=0)return false;
 const u=x-tile.x,v=y-tile.y,end=560+(tile.dy||0);
 if(u-hx<12||v-hy<12||u+hx>828||v+hy>end-12)return false;
 if(Math.abs(v-280-(tile.dy||0))<=hy+localLane||Math.abs(u-420)<=hx+localLane)return false;
 for(const box of boxes??streetDriveBoxes(tile)){
  if(u+hx>=box[0]&&u-hx<=box[0]+box[2]&&v+hy>=box[1]&&v-hy<=box[1]+box[3])return false;
 }
 if((entrances??Object.values(tile.stops??{})).some(p=>Math.abs(p[0]-x)<=hx+18&&Math.abs(p[1]-y)<=hy+18))return false;
 // Test all four sides along curved streets and around parking bypasses.
 const clear=(a,b)=>driveSurface(tile,a,b)==='green';
 if(!clear(x,y))return false;
 for(const d of [-1,1]){
  const nx=Math.ceil(hx/5),ny=Math.ceil(hy/5);
  for(let i=-nx;i<=nx;i++)if(!clear(x+hx*i/nx,y+hy*d))return false;
  for(let j=1-ny;j<ny;j++)if(!clear(x+hx*d,y+hy*j/ny))return false;
 }
 return true;
}

export function disembarkPoint(spot,model,walkable,bodies){
 if(!spot||!Array.isArray(bodies)||typeof walkable!=='function')return null;
 const halfWidth=model?.[1];
 if(!Number.isFinite(halfWidth)||halfWidth<=0)return null;
 const first=vehicleSide(spot,1,Math.max(36,halfWidth+10));
 // The driver already occupies the car. Check the swept door and landing
 // without forcing a re-spawn or denying escape from a stale overlap.
 return pickupDoorPoint(spot,first.x,first.y,{halfWidth,clear:()=>true,
  walkable:(x,y)=>walkable(x,y)&&!occupiedLanding(bodies,x,y)});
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
 if(!fixture?.size||[...fixture.values()].some(b=>b.depth!=null))return null;
 let point=from;
 for(const f of [.25,.5,.75]){
  const q={x:x+(u-x)*f,y:y+(v-y)*f,heading};
  if(!sampleHull(world,model,q.x,q.y,heading)||!permitted(q))break;
  point=q
 }
 return point
}
