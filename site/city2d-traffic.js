import {streetTop,streetInset,streetRow,streetMotionMs} from './city2d-grid.js';
import {localLane,across,national,coreI,coreJ} from './city2d-grid.js';
import {express,rail,section} from './city2d-corridors.js';
import {upright as stand} from './city2d-projection.js';
import {streetCar,streetOwner} from './city2d-fleet.js';
import {corridorFlow,laneMotion,bodyStopBeforeBar} from './city2d-boulevard.js';
import {layout,onRoad,roadCenter,roadSignalGround} from './city2d-streets.js';
import {automobile,beams,models,transitSize,transitVehicle,streetBusAccess} from './city2d-vehicles.js';
import {rampSpeed,TRAFFIC_ACCEL,TRAFFIC_CRUISE} from './city2d-traffic-panic.js';
// One signal cycle per block. Axes enter the junction half a cycle apart.
// Absolute lane numbers keep cars moving when the tile under them is evicted.
const busLines=['#317865','#b54d36','#3169a6','#cb8837','#81598b','#3e898f'];
const cycle=10000,mod=(n,m)=>(n%m+m)%m;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const bendAt=(tile,y)=>roadCenter(tile,y)-420;
// Keep the same deterministic departure slots on both sides of a merge.
// Width controls lateral placement only. A camera pan never moves a car.
function laneBlend(tile,axis,pos,wideBlocks){
 if(tile.streetSection){
  const {mix,slope}=tile.streetSection(axis,pos);
  return [mix,slope]
 }
 const length=axis?560+tile.dy:840;
 const sign=pos<length/2?-1:1,delta=sign*(axis?across:1);
 const spine=tile.network?.spine;
 if(spine){
  if(spine.kind>=2||tile.avenue)return [0,0];
  if(tile.network.edge!==sign)return [1,0]
 }else if(tile.roadLink?tile.roadLink(delta)?.wide:wideBlocks?.has(tile.key+delta))return [1,0];
 const span=spine?180:axis?210:235;
 const f=Math.min(1,Math.max(0,(sign<0?pos:length-pos)/span));
 return [smooth(f),-sign*6*f*(1-f)/span]
}
function streetY(j){return streetTop(j)+streetInset(j)+280}
// A through road ending at the park needs a tight right turn. Pick a
// short chassis for the entire route so the identity cannot change at
// the last block. Scheduled transit retains its own surveyed paths.
function localFleet(seed,park){
 const car=streetCar(seed);
 if(!park||models[car.shape][0]<=50)return car;
 for(let i=1;i<24;i++){
  const retry=streetCar(seed+i*131);
  if(models[retry.shape][0]<=50)return retry
 }
 return {...car,shape:'compact',owner:streetOwner(seed,1)}
}
// A retained grade-separated spine is the same vertical street before,
// beneath and after the expressway. Do not infer it from avenue paint:
// both live adjoining road tiles must actually carry the same spine.
function throughUnderpass(tile,world){
 const n=tile.network,spine=n?.spine;
 if(!tile.avenue||tile.avenue.tram||!n?.tunnel||!spine||n.edge||n.closed||
    ![spine.number,spine.i,spine.city].every(Number.isSafeInteger)||
    typeof world?.at!=='function')return false;
 const same=t=>t&&!t.lake&&!t.rebuild&&!t.network?.closed&&t.network?.spine?.number===spine.number&&
  t.network.spine.i===spine.i&&t.network.spine.city===spine.city;
 const middle=world.at(tile.x+420,tile.y+rail.mid);
 if(!same(middle)||middle.x!==tile.x||middle.y!==tile.y||!middle.network.tunnel||
    middle.network.edge||!middle.avenue||middle.avenue.tram)return false;
 return same(world.at(tile.x+420,tile.y-1))&&same(world.at(tile.x+420,tile.y+560+tile.dy));
}
export function flows(tile,t,vehicle,wideBlocks,world){
 if(tile.lake)return [];
 const underpass=throughUnderpass(tile,world);
 if(tile.avenue&&!underpass)return corridorFlow(tile,t,vehicle);
 const out=underpass?corridorFlow(tile,t,vehicle):[],i=tile.x/840,j=streetRow(tile.y);
 const geometry=layout(tile),signal=geometry.signal&&!tile.network?.tunnel?roadSignalGround(tile,geometry):null;
 t=streetMotionMs(t);
 const seconds=t/cycle;
 // Cars pass intersections at t = 0. The bus stops at the north curb on its
 // westward trip, making up the time between stations.
 if(!underpass)for(const d of [-1,1]){
  const origin=i-d*Math.floor(seconds+.5);
  const n=mod(origin+j*7+(d>0?1:0),8);
  if((n%2===1&&d<0||n%2===0&&d>0)&&(!national&&!tile.fourLane||n===1||n===0))continue;
  const bus=n===0&&(!national||j!==coreJ+1);
  if(tile.rebuild&&(bus||!tile.rebuild.through(0,d)))continue;
  const f=mod(seconds+.5,1)-.5;
  const vehicleSpec=bus?{color:busLines[mod(j,6)]}:localFleet(origin*97+j*41+d,national&&j===coreJ+1);
  const motion=signal&&!bus?laneMotion(t/1000,0,d,false,
   bodyStopBeforeBar(vehicleSpec,signal.bars[0],d*(signal.x-tile.x-420))):null;
  let dx=d*(motion?.x??f*840),stopped=!!motion?.stopped;
  if(bus){
   const stop=geometry.stop;
   // Ease throughout the whole approach/departure. Compressing the old
   // catch-up sprint after the stop into .14 of a cycle oversped the bus.
   const eased=(a,b,u,v,start,end)=>{
    const f1=(f-a)/(b-a),g=1-f1;
    return u+(v-u)*f1*f1*(3-2*f1)+(b-a)*f1*g*(g*start-f1*end)
   };
   if(f<.11)dx=eased(-.5,.11,420,stop-420,-840,0);
   else if(f<.22){dx=stop-420;stopped=true}
   else dx=eased(.22,.5,stop-420,-420,0,-840)
  }
  const x=tile.x+420+dx;
  let y=streetY(j)+d*localLane/2,angle=d>0?0:Math.PI;
  // Long overhangs cut across opposing noses on a short taper.
  const outer=!bus&&models[vehicleSpec.shape][0]<=54&&n%2===(d>0?0:1);
  if(tile.fourLane&&outer){
   const [mix,slope]=laneBlend(tile,0,420+dx,wideBlocks);
   y+=d*localLane*mix;angle+=Math.atan(d*localLane*slope)
  }
  if(bus){
   // Curve toward the curb by distance, with a flat tangent at the door
   // and at both ends of the merge. Keep the same dwell and wheel phase.
   const offset=420+dx-geometry.stop;
   const span=Math.max(1,Math.min(210,geometry.stop,840-geometry.stop));
   const u=Math.min(1,Math.abs(offset)/span);
   y-=9*(1-smooth(u));
   angle+=Math.atan(54*u*(1-u)*Math.sign(offset)/span);
  }
  if(vehicle){
   const distance=Math.abs(vehicle.x-x),gap=y-vehicle.y;
   if(distance<340&&Math.abs(gap)<40){
    const side=vehicle.y>=streetY(j)?-1:1;
    const shift=side*localLane/2;
    const mix=smooth((340-distance)/218);
    const sideYaw=d*Math.sign(vehicle.x-x)*shift/160*4*mix*(1-mix),mid=streetY(j);
    // The nominal avoidance target is not permission to cross the centre.
    // A long car's rotating front/rear can cross the opposing half even
    // while its centre is still eight units inside its own lane. Keep the
    // full ordinary road body, including yaw, within its existing side.
    if(!bus&&tile.rebuild?.through?.(0,-d)===true){
     const [length,width]=models[vehicleSpec.shape]??models.sedan;
     const margin=f=>{const a=angle+f*sideYaw;return (y+f*mix*shift-mid)*d-Math.abs(Math.sin(a))*length-Math.abs(Math.cos(a))*width};
     // Preserve an existing curved lane's physical envelope. Do not
     // introduce any additional opposing-side overhang on avoidance.
     const minimum=Math.min(2,margin(0));
     let part=1;
     if(margin(1)<minimum){let lo=0,hi=1;for(let k=0;k<8;k++){
      const q=(lo+hi)/2;if(margin(q)>=minimum)lo=q;else hi=q
     }part=lo}
     y+=part*mix*shift;angle+=part*sideYaw
    }else{
     // Unchanged original bus/legacy/one-way lane behavior.
     y+=mix*shift;angle+=sideYaw;
     if(d>0)y=Math.max(y,mid+8);else y=Math.min(y,mid-8)
    }
   }
  }
  out.push({route:"h"+j+"/"+origin+"/"+d,axis:0,d,x,y,angle,bus,outer,lane:outer&&tile.fourLane?1:0,stopped,brake:motion?.braking??false,...vehicleSpec,spin:dx/8})
 }
 if(tile.place?.promenade||tile.network?.closed)return out;
 const f=mod(seconds,1)-.5;
 const centres=new Map();
 for(const d of [-1,1]){
  if(tile.rebuild&&!tile.rebuild.through(1,d))continue;
  for(const center of [j-1,j,j+1]){
  const id=center-d*Math.floor(seconds);
  if(mod(id+i*3+(d<0?2:0),national||tile.fourLane?2:4)!==0)continue;
  const vehicleSpec=localFleet(id*59+i*13+d,national&&i===coreI+1);
  const inboundSpacing=Math.abs(streetY(center)-streetY(center-d));
  // A north/south cycle extends into the adjacent block. Evaluate the
  // stop bar at the cycle centre on both sides, avoiding duplicate poses.
  // On a mixed map the native roadLink describes the former tile and
  // the measured tile may have no roadLink at all. Both sides must sample
  // the same effective centre, not this tile's possibly different light.
  // A missing current centre has no proved slot; existing ambient
  // continuity can clear a previously visible car without inventing it.
  let phase=signal;
  if(center!==j){
   if(!centres.has(center)){
    const live=typeof world?.at==='function';
    const other=live?world.at(tile.x+420,streetY(center)):tile.roadLink?.((center-j)*across);
    centres.set(center,live&&(!other||other.x!==tile.x||streetRow(other.y)!==center)?undefined:
     other?(layout(other).signal&&!other.network?.tunnel?roadSignalGround(other):null):signal);
   }
   phase=centres.get(center);
   if(phase===undefined)continue;
  }
  const motion=phase?laneMotion(t/1000+5,0,d,false,
   bodyStopBeforeBar(vehicleSpec,phase.bars[1],0,inboundSpacing/840)):null;
  const fraction=motion?motion.x/840:f;
  const y=streetY(center)+Math.abs(fraction)*(streetY(center+(fraction*d>0?1:-1))-streetY(center)),v=y-tile.y;
  if(v<0||v>=tile.dy+560)continue;
  const laneX=tile.x+420+bendAt(tile,v)-d*localLane/2;
  let x=laneX;
  let angle=Math.atan2(d*8,d*(bendAt(tile,v+4)-bendAt(tile,v-4)));
  const outer=models[vehicleSpec.shape][0]<=54&&mod(id+i*3+(d<0?2:0),4)===2;
  if((tile.fourLane||national&&tile.network?.spine)&&outer){
   // Same outer lane as the two full-width adjoining arterial blocks.
   const [mix,slope]=underpass?[tile.network.spine.kind>=2?0:1,0]:laneBlend(tile,1,v,wideBlocks);
   x-=d*localLane*mix;angle+=Math.atan(d*localLane*slope)
  }
  if(vehicle&&Math.abs(vehicle.x-x)<42){
   const mix=smooth((300-Math.abs(vehicle.y-y))/184);
   const side=vehicle.x>tile.x+420+bendAt(tile,v)?-1:1;
   x+=mix*(vehicle.x-x+side*localLane/2)
  }
  // Keep north/south traffic in its own lane so opposing noses cannot meet.
  if(d>0)x=Math.min(x,laneX);
  else x=Math.max(x,laneX);
  out.push({route:"v"+i+"/"+id+"/"+d,axis:1,d,x,y,angle,outer,lane:outer&&Math.abs(x-laneX)>36?1:0,
   ...(underpass?{underpassSlot:true}:{}),stopped:!!motion?.stopped,brake:motion?.braking??false,...vehicleSpec,spin:(motion?.x??f*840)/8})
  }
 }
 return out
}
// Analytic targets are nominal. A body held up by traffic or pedestrians
// may reach that same bar later in a new signal phase. Apply the live rule
// to the final swept local pose as well; a car already across may clear.
function mergingExit(tile,axis,d){
 // Collectors use laneBlend rather than streetSection. The last block
 // tapers on its outward edge, including before a four-lane district.
 if(axis===1&&tile?.network?.spine&&tile.network.edge===d)return true;
 return tile?.streetSection?.(axis,d<0?0:axis?560+tile.dy:840)?.mix===0
}
export function ordinaryApproachGuard(rules){
 const junctions=[];
 for(const [tile,q] of rules)if(q.node?.signal&&q.lights)junctions.push({...q,tile});
 // A green light is necessary, but the far side must also have room
 // for this entire body. A perpendicular tail still in the box has
 // priority over a new phase. Never stop a committed vehicle halfway.
 const advance=(actor,from,to,obstacles=[],committed=[],newArrival=false)=>{
  if(!actor||!to||!(/^[hva][0-9]/.test(actor.route))||
     actor.bus&&!/^h[0-9]/.test(actor.route)||from?.level==='underpass'||to.level==='underpass')return true;
  const {axis,d}=actor;
  if((d!==1&&d!==-1)||(axis!==0&&axis!==1))return true;
  const u=axis?'y':'x',v=axis?'x':'y';
  const extent=(q,k)=>k?Math.abs(q.s)*q.halfLength+Math.abs(q.c)*q.halfWidth:
   Math.abs(q.c)*q.halfLength+Math.abs(q.s)*q.halfWidth;
  const length=extent(to,axis),a=from&&from[u]+d*extent(from,axis),b=to[u]+d*length;
  if(from&&(b-a)*d<=0)return true;
  for(const {node,lights,tile} of junctions){
   // Late timetable samples can first appear just beyond the far bar.
   // They must not claim the stopping space of a vehicle already inside.
   // Test the tail, including the full length of a merging vehicle.
   if(!from&&obstacles.length+committed.length){
    const tail=(to[u]-node[u])*d-length,edge=node.bars[axis];
    if(tail>=edge&&tail<edge+400){
     const lane=(to[v]-node[v])*d*(axis?-1:1);
     if(lane>0&&lane<node.widths[axis]+80){
      const merges=mergingExit(tile,axis,d);
      const reserved=q=>{
       if(!q||q.level==='underpass'||(axis?q.s:q.c)*d<.6)return false;
       const side=(q[v]-node[v])*d*(axis?-1:1);
       if(side<=0||side>node.widths[axis]+8)return false;
       if(!merges&&Math.abs(q[v]-to[v])>=extent(q,1-axis)+extent(to,1-axis)+8)return false;
       const dist=(q[u]-node[u])*d,r=extent(q,axis);
       return dist+r> -edge&&dist-r<edge&&tail<edge+2*r+vehicleFollowingGap+4
      };
      if(obstacles.some(reserved)||committed.some(q=>reserved(q.to)))return false
     }
    }
   }
   const bar=node.bars[axis],stop=node[u]-(bar+4)*d;
   if((b-stop)*d<=0||(from?(a-node[u])*d> -bar+1e-7:(to[u]-node[u])*d-length>=bar))continue;
   const side=((from?from[v]+Math.max(0,Math.min(1,(stop-a)/(b-a)))*(to[v]-from[v]):to[v])-node[v])*d*(axis?-1:1);
   if(side<Math.max(2,axis?2:node.median||0)||side>node.widths[axis]+2)continue;
   if(lights[axis]!==2||newArrival)return false;
   // A long vehicle waiting at this tram crossing may still occupy
   // the previous junction. Leave it the next gap without overriding red.
   if(axis===0&&tile?.avenue?.tram&&tile.network?.spine){
    const stranded=q=>{
     if(!q||q.level==='underpass'||Math.abs(q.s)<.95||Math.abs(q.x-node.x)>node.widths[1])return false;
     const dir=Math.sign(q.s),length=extent(q,1),dist=(q.y-node.y)*dir;
     if(Math.abs(dist+length+node.bars[1]+4)>5)return false;
     return junctions.some(({node:prior})=>{
      if(prior===node||Math.abs(prior.x-q.x)>prior.widths[1])return false;
      const rear=(q.y-prior.y)*dir-length;
      return rear>=0&&rear<prior.bars[1]
     })
    };
    if(obstacles.some(stranded)||committed.some(q=>stranded(q.to)))return false
   }
   // Reserve one shared exit when the two lanes taper into one.
   const merge=mergingExit(tile,axis,d);
   const exitSpace=bar+2*length+vehicleFollowingGap;
   const blocked=q=>{
    if(!q||q.level==='underpass'||Math.abs(q[v]-node[v])>node.widths[axis]+300)return false;
    const dist=(q[u]-node[u])*d,along=extent(q,axis),across=extent(q,1-axis);
    if(dist+along<=-bar||dist-along>=exitSpace)return false;
    // A sidewalk foot is an axis-aligned box, not a vehicle crossing
    // every lane. Keep real path conflicts, including a body protruding
    // from the curb. A pedestrian on the carriageway still has priority.
    if(q.kind==='pedestrian'&&q.roadPlace===null)
     return Math.abs(q[v]-to[v])<across+extent(to,1-axis)+3;
    if(merge&&(axis?q.s:q.c)*d>.6&&(q[v]-node[v])*d*(axis?-1:1)>0)return true;
    if(Math.abs(axis?q.s:q.c)<.6&&Math.abs(q[v]-node[v])-across<node.bars[1-axis]&&Math.abs(dist)-along<bar)return true;
    return Math.abs(q[v]-to[v])<across+extent(to,1-axis)+3;
   };
   if(obstacles.some(blocked)||committed.some(q=>blocked(q.to)))return false;
  }
  return true;
 };
 advance.admit=(actor,body,obstacles,committed,visible)=>advance(actor,null,body,obstacles,committed,visible);
 return advance
}
function busMode(v){
 return v.mode==='大巴'||v.shape==='v-coach'||v.style==='v-coach'?'大巴':'公交'
}
// A certified standing point must be outside the pedestrian-expanded body,
// not just outside the drawn metal. The last doorway segment still excludes
// only the actual target bus. Legacy sketches retain their published mark.
export function streetBusStandingPoint(bus,door=streetBusAccess(bus,busMode(bus))){
 if(!door)return null;
 const {curbX,curbY,thresholdX,thresholdY,side}=door;
 if(![bus.footX,bus.footY].every(Number.isFinite))return {x:curbX,y:curbY};
 const s=Math.sin(bus.angle)*side,c=Math.cos(bus.angle)*side;
 const margin=(thresholdX-curbX)*s+(curbY-thresholdY)*c;
 // Keep the existing nine-unit curb margin on straight streets.
 // On a bend the corner of an axis-aligned foot extends farther.
 const reach=footHalf*(Math.abs(c)+Math.abs(s));
 const shift=Math.max(0,reach+.75-margin);
 return {x:curbX-shift*s,y:curbY+shift*c};
}
// Passenger visuals and the physical gate share the same open right-side
// aperture and cleared standing point. A terminal unloading hold is evidence
// for drawing/alighting only: it can never become a boarding stop.
export function streetBusPassengerDoor(bus){
 if(!bus?.bus||bus.doors!=null&&(!Number.isFinite(bus.doors)||bus.doors<.6))return null;
 let witness=bus,alightOnly=bus.alightOnly===true;
 const held=bus.passengerLayover;
 if(held&&!(Number.isFinite(held.elapsed)&&held.elapsed>=2400&&
    bus.alightOnly===true&&bus.stopped===true&&bus.atStop)){
  if(![held.elapsed,held.x,held.y,held.footX,held.footY,held.doorX,held.doorY,
       bus.x,bus.y,bus.angle].every(Number.isFinite)||held.elapsed<0||held.elapsed>=2400||
     typeof held.name!=='string'||!held.name||![1,-1].includes(held.d)||
     Math.hypot(bus.x-held.x,bus.y-held.y)>.01||Math.abs(Math.sin(bus.angle))>.002||
     Math.cos(bus.angle)*held.d<.999)return null;
  witness={...bus,stopped:true,atStop:held.name,footX:held.footX,footY:held.footY,
   doorX:held.doorX,doorY:held.doorY};
  alightOnly=true;
 }
 const door=streetBusAccess(witness,busMode(bus));
 const standing=streetBusStandingPoint(witness,door);
 return door&&standing?{door,standing,alightOnly}:null;
}
// Keep the boarding gate anchored to exactly the same aperture/ground
// projection used by drawTraffic. The curb marker alone is not proof that
// the two physical metres from curb to vehicle have remained passable.
export function visibleStreetBusBoarding(bus,rendered,x,y,{walkable,bodies=[]}={}){
 if(!bus?.route||!rendered||![x,y].every(Number.isFinite)||typeof walkable!=='function'||
    rendered.route!==bus.route||rendered.vehicleId!==bus.vehicleId||rendered.cycle!==bus.cycle||
    rendered.atStop!==bus.atStop||rendered.nextStop!==bus.nextStop||
    rendered.groundRevision!==bus.groundRevision||bus.alightOnly||rendered.alightOnly)return false;
 const access=streetBusPassengerDoor(bus),painted=streetBusPassengerDoor(rendered);
 if(!access||!painted||access.alightOnly||painted.alightOnly)return false;
 const mode=busMode(bus),{door}=access,shown=painted.door;
 if(door.side!==shown.side||
    Math.hypot(door.thresholdX-shown.thresholdX,door.thresholdY-shown.thresholdY)>.01||
    Math.hypot(door.curbX-shown.curbX,door.curbY-shown.curbY)>.01||
    Math.hypot(x-bus.doorX,y-bus.doorY)>=44||!walkable(x,y))return false;
 const s=Math.sin(bus.angle),c=Math.cos(bus.angle),halfWidth=transitSize[mode][1]/2;
 if((-(x-bus.x)*s+(y-bus.y)*c)*door.side<halfWidth-.5)return false;
 const clear=(a,b,u,v)=>{
  const steps=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
  for(let i=0;i<=steps;i++)if(!walkable(a+(u-a)*i/steps,b+(v-b)*i/steps))return false;
  return true
 };
 const {thresholdX:u,thresholdY:v}=door;
 const {x:a,y:b}=access.standing;
 const surface=bodies.filter(q=>q&&q.level!=='underpass');
 // Walking may escape an existing overlap. Boarding must start from a
 // clear platform, even if the approach is zero length at the exact curb.
 const standing={x:a,y:b,c:1,s:0,halfLength:footHalf,halfWidth:footHalf};
 if(surface.some(q=>stationaryRoadOverlap(standing,q)||stationaryRoadOverlap({...standing,x,y},q)))return false;
 // On the street side walkers still respect every body. Only the last leg
 // through this bus's own door may approach its target chassis.
 return clear(x,y,a,b)&&clear(a,b,u,v)&&!pedestrianVehicleBlocked(surface,x,y,a,b)&&
   !pedestrianVehicleBlocked(surface.filter(q=>q.kind!=='bus'||q.route!==bus.route||
    Math.hypot(q.x-bus.x,q.y-bus.y)>.01),a,b,u,v)
}
export function streetBusStyle(bus){
 const id=String(bus.vehicleId??bus.route??'');
 let hash=0;
 for(let i=0;i<id.length;i++)hash=(Math.imul(hash,31)+id.charCodeAt(i))>>>0;
 return hash%3;
}
export function drawTraffic(c,vehicles,t,{lowBeam=false}={}){
 for(const a of vehicles.sort((a,b)=>a.y-b.y)){
  if(a.bus){
   const mode=busMode(a),[length,width]=transitSize[mode];
   if(lowBeam)beams(c,a.x,a.y,a.angle,[length/2,width/2],'low');
   c.save();c.translate(a.x,a.y);
   const access=streetBusPassengerDoor(a),door=access?.door,standing=access?.standing;
   if(door){
    // Ground paint uses map coordinates, not the side facing the camera.
    c.strokeStyle='#fbcd76';c.lineWidth=2.6;c.beginPath();
    c.moveTo(door.thresholdX-a.x,door.thresholdY-a.y);c.lineTo(standing.x-a.x,standing.y-a.y);c.stroke();
   }
   transitVehicle(c,0,0,a.angle,mode,a.color,a.stopped?0:t,{fleetStyle:streetBusStyle(a),streetDoor:door,lowBeam,brake:a.brake,spin:a.spin??0,stopped:!!a.stopped});
   if(door){
    c.translate(standing.x-a.x,standing.y-a.y);stand(c);
    c.fillStyle='#fbcd76';c.beginPath();c.arc(0,0,4,0,2*Math.PI);c.fill();
    c.strokeStyle='#254635';c.lineWidth=1.4;c.stroke();
    c.beginPath();c.moveTo(0,-4);c.lineTo(0,-35);c.stroke();
    c.fillStyle='#254635';c.beginPath();c.roundRect(-24,-53,48,18,6);c.fill();
    c.font='bold 11px system-ui';c.textAlign='center';c.fillStyle='#ffeaaf';c.fillText(access.alightOnly?'下车侧':'车门侧',0,-40)
   }
   c.restore()
  }else{
   if(lowBeam)beams(c,a.x,a.y,a.angle,a.shape,'low');
   automobile(c,a.x,a.y,a.angle,a.color,a.brake,a.shape,{spin:a.spin,time:t,livery:a.livery,...(lowBeam?{beam:'low'}:{})})
  }
  if(a.panicCue||a.yieldPrompt){
   const height=a.bus?transitSize[busMode(a)][2]:(models[a.shape??a.style]??models.sedan)[3];
   c.save();c.translate(a.x,a.y);stand(c);
   const y=-Math.max(42,height+12);
   c.fillStyle=a.panicCue?'#fff4c8':'#f9fff5';c.strokeStyle=a.panicCue?'#8a4b12':'#355544';c.lineWidth=1.2;
   c.beginPath();c.roundRect(-34,y-20,68,20,6);c.fill();c.stroke();
   c.fillStyle=a.panicCue?'#7a2f12':'#234d37';c.font='bold 12px system-ui';c.textAlign='center';
   c.fillText(a.panicCue||a.yieldPrompt,0,y-5);
   c.restore();
  }
  if(a.hazard&&Math.floor(t/210)%2===0){
   const body=roadVehicleFootprint(a);
   c.save();c.translate(a.x,a.y);c.rotate(a.angle);
   c.fillStyle='#ffd251';
   for(const side of [-1,1]){
    c.beginPath();c.ellipse(-body.halfLength+4,side*(body.halfWidth-2),4,2,0,0,Math.PI*2);c.fill()
   }
   c.restore()
  }
 }
}

// Compute a reservation around the entire response, including a patrol car
// that is still approaching from ahead and the far lanes of a tram avenue.
// Hold upstream traffic at the edge. Cars already clear continue normally.
// Association closures are ground-level and the old non-route police
// encounter is drawn horizontally on the surface. A routed scene without
// layer evidence keeps its conservative original reservation.
function surfaceClosureBands(areas,v,world){
 if(v.axis!==1||!/^v[0-9]+\/-?[0-9]+\/-?1$/.test(v.route)||Math.abs(v.d)!==1||
    Math.abs(Math.sin(v.angle))<.98||Math.sign(Math.sin(v.angle))!==v.d||
    typeof world?.at!=='function')return areas;
 const tile=world.at(v.x,v.y);
 if(!tile||!throughUnderpass(tile,world)||Math.abs(v.x-tile.x-420)>=2*localLane)return areas;
 const top=tile.y+rail.mid-express.half,bottom=tile.y+rail.mid+express.half;
 const inside=v.y>=top&&v.y<=bottom,clipped=[];
 for(const box of areas){
  if(!box.surface){clipped.push(box);continue}
  // The deck rectangle is on another level for this through-route.
  // Keep any real surface approach/exit closure; a vehicle already
  // underneath may clear a surface closure behind its rear.
  if(box.t<top&&!(inside&&v.d>0))clipped.push({...box,b:Math.min(box.b,top)});
  if(box.b>bottom&&!(inside&&v.d<0))clipped.push({...box,t:Math.max(box.t,bottom)});
 }
 return clipped
}
function responseTrafficAreas(scenes,closures){
 const areas=closures.map(box=>({...box,surface:box.level!=='underpass'}));
 for(const s of scenes){
  if(s.e?.stage==='warning')continue;
  if(s.tram){
   const mid=s.y-s.dir*rail.offset;
   areas.push({l:Math.min(s.x-215,s.policeX-78),r:Math.max(s.x+215,s.policeX+78),
    t:mid-rail.half,b:mid+rail.half,surface:s.level!=='underpass'})
  }else{
   const u=s.policeX??s.x;
   areas.push({l:Math.min(s.x,u)-90,r:Math.max(s.x,u)+90,t:s.y-84,b:s.y+84,
    surface:s.level==='surface'||!s.route&&s.level!=='underpass'})
  }
 }
 return areas
}

// A nominal slot may have passed a closure while its actual local body is
// still waiting outside. Apply the same original closure rectangles and
// grade-separated surface bands to each accepted continuous ordinary pose.
// This is not a permission to move a formal vehicle or change a road event.
export function responseTrafficGuard(scenes,closures=[],world){
 const areas=responseTrafficAreas(scenes,closures);
 if(!areas.length)return ()=>true;
 const fixtures=(actor,body)=>{
  if(!body||!areas.length)return [];
  const pose={...actor,x:body.x,y:body.y,angle:Math.atan2(body.s,body.c)};
  return surfaceClosureBands(areas,pose,world).filter(b=>b.l<b.r&&b.t<b.b).map(b=>({
   x:(b.l+b.r)/2,y:(b.t+b.b)/2,c:1,s:0,halfLength:(b.r-b.l)/2,halfWidth:(b.b-b.t)/2
  }))
 };
 const inside=(actor,body)=>fixtures(actor,body).some(b=>depth(body,b)>eps);
 const pass=(actor,from,to)=>fixtures(actor,from??to).every(b=>{
  // A true existing overlap may leave along its original legal lane.
  // Merely touching the outer boundary does not count as commitment.
  if(from&&depth(from,b)>eps)return true;
  return !stationaryRoadOverlap(to,b)&&!(from&&roadVehicleContact([b],from,to))
 });
 pass.inside=inside;
 // A just-cleared body may need one short downstream continuation until
 // its old clamped sample catches up. Do not extend a closure-specific
 // continuation indefinitely on an unrelated part of its route.
 pass.exitNearby=(actor,body)=>fixtures(actor,body).some(b=>{
  const dx=body.x-b.x,dy=body.y-b.y,c=body.c,s=body.s;
  const along=dx*c+dy*s-(b.halfLength*Math.abs(c)+b.halfWidth*Math.abs(s))-body.halfLength;
  const across=Math.abs(-dx*s+dy*c)-(b.halfLength*Math.abs(s)+b.halfWidth*Math.abs(c))-body.halfWidth;
  return along>=-eps&&along<=Math.max(120,2*body.halfLength)&&across<=0
 });
 return pass
}
export function responseTraffic(vehicles,scenes,closures=[],world){
 if(!scenes.length&&!closures.length)return vehicles;
 const areas=responseTrafficAreas(scenes,closures);
 if(!areas.length)return vehicles;
 const results=[];
 for(const v of vehicles){
  const horizontal=Math.abs(Math.cos(v.angle))>.7;
  const dir=Math.sign(horizontal?Math.cos(v.angle):Math.sin(v.angle));
  const hull=roadVehicleFootprint(v),reach=Math.max(78,hull.halfLength+14);
  const x=horizontal?'x':'y',y=horizontal?'y':'x';
  let held;
  for(const box of surfaceClosureBands(areas,v,world)){
   const [left,right,low,high]=horizontal?[box.l,box.r,box.t,box.b]:[box.t,box.b,box.l,box.r];
   if(v[y]<low-hull.halfWidth||v[y]>high+hull.halfWidth)continue;
   const start=dir===1?left:right,end=dir===1?right:left;
   const gap=(start-v[x])*dir;
   if(gap>=reach||(v[x]-end)*dir>=reach)continue;
   const goal=start-dir*reach;
   if(!held||(held[x]-goal)*dir>0)held={...v,[x]:goal,brake:true,stopped:false}
  }
  const q=held||v;
  if(held){
   const level=p=>typeof world?.at==='function'?replayRoadLevel(world,p):undefined;
   const clearance={...hull,[x]:q[x],halfLength:hull.halfLength+21,level:level(q)};
   if(results.some(p=>stationaryRoadOverlap(clearance,{...roadVehicleFootprint(p),level:level(p)})))continue
  }
  results.push(q)
 }
 return results
}

// Consume the same vertical lane as street paint and nominal traffic at the
// accepted queue distance. Neither a queue nor its release puts the car on a
// straight chord through a bend. Horizontal/ramp/transit paths keep their
// separate surveyed or analytic geometry.
export function curvedQueuePose(world,car,y){
 if(!world?.at)return null;
 if(car.axis===0&&/^a[0-9]/.test(car.route)){
  const t=world.at(y,car.y);
  if(!t?.avenue)return null;
  const height=x=>{
   const {mid,mix}=section(t.avenue,x-t.x);
   return mid+car.d*(36+((car.offset??36)-36)*mix)
  };
  return {x:y,y:t.y+height(y),angle:(car.d>0?0:Math.PI)+Math.atan((height(y+2)-height(y-2))/4),bends:true}
 }
 if(car.axis===0&&car.outer&&/^h[0-9]/.test(car.route)){
  const row=Number(car.route.slice(1).split('/')[0]),mid=streetY(row);
  const t=world.at(y,mid);
  if(!t||t.lake||t.avenue)return null;
  const [mix,slope]=t.fourLane?laneBlend(t,0,y-t.x):[0,0];
  return {x:y,y:mid+car.d*localLane*(.5+mix),
   angle:(car.d>0?0:Math.PI)+Math.atan(car.d*localLane*slope),bends:true}
 }
 if(car.axis!==1||!/^v[0-9]/.test(car.route))return null;
 const col=Number(car.route.slice(1).split('/')[0]),anchor=col*840+420;
 const tile=world.at(anchor,y);
 if(tile?.avenue){
  // The arterial continues at full width across a tram avenue and below
  // an expressway. Never jump one lane sideways at the block boundary.
  const outer=car.outer&&tile.network?.spine&&!(tile.network.spine.kind>=2);
  return {x:anchor-car.d*localLane*(outer?1.5:.5),y,angle:car.d*Math.PI/2,bends:true}
 }
 const usable=t=>t&&!t.lake&&!t.avenue&&(!t.network?.spine||car.outer)&&!t.network?.tunnel&&
  !t.place?.promenade&&!t.network?.closed;
 if(!usable(tile))return null;
 const v=y-tile.y,d=car.d;
 const [mix,slope]=car.outer&&(tile.fourLane||tile.network?.spine)?laneBlend(tile,1,v):[0,0];
 const x=tile.x+roadCenter(tile,v)-d*localLane*(.5+mix);
 const left=world.at(anchor,y-4),right=world.at(anchor,y+4);
 const sample=(at,t)=>usable(t)?t.x+roadCenter(t,at-t.y):tile.x+roadCenter(tile,at-tile.y);
 const rise=sample(y+4,right)-sample(y-4,left);
 return {x,y,angle:Math.atan2(d*8,d*rise)+Math.atan(d*localLane*slope),bends:!!(car.outer||tile.place?.bend||left?.place?.bend||right?.place?.bend)}
}

// When resuming after a blockage, interpolate progress and small real offsets
// along the surveyed lane, not a chord to the now-distant timetable target.
export function verticalLaneInterpolator(world,from,to){
 if(!from||!to||from.route!==to.route||from.d!==to.d||
    (to.axis===0&&!to.outer&&!/^a[0-9]/.test(to.route))||
    !Number.isFinite(from.y)||!Number.isFinite(to.y))return null;
 const along=to.axis===0?'x':'y',side=to.axis===0?'y':'x';
 const a=curvedQueuePose(world,to,from[along]),b=curvedQueuePose(world,to,to[along]);
 if(!a||!b||!a.bends&&!b.bends&&!to.outer||Math.abs(a[side]-from[side])>18||Math.abs(b[side]-to[side])>18)return null;
 const delta=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y));
 const aYaw=delta(from.angle,a.angle),bYaw=delta(to.angle,b.angle);
 return f=>{
  const distance=from[along]+(to[along]-from[along])*f,pose=curvedQueuePose(world,to,distance);
  if(!pose)return null;
  return {[side]:pose[side]+(from[side]-a[side])*(1-f)+(to[side]-b[side])*f,[along]:distance,angle:pose.angle+aYaw*(1-f)+bYaw*f}
 }
}

// Keep the same vehicle when a temporary hold outlasts its normal timetable.
// Positions here are distances along an approach relative to the crossing.
// The projection only materialises lanes within the visible street blocks.
export function junctionTraffic(){
 const queues=new Map(),diverted=new Map(),priorRules=new Map();
 let scope;
 return function apply(cars,rules,time,world,track=()=>false,resolveRule=()=>null){
  if(world!==scope){queues.clear();diverted.clear();priorRules.clear();scope=world}
  for(const [id,until] of diverted)if(time>until)diverted.delete(id);
  const visible=new Map();
  for(const [tile,{node,lights,mode}] of rules){
   if(mode!=='自动'||queues.has(node.key))visible.set(node.key,{tile,node,lights})
  }
  for(const [key,lanes] of queues)if(!visible.has(key)){
   const prior=priorRules.get(key);
   if(prior&&lanes.some(lane=>lane.some(e=>!e.car.bus&&e.pose&&track(e.pose)))){
    // A retained visible body must use the day's actual signal, not
    // a cached red/green from when its junction was last painted.
    const fresh=typeof resolveRule==='function'?resolveRule(prior.node,prior.tile):null;
    const rule=Array.isArray(fresh?.lights)&&fresh.lights.length===2&&fresh.lights.every(v=>[0,1,2].includes(v))?
     fresh:{mode:'等待同步',lights:[0,0]};
    const tile=fresh?.tile??prior.tile;
    visible.set(key,{tile,node:prior.node,lights:rule.lights});
    // The same current bar/lights must reach the original physical
    // entry guard, including a still-visible body near a paint seam.
    if(tile&&!fresh?.invalidGeometry)rules.set(tile,{mode:rule.mode,lights:rule.lights,node:prior.node});
   }else{queues.delete(key);priorRules.delete(key)}
  }
  if(!visible.size&&!diverted.size)return cars;
  const queuedRoutes=new Set();
  for(const lanes of queues.values())for(const lane of lanes)for(const e of lane)queuedRoutes.add(e.car.route);
  const result=[];
  for(const car of cars){
   if(!car.route){result.push(car);continue}
   if(diverted.has(car.route)||queuedRoutes.has(car.route))continue;
   const {axis,d}=car;
   const u=axis?'y':'x',v=axis?'x':'y';
   let queued=false;
   for(const {node,lights} of visible.values()){
    const dist=(car[u]-node[u])*d;
    const bar=node.bars[axis];
    if(dist> -bar||dist< -420||Math.abs(car[v]-node[v])>node.widths[axis]+18)continue;
    const key=axis+(d<0?2:0)+4*(car.lane||0);
    let lanes=queues.get(node.key);
    if(lights[axis]===2&&!lanes?.[key].length)continue;
    if(!lanes){lanes=Array.from({length:12},()=>[]);queues.set(node.key,lanes)}
    const lane=lanes[key],last=lane.at(-1),body=roadVehicleFootprint(car);
    if(!body)continue;
    // A queue's comfort spacing is not the physical front bumper. The old
    // minimum 64 plus a 13-unit margin moved compact cars backwards when
    // emergency all-red took effect while their nose was still outside.
    const front=axis?Math.abs(body.s)*body.halfLength+Math.abs(body.c)*body.halfWidth:
     Math.abs(body.c)*body.halfLength+Math.abs(body.s)*body.halfWidth;
    const radius=Math.max(64,body.halfLength+13);
    // If the nose already crosses the real bar, keep the nominal target:
    // the downstream swept signal guard distinguishes a committed vehicle
    // from an unadmitted sample. Never pull a committed car back through it.
    if(dist+front> -bar+1e-7)continue;
    const ownStop=Math.max(-bar-4-front,dist);
    const queueStop=last?last.pos-last.radius-radius-vehicleFollowingGap:ownStop;
    if(dist<queueStop-32)continue;
    // Do not fabricate a rearward slot for a new sample that is already
    // closer than the retained leader's queue envelope. Its actual swept
    // solver will wait outside the real occupied body until room exists.
    if(last&&dist>queueStop+1e-7)continue;
    lane.push({car,radius,stop:ownStop,pos:dist,at:time,speed:0});
    diverted.set(car.route,time+45000);
    queued=true;
    break
   }
   if(!queued)result.push(car)
  }
  for(const [key,lanes] of queues){
   const {tile,node,lights}=visible.get(key);
   priorRules.set(key,{tile,node,lights});
   for(const lane of lanes){
    let lead;
    for(const entry of lane){
     const {car,radius}=entry,{axis,d}=car;
     const u=axis?'y':'x',v=axis?'x':'y';
     const dt=Math.max(0,Math.min(.25,(time-entry.at)/1000));
     entry.at=time;
     const stop=entry.stop;
     const permitted=entry.pos>stop||lights[axis]===2;
     let limit=permitted?Infinity:stop;
     if(lead)limit=Math.min(limit,lead.pos-lead.radius-radius-vehicleFollowingGap);
     const room=Math.max(0,limit-entry.pos);
     entry.speed=Math.min(505,entry.speed+420*dt,Math.sqrt(720*room));
     const next=entry.pos+Math.min(room,dt*entry.speed);
     const longitudinal=node[u]+d*next;
     const curve=curvedQueuePose(world,car,longitudinal);
     const pose=curve?{x:curve.x,y:curve.y,angle:curve.angle}:{
      [u]:longitudinal,[v]:node[v]+(axis?-1:1)*d*(car.offset??localLane/2)
     };
     // A queued car's old timetable target is suppressed. Do not erase the
     // released body at an arbitrary +450 units while it is still in view.
     // Beyond the old range it may only progress on the physical road.
     const continued=next<=450||car.bus||!entry.pose||!track(entry.pose)||
      (axis===0||curve)&&onRoad(world?.at?.(pose.x,pose.y),pose.x,pose.y);
     if(continued)entry.pos=next;
     else entry.speed=0;
     entry.pose={...car,...(continued?pose:entry.pose),brake:!continued||room<35,
      stopped:!continued||room<1e-3&&entry.speed<1e-3,spin:entry.pos/8};
     result.push(entry.pose);
     lead=entry
    }
    while(lane[0]?.pos>450&&(lane[0].car.bus||!track(lane[0].pose)))lane.shift()
   }
   if(!lanes.some(l=>l.length)){queues.delete(key);priorRules.delete(key)}
  }
  return result
 }
}

// Horizontal ground footprint, not the painted roof, shadow or side-view
// sprite. Share the renderer's dimensions and its exact post-queue pose.
export function roadVehicleFootprint(v){
 const angle=v?.angle??0;
 if(!v||![v.x,v.y,angle].every(Number.isFinite))return null;
 const [length,width]=v.bus?transitSize[busMode(v)]:models[v.shape??v.style]||models.sedan;
 const halfLength=v.bus?length/2:length,halfWidth=v.bus?width/2:width;
 return {x:v.x,y:v.y,c:Math.cos(angle),s:Math.sin(angle),halfLength,halfWidth,...(v.owner?{owner:v.owner}:{})};
}

// Same-lane queues keep a visible bumper gap. Adjacent opposing lanes stay
// independent; only bodies that share a corridor are given this extra room.
export const vehicleFollowingGap=32;
export function rollWheelSpin(prev,from,to){
 if(!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return Number.isFinite(prev)?prev:0;
 const angle=from.angle??Math.atan2(from.s??0,from.c??1);
 const dist=(to.x-from.x)*Math.cos(angle)+(to.y-from.y)*Math.sin(angle);
 if(Math.abs(dist)<1e-6)return Number.isFinite(prev)?prev:0;
 return (Number.isFinite(prev)?prev:0)+dist/8;
}
const vehicleBody=b=>!!b&&b.kind!=='pedestrian'&&(b.halfLength??0)>12;
export function followingVehicleEnvelope(mover,moverBody,other){
 if(!moverBody||!vehicleBody(other))return other;
 if(moverBody.level!==undefined&&other.level!==undefined&&moverBody.level!==other.level)return other;
 const headingDot=moverBody.c*other.c+moverBody.s*other.s;
 const dx=other.x-moverBody.x,dy=other.y-moverBody.y;
 const lng=dx*moverBody.c+dy*moverBody.s,lat=Math.abs(-dx*moverBody.s+dy*moverBody.c);
 if(lat>moverBody.halfWidth+other.halfWidth+8)return other;
 const gap=vehicleFollowingGap;
 if(headingDot>.7&&lng>moverBody.halfLength-2){
  return {...other,x:other.x-other.c*gap/2,y:other.y-other.s*gap/2,halfLength:other.halfLength+gap/2,vehicleHeadway:true};
 }
 if(headingDot<-.7&&Math.abs(lng)<moverBody.halfLength+other.halfLength+gap+10){
  return {...other,halfLength:other.halfLength+gap/2,vehicleHeadway:true};
 }
 return other;
}

// Paint and pedestrian reveal must use the same bus body as ground collision,
// including long coaches and a turning bus facing along a vertical lane.
export function busOcclusionBounds(vehicle){
 if(!vehicle?.bus)return null;
 const box=roadVehicleFootprint(vehicle);
 if(!box)return null;
 return {long:true,rx:Math.abs(box.c)*box.halfLength+Math.abs(box.s)*box.halfWidth,
  ry:Math.abs(box.s)*box.halfLength+Math.abs(box.c)*box.halfWidth,
  occlusionHeight:transitSize[busMode(vehicle)][2]+3};
}

// The controlled pedestrian also presents this axis-aligned square to
// approaching traffic. Project all four axes on a bend, including corners.
const footHalf=8.25;
// A zero-length movement check allows standing still to escape overlaps.
// Spawning or stepping off a bus instead needs an unoccupied footprint.
export function occupiedLanding(bodies,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return true;
 const feet={x,y,c:1,s:0,halfLength:footHalf,halfWidth:footHalf};
 return bodies.some(body=>body&&body.level!=='underpass'&&stationaryRoadOverlap(feet,body))
}
export function pedestrianVehicleBlocked(bodies,x,y,u,v){
 if(x===u&&y===v)return false;
 let from,to;
 for(const body of bodies){
  if(!body||body.level==='underpass')continue;
  const radius=body.halfLength+body.halfWidth+2*footHalf;
  if(Math.min(x,u)>body.x+radius||Math.max(x,u)<body.x-radius||
     Math.min(y,v)>body.y+radius||Math.max(y,v)<body.y-radius)continue;
  from??={x,y,c:1,s:0,halfLength:footHalf,halfWidth:footHalf};
  to??={...from,x:u,y:v};
  const overlap=depth(from,body);
  if(overlap>=-eps){
   // A refresh may leave feet inside a vehicle. Permit a step out
   // across a nearest face, never a shortcut through the opposite side.
   const escaping=contactAxes(from,body).some(([a,b])=>{
    const prior=(x-body.x)*a+(y-body.y)*b,delta=(u-x)*a+(v-y)*b;
    const penetration=projectedHalf(from,a,b)+projectedHalf(body,a,b)-Math.abs(prior);
    return penetration<=overlap+eps&&Math.abs(prior+delta)>Math.abs(prior)+eps&&
     (Math.abs(prior)<eps||prior*delta>=0)
   });
   if(escaping)continue;
   return true
  }
  if(sweep(from,to,body))return true
 }
 return false
}

// The same ground rectangles used by the sprites: four separating axes and
// a swept translation, rather than screen distance, sprite bounds or a shove.
const eps=1e-7;
function contactAxes(a,b){return [[a.c,a.s],[-a.s,a.c],[b.c,b.s],[-b.s,b.c]]}
function projectedHalf(a,u,v){
 return a.halfLength*Math.abs(a.c*u+a.s*v)+a.halfWidth*Math.abs(a.c*v-a.s*u)
}
function depth(a,b){
 let d=Infinity;
 for(const [u,v] of contactAxes(a,b)){
  d=Math.min(d,projectedHalf(a,u,v)+projectedHalf(b,u,v)-Math.abs((a.x-b.x)*u+(a.y-b.y)*v));
 }
 return d
}
function sweep(from,to,other,axes=to,padding=0){
 let enter=0,exit=1;
 const dx=to.x-from.x,dy=to.y-from.y;
 for(const [u,v] of contactAxes(axes,other)){
  const limit=projectedHalf(axes,u,v)+projectedHalf(other,u,v)+padding;
  const start=(from.x-other.x)*u+(from.y-other.y)*v,delta=dx*u+dy*v;
  if(Math.abs(delta)<eps){if(Math.abs(start)>limit+eps)return false;continue}
  const a=(-limit-start)/delta,b=(limit-start)/delta;
  enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
  if(enter>exit+eps)return false
 }
 return enter<=exit+eps
}
function rotatingPose(from,to,f,rotation){
 const angle=Math.atan2(from.s,from.c)+rotation*f;
 return {...to,x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f,c:Math.cos(angle),s:Math.sin(angle)}
}
// Across one interval every corner stays within radius * halfAngle of
// its midpoint heading translated along the same centre path. A separating
// axis for that enlarged sweep rules out the whole interval. Only refine
// uncertain intervals, including a pure pivot with no centre movement.
function turningContact(from,to,other,rotation,radius,remaining=18){
 const mid=rotatingPose(from,to,.5,rotation);
 const pad=radius*Math.abs(rotation)*.5;
 if(!sweep(from,to,other,mid,pad))return false;
 if(depth(mid,other)>=-eps||pad<.001||!remaining)return true;
 return turningContact(from,mid,other,rotation*.5,radius,remaining-1)||
  turningContact(mid,to,other,rotation*.5,radius,remaining-1)
}
export const stationaryRoadOverlap=(a,b)=>!!a&&!!b&&
 (a.level===undefined||b.level===undefined||a.level===b.level)&&depth(a,b)>=-eps;
export function roadVehicleContact(bodies,from,to,{ignoreSelfParked=false,allowSeparatingTurn=false}={}){
 if(!from||!to)return null;
 if(from.x===to.x&&from.y===to.y&&from.c===to.c&&from.s===to.s)return null;
 const rotation=Math.atan2(from.c*to.s-from.s*to.c,from.c*to.c+from.s*to.s);
 for(const other of bodies){
  if(!other||(ignoreSelfParked&&other.selfParked)||other.level!==undefined&&to.level!==undefined&&other.level!==to.level)continue;
  const reach=from.halfLength+from.halfWidth+other.halfLength+other.halfWidth;
  if(Math.min(from.x,to.x)>other.x+reach||Math.max(from.x,to.x)<other.x-reach||
     Math.min(from.y,to.y)>other.y+reach||Math.max(from.y,to.y)<other.y-reach)continue;
  const oldDepth=depth(from,other);
  if(oldDepth>=-eps){
   // If a scene update already overlapped two bodies, the player may make a
   // strictly separating move. This never permits crossing through a body.
   const newDepth=depth(to,other);
   if(allowSeparatingTurn&&from.x===to.x&&from.y===to.y&&newDepth<oldDepth-eps)continue;
   // Moving away from the centre of a long coach can still cut all the
   // way through its side. Escape via an initially shallow contact face;
   // its projected gap must open monotonically even during a steering step.
   if(newDepth<oldDepth-eps){
    const dx=to.x-from.x,dy=to.y-from.y;
    const swing=Math.abs(rotation)*Math.hypot(from.halfLength,from.halfWidth);
    if(contactAxes(from,other).some(([u,v])=>{
     const a=(from.x-other.x)*u+(from.y-other.y)*v,move=dx*u+dy*v;
     const overlap=projectedHalf(from,u,v)+projectedHalf(other,u,v)-Math.abs(a);
     return overlap<=oldDepth+eps&&(Math.abs(a)<=eps||a*move>0)&&Math.abs(move)>swing+eps;
    }))continue;
   }
   if(Math.abs(rotation)<eps){
    // A narrow other body can keep the shortest overlap unchanged for
    // several backing frames. Permit monotone separation on all axes,
    // but still forbid crossing the centre or pushing further in.
    let outward=false,nonClosing=true;
    for(const [u,v] of contactAxes(from,other)){
     const a=(from.x-other.x)*u+(from.y-other.y)*v,b=(to.x-other.x)*u+(to.y-other.y)*v;
     if(Math.abs(b)<Math.abs(a)-eps||Math.abs(a)>eps&&a*b<0){nonClosing=false;break}
     if(Math.abs(b)>Math.abs(a)+eps)outward=true;
    }
    if(nonClosing&&outward)continue;
   }
   return other
  }
  if(Math.abs(rotation)<eps){if(sweep(from,to,other))return other;continue}
  if(turningContact(from,to,other,rotation,Math.hypot(to.halfLength,to.halfWidth)))return other
 }
 return null
}

// Only the longitudinal approach of a genuine same-level ordinary street
// vehicle gets a comfort gap. Never inflate sidewalk/adjacent-lane bodies
// or replace the true hull used to render a car and block other movement.
export const footFollowingGap=30;
function followingFootEnvelope(car,body,foot){
 if(!body||body.level!=='surface'||foot?.level!=='surface'||foot.kind!=='pedestrian'||
    !['road','zebra'].includes(foot.roadPlace)||car.bus)return foot;
 const straight=car.axis===0&&/^h[0-9]/.test(car.route)&&Math.abs(body.c)>=.95||
  car.axis===1&&/^v[0-9]/.test(car.route)&&Math.abs(body.s)>=.95;
 if(!straight)return foot;
 const dx=foot.x-body.x,dy=foot.y-body.y;
 const lng=dx*body.c+dy*body.s,lat=dy*body.c-dx*body.s;
 if(lng<body.halfLength-2||
    Math.abs(lat)>body.halfWidth+projectedHalf(foot,-body.s,body.c))return foot;
 return {...foot,x:foot.x-body.c*footFollowingGap/2,y:foot.y-body.s*footFollowingGap/2,
  c:body.c,s:body.s,halfLength:projectedHalf(foot,body.c,body.s)+footFollowingGap/2,
  halfWidth:projectedHalf(foot,-body.s,body.c),footHeadway:true}
}

// A genuine separation, not a UI timer or one missing sample, re-arms the
// same local contact cue. Anonymous bodies retain the old bounded UI notice.
export function createRoadContactEpisodes(){
 const touching=new Map();
 const key=b=>b?.route?JSON.stringify([b.kind,b.route]):b?.id!=null?JSON.stringify([b.kind,b.id]):null;
 const pose=b=>b&&[b.x,b.y,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>=0&&b.halfWidth>=0?
  {x:b.x,y:b.y,radius:Math.hypot(b.halfLength,b.halfWidth)}:null;
 return {
  reset:()=>touching.clear(),
  observe(mover,bodies){
   if(!touching.size||!mover)return;
   const separated={...mover,halfLength:mover.halfLength+6,halfWidth:mover.halfWidth+6},seen=new Set();
   for(const body of bodies){
    const k=key(body);
    if(!touching.has(k))continue;
    seen.add(k);
    if(!stationaryRoadOverlap(separated,body))touching.delete(k);
    else if(pose(body))touching.set(k,pose(body));
   }
   // A missing render sample alone never re-arms a cue. If the driver
   // has actually travelled well beyond that last observed local body,
   // however, it no longer belongs to this local contact episode.
   const here=pose(mover);
   if(here)for(const [k,last] of touching){
    if(!seen.has(k)&&last&&Math.hypot(here.x-last.x,here.y-last.y)>here.radius+last.radius+600)touching.delete(k);
   }
  },
  enter(body){
   const k=key(body);
   if(!k)return null;
   if(touching.has(k)||touching.size>=64)return false;
   touching.set(k,pose(body));return true
  }
 }
}

// Nearby traffic keeps its lane and identity. When its next continuous
// movement would overlap the player, hold brake lights at the last safe
// position; ease forward along the same motion after clearance.
// The road phase is seconds-scaled milliseconds; a paused phase never advances
// a queue, even if the player walks around a frozen street.
// Stable temperament of an anonymous traffic actor, not an NPC identity.
// Most drivers stay quiet; the rest do not all react on the same frame.
function passageDelay(route){
 let seed=2166136261;
 for(const c of String(route))seed=Math.imul(seed^c.charCodeAt(0),16777619);
 const value=seed>>>0;
 return value%5>=2?null:4200+Math.floor(value/5)%3*900;
}
// Real seconds, 24 street units per metre. Keep the low recovery
// speed for delayed queues and routes without a known street axis.
export function civilPace(v,world){
 if(!world||!/^([ahv])\d+\//.test(v.route))return TRAFFIC_CRUISE;
 // Ordinary westbound street buses follow the same 2.5x motion clock as
 // cars. Match the downstream ambient solver's existing surface speed cap;
 // the 92u/s recovery pace permanently lagged their nominal street path.
 // Published scheduled services have their own clocks, not this route id.
 if(v.bus)return /^h\d+\//.test(v.route)?245:TRAFFIC_CRUISE;
 if(v.route[0]==='a'&&world.at(v.x,v.y)?.network?.tunnel)return 504;
 return v.axis===1?180:210
}
export function createRoadClearance(){
 const tracked=new Map();
 let last=null;
 return (traffic,obstacle,time,footprint=roadVehicleFootprint,forcedStop=null,world,berths=[],projectSolid=null)=>{
  if(!Number.isFinite(time)){tracked.clear();last=null;return traffic}
  const elapsed=last==null?0:Math.max(0,Math.min(.20,(time-last)/1000));
  if(last!=null&&time<last-1){tracked.clear()}
  last=time;
  const blockers=Array.isArray(obstacle)?obstacle.filter(Boolean):obstacle?[obstacle]:[];
  const projected=(actor,pose,list)=>projectSolid&&pose?list.map(b=>projectSolid(actor,pose,b)??b):list;
  const protectedSweep=(actor,from,to,list)=>projected(actor,to,list).flatMap(foot=>{
   const safe=followingFootEnvelope(actor,from,foot);
   const gap=followingVehicleEnvelope(actor,from,safe);
   return [...new Set([foot,safe,gap].filter(Boolean))]
  });

  const output=[],visited=new Set();
  function hold(car,blocker,entry,nominal){
   const place=blocker?.kind==='pedestrian'?blocker.roadPlace:null;
   const eligible=!nominal?.brake&&!nominal?.stopped;
   const yielding=place==='zebra'&&eligible;
   const delay=place==='road'&&eligible?passageDelay(car.route):null,asking=delay!==null;
   const episode=yielding?'zebra':asking?'road':null;
   const start=episode?(entry?.episode===episode?entry.yieldSince:time):null;
   const dt=start===null?0:time-start,pose={...car,brake:true,spin:entry?.car?.spin??car.spin};
   delete pose.yieldPrompt;
   if(yielding&&dt<2200)pose.yieldPrompt='您先过';
   // A single short request per continuous blockage, never at a crossing.
   let askedAt=entry?.askedAt??null;
   if(asking&&dt>=delay&&askedAt===null)askedAt=time;
   if(asking&&askedAt!==null&&time-askedAt<2000)pose.yieldPrompt='请让一下';
   tracked.set(car.route,{car:pose,held:true,yieldSince:start,episode,askedAt,heldSince:entry?.heldSince??time,speed:0});
   output.push(pose);
  }
  for(const v of traffic){
   if(!v.route){output.push(v);continue}
   if(visited.has(v.route))continue;visited.add(v.route);
   const entry=tracked.get(v.route);
   if(forcedStop===v.route){
    const held={...(entry?.car??v),brake:true,hazard:true,yieldPrompt:false};
    tracked.set(v.route,{car:held,held:true,forced:true,priorBrake:entry?.forced?entry.priorBrake:(entry?.car??v).brake});output.push(held);continue
   }
   if(!entry){
    // On scene entry or resync, the nominal vehicle can first be sampled
    // inside the standing player's feet. Start at BUMPER clearance on the
    // incoming side, never on top of the player, and keep its identity.
    const pose=footprint(v);
    const overlaps=projected(v,pose,blockers).filter(b=>stationaryRoadOverlap(pose,b));
    if(overlaps.length&&pose){
     const {c,s}=pose;
     let back=0;
     // Only move the provisional render pose, on its own lane. Other
     // obstacles may be behind the first one (e.g. a parked vehicle).
     for(let n=0;n<=blockers.length;n++){
      const check={...pose,x:v.x-c*back,y:v.y-s*back};
      const hit=projected(v,check,blockers).filter(b=>stationaryRoadOverlap(check,b));
      if(!hit.length)break;
      // The same physically projected player bumper also has the original
      // downstream headway envelope. Leave the existing quarter-unit
      // contact margin beyond that envelope, not an exactly touching spawn.
      for(const b of hit)back=Math.max(back,(v.x-b.x)*c+(v.y-b.y)*s+
       pose.halfLength+projectedHalf(b,c,s)+(vehicleBody(b)?vehicleFollowingGap+(projectSolid&&!blockers.includes(b) ? .25 : 0):.25));
     }
     const held={...v,x:v.x-c*back,y:v.y-s*back,brake:true};
     hold(held,overlaps.some(b=>b.kind!=='pedestrian')?null:overlaps[0],entry,v);continue
    }
    tracked.set(v.route,{car:v,held:false,heldSince:null,speed:civilPace(v,world)});output.push(v);continue
   }
   const prior=entry.forced?{...entry.car,brake:entry.priorBrake,hazard:false}:entry.car,dx=v.x-prior.x,dy=v.y-prior.y,d=Math.hypot(dx,dy);
   // A queue crossing/temporary closure may project its newly stopped
   // nominal sample behind a car already seen in the same lane. Keep its
   // last actual pose and brake. It may only rejoin at a forward sample.
   const sameHeading=Math.cos(v.angle-prior.angle)>.995;
   if((v.brake||entry.queueClamp)&&sameHeading&&dx*Math.cos(prior.angle)+dy*Math.sin(prior.angle)<-.01){
    const held={...prior,brake:true};
    // Retain an existing still-live courtesy only while the corresponding
    // same-level pedestrian actually blocks a forward contact probe.
    // This is the original collision predicate; it never moves the body.
    const episode=entry.episode,active=prior.yieldPrompt&&(episode==='zebra'&&Number.isFinite(entry.yieldSince)&&time-entry.yieldSince<2200||
     episode==='road'&&Number.isFinite(entry.askedAt)&&time-entry.askedAt<2000);
    let genuine=false;
    if(active){
     const before=footprint(prior);
     const feet=before&&blockers.filter(b=>b.kind==='pedestrian'&&b.roadPlace===episode&&
      (before.level===undefined||b.level===before.level));
     if(feet?.length){
      const probe=footprint({...prior,x:prior.x+.25*before.c,y:prior.y+.25*before.s});
      const guard=protectedSweep(prior,before,probe,feet);
      genuine=!!probe&&!!roadVehicleContact(guard,before,probe);
     }
    }
    if(!genuine)delete held.yieldPrompt;
    tracked.set(v.route,{car:held,held:true,queueClamp:true,heldSince:entry.heldSince??time,
     ...(genuine?{episode,yieldSince:entry.yieldSince,askedAt:entry.askedAt,speed:0}:{})});output.push(held);continue
   }
   // Ignore discontinuities only when not crossing a same-level foot/vehicle.
   // A delayed frame must not tunnel through a player between two clear poses.
   if(entry.held&&elapsed===0){output.push(prior);continue}
   const cruise=civilPace(v,world);
   // A capped step can lag its nominal pose without stopping. Only a
   // physical hold stores zero speed. Keep partial acceleration across frames.
   const priorSpeed=entry.speed??(entry.held?0:cruise);
   const resume=priorSpeed<cruise;
   const speed=resume?rampSpeed(priorSpeed,cruise,elapsed,TRAFFIC_ACCEL):cruise;
   const step=speed*elapsed;
   const ratio=Math.min(1,Math.max(0,step)/Math.max(eps,d));
   const lane=verticalLaneInterpolator(world,prior,v);
   const at=f=>({...prior,...(lane?.(f)??{x:prior.x+dx*f,y:prior.y+dy*f})});
   const point=ratio===1?v:at(ratio);
   const next=ratio===1?v:{...v,x:point.x,y:point.y,angle:point.angle,spin:prior.spin};
   // A delayed ambient bus can still have the yaw of a different
   // block's curb. Ease back into the actual straight through lane.
   if(prior.bus&&prior.axis===0&&prior.d===-1&&/^h[0-9]/.test(v.route)&&ratio<1&&
      Math.abs(prior.angle-Math.PI)<.1&&prior.x>next.x){
    const bay=berths.find(b=>(b.campusEast||b.campusNorthwest)&&Math.abs(prior.x-b.x)<520&&Math.abs(prior.y-b.y-40)<=10);
    if(bay){
     const shift=(prior.x-next.x)*.04;
     next.angle=prior.angle+Math.max(-shift/10,Math.min(shift/10,Math.PI-prior.angle));
     next.y=prior.y+Math.max(-shift,Math.min(shift,bay.y+40-prior.y));
    }
   }
   const nearSweep=blockers.filter(b=>Math.max(prior.x,next.x)>b.x-530&&Math.min(prior.x,next.x)<b.x+530&&
    Math.max(prior.y,next.y)>b.y-530&&Math.min(prior.y,next.y)<b.y+530);
   const before=nearSweep.length?footprint(prior):null;
   // Keep the exact pedestrian as a separate hard body. The preventive
   // upstream extension affects this car's approach only, never foot/route
   // collision shapes or paths. Existing overlap still permits separation.
   const nextBody=nearSweep.length?footprint(next):null,guarded=protectedSweep(prior,before,nextBody,nearSweep);
   const contact=guarded.length?roadVehicleContact(guarded,before,nextBody):null;
   // A previous physical stop leaves a sub-step safety gap after bisection.
   // Extremely short render frames can be shorter than that gap. Keep the
   // same waiting episode if the intended forward motion is still blocked;
   // this probe never advances the vehicle or enlarges anyone's footprint.
   if(!contact&&entry.held&&entry.speed===0&&guarded.length&&step<.125&&d>step){
    const f=Math.min(1,.125/d),probeBody=f>ratio?footprint(at(f)):null,probe=f>ratio?roadVehicleContact(projectSolid?protectedSweep(prior,before,probeBody,nearSweep):guarded,before,probeBody):null;
    if(probe){hold(prior,probe,entry,v);continue}
   }
   if(contact){
    // Elapsed queue time never authorizes a step through a parked
    // vehicle. Recheck the full swept lane each frame, including release.
    let lo=0,hi=ratio,first=contact;
    // Fixed-count bisection holds just outside the first contact, not a
    // magic shift sideways. Restrict the angular basis to the same lane.
    for(let n=0;n<9;n++){
     const f=(lo+hi)/2;
     const point=at(f);
     const check=footprint(point),candidate=roadVehicleContact(projectSolid?protectedSweep(prior,before,check,nearSweep):guarded,before,check);
     if(candidate){hi=f;first=candidate}else lo=f
    }
    const held={...at(lo),brake:true,hazard:false,spin:rollWheelSpin(prior.spin,prior,at(lo))};
    hold(held,first,entry,v);continue
   }
   const held=ratio<1;
   // Retain the last in-view pose even when the nearest blocker is still
   // outside braking range; the first overlap isn't a new actor.
   const following=entry.held&&guarded.some(b=>b.footHeadway&&
    stationaryRoadOverlap({...b,halfLength:b.halfLength+12},footprint(next)));
   const rolled={...next,spin:rollWheelSpin(prior.spin,prior,next)};
   tracked.set(v.route,{car:rolled,held:held||following,speed,heldSince:(held||following)?(entry.heldSince??time):null,...(following?{
    yieldSince:entry.yieldSince,episode:entry.episode,askedAt:entry.askedAt
   }:{})});
   output.push(rolled)
  }
  for(const [route,entry] of tracked){
   if(visited.has(route))continue;
   const before=entry.forced&&forcedStop!==route?{...entry.car,brake:entry.priorBrake,hazard:false}:entry.car;
   // A stopped car's analytic timetable may leave the camera while its
   // actual occupied lane position is still visible.
   if(entry.held&&blockers.some(b=>Math.abs(before.x-b.x)<550&&Math.abs(before.y-b.y)<550)){
    const speed=rampSpeed(entry.speed??0,TRAFFIC_CRUISE,elapsed,TRAFFIC_ACCEL);
    const step=speed*elapsed,next={...before,x:before.x+Math.cos(before.angle)*step,y:before.y+Math.sin(before.angle)*step};
    if(forcedStop===route){output.push(before);continue}
    // This is a fallback after the route's timetable sample ended.
    // A downstream solver with a visible pose can continue on the
    // actual lane instead of following this extrapolated tangent.
    if(!step){output.push({...before,unscheduled:true});continue}
    const prior=footprint(before),after=footprint(next),guarded=protectedSweep(before,prior,after,blockers);
    const contact=roadVehicleContact(guarded,prior,after);
    if(contact)hold(before,contact,entry,entry.episode?{brake:false}:before);
    else{
     const resumed={...next,brake:false,yieldPrompt:false,spin:rollWheelSpin(before.spin,before,next)};
     tracked.set(route,{car:resumed,held:true,speed});output.push(resumed);
    }
    output[output.length-1]={...output.at(-1),unscheduled:true};
   }else tracked.delete(route)
  }
  return output
 }
}

// Query only ambient actors actually drawn on this frame. The reachable point
// is on the oriented body edge, not the projected roof or sprite centre.
export function inspectableRoadVehicle(list,x,y,clear=()=>true,reach=72){
 if(![x,y,reach].every(Number.isFinite)||reach<0)return null;
 let best=null;
 for(const v of list){
  if(v.level!=='surface')continue;
  const px=x-v.x,py=y-v.y;
  const u=px*v.c+py*v.s,w=py*v.c-px*v.s;
  const a=Math.max(-v.halfLength,Math.min(v.halfLength,u));
  const b=Math.max(-v.halfWidth,Math.min(v.halfWidth,w));
  const d=Math.hypot(u-a,w-b);
  if(d>reach||best&&d>=best.distance)continue;
  const edgeX=v.x+a*v.c-b*v.s,edgeY=v.y+a*v.s+b*v.c;
  if(!clear(edgeX,edgeY,v))continue;
  best={vehicle:v,distance:d};
 }
 return best
}

// Match the playable map's vertical underpass envelope in the street replay.
export function replayRoadLevel(world,v){
 const t=world.at(v.x,v.y);
 return t?.network?.tunnel&&Math.abs(v.x-t.x-420)<2*localLane&&
  Math.abs(v.y-t.y-rail.mid)<express.half&&Math.abs(Math.sin(v.angle??0))>.7?'underpass':'surface'
}
