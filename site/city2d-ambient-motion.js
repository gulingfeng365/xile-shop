import {ordinaryApproachGuard,curvedQueuePose,roadVehicleContact,stationaryRoadOverlap,verticalLaneInterpolator,followingVehicleEnvelope,vehicleFollowingGap,rollWheelSpin} from './city2d-traffic.js';
import {sweptDriveGround,clearDriveHull,waterSweepClear,driveWater,waterHullClear} from './city2d-drive-ground.js';
import {rampSpeed,TRAFFIC_ACCEL,TRAFFIC_CRUISE} from './city2d-traffic-panic.js';

import {express,rail,section} from './city2d-corridors.js';
import {localLane,coreX,coreY} from './city2d-grid.js';
import {layout,roadSignalGround,roadCenter,throughLane,onRoad} from './city2d-streets.js';
import {coastFerryStops} from './city2d-coast-port-access.js';

// A stalled queue may use spare lane width, never the platform. Compare
// with the surveyed centre, not the previous pose (already displaced).
function creepInLane(world,car,b){
 const tile=world?.at?.(b.x,b.y);
 if(!tile||car.bus||Math.abs(car.d)!==1)return false;
 const horizontal=car.axis===0&&/^h\d/.test(car.route);
 const vertical=car.axis===1&&/^v\d/.test(car.route);
 if(!horizontal&&!vertical)return false;
 const projected=horizontal?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:
  Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
 const offset=horizontal?b.y-tile.y-throughLane(tile,b.x-tile.x,car.d):
  b.x-tile.x-roadCenter(tile,b.y-tile.y)+car.d*localLane/2;
 return Math.abs(offset)+projected<=localLane/2;
}

const angleBetween=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const radius=b=>b.halfLength+b.halfWidth;
const near=(a,b,pad=0)=>Math.abs(a.x-b.x)<radius(a)+radius(b)+pad&&Math.abs(a.y-b.y)<radius(a)+radius(b)+pad;
const overlap=(a,b)=>near(a,b)&&stationaryRoadOverlap(a,b);
const padded=(mover,moverBody,other)=>followingVehicleEnvelope(mover,moverBody,other)??other;
// The existing contact solver rejects bodies outside its conservative
// radius envelope. A following envelope can shift its centre by at most
// gap/2 and extend its half-length by gap/2, so a farther original body
// cannot affect the same contact result. Keep order and all route/exit
// guards; avoid allocating that provably irrelevant padded body.
function mayContactSweep(from,to,other){
 if(!other)return false;
 if(!(Math.abs(other.c)<=1&&Math.abs(other.s)<=1&&from.halfLength>=0&&from.halfWidth>=0&&other.halfLength>=0&&other.halfWidth>=0))return true;
 const reach=radius(from)+radius(other)+vehicleFollowingGap;
 return !(Math.min(from.x,to.x)>other.x+reach||Math.max(from.x,to.x)<other.x-reach||
  Math.min(from.y,to.y)>other.y+reach||Math.max(from.y,to.y)<other.y-reach)
}
function mayRelativePass(from,to,{from:a,to:b}){
 if(!a||!b)return false;
 if(!(Math.abs(b.c)<=1&&Math.abs(b.s)<=1&&from.halfLength>=0&&from.halfWidth>=0&&a.halfLength>=0&&a.halfWidth>=0))return true;
 // passing() uses otherFrom's unchanged radius and the otherTo centre;
 // the following envelope can move only the latter by gap/2.
 const reach=radius(from)+radius(a)+vehicleFollowingGap/2;
 return !(Math.max(from.x,to.x)<Math.min(a.x,b.x)-reach||Math.min(from.x,to.x)>Math.max(a.x,b.x)+reach||
  Math.max(from.y,to.y)<Math.min(a.y,b.y)-reach||Math.min(from.y,to.y)>Math.max(a.y,b.y)+reach)
}
// Along a taper, two headings differ until the rear axle has cleared
// the split. Measure headway along the road rather than the yaw of a
// long bus or the front car. Keep fully parallel lanes independent.
export function taperConflict(b,q){
 if(!b?.route||!q?.route||b.level!==q.level||b.c*q.c+b.s*q.s<.72)return false;
 // Test the identical physical lane envelope before classifying route
 // strings. Most distant pairs cannot reach this predicate at all.
 // A turning vehicle keeps its original route ID. Once it aligns
 // with the receiving street, measure the taper on that street.
 const h=Math.abs(b.c)>Math.abs(b.s);
 if(h!==(Math.abs(q.c)>Math.abs(q.s)))return false;
 const side=h?'y':'x',u=h?'x':'y',dir=h?'c':'s',yaw=h?'s':'c';
 if(Math.abs(b[side]-q[side])>=localLane||
    Math.max(Math.abs(b[yaw]),Math.abs(q[yaw]))<.045)return false;
 const along=(q[u]-b[u])*Math.sign(b[dir]);
 if(along<=0||along>b.halfLength+q.halfLength+65)return false;
 const a=b.route[0],z=q.route[0];
 const civil=(prefix,route)=>prefix==='h'||prefix==='v'||/^a[0-9]+\/-?[0-9]+\/[0-9]+\/-?1$/.test(route);
 if(!civil(a,b.route)||!civil(z,q.route))return false;
 const extent=v=>Math.abs(v[dir])*v.halfLength+Math.abs(v[yaw])*v.halfWidth;
 return along<extent(q)+extent(b)+24
}
const crossing=(a,b)=>Math.abs(a.c*b.c+a.s*b.s)<.59;

// Read the *published* moving bus poses, never amend their clock or dwell.
// Cache coarse future samples across render frames, retaining an exact current body.
export function createTransitPriority(horizon=3600,stepMs=180){
 if(!Number.isFinite(stepMs)||stepMs<=0||!Number.isFinite(horizon)||horizon<0)
  throw RangeError('Invalid transit priority interval');
 let scope=null,memo=new Map(),lastPhase=null;
 return (buses,phase,{world,sample,footprint,view}={})=>{
  if(world!==scope||!Number.isFinite(phase)||lastPhase!==null&&phase<lastPhase){
   scope=world;memo.clear()
  }
  lastPhase=phase;
  if(!Number.isFinite(phase)||typeof sample!=='function'||typeof footprint!=='function')return [];
  const groups=[],live=new Set();
  for(const bus of buses){
   if(!bus?.bus||!bus.route||live.has(bus.route)||view&&!view(bus))continue;
   live.add(bus.route);
   const first=footprint(bus);
   if(!first)continue;
   // The loop advances once before sampling. Anchor to the previous grid
   // boundary so a render just after a tick cannot skip the next bus pose.
   const key=Math.floor(phase/stepMs)*stepMs,revision=bus.groundRevision??world?.busGroundRevision?.()??0;
   const prior=memo.get(bus.route),prev=prior?.revision===revision&&prior.vehicleId===bus.vehicleId?prior:null,samples=[];
   let last=first,lastTime=phase;
   // Allow for a 9s dwell. At the campus crossing a 240-unit bus at
   // 70 units/s needs another 1.5s to clear its rear. Extra samples
   // apply only to long crossing vehicles, never to parallel spawns.
   const end=phase+horizon;
   const dwell=bus.atStop&&bus.stopped;
   const extra=bus.route==='campus-federal:02'?1500:0;
   let until=end+(dwell?9000:extra),departed=false;
   for(let t=key+stepMs;t<=until;t+=stepMs){
    let b=prev?.samples.get(t);
    if(!b){
     const q=sample(bus.route,t);
     if(!q?.bus||q.route!==bus.route||q.vehicleId!==bus.vehicleId||
        (q.groundRevision!=null&&q.groundRevision!==revision))break;
     b=footprint(q)
    }
    if(!b||b.level!==first.level||Math.hypot(b.x-last.x,b.y-last.y)>(t-lastTime)*.64+2||
       Math.abs(Math.atan2(last.c*b.s-last.s*b.c,last.c*b.c+last.s*b.s))>.55)break;
    if(!departed&&Math.hypot(b.x-first.x,b.y-first.y)>1){
     departed=true;until=Math.min(until,t+horizon+extra);
    }
    samples.push([t,b]);last=b;lastTime=t;
   }
   memo.set(bus.route,{vehicleId:bus.vehicleId,revision,samples:new Map(samples)});
   if(!departed)continue;
   if(bus.stopped&&bus.atStop){
    const moving=samples.findIndex(([,b])=>b.x!==first.x||b.y!==first.y||b.c!==first.c||b.s!==first.s);
    if(moving>0)samples.splice(0,moving);
   }
   const spawnEnd=dwell?samples[0][0]+horizon:end;
   const bodies=samples.map(([t,b],i)=>{
    const prev=i?samples[i-1][1]:first;
    const dx=b.x-prev.x,dy=b.y-prev.y,dyaw=Math.abs(Math.atan2(prev.c*b.s-prev.s*b.c,prev.c*b.c+prev.s*b.s));
    // A padded envelope bridges each sampled interval without just testing pixel
    // endpoints or trusting a straight guessed route down another road.
    const along=Math.abs(dx*b.c+dy*b.s),across=Math.abs(dy*b.c-dx*b.s),turn=radius(b)*dyaw+2;
    return {...b,departureOnly:t>end,longCrossing:t<=end+extra,extended:extra>0&&t>spawnEnd,
     x:(b.x+prev.x)/2,y:(b.y+prev.y)/2,
     halfLength:b.halfLength+along/2+turn,halfWidth:b.halfWidth+across/2+turn}
   });
   if(bodies.length)groups.push(bodies);
  }
  for(const key of memo.keys())if(!live.has(key))memo.delete(key);
  return groups;
 };
}

function passing(moverFrom,moverTo,otherFrom,otherTo){
 if(!moverFrom||!moverTo||!otherFrom||!otherTo||
    (moverTo.level!==undefined&&otherTo.level!==undefined&&moverTo.level!==otherTo.level))return false;
 const span=radius(moverFrom)+radius(otherFrom);
 if(Math.max(moverFrom.x,moverTo.x)<Math.min(otherFrom.x,otherTo.x)-span||
    Math.min(moverFrom.x,moverTo.x)>Math.max(otherFrom.x,otherTo.x)+span||
    Math.max(moverFrom.y,moverTo.y)<Math.min(otherFrom.y,otherTo.y)-span||
    Math.min(moverFrom.y,moverTo.y)>Math.max(otherFrom.y,otherTo.y)+span)return false;
 // Continuous relative movement; increase the other body's extent by the
 // maximum possible movement of its corners as it turns in this same step.
 const otherYaw=Math.atan2(otherFrom.c*otherTo.s-otherFrom.s*otherTo.c,otherFrom.c*otherTo.c+otherFrom.s*otherTo.s);
 const padding=radius(otherFrom)*Math.abs(otherYaw);
 const body={...otherFrom,halfLength:otherFrom.halfLength+padding,halfWidth:otherFrom.halfWidth+padding,level:otherTo.level};
 const relative={...moverTo,x:moverTo.x-(otherTo.x-otherFrom.x),y:moverTo.y-(otherTo.y-otherFrom.y)};
 if(stationaryRoadOverlap(moverTo,otherTo))return true;
 if(moverFrom.x===relative.x&&moverFrom.y===relative.y&&moverFrom.c===relative.c&&moverFrom.s===relative.s)
  return stationaryRoadOverlap(moverFrom,body);
 return !!roadVehicleContact([body],moverFrom,relative,{allowSeparatingTurn:true});
}

// Only the surveyed westbound berths. A person in the lane just beyond
// the stop can strand a long vehicle across the passenger door. Hold new
// entries upstream, leaving existing actors free to clear the approach.
function blockedBerths(berths,solid){
 const boxes=[];
 for(const {x,y} of berths){
  const lane=y+40;
  const crossingFoot=solid.some(p=>p.kind==='pedestrian'&&p.level==='surface'&&
   (p.roadPlace==='road'||p.roadPlace==='zebra')&&p.x>=x-360&&p.x<x&&Math.abs(p.y-lane)<36);
  // A 240-unit bus centred 36 units east of the door. If its rear
  // reaches the junction, leave the entire crossing unobstructed.
  const left=x-84,right=x+156,cross=Math.floor(x/840)*840+420;
  const limit=right>=cross-80&&right<cross+80?cross+80:right;
  boxes.push({signalProbe:crossingFoot?null:x,x:(left+limit)/2,y:lane,c:1,s:0,halfLength:(limit-left)/2,halfWidth:30,level:'surface'});
 }
 return boxes;
}

// Ordinary traffic's physical street pose, shared by rendering *and* the
// local pedestrian/car collision solver. A timetable/clock provides targets;
// no overlapping pose is published just because it appears in that sample.
// Never use a viewer-local pose for injury, ownership, fines, or a shared
// transit vehicle. Shared transit/remote players can only be obstacles here.
function ambientLimit(car,world){
 return !car.bus&&car.route?.startsWith('a')&&world?.at?.(car.x,car.y)?.network?.tunnel?504:245
}
// The park interrupts both axes. Turn at the last junction instead
// of building a permanent queue at the water. Keep the same route ID
// and advance only the distance accepted by the collision solver.
// A native timetable may reach a signed replacement T junction.  The
// straight slot has no continuation there, but an actual right-hand arm
// may exist. Do not infer that arm from the pavement of the intersection:
// preserve direction, explicit restrictions, and the same current car.
function measuredTurnApproach(tile,car,body){
 if(!body||!tile?.rebuild||car.bus||![0,1].includes(car.axis)||Math.abs(car.d)!==1)return;
 const {axis,d}=car,x=tile.x+420,y=tile.y+280+tile.dy,point=[x,y],radius=84;
 const at=(axis?car.y-y:car.x-x)*d,begin=-localLane/2-radius;
 const entry=Math.min(begin-4,-localLane-body.halfLength-8),approach=entry-52;
 const side=(axis?car.x-x:car.y-y)*d*(axis?-1:1);
 // Reserve the tangent ahead of a delayed (up to 200ms) render step.
 // A vehicle already beyond the old tangent must not be moved backwards.
 if(at<Math.min(begin-52,approach)||at>begin+12||Math.abs(side-localLane/2)>8)return;
 const arms=(a,dir,incoming)=>(tile.rebuild.segments??[]).filter(segment=>{
  const first=segment.points?.[0],last=segment.points?.at(-1);
  if(!first||!last||first[1-a]!==last[1-a]||first[a]===last[a]||
     Math.sign(last[a]-first[a])!==1)return false;
  const [here,other]=incoming===(dir>0)?[last,first]:[first,last];
  return here.every((value,i)=>value===point[i])&&Math.sign(other[a]-here[a])===dir*(incoming?-1:1);
 });
 const legal=(dir,segment)=>{
  const r=segment.restrictions;
  return Array.isArray(r)&&segment.lanes?.length===2&&segment.lanes.every(l=>l.width===localLane)&&
   !r.includes('closed')&&!r.includes('no-drive')&&!r.includes(dir>0?'reverse-only':'forward-only')
 };
 const right=axis?-d:d;
 // A real closed/one-way straight segment is NOT a missing street.
 // Keep existing stop/clearance rules for those explicit restrictions.
 if(!arms(axis,d,true).some(s=>legal(d,s))||arms(axis,d,false).length||
    !arms(1-axis,right,false).some(s=>legal(right,s)))return;
 return {axis,d,x,y,at,radius,measured:true}
}
// A native, genuinely surveyed coastline can terminate an old analytic
// street even though that tile still carries the historic lane drawing.
// Use only the existing legal two-lane right turn, not a fictitious bridge
// or a sudden relocation of the same moving background vehicle.
const coastTurns=new WeakMap();
function coastTurnApproach(world,tile,car,body,admission){
 if(!body||!ordinaryStreet(car)||tile?.zone!=='coast'||tile.rebuild||tile.lake||tile.fourLane||tile.avenue||tile.network||tile.place||
    ![0,1].includes(car.axis)||Math.abs(car.d)!==1)return;
 const {axis,d}=car,x=tile.x+420,y=tile.y+280+tile.dy,radius=84,side=localLane/2,begin=-side-radius;
 const at=(axis?car.y-y:car.x-x)*d,lateral=(axis?car.x-x:car.y-y)*d*(axis?-1:1);
 // A long body can reach the main road with its bumper before the
 // nominal curve begins. Reserve its actual approach line, not just yaw.
 const entry=Math.min(begin-4,-localLane-body.halfLength-8),approach=entry-52;
 if(Math.abs(lateral-side)>8||!admission&&(at<approach||at>begin+12))return;
 let checked=coastTurns.get(tile);if(!checked){checked=new Map();coastTurns.set(tile,checked)}
 const key=[axis,d,body.halfLength,body.halfWidth].join('/');let allowed=checked.get(key);
 if(allowed===undefined){
  const fx=axis?0:d,fy=axis?d:0,rx=axis?-d:0,ry=axis?0:d,heading=Math.atan2(fy,fx);
  // Require actual open water along the forward lane instead of treating
  // a temporary parked vehicle, a lamp or a legal dry bridge as a T end.
  const forwardWet=[180,240,320].every(n=>{const u=x+fx*n+rx*side,v=y+fy*n+ry*side;return driveWater(world.at(u,v),u,v)});
  if(!forwardWet)allowed='through';
  else{
   const model=[body.halfLength,body.halfWidth],pass=(u,v,a)=>{
    const t=world.at(u,v);return t?.key===tile.key&&!t.rebuild&&onRoad(t,u,v)&&clearDriveHull(world,model,u,v,a);
   };
   let safe=true;
   for(let n=entry;n<begin&&safe;n+=4)safe=pass(x+n*fx+side*rx,y+n*fy+side*ry,heading);
   for(let k=0;k<=32&&safe;k++){
    const a=k*Math.PI/64,u=begin+radius*Math.sin(a),v=side+radius*(1-Math.cos(a));
    safe=pass(x+u*fx+v*rx,y+u*fy+v*ry,heading+a);
   }
   // Certify the original receiving lane, including the complete body beyond the tangent.
   for(let n=side+radius;n<=240&&safe;n+=4)safe=pass(x-side*fx+n*rx,y-side*fy+n*ry,heading+Math.PI/2);
   allowed=safe?'turn':'blocked';
  }
  checked.set(key,allowed)
 }
 if(allowed==='turn')return {axis,d,x,y,at,radius,entry,approach,coast:true};
 if(allowed==='blocked'&&admission)return {at,coastBlocked:true};
}
function parkApproach(world,car,body,admission=false,getBody){
 if(!/^[hva][0-9]/.test(car.route)||car.parkTurn)return;
 const t=world?.at?.(car.x,car.y);
 const coast=t?.zone==='coast'&&ordinaryStreet(car)?coastTurnApproach(world,t,car,body??getBody?.(car),admission):null;if(coast)return coast;
 // An actual avenue taper can feed the same measured terminal arm as an
 // ordinary native street. Keep the original avenue identity after its
 // legal merge; do not apply legacy park assumptions to the avenue itself.
 if(t?.rebuild)return measuredTurnApproach(t,car,body??getBody?.(car));
 if(!/^[hv][0-9]/.test(car.route))return;
 const far=
    Math.abs(car.x-coreX-1260)>1280||Math.abs(car.y-coreY-1000)>1180;
 if(far&&car.axis!==1)return;
 if(!t||t.lake||t.fourLane||t.avenue||t.place?.bend)return;
 const {axis,d}=car,x=t.x+420,y=t.y+280+t.dy;
 if(!(axis===1&&t.network?.closed===d)&&(far||!world.at(axis?x:x+840*d,axis?y+720*d:y)?.lake))return;
 const at=(axis?car.y-y:car.x-x)*d;
 return {axis,d,x,y,at,radius:t.network?.closed?48:84}
}
export function parkTurnStep(turn,car,dt){
 const {axis,d,x,y}=turn,rx=axis?-d:0,ry=axis?0:d,fx=ry,fy=-rx;
 const r=turn.radius??84,side=localLane/2,begin=-side-r;
 const u=(car.x-x)*fx+(car.y-y)*fy,v=(car.x-x)*rx+(car.y-y)*ry;
 const progress=Math.atan2(u-begin,side+r-v);
 const a=Math.max(0,Math.min(Math.PI/2,progress+Math.min(dt*1.9,0.25)));
 const along=begin+r*Math.sin(a),across=side+r*(1-Math.cos(a));
 const exit=a>=Math.PI/2;
 return {x:x+along*fx+across*rx,y:y+along*fy+across*ry,angle:Math.atan2(fy,fx)+a,
  axis:exit?1-axis:axis,d:exit&&axis?-d:d,outer:false,lane:0,parkTurn:turn}
}
const streetRoute=/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/;
// A cold underpass slot has the same real static hull rule as existing
// visible cars that clear an unsampled avenue. The new nominal position is
// not permission to enter a barrier or change deck. Check the swept path,
// including the first/last fragment across the two retained block seams.
function underpassGround(world,from,to){
 if(typeof world?.at!=='function')return false;
 const model=[to.halfLength,to.halfWidth];
 const pass=(x,y,a)=>{
  const t=world.at(x,y);
  if(!t||t.lake)return false;
  if(t.network?.tunnel&&(!t.avenue||t.avenue.tram||!t.network.spine||t.network.closed||
     Math.abs(Math.sin(a))<.98||Math.abs(x-t.x-420)+model[1]>2*localLane))return false;
  return clearDriveHull(world,model,x,y,a);
 };
 const end={x:to.x,y:to.y,heading:Math.atan2(to.s,to.c)};
 if(!from)return pass(end.x,end.y,end.heading);
 if(!world.at(from.x,from.y)?.network?.tunnel&&!world.at(to.x,to.y)?.network?.tunnel)return true;
 const start={x:from.x,y:from.y,heading:Math.atan2(from.s,from.c)};
 const distance=Math.hypot(end.x-start.x,end.y-start.y);
 if(distance<=40)return sweptDriveGround(start,end,pass);
 const mid={x:(start.x+end.x)/2,y:(start.y+end.y)/2,heading:start.heading+angleBetween(start.heading,end.heading)/2};
 return sweptDriveGround(start,mid,pass)&&sweptDriveGround(mid,end,pass);
}
// The legacy analytic timetable is a target, not permission to drive across
// a rebuilt block. Use the measured map's road surface for ordinary traffic
// admission and every accepted local movement. Manual driving, scheduled
// transit, and legacy tiles keep their own existing semantics.
// Published rebuilt edges run west-to-east or north-to-south. The analytic
// source already honors one-way rules. Its in-view continuation must also
// honor them, even when an intersecting open road makes onRoad return true.
// Cache only restricted arms on immutable, revision-scoped tile objects.
const restrictedArms=new WeakMap();
function directionClear(rebuild,x,y,body){
 let arms=restrictedArms.get(rebuild);
 if(!arms){
  arms=[];
  for(const segment of rebuild.segments??[]){
   const r=segment.restrictions??[],closed=r.includes('closed')||r.includes('no-drive');
   if(!closed&&!r.includes('forward-only')&&!r.includes('reverse-only'))continue;
   const a=segment.points?.[0],b=segment.points?.at(-1),width=segment.lanes?.[0]?.width;
   if(!a||!b||!(width>0))continue;
   const axis=a[0]===b[0]?1:0;
   if(a[1-axis]!==b[1-axis]||a[axis]===b[axis])continue;
   arms.push({axis,lo:Math.min(a[axis],b[axis]),hi:Math.max(a[axis],b[axis]),
    middle:a[1-axis],width,sign:Math.sign(b[axis]-a[axis]),
    forward:closed||r.includes('reverse-only'),reverse:closed||r.includes('forward-only')});
  }
  restrictedArms.set(rebuild,arms);
 }
 for(const arm of arms){
  const along=arm.axis?body.s:body.c,across=arm.axis?body.c:body.s;
  // Only this longitudinal carriageway. An orthogonal passage across a
  // one-way road is not a trip down the prohibited arm.
  if(Math.abs(along)<Math.SQRT1_2||!(along*arm.sign>0?arm.forward:arm.reverse))continue;
  const u=arm.axis?y:x,v=arm.axis?x:y;
  if(Math.abs(v-arm.middle)>arm.width)continue;
  const reach=Math.abs(along)*body.halfLength+Math.abs(across)*body.halfWidth;
  if(u+reach>arm.lo&&u-reach<arm.hi)return false;
 }
 return true;
}
function ordinaryRebuildRoad(world,route,bus,from,to){
 if(bus||!streetRoute.test(route)||typeof world?.at!=='function')return true;
 const a=world.at(from.x,from.y),b=world.at(to.x,to.y);
 if(!a?.rebuild&&!b?.rebuild)return true;
 const count=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/12));
 for(let i=0;i<=count;i++){
  const f=i/count,x=from.x+(to.x-from.x)*f,y=from.y+(to.y-from.y)*f;
  const tile=i===0?a:i===count?b:world.at(x,y);
  if(tile?.rebuild&&(!tile.rebuild.onRoad?.(x,y)||!directionClear(tile.rebuild,x,y,to)))return false
 }
 return true
}
// For ordinary street traffic the block sampler can first see a legal
// timetable slot after a queue clears. A clear road is not an on-screen
// entrance: preserve cold starts, camera reveals, and an inward edge step.
// A rendered civilian vehicle has a physical body, not a centre pixel.
// The longest existing ordinary coach is 132 world units either side;
// the host's 120-unit centre fringe cannot cover its visible tail.
function bodyInView(r,b,x=b?.x,y=b?.y){
 if(!r||!b||![x,y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite))return false;
 const wx=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,
  wy=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
 if(x+wx<=r.left||x-wx>=r.right||y+wy<=r.top||y-wy>=r.bottom)return false;
 // Separate along the two car axes as well; a diagonal box near a
 // viewport corner is not exposed just because its bounding boxes touch.
 const a=(r.right-r.left)/2,e=(r.bottom-r.top)/2,
  dx=r.left+a-x,dy=r.top+e-y;
 return Math.abs(dx*b.c+dy*b.s)<b.halfLength+a*Math.abs(b.c)+e*Math.abs(b.s)&&
  Math.abs(-dx*b.s+dy*b.c)<b.halfWidth+a*Math.abs(b.s)+e*Math.abs(b.c)
}
const ordinaryStreet=car=>!!car&&!car.bus&&!car.parked&&!car.selfParked&&!car.depotKey&&streetRoute.test(car.route);
// Legacy analytic background coaches are road bodies, NOT shared public
// service vehicles. Apply the physical visibility contract to these old
// h-row slots without allocating trips, vehicle IDs, tickets or schedules.
const backgroundBus=car=>!!car&&car.bus===true&&!car.vehicleId&&!car.line&&!car.parked&&!car.selfParked&&!car.depotKey&&/^h[0-9]+\/-?[0-9]+\/-?1$/.test(car.route);
const persistentStreet=car=>ordinaryStreet(car)||backgroundBus(car);
// Native coastal blocks can retain old analytic lane slots even where the
// signed national shoreline is already sea. Background bodies are not
// manual water incidents or scheduled service owners. Use the same exact
// dry-hull/shore sweep as ordinary driving, without sampling every dry
// inland lane or allowing a wet body to be teleported to another road.
const potentiallyWet=t=>t&&(t.zone==='coast'||t.lake||t.water||t.place?.canal||t.harbor||t.portBasin||t.rebuild?.waterRects?.length);
const waterPose=b=>({x:b.x,y:b.y,angle:Math.atan2(b.s,b.c)});
function dryAmbientStreet(world,from,to){
 if(typeof world?.at!=='function')return true;
 const tile=world.at(to.x,to.y);
 const radius=Math.hypot(to.halfLength,to.halfWidth),left=Math.min(from?.x??to.x,to.x)-radius,
  right=Math.max(from?.x??to.x,to.x)+radius,top=Math.min(from?.y??to.y,to.y)-radius,bottom=Math.max(from?.y??to.y,to.y)+radius;
 const inTile=(x,y)=>x>=tile.x&&x<tile.x+840&&y>=tile.y&&y<tile.y+560+(tile.dy??0);
 let touches=potentiallyWet(tile);
 // At a tile boundary the whole rotating chassis may reach the adjacent
 // wet tile before its centre does. The enclosing circle also covers
 // every intermediate angle of this already bounded animation step.
 if(!touches&&tile&&Number.isFinite(tile.x)&&Number.isFinite(tile.y)&&
    (!inTile(left,top)||!inTile(right,bottom)))
  for(const x of [left,right])for(const y of [top,bottom])if(!inTile(x,y)&&potentiallyWet(world.at(x,y)))touches=true;
 if(!touches)return true;
 return waterSweepClear(world,[to.halfLength,to.halfWidth],from?waterPose(from):null,waterPose(to));
}
// A legacy analytic h coach has no formal service owner or destination
// and its native slot continues west on this exact row. Do not admit a
// new one into a proven cul-de-sac where that actual lane pose would put
// its whole chassis in the sea. A missing/changed next road is not proof;
// retain existing visible bodies and all real service ownership unchanged.
const backgroundWetPlans=new WeakMap();
function backgroundBusNoDryExit(world,car,body){
 const tile=world?.at?.(car.x,car.y);
 if(!tile||tile.zone!=='coast'||tile.rebuild||tile.avenue||tile.lake||car.axis!==0||car.d!==-1)return false;
 const model=[body.halfLength,body.halfWidth],row=tile.y+tile.dy+280;
 // This is the retained native terminal road documented by the two
 // actual coastal public stops; do not infer missing signed streets at
 // an unloaded or unrelated coast elsewhere in the nation.
 if(!coastFerryStops.some(s=>Math.abs(s.landY-row)<=72))return false;
 const west=Math.min(...coastFerryStops.map(s=>s.x))-1500,east=Math.max(...coastFerryStops.map(s=>s.x))+1500;
 if(car.x<west-4200||car.x>east+4200)return false;
 const witnessedWet=(x,y,a)=>{
  const c=Math.cos(a),s=Math.sin(a),corner=[-model[0],model[0]].some(u=>[-model[1],model[1]].some(v=>{
   const px=x+u*c-v*s,py=y+u*s+v*c;return driveWater(world.at(px,py),px,py);
  }));
  return corner&&!waterHullClear(world,model,x,y,a);
 };
 const wetPose=p=>witnessedWet(p.x,p.y,p.angle)&&witnessedWet(p.x,row-localLane/2,Math.PI);
 let plans=backgroundWetPlans.get(tile);if(!plans){plans=new Map();backgroundWetPlans.set(tile,plans)}
 const key=body.halfLength+'/'+body.halfWidth;let proof=plans.get(key);
 if(!proof||!proof.refs.every(({x,t})=>world.at(x,row)===t)){
  const wet=[],refs=[];
  for(let n=0;n<5;n++){
   const left=tile.x-n*840,q=world.at(left+420,row);
   refs.push({x:left+420,t:q});
   // Same retained native corridor; never assume a replacement map or
   // another route's dry bridge, turn permission or formal destination.
   if(!q||q.x!==left||q.y+q.dy+280!==row||q.zone!=='coast'||q.rebuild||q.avenue||q.lake||q.network?.closed)break;
   const g=layout(q),span=Math.max(1,Math.min(210,g.stop,840-g.stop));
   for(let u=60;u<840;u+=120){
    // The original flows() background-bus lateral berth curve. This is
    // its actual old lane, not a made-up straight edge or a new timetable.
    const offset=u-g.stop,f=Math.min(1,Math.abs(offset)/span),smooth=f*f*(3-2*f),
     x=q.x+u,y=row-localLane/2-9*(1-smooth),angle=Math.PI+Math.atan(54*f*(1-f)*Math.sign(offset)/span);
    // Also rule out the existing straight-lane continuation from an old
    // curb dwell. Missing geometry or a temporarily crowded berth is not
    // a water witness, and a physically dry lane is never suppressed.
    if(x>=west&&x<=east&&wetPose({x,y,angle}))wet.push({x,y,angle});
   }
  }
  proof={wet,refs};plans.set(key,proof);
 }
 // Recheck the actual witnessed water even for a cached plan; a later
 // certified dry bridge or map replacement must never retain a stale ban.
 return proof.wet.some(p=>p.x<car.x-1&&car.x-p.x<=4200&&wetPose(p));
}
function backgroundBusGround(world,from,to){
 if(!world?.at)return false;
 const touches=b=>{
  const wx=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,wy=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
  for(const x of [b.x-wx,b.x,b.x+wx])for(const y of [b.y-wy,b.y,b.y+wy])if(world.at(x,y)?.rebuild)return true;
  return false
 };
 if(!touches(to)&&(!from||!touches(from)))return true;
 const pass=(x,y,a)=>clearDriveHull(world,[to.halfLength,to.halfWidth],x,y,a);
 const end={x:to.x,y:to.y,heading:Math.atan2(to.s,to.c)};
 return from?sweptDriveGround({x:from.x,y:from.y,heading:Math.atan2(from.s,from.c)},end,pass):pass(end.x,end.y,end.heading)
}
function alreadyExposed(oldView,view,body,reach){
 const {x,y,c,s}=body;
 return bodyInView(view,body)&&bodyInView(oldView,body)&&bodyInView(oldView,body,x-c*reach,y-s*reach);
}
// Measured replacement streets do not inherit legacy signal fixtures.
// Reserve an unsignalised crossing before a vehicle's nose enters it.
// Keep one direction pair at a time, with a FIFO wait at the near edge.
// These permissions are not signals, timetable changes or NPC identities.
function rebuildJunctionReservations(){
 const cache=new WeakMap(),waits=new Map();
 let scope,lastNow=null;
 const nodesFor=rebuild=>{
  if(!rebuild)return [];
  let nodes=cache.get(rebuild);
  if(nodes)return nodes;
  const groups=new Map();
  for(const segment of rebuild.segments??[]){
   const a=segment.points?.[0],b=segment.points?.at(-1);
   if(!a||!b||a[0]!==b[0]&&a[1]!==b[1]||a[0]===b[0]&&a[1]===b[1])continue;
   const axis=a[0]===b[0]?1:0,width=segment.lanes?.[0]?.width,dir=Math.sign(b[axis]-a[axis]);
   const blocked=segment.restrictions?.some(r=>r==='closed'||r==='no-drive');
   const ordinary=Array.isArray(segment.restrictions)&&segment.restrictions.length===0&&
    segment.lanes?.length===2&&segment.lanes.every(l=>l.width===localLane);
   for(const [[x,y],side] of [[a,dir],[b,-dir]]){
    const key=x+':'+y,node=groups.get(key)??{key,x,y,widths:[0,0],legs:[]};
    // Preserve even a prohibited fourth arm: it is not a missing street.
    node.legs.push({axis,side,ordinary});
    if(!blocked&&width>0)node.widths[axis]=Math.max(node.widths[axis],width);
    groups.set(key,node)
   }
  }
  nodes=[...groups.values()].filter(n=>n.widths.every(w=>w>0)).map(n=>({...n,
   signal:true,bars:[n.widths[1]+8,n.widths[0]+8]}));
  cache.set(rebuild,nodes);return nodes
 };
 function approach(node,car,body){
  const {axis,d}=car;
  if((axis!==0&&axis!==1)||Math.abs(d)!==1||body.level!=='surface')return null;
  const along=axis?body.s:body.c,cross=axis?body.c:body.s;
  if(along*d<.7)return null;
  const u=axis?'y':'x',v=axis?'x':'y';
  const side=(body[v]-node[v])*d*(axis?-1:1);
  if(side<0||side>node.widths[axis]+2)return null;
  const extent=Math.abs(along)*body.halfLength+Math.abs(cross)*body.halfWidth;
  const dist=(body[u]-node[u])*d,front=dist+extent,tail=dist-extent,bar=node.bars[axis];
  return {front,tail,bar,axis,d,inside:front> -bar&&tail<bar}
 }
 return (world,pending,previous,bodyAt,now)=>{
  if(scope!==world||lastNow!==null&&now<lastNow){waits.clear();scope=world}
  lastNow=now;
  const active=new Map(),byRoute=new Map();
  for(const [key,wanted] of pending){
   if(wanted.bus&&!backgroundBus(wanted)||!streetRoute.test(key))continue;
   const prior=previous.get(key),car=prior?.car??wanted,body=prior?.body??bodyAt(car);
   if(!body)continue;
   for(const node of nodesFor(world?.at?.(body.x,body.y)?.rebuild)){
    const pose=approach(node,car,body);
    // A vehicle only claims the junction it can reach next. Its rear
    // remains the current reservation until fully across the road.
    if(!pose||pose.tail>=pose.bar||pose.front< -pose.bar-90)continue;
    const group=active.get(node.key)??{node,rows:[]};
    group.rows.push({key,pose,prior:!!prior});
    active.set(node.key,group);
    const list=byRoute.get(key)??[];list.push(group);byRoute.set(key,list)
   }
  }
  for(const [id,group] of active){
   const {node,rows}=group;
   const state=waits.get(id)??{arrived:new Map(),grant:[],at:now};
   const live=new Set(rows.map(r=>r.key));
   for(const key of state.arrived.keys())if(!live.has(key))state.arrived.delete(key);
   for(const row of rows)if(!state.arrived.has(row.key))state.arrived.set(row.key,now);
   const inside=rows.filter(row=>row.prior&&row.pose.inside);
   // A continuously arriving legal right-turn feeder can fill the same
   // receiving lane faster than a long through body can claim its full
   // exit space. At a real unrestricted two-lane T, reserve one such
   // waiting through body a gap without weakening its exit guard.
   if(state.through&&!live.has(state.through.key)){state.through=null;state.lastThrough=now}
   if(!state.through&&now-(state.lastThrough??-Infinity)>=2500&&node.legs.length===3&&node.legs.every(l=>l.ordinary)){
    const candidates=[];
    for(const row of rows){
     const {axis,d,front,bar}=row.pose,held=previous.get(row.key)?.heldSince;
     if(!row.prior||row.pose.inside||held==null||now-held<3000||front< -bar-12||front> -bar)continue;
     const main=node.legs.filter(l=>l.axis===axis),feeder=node.legs.find(l=>l.axis===1-axis);
     if(main.length!==2||main[0].side===main[1].side||!feeder)continue;
     const fd=-feeder.side;
     if((feeder.axis?-fd:fd)!==d)continue;
     candidates.push({key:row.key,axis,d,fa:feeder.axis,fd,held});
    }
    candidates.sort((a,b)=>a.held-b.held||a.key.localeCompare(b.key));state.through=candidates[0]??null;
   }
   const deferred=new Set(rows.filter(r=>state.through&&!(r.prior&&r.pose.inside)&&r.pose.axis===state.through.fa&&r.pose.d===state.through.fd).map(r=>r.key));
   // On a rebuilt tile a cold sample can be upstream, in the junction
   // or already downstream. Existing rendered bodies always clear first.
   state.grant=state.grant.filter(key=>live.has(key)&&!deferred.has(key));
   if(inside.length){
    const committed=new Set(inside.map(r=>r.key));
    state.grant=state.grant.filter(key=>inside.some(r=>r.pose.axis===rows.find(q=>q.key===key)?.pose.axis));
    state.grant=[...new Set([...committed,...state.grant])];
    state.at=now;
   }else if(state.through){
    const lead=state.through,opposite=rows.find(r=>r.pose.axis===lead.axis&&r.pose.d===-lead.d);
    state.grant=opposite?[lead.key,opposite.key]:[lead.key];state.at=now;
   }else if(now-state.at>2500){
    // A grant that has not physically entered may be stalled upstream.
    // Rotate it behind the other waiters, never displace an occupied body.
    for(const key of state.grant)state.arrived.set(key,now);
    state.grant=[];
   }
   if(!state.grant.length){
    const ordered=rows.filter(row=>!deferred.has(row.key)).sort((a,b)=>Number(b.pose.inside)-Number(a.pose.inside)||
     state.arrived.get(a.key)-state.arrived.get(b.key)||b.pose.front-a.pose.front||a.key.localeCompare(b.key));
    const lead=ordered[0];
    state.grant=[lead.key];
    const opposite=ordered.find(r=>r.pose.axis===lead.pose.axis&&r.pose.d===-lead.pose.d);
    if(opposite)state.grant.push(opposite.key);
    state.at=now
   }
   group.grant=new Set(state.grant);
   group.guard=ordinaryApproachGuard(new Map([[node,{node,lights:[2,2]}]]));
   waits.set(id,state)
  }
  for(const id of waits.keys())if(!active.has(id))waits.delete(id);
  return (key,car,from,to,obstacles,committed)=>{
   for(const group of byRoute.get(key)??[]){
    const a=from&&approach(group.node,car,from),b=approach(group.node,car,to);
    if(!b||b.front<=-b.bar-4||b.tail>=b.bar)continue;
    if(a?.inside)continue;
    if(!group.grant.has(key))return false;
    if(!group.guard(car,from,to,obstacles,committed))return false;
   }
   return true
  }
 }
}

// A long body exiting a native avenue can sweep into the opposing lane as
// the median disappears, even when the two nominal lane centres never cross.
// Reserve only the measured part of that opposing lane, while keeping all
// normal swept-body contact and legal-road checks in force.
function avenueOpposingReservations(){
 const cache=new WeakMap();
 const extent=b=>Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
 const band=(tile,a,b)=>{
  let entries=cache.get(tile);
  if(!entries){entries=new Map();cache.set(tile,entries)}
  const key=[a.car.offset??36,a.body.halfLength,a.body.halfWidth,b.body.halfWidth].join('/');
  if(entries.has(key))return entries.get(key);
  const d=tile.avenue.edge,seam=tile.x+(d>0?840:0),otherY=tile.y+tile.dy+280-d*localLane/2;
  const height=x=>{const {mid,mix}=section(tile.avenue,x-tile.x);return tile.y+mid+d*(36+((a.car.offset??36)-36)*mix)};
  let lo=Infinity,hi=-Infinity;
  // The canonical taper has a 360-unit span; use the actual oriented
  // vehicle envelope at a fine, bounded geometric sampling interval.
  for(let u=0;u<=360;u+=4){
   const x=seam-d*u,y=height(x),yaw=Math.atan((height(x+2)-height(x-2))/4),c=Math.cos(yaw),s=Math.sin(yaw);
   if(Math.abs(y-otherY)>Math.abs(s)*a.body.halfLength+Math.abs(c)*a.body.halfWidth+b.body.halfWidth+2)continue;
   const reach=Math.abs(c)*a.body.halfLength+Math.abs(s)*a.body.halfWidth;
   lo=Math.min(lo,-u-reach-4);hi=Math.max(hi,-u+reach+4)
  }
  const v=lo<=hi?{seam,lo,hi}:null;
  entries.set(key,v);return v
 };
 return (world,pending,previous,bodyAt)=>{
  if(!world?.at)return ()=>true;
  const rows=[],byRoute=new Map(),limits=new Map();
  for(const [key,wanted] of pending){
   if(!ordinaryStreet(wanted)||wanted.axis!==0||wanted.parkTurn||!(/^[ah][0-9]/.test(key)))continue;
   const prior=previous.get(key),car=prior?.car??wanted,body=prior?.body??bodyAt(car);
   if(!body||body.level!=='surface'||Math.abs(car.d)!==1)continue;
   const row={key,car,body,prior:!!prior};rows.push(row);
   if(/^h[0-9]/.test(key)&&!car.outer){
    const group=key.slice(1).split('/')[0]+'/'+car.d,list=byRoute.get(group)??[];
    list.push(row);byRoute.set(group,list)
   }
  }
  const hold=(row,origin,d,bar)=>{
   const list=limits.get(row.key)??[];list.push({origin,d,bar});limits.set(row.key,list)
  };
  for(const a of rows){
   if(!/^a[0-9]/.test(a.key))continue;
   let tile=world.at(a.body.x,a.body.y);
   const d=a.car.d;
   if(!tile?.avenue)tile=world.at(a.body.x-d*(extent(a.body)+32),a.body.y);
   if(!tile?.avenue?.tram||tile.avenue.edge!==d||tile.rebuild||tile.lake)continue;
   const seam=tile.x+(d>0?840:0),mid=tile.y+tile.dy+280,next=world.at(seam+d,mid);
   if(!next||next.rebuild||next.avenue||next.lake||next.network?.tunnel||next.fourLane||Math.abs(mid-next.y-next.dy-280)>1)continue;
   const y=mid-d*localLane/2;
   if(!onRoad(next,seam+d*4,y)||!onRoad(next,seam+d*100,y))continue;
   const [r]=a.key.slice(1).split('/');
   for(const b of byRoute.get(r+'/'+(-d))??[]){
   if(Math.abs(b.body.y-y)>4||Math.abs(b.body.s)>.08||Math.abs(b.body.x-seam)>700)continue;
   const area=band(tile,a,b);
   if(!area)continue;
   const ap=(a.body.x-seam)*d,ar=extent(a.body),bp=(b.body.x-seam)*d,br=extent(b.body);
   // A body already beyond the conflicting section does not reserve it.
   if(ap-ar>=area.hi+12||bp+br<=area.lo-12||ap+ar<area.lo-240||bp-br>area.hi+240)continue;
   const aInside=a.prior&&ap+ar>area.lo-12,bInside=b.prior&&bp-br<area.hi+12;
   if(aInside&&bInside)continue; // never evict or reverse a drawn body
   if(bInside)hold(a,seam,d,area.lo-12);
   else hold(b,seam,-d,-area.hi-12)
   }
  }
  return (key,from,to)=>{
   for(const {origin,d,bar} of limits.get(key)??[]){
    const front=(to.x-origin)*d+extent(to),old=from?(from.x-origin)*d+extent(from):-Infinity;
    if(front>bar&&front>old+1e-6)return false
   }
   return true
  }
 }
}
// At a real native expressway terminal the three existing lane curves
// converge to one ordinary street. Reserve the narrowing before two long
// parallel bodies enter simultaneously, not by moving anyone sideways or
// by relaxing their existing same-level collision clearance.
function nativeExpressMergeReservations(){
 const extent=b=>Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
 return (world,pending,previous,bodyAt)=>{
  const active=new Map(),wait=new Map();
  if(!world?.at)return ()=>true;
  for(const [key,wanted] of pending){
   if(!ordinaryStreet(wanted)||wanted.axis!==0||wanted.parkTurn||!/^a[0-9]/.test(key))continue;
   const old=previous.get(key),car=old?.car??wanted,b=old?.body??bodyAt(car),d=car.d;
   if(!b||b.level!=='surface'||Math.abs(d)!==1||!Number.isInteger(car.lane))continue;
   let tile=world.at(b.x,b.y);
   if(!tile?.avenue)tile=world.at(b.x-d*(extent(b)+96),b.y);
   if(!tile?.avenue||tile.avenue.tram||tile.avenue.edge!==d||tile.rebuild||tile.lake)continue;
   const seam=tile.x+(d>0?840:0),mid=tile.y+tile.dy+280,next=world.at(seam+d,mid);
   if(!next||next.rebuild||next.avenue||next.lake||next.network?.tunnel||Math.abs(mid-next.y-next.dy-280)>1||
      !onRoad(next,seam+d*4,mid+d*localLane/2))continue;
   const center=(b.x-seam)*d,reach=extent(b),front=center+reach,tail=center-reach;
   // A full-size ordinary coach is 132 units half-length. Its tail
   // can still be outside the 360-unit curve when its centre turns.
   const mergeBar=-360-132-16;
   // On a surface terminal, waiting for a merge must never occupy the
   // crossing ahead of the existing traffic lights. Use the actual
   // painted stop line; ordinaryApproachGuard retains its extra red-light
   // approach margin. Never pull an already committed body back.
   const signal=tile.network?.tunnel||tile.network?.closed?null:roadSignalGround(tile);
   const bar=signal?Math.min(mergeBar,(signal.x-seam)*d-signal.bars[0]):mergeBar;
   if(tail>=24||front<bar-240)continue;
   const id=tile.key+'/'+d,group=active.get(id)??{seam,d,bar,rows:[]};
   group.rows.push({key,car,b,front,tail,center,prior:!!old,since:old?.heldSince??Infinity});active.set(id,group);
  }
  for(const g of active.values()){
   if(new Set(g.rows.map(r=>r.car.lane)).size<2)continue;
   const inside=g.rows.filter(r=>r.prior&&r.front>g.bar+2);
   const sorted=(inside.length?inside:g.rows).sort((a,b)=>a.since-b.since||b.center-a.center||a.car.lane-b.car.lane||a.key.localeCompare(b.key));
   const lead=sorted[0];
   // Existing committed bodies cannot be pulled back. If two were
   // already inside on a prior scene, the actual collision guard owns
   // their exit and new entrants wait upstream.
   for(const q of g.rows)if(q.key!==lead.key&&!(q.prior&&q.front>g.bar+2))wait.set(q.key,g)
  }
  return (key,from,to)=>{const g=wait.get(key);if(!g)return true;const front=(to.x-g.seam)*g.d+extent(to),old=from?(from.x-g.seam)*g.d+extent(from):-Infinity;return front<=g.bar||front<=old+1e-6}
 }
}
// The adjoining native four-lane stub also tapers. A civil outer-lane
// arrival can meet a long expressway body at the seam even after the
// same-direction narrowing is serialized. Reserve only where these two
// existing physical routes have a measured common swept envelope.
function nativeExpressOpposingReservations(){
 const cache=new WeakMap();
 const extent=b=>Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
 const sample=(world,car,body,x,edgePose)=>{
  const p=curvedQueuePose(world,car,x)??{x,y:edgePose.y,angle:car.d<0?Math.PI:0};
  return {...body,x:p.x,y:p.y,c:Math.cos(p.angle),s:Math.sin(p.angle),halfLength:body.halfLength+4,halfWidth:body.halfWidth+2}
 };
 const zone=(world,tile,next,a,b,seam,d)=>{
  let peers=cache.get(tile);if(!peers){peers=new WeakMap();cache.set(tile,peers)}
  let old=peers.get(next);if(!old){old=new Map();peers.set(next,old)}
  const key=[a.car.offset??36,a.body.halfLength,a.body.halfWidth,b.body.halfLength,b.body.halfWidth].join('/');
  if(old.has(key))return old.get(key);
  const ea=curvedQueuePose(world,a.car,seam-d),eb=curvedQueuePose(world,b.car,seam+d);
  if(!ea||!eb){old.set(key,null);return null}
  const ap=[],bp=[];
  // Sample exactly the canonical avenue/outer ordinary lane plus its
  // already implemented straight continuation across the native seam.
  for(let n=-400;n<=200;n+=8){ap.push({n,body:sample(world,a.car,a.body,seam+d*n,ea)});bp.push({n,body:sample(world,b.car,b.body,seam-d*n,eb)})}
  let ae=Infinity,ax=-Infinity,be=Infinity,bx=-Infinity;
  for(const u of ap)for(const v of bp){
   if(Math.abs(u.body.x-v.body.x)>u.body.halfLength+u.body.halfWidth+v.body.halfLength+v.body.halfWidth||!stationaryRoadOverlap(u.body,v.body))continue;
   ae=Math.min(ae,u.n);ax=Math.max(ax,u.n);be=Math.min(be,v.n);bx=Math.max(bx,v.n)
  }
  const z=ae<=ax?{ae:ae-12,ax:ax+12,be:be-12,bx:bx+12}:null;old.set(key,z);return z
 };
 return (world,pending,previous,bodyAt)=>{
  if(!world?.at)return ()=>true;
  const rows=[],incoming=new Map(),limits=new Map();
  for(const [key,wanted] of pending){
   if(!ordinaryStreet(wanted)||wanted.axis!==0||wanted.parkTurn)continue;
   const prior=previous.get(key),car=prior?.car??wanted,body=prior?.body??bodyAt(car);
   if(!body||body.level!=='surface'||Math.abs(car.d)!==1)continue;
   const row={key,car,body,prior:!!prior};
   if(/^a[0-9]/.test(key))rows.push(row);
   else if(car.outer&&/^h[0-9]/.test(key)){
    const tag=key.slice(1).split('/')[0]+'/'+car.d,list=incoming.get(tag)??[];list.push(row);incoming.set(tag,list)
   }
  }
  const hold=(row,seam,d,entry)=>{const list=limits.get(row.key)??[];list.push({seam,d,entry});limits.set(row.key,list)};
  for(const a of rows){
   const d=a.car.d;let tile=world.at(a.body.x,a.body.y);if(!tile?.avenue)tile=world.at(a.body.x-d*(extent(a.body)+96),a.body.y);
   if(!tile?.avenue||tile.avenue.tram||tile.avenue.edge!==d||tile.rebuild||tile.lake)continue;
   const seam=tile.x+(d>0?840:0),mid=tile.y+tile.dy+280,next=world.at(seam+d,mid);
   if(!next?.fourLane||next.rebuild||next.avenue||next.lake||next.network?.tunnel||Math.abs(mid-next.y-next.dy-280)>1)continue;
   const [r]=a.key.slice(1).split('/');
   for(const b of incoming.get(r+'/'+(-d))??[]){
    if(Math.abs(b.body.x-seam)>650||Math.abs(b.body.y-mid)>150)continue;
    const ap=(a.body.x-seam)*d,bp=(b.body.x-seam)*(-d);
    if(ap< -520||ap>220||bp< -520||bp>220)continue;
    const z=zone(world,tile,next,a,b,seam,d);
    if(!z||ap>z.ax||bp>z.bx||ap<z.ae-120||bp<z.be-120)continue;
    const aInside=a.prior&&ap>z.ae+.01,bInside=b.prior&&bp>z.be+.01;
    if(aInside&&bInside)continue; // maintain actual existing bodies, never pull a car back
    if(bInside||!aInside&&bp-z.be>ap-z.ae+8)hold(a,seam,d,z.ae);
    else hold(b,seam,-d,z.be)
   }
  }
  return (key,from,to)=>{
   for(const q of limits.get(key)??[]){const u=(to.x-q.seam)*q.d,v=from?(from.x-q.seam)*q.d:-Infinity;if(u>q.entry&&u>v+1e-6)return false}
   return true
  }
 }
}
// The proved coastal turn shares the existing dry main carriageway.
// Reserve its actual oriented-body swept interval before either driver
// enters. This is local give-way, not a new light or a forced movement.
function coastTurnReservations(kind='coast'){
 // The original coastline and signed measured turn have independent
 // reservations. Only their already certified right-turn geometry is used.
 const accepts=turn=>!!turn?.[kind]&&(kind==='measured'||Number.isFinite(turn.entry));
 const states=new Map();let scope,lastNow=null;
 const extent=(b,x,y)=>Math.abs(x*b.c+y*b.s)*b.halfLength+Math.abs(-x*b.s+y*b.c)*b.halfWidth;
 const arc=(turn,body)=>{
  const {axis,d,x,y,radius:r}=turn,fx=axis?0:d,fy=axis?d:0,rx=axis?-d:0,ry=axis?0:d,heading=Math.atan2(fy,fx),side=localLane/2,begin=-side-r;
  const poses=[];
  for(let n=turn.entry;n<begin;n+=4)poses.push({...body,x:x+n*fx+side*rx,y:y+n*fy+side*ry,c:fx,s:fy});
  for(let k=0;k<=32;k++){const a=k*Math.PI/64,u=begin+r*Math.sin(a),v=side+r*(1-Math.cos(a));poses.push({...body,x:x+u*fx+v*rx,y:y+u*fy+v*ry,c:Math.cos(heading+a),s:Math.sin(heading+a)})}
  return poses
 };
 // Solve each exact separating-axis interval for the approaching car's
 // longitudinal centre. Only genuinely intersecting lanes are reserved.
 const conflictZone=(turn,poses,body,axis,d)=>{
  const vx=axis?0:d,vy=axis?d:0,bx=axis?body.x:turn.x,by=axis?turn.y:body.y;
  let entry=Infinity,exit=-Infinity;
  for(const a of poses){
   let lo=-Infinity,hi=Infinity;
   for(const [x,y] of [[body.c,body.s],[-body.s,body.c],[a.c,a.s],[-a.s,a.c]]){
    const offset=(bx-a.x)*x+(by-a.y)*y,speed=vx*x+vy*y,reach=extent(a,x,y)+extent(body,x,y)+4;
    if(Math.abs(speed)<1e-6){if(Math.abs(offset)>reach){lo=1;hi=0;break}continue;}
    let u=(-reach-offset)/speed,v=(reach-offset)/speed;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)break;
   }
   if(lo<=hi){entry=Math.min(entry,lo);exit=Math.max(exit,hi);}
  }
  return entry<=exit?{entry:entry-4,exit:exit+4}:null;
 };
 return (world,pending,previous,bodyAt,now,intents)=>{
  if(scope!==world||lastNow!==null&&now<lastNow){states.clear();scope=world}
  lastNow=now;
  const groups=new Map(),streets=[],blocked=new Map(),limits=new Map();
  for(const [key,wanted] of pending){
   const prior=previous.get(key);if(!prior||!persistentStreet(wanted))continue;
   const {car,body}=prior,intent=intents.get(key),raw=accepts(car.parkTurn)?car.parkTurn:
    accepts(intent)?intent:accepts(wanted.parkTurn)?wanted.parkTurn:null;
   if(!raw||body.level!=='surface')continue;
   // The measured entry margin is local reservation metadata only. Keep
   // the pre-existing rendered parkTurn object and all unrelated frames.
   const turn=kind==='measured'?{...raw,entry:Math.min(-localLane/2-raw.radius-4,-localLane-body.halfLength-8)}:raw;
   const main=1-turn.axis,right=turn.axis?-turn.d:turn.d,u=main?'y':'x',v=main?'x':'y';
   if(car.axis===main&&(body[u]-turn[u])*right-extent(body,main?0:1,main?1:0)>=localLane/2+turn.radius+4)continue;
   if(Math.abs(body[u]-turn[u])>360||Math.abs(body[v]-turn[v])>360)continue;
   const id=turn.x+':'+turn.y,rows=groups.get(id)??[];
   const at=(body[turn.axis?'y':'x']-turn[turn.axis?'y':'x'])*turn.d;
   rows.push({key,car,body,turn,prior,committed:accepts(car.parkTurn)||at>turn.entry+.01,wait:prior.heldSince??now});groups.set(id,rows);
  }
  for(const [id,state] of states)if(!groups.has(id)){
   if(state.key){state.key=null;state.released=now;}else if(now-state.released>2500)states.delete(id);
  }
  if(!groups.size)return ()=>true;
  const nodes=[...groups.values()].map(rows=>rows[0].turn);
  for(const [key,wanted] of pending){
   if(!persistentStreet(wanted))continue;
   const prior=previous.get(key),car=prior?.car??wanted;
   if(!nodes.some(n=>Math.abs(car.x-n.x)<=500&&Math.abs(car.y-n.y)<=500))continue;
   const body=prior?.body??bodyAt(car);if(body?.level==='surface')streets.push({key,car,body,prior});
  }
  for(const [id,rows] of groups){
   const state=states.get(id)??{key:null,released:-Infinity};
   if(state.key&&!rows.some(r=>r.key===state.key)){state.key=null;state.released=now;}
   const chosen=rows.find(r=>r.committed)??rows.find(r=>r.key===state.key)??rows.sort((a,b)=>a.wait-b.wait||a.key.localeCompare(b.key))[0];
   state.key=chosen.key;states.set(id,state);
   if(kind==='coast')for(const r of rows)if(r.key!==chosen.key&&!r.committed)blocked.set(r.key,r.turn);
   const {turn,body}=chosen,main=1-turn.axis,right=turn.axis?-turn.d:turn.d,u=main?'y':'x',v=main?'x':'y',poses=arc(turn,body),mainRows=[];
   // Check the actual full receiving swept body before an uncommitted long
   // measured turn enters; a short predecessor may still occupy that lane.
   const exitBlocked=r=>{
    if(kind!=='measured'||r.committed||r.body.halfLength<110)return false;
    const t=r.turn,m=1-t.axis,d=t.axis?-t.d:t.d,u=m?'y':'x',p=r===chosen?poses:arc(t,r.body);
    return streets.some(q=>q.key!==r.key&&q.car.axis===m&&q.car.d===d&&(q.body[u]-t[u])*d>0&&p.some(a=>overlap(a,q.body)))
   };
   const blockedExit=exitBlocked(chosen);
   for(const r of rows)if(r===chosen?blockedExit:exitBlocked(r))blocked.set(r.key,r.turn);
   for(const row of streets){
    const {car,body:b}=row,d=car.d;
    if(rows.some(r=>r.key===row.key)||car.axis!==main||Math.abs(d)!==1||Math.abs(main?b.s:b.c)<.9||Math.abs(b[v]-turn[v])>100||
       kind==='measured'&&d!==-right)continue;
    const position=(b[u]-turn[u])*d;if(Math.abs(position)>500)continue;
    const z=conflictZone(turn,poses,b,main,d);if(!z||position>=z.exit)continue;
    if(kind==='measured'){
     // The ordinary measured junction already handles bodies inside
     // its crossing. Extend its approach only when the actual turn
     // sweep also conflicts with a fully lawful opposing STOP-line hull.
     const stop=-localLane-12-extent(b,main?0:1,main?1:0);
     if(!(z.entry<stop&&stop<z.exit))continue;
    }
    mainRows.push({row,d,position,z,inside:!!row.prior&&position>z.entry+1e-6});
   }
   if(kind==='measured'&&mainRows.length)for(const r of rows)if(r.key!==chosen.key&&!r.committed)blocked.set(r.key,r.turn);
   const occupied=mainRows.some(r=>r.inside),cooling=!chosen.committed&&now-state.released<2500&&mainRows.length>0;
   if(!chosen.committed&&(occupied||cooling))blocked.set(chosen.key,chosen.turn);
   // A waiting turn must get one gap under a continuous main-road stream.
   // Cars already physically inside retain the right to finish.
   const reserve=chosen.committed||!blockedExit&&!cooling&&(!occupied||now-chosen.wait>=3000);
   if(reserve)for(const r of mainRows)if(!r.inside){const list=limits.get(r.row.key)??[];list.push({u,origin:turn[u],d:r.d,...r.z});limits.set(r.row.key,list);}
  }
  return (key,from,to)=>{
   const hold=blocked.get(key);
   if(hold){const axis=hold.axis?'y':'x',p=(to[axis]-hold[axis])*hold.d,old=from?(from[axis]-hold[axis])*hold.d:-Infinity;
    if(p>hold.entry&&p>old+1e-6)return false;}

   for(const l of limits.get(key)??[]){const p=(to[l.u]-l.origin)*l.d,old=from?(from[l.u]-l.origin)*l.d:-Infinity;
    if(p>l.entry&&p<l.exit&&p>old+1e-6)return false;}
   return true
  }
 }
}
export const ordinaryRoadClosureContract=1;
export function createAmbientMotion(){
 const previous=new Map(),reserveRebuiltJunctions=rebuildJunctionReservations(),reserveAvenue=avenueOpposingReservations(),reserveExpress=nativeExpressMergeReservations(),reserveExpressOpposing=nativeExpressOpposingReservations(),reserveCoast=coastTurnReservations(),reserveMeasuredTurn=coastTurnReservations('measured');
 let lastTime=null,scope=null,lastView=null;
 return (actors,now,{world,footprint,solid=[],busPriority=[],canAdvance=()=>true,isVisible=()=>false,viewport=null,panic=null,aidStops=null,berths=[],resumeGround=null,closurePermit=()=>true,contactStop=null,projectSolid=null}={})=>{
  if(world!==scope){previous.clear();lastTime=null;lastView=null;scope=world}
  if(typeof footprint!=='function')return [];
  const visible=(car,body)=>isVisible(car)||persistentStreet(car)&&bodyInView(viewport,body);
  if(!Number.isFinite(now)){
   // No clock means no motion or new nominal actors, not that the visible
   // metal vanished. Keep only already committed ordinary street cars;
   // a timetable bus, another scene, or hidden traffic is never invented.
   lastTime=null;
   // A loaded view can move or resize while the road clock is unavailable.
   // Carry its last actually displayed bounds into recovery, but do not
   // turn a first-ever cold view into an already exposed street.
   if(lastView&&viewport&&[viewport.left,viewport.right,viewport.top,viewport.bottom].every(Number.isFinite)&&viewport.left<viewport.right&&viewport.top<viewport.bottom)
    lastView={left:viewport.left,right:viewport.right,top:viewport.top,bottom:viewport.bottom};
   const frozen=[];
   for(const [key,{car,body}] of previous){
    if(persistentStreet(car)){
     if(visible(car,body))frozen.push({...car,stopped:true,brake:true,...(key===contactStop?{hazard:true}:{})});
     else previous.delete(key);
    }
   }
   return frozen;
  }
  const oldView=lastView;
  lastView=viewport&&{left:viewport.left,right:viewport.right,top:viewport.top,bottom:viewport.bottom};
  const dt=lastTime===null?0:Math.max(0,Math.min(.20,(now-lastTime)/1000));
  lastTime=now;
  // Keep the front and rear of a vertical vehicle on the lower deck
  // while either end is beneath the expressway. Only ambient pairs
  // use this projection. Render visibility still uses the centre.
  const bodyAt=car=>{
   const b=footprint(car);
   if(!b||!/^v[0-9]/.test(car.route)||Math.abs(b.s)<.98)return b;
   const t=world?.at?.(b.x,b.y);
   if(!t?.network?.tunnel||!t.avenue||t.avenue.tram||
      Math.abs(b.x-t.x-420)>=2*localLane)return b;
   const reach=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
   if(Math.abs(b.y-t.y-rail.mid)>=express.half+reach)return b;
   return {...b,portal:true}
  };
  // A vertical queue is continuous across the portal. A crossing
  // express lane never shares the portal, even for a long vehicle.
  const adjacent=(b,o)=>{
   if(!o||!b||!(b.portal||o.portal))return o;
   const other=b.portal?o:b;
   if(/^a[0-9]/.test(other.route)&&Math.abs(other.c)>.98)return {...o,level:'separate'};
   if(/^v[0-9]/.test(other.route)&&Math.abs(other.s)>.98&&b.level!==o.level)return {...o,level:b.level};
   return o
  };
  const neighbor=(b,o,actor)=>padded(b,b,adjacent(b,projectSolid?projectSolid(actor,b,o)??o:o));
  const boxes=blockedBerths(berths,solid);
  const pending=new Map(),output=[];
  for(const wanted of actors){
   if(!wanted.route){output.push(wanted);continue}
   // A local contact is evidence of a body already rendered, not a
   // permit to materialise a new ordinary vehicle on a cold/resynced pane.
   if(wanted.route===contactStop&&persistentStreet(wanted)&&!previous.has(wanted.route))continue;
   // Clearance extrapolates when a timetable ends. For a visible
   // street vehicle use its last rendered pose below, and never
   // introduce an extrapolated vehicle that was not on screen.
   if(resumeGround&&wanted.unscheduled&&streetRoute.test(wanted.route)&&!previous.has(wanted.route))continue;
   if(!previous.has(wanted.route)){
    const turn=parkApproach(world,wanted,null,true,bodyAt);
    if(turn?.coastBlocked||turn?.at>=-120||turn?.coast&&turn.at>=turn.entry)continue;
   }
   if(!pending.has(wanted.route))pending.set(wanted.route,wanted)
  }
  // A real impact holds the last rendered pose, even when the timetable
  // sample has moved offscreen. Keep the hull in the normal obstacle list.
  if(aidStops?.size)for(const [key,entry] of previous){
   if(aidStops.has(key)&&!entry.car.bus)pending.set(key,entry.car);
  }
  // The upstream analytic slot may already be far beyond the actual
  // body which just made local contact. Retain the last accepted object
  // at its true position for the existing presentation stop interval.
  const contacted=previous.get(contactStop);
  if(contacted&&persistentStreet(contacted.car))pending.set(contactStop,contacted.car);
  // Continue a delayed street queue after its last timetable sample.
  const clearing=new Set(),closureClearing=closurePermit.inside?new Set():null,coastIntents=new Map(),measuredIntents=new Map();
  if(resumeGround)for(const [key,entry] of previous){
   const {car,body}=entry;
   if(key===contactStop&&persistentStreet(car))continue;
   const turn=car.parkTurn||parkApproach(world,car,body),certifiedTurn=turn?.measured||turn?.coast;
   const divert=turn&&(turn.coast?turn.at>=turn.approach:turn.at>=-localLane/2-turn.radius-(certifiedTurn?52:0));
   if(divert&&turn.coast)coastIntents.set(key,turn);
   if(turn?.measured)measuredIntents.set(key,turn);
   const targetSlot=pending.get(key);
   // Do not drag a real already-committed car back to the nominal closure
   // bar or freeze it on the closed segment. Use only the existing legal
   // local continuation, still subject to the full collision/road rules.
   const clearClosure=closureClearing&&persistentStreet(car)&&
    (closurePermit.inside(car,body)||entry.closureClearing&&closurePermit.exitNearby?.(car,body))&&
    (!targetSlot||targetSlot.unscheduled||targetSlot.brake||
     (targetSlot.x-car.x)*body.c+(targetSlot.y-car.y)*body.s<=.001);
   if((pending.has(key)&&!pending.get(key).unscheduled&&!divert&&!clearClosure)||Math.abs(car.d)!==1||!visible(car,body)||
      !streetRoute.test(key)||
      (body.level!=='surface'&&!(body.level==='underpass'&&car.axis===1&&world?.at?.(car.x,car.y)?.network?.tunnel)))continue;
   // Timetable IDs can be negative. Keep delayed, visible traffic rolling
   // even after its nominal sample has left the loaded blocks.
   clearing.add(key);if(clearClosure)closureClearing.add(key);
   const along=car.axis?'y':'x',pos=car[along]+car.d*Math.min(30,dt*245);
   const pose=curvedQueuePose(world,car,pos)??{[along]:pos,angle:car.axis?car.d*Math.PI/2:car.d>0?0:Math.PI};
   let next=pose;
   if(divert&&car.axis===turn.axis){
    const at=(turn.axis?car.y-turn.y:car.x-turn.x)*turn.d,begin=-localLane/2-turn.radius;
    // Reach the tangent first; never advance more than the existing 30
    // unit recovery budget on a slow render or snap directly to the arc.
    next=certifiedTurn&&at<begin?{[along]:car[along]+car.d*Math.min(30,dt*245,begin-at),angle:car.angle}:
     parkTurnStep(turn,car,dt)
   }
   const target={...car,...next,brake:false,stopped:false};
   // The legacy straight-only callback rejects every bend. The surveyed
   // continuation now has a heading and a fresh full hull sweep there.
   const before=world?.at?.(car.x,car.y),after=world?.at?.(target.x,target.y);
   const surveyed=(before?.place?.bend||after?.place?.bend||before?.avenue||after?.avenue);
   const pass=dt>0&&(surveyed?sweptDriveGround({...car,heading:car.angle},{...target,heading:target.angle},(x,y,a)=>{
    const t=world.at(x,y);
    // At a grade separation only the perpendicular spine runs below
    // ground. The horizontal express lanes continue on the surface.
    const deck=car.axis===0&&/^a[0-9]/.test(key)&&t?.avenue&&!t.avenue.tram&&
     Math.abs(Math.sin(a))<.1&&Math.abs(y-t.y-rail.mid)+body.halfWidth<=express.half;
    const below=car.axis===1&&/^v[0-9]/.test(key)&&t?.network?.tunnel&&t.network.spine&&
     Math.abs(Math.sin(a))>.98&&Math.abs(x-t.x-420)+body.halfWidth<=2*localLane;
    return t&&!t.lake&&(!t.network?.tunnel||deck||below)&&
     clearDriveHull(world,[body.halfLength,body.halfWidth],x,y,a)
   }):resumeGround(car,target,body));
   pending.set(key,pass?target:{...car,stopped:true,brake:true});
  }
  // Unlit T junctions have no entry in the signal map. Give traffic
  // already in the junction priority without inventing a light cycle.
  const giveWay=new Map();
  function approach(car){
   if(!car?.route||!world?.at||!(/^[hv][0-9]/.test(car.route)))return canAdvance;
   let t=world.at(car.x,car.y);
   if(!t?.network?.closed){
    // A coach can reach the give-way bar while its centre is still
    // in the previous block. Check the next tile before the crossing.
    if(!t||car.axis!==1||car.parkTurn||Math.abs(car.d)!==1)return canAdvance;
    const edge=t.y+(car.d>0?560+t.dy:0);
    if((edge-car.y)*car.d>92)return canAdvance;
    const next=world.at(car.x,edge+car.d);
    if(next?.network?.closed!==car.d)return canAdvance;
    t=next
   }
   if(!giveWay.has(t)){
    const node={signal:true,x:t.x+420,y:t.y+280+t.dy,bars:[232,158],widths:[72,72]};
    // A continuous stream on the main road can otherwise starve
    // the terminating lane. Leave one gap after a three-second wait.
    // On a short link from a tracked busy crossing, protect the
    // first four units of the side street's launch. Otherwise a slow
    // first step can restart its three-second wait every cycle.
    const trackedFeeder=()=>{
     const dir=t.network.closed;
     const upstream=world.at(node.x,t.y+(dir<0?561+(t.dy||0):-1));
     if(!upstream?.avenue?.tram&&!upstream?.fourLane)return false;
     const bar=roadSignalGround(upstream);
     if(!isVisible(bar))return false;
     // At an ordinary four-lane junction only reserve a launch when
     // both the feeder and the upstream approach are being tracked.
     return upstream.avenue?.tram||isVisible(node)&&
      isVisible({x:bar.x,y:bar.y-dir*bar.bars[1]})
    };
    const waiting=[...previous.values()].some(({car:c,body,heldSince})=>{
     if(c.axis!==1||c.d!==t.network.closed||c.parkTurn||Math.abs(c.x-node.x)>72)return false;
     const front=(c.y-node.y)*c.d+body.halfLength;
     return front>=-node.bars[1]-12&&front<=-node.bars[1]&&
      (heldSince!=null&&now-heldSince>=3000||front > -node.bars[1]-4+1e-6&&trackedFeeder())
    });
    // When a through vehicle cannot obtain a full-length exit gap
    // between right turners, leave it one turn. The three-second
    // yield above remains in force for a waiting side street.
    const mainWaiting=!waiting&&[...previous.values()].some(({car:c,body,heldSince})=>{
     // Outside the tracked area an ordinary timetable slot can expire
     // before it takes the gap. Never hold the feeder for such a slot.
     if(!c.bus&&(!isVisible(c)||!isVisible(node)))return false;
     if(c.axis!==0||c.d!==-t.network.closed||c.parkTurn||
        heldSince==null||now-heldSince<6000||Math.abs(c.y-node.y)>72)return false;
     const front=(c.x-node.x)*c.d+body.halfLength;
     return front>=-node.bars[0]-12&&front<=-node.bars[0]
    });
    giveWay.set(t,ordinaryApproachGuard(new Map([[t,{node,lights:[waiting?0:2,mainWaiting?0:2]}]])))
   }
   return giveWay.get(t)
  }
  const rebuiltGrant=reserveRebuiltJunctions(world,pending,previous,bodyAt,now),coastGrant=reserveCoast(world,pending,previous,bodyAt,now,coastIntents),measuredGrant=reserveMeasuredTurn(world,pending,previous,bodyAt,now,measuredIntents);
  const avenueGrant=reserveAvenue(world,pending,previous,bodyAt),expressGrant=reserveExpress(world,pending,previous,bodyAt),expressOpposingGrant=reserveExpressOpposing(world,pending,previous,bodyAt);
  const committed=[],unmoved=new Map();
  for(const [key,entry] of previous){
   if(!pending.has(key)&&!((entry.held||persistentStreet(entry.car))&&visible(entry.car,entry.body)))continue;
   unmoved.set(key,entry.body)
  }
  const sample=[...pending].sort(([a,va],[b,vb])=>{
   const A=previous.get(a),B=previous.get(b);
   return Number(!!B)-Number(!!A)||(A?.since??now)-(B?.since??now)||
    Number(!!va.brake)-Number(!!vb.brake)||(a<b?-1:a===b?0:1)
  });
  const nextFrame=new Map();
  for(const [key,wanted] of sample){
   const entry=previous.get(key),current=entry?.car;
   if(entry&&key===contactStop&&persistentStreet(current)){
    // Do not move toward the upstream frozen target, replace an owner,
    // or let surrounding bodies ignore the car at its actual position.
    unmoved.delete(key);
    const car={...current,stopped:true,brake:true,hazard:true};
    output.push(car);committed.push({from:entry.body,to:entry.body});
    nextFrame.set(key,{...entry,car,held:true,heldSince:now,speed:0});
    continue
   }
   const wantedBody=bodyAt(wanted);
   // A transient incomplete nominal pose cannot remove an already drawn car.
   if(!wantedBody){if(!(persistentStreet(current)&&visible(current,entry.body)))unmoved.delete(key);continue}
   unmoved.delete(key);
   const rule=approach(current??wanted);
   const keepClear=boxes.length&&wanted.axis===0&&wanted.d===-1&&/^h[0-9]/.test(key)
    ?boxes.filter(box=>!entry||box.signalProbe===null&&entry.body.x-entry.body.halfLength>box.x+box.halfLength):[];
   // The bus sweeps across the eastbound lane before joining the
   // northbound lane. Hold only approaching bumpers outside that turn.
   for(const q of berths){
    if(!q.campusEast||!q.turn||wantedBody.level!=='surface')continue;
    const b=entry?.body??wantedBody;
    const east=wanted.axis===0&&wanted.d===1&&/^h[0-9]/.test(key)&&Math.abs(b.y-q.y-112)<34;
    const north=wanted.axis===1&&wanted.d===-1&&/^v[0-9]/.test(key)&&Math.abs(b.x-q.x+164)<34;
    if(east&&(!entry||b.x+b.halfLength<q.x-320)||north&&(!entry||b.y-b.halfLength>q.y+148))
     keepClear.push({signalProbe:null,x:q.x-200,y:q.y+24,c:1,s:0,halfLength:120,halfWidth:124,level:'surface'});
   }
   if(!entry){
    // The visibility callback in the renderer follows the live camera.
    // Compare the previous snapshot rather than consulting that closure twice.
    if(persistentStreet(wanted)&&world?.at?.(wanted.x,wanted.y)&&alreadyExposed(oldView,lastView,wantedBody,
       dt*ambientLimit(wanted,world)))continue;
    // A missed timetable slot must wait outside the crossing.
    // No signal guard exists for the two decks of an overpass.
    if(previous.size&&visible(wanted,wantedBody)&&/^[av][0-9]/.test(key)){
     const b=wantedBody;
     const extent=wanted.axis?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:
      Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
     let t=world?.at?.(b.x,b.y);
     // A coach can straddle the next block while its rear remains
     // in the crossing. Check either end near a block boundary.
     if(wanted.axis&&t&&!t.network?.tunnel){
      if(b.y-t.y<extent)t=world.at(b.x,b.y-extent);
      else if(b.y+extent>=t.y+560+(t.dy||0))t=world.at(b.x,b.y+extent)
     }
     if(t?.network?.tunnel&&t.avenue&&!t.avenue.tram){
      const n=roadSignalGround(t);
      if(Math.abs(wanted.axis?b.y-n.y:b.x-n.x)<n.bars[wanted.axis]+extent)continue
     }
    }
    // A long vehicle may first be sampled in its curb dwell, too close
    // to pass the waiting pedestrian. Admit it once back in its lane.
    if(wanted.bus&&wantedBody.level==='surface'&&wanted.axis===0&&wanted.d===-1&&/^h[0-9]/.test(key)&&
       berths.some(q=>q.campusNorthwest&&Math.abs(wantedBody.x-q.x)<520&&
        wantedBody.y>q.y+10&&wantedBody.y<q.y+39))continue;
    // Keep new traffic out of the final two westbound blocks while
    // the scheduled bus approaches. Existing vehicles keep moving.
    if(wantedBody.level==='surface'&&wanted.axis===0&&wanted.d===-1&&/^h[0-9]/.test(key)&&
       berths.some(q=>(q.campusEast||q.campusNorthwest)&&q.arriving&&wantedBody.x>=q.x-200&&wantedBody.x<q.x+1600&&
        Math.abs(wantedBody.y-q.y-40)<34))continue;
    // A not-yet-visible nominal actor may wait to spawn; a rendered actor
    // below is never moved backward or removed to make space.
    // A delayed queue sample may first appear at a red light with
    // its tail across the door. Probe the westbound bumper path
    // past the stop bar. Never relocate an already rendered vehicle.
    const blocked=keepClear.some(box=>{
     if(!overlap(wantedBody,box))return false;
     if(box.signalProbe===null)return true;
     const front={...wantedBody,x:box.signalProbe+156,halfLength:0,halfWidth:0};
     return !canAdvance(wanted,front,{...front,x:box.signalProbe-200});
    });
    // A coach may reach a side street before the tail has cleared the
    // preceding signal. The local give-way rule is additional, never a
    // substitute for the signal's full-length entry reservation.
    const arriving=previous.size>0&&visible(wanted,wantedBody);
    const obstaclesAtEntry=[...solid,...unmoved.values()];
    if(blocked||
       persistentStreet(wanted)&&(!closurePermit(wanted,null,wantedBody)||!dryAmbientStreet(world,null,wantedBody))||
       backgroundBus(wanted)&&backgroundBusNoDryExit(world,wanted,wantedBody)||
       wanted.underpassSlot&&!underpassGround(world,null,wantedBody)||
       !ordinaryRebuildRoad(world,key,wanted.bus&&!backgroundBus(wanted),wantedBody,wantedBody)||
       backgroundBus(wanted)&&!backgroundBusGround(world,null,wantedBody)||
       !avenueGrant(key,null,wantedBody)||!expressGrant(key,null,wantedBody)||!expressOpposingGrant(key,null,wantedBody)||!coastGrant(key,null,wantedBody)||!measuredGrant(key,null,wantedBody)||
       !rebuiltGrant(key,wanted,null,wantedBody,obstaclesAtEntry,committed)||
       rule.admit&&!rule.admit(wanted,wantedBody,obstaclesAtEntry,committed,arriving)||
       rule!==canAdvance&&canAdvance.admit&&!canAdvance.admit(wanted,wantedBody,obstaclesAtEntry,committed,arriving)||
       [...unmoved.values()].some(b=>taperConflict(wantedBody,b)||taperConflict(b,wantedBody))||
       committed.some(q=>taperConflict(wantedBody,q.to)||taperConflict(q.to,wantedBody))||
       solid.some(b=>overlap(wantedBody,neighbor(wantedBody,b,wanted)))||
       busPriority.some(group=>group.some(b=>!b.extended&&(!b.departureOnly||!crossing(wantedBody,b))&&overlap(wantedBody,b)))||
       [...unmoved.values()].some(b=>overlap(wantedBody,neighbor(wantedBody,b)))||
       committed.some(q=>mayRelativePass(wantedBody,wantedBody,q)&&passing(wantedBody,wantedBody,q.from,neighbor(wantedBody,q.to))))continue;
    const spawned={...wanted,spin:Number.isFinite(wanted.spin)?wanted.spin:0};
    output.push(spawned);committed.push({from:wantedBody,to:wantedBody});
    nextFrame.set(key,{car:spawned,body:wantedBody,since:now,held:false,speed:wanted.stopped?0:Math.max(130,ambientLimit(wanted,world))});continue
   }
   if(aidStops?.has(key)&&!current.bus){
    const car={...current,stopped:true,brake:true,hazard:true};
    output.push(car);committed.push({from:entry.body,to:entry.body});
    nextFrame.set(key,{...entry,car,held:true,heldSince:now,speed:0});
    continue;
   }
   const dx=wanted.x-current.x,dy=wanted.y-current.y,da=angleBetween(current.angle,wanted.angle);
   // No snap to a newly clipped queue or a far-away nominal position.
   const back=dx*entry.body.c+dy*entry.body.s;
   const nominal=Math.hypot(wanted.x-(entry.wx??current.x),wanted.y-(entry.wy??current.y))/Math.max(dt,1e-6);
   const scare=typeof panic==='function'?panic(current,now):null;
   const street=/^[hva][0-9]/.test(key);
   // The resumed target is relative to the current pose. Differencing
   // consecutive targets feeds the last slow step back as a speed cap.
   const freeSpeed=clearing.has(key)&&!wanted.parkTurn&&!world?.at?.(current.x,current.y)?.network?.closed?210:70;
   const cruise=Math.min(ambientLimit(wanted,world),Math.max(street&&back>45?230:freeSpeed,nominal||130))*(scare?.scale||1);
   const resume=!!entry.held||(entry.speed??0)<cruise;
   const speed=resume?rampSpeed(entry.held?0:(entry.speed??0),cruise,dt,scare?TRAFFIC_ACCEL*1.35:street?270:TRAFFIC_ACCEL):cruise;
   const ratio=Math.min(1,dt*speed/Math.max(1e-7,Math.hypot(dx,dy)),dt*2.4/Math.max(1e-7,Math.abs(da)));
   const wantedStep=dt===0||back<-.01?0:ratio;
   const lane=wanted.parkTurn?null:verticalLaneInterpolator(world,current,wanted);
   const at=f=>{
    if(f===0)return current;
    if(f===1)return wanted;
    return {...wanted,...(wanted.parkTurn?{axis:current.axis,d:current.d}:{}),x:current.x+f*dx,y:current.y+f*dy,angle:current.angle+f*da,...lane?.(f)}
   };
   let accepted=wantedStep,pose=at(accepted),body=bodyAt(pose)??entry.body;
   const obstacles=[...solid,...keepClear,...unmoved.values()];
   // A driver already occupying the certified path must be able to clear
   // it, rather than being frozen in front of the approaching bus.
   const longBus=current.bus&&entry.body.halfLength>=110;
   const reserving=busPriority.map(group=>group.filter(b=>
    (!b.departureOnly||longBus&&b.longCrossing)&&near(entry.body,b,55)&&crossing(entry.body,b)))
    .filter(group=>group.length&&!group.some(b=>overlap(entry.body,b)));
   const signalActor=clearing.has(key)&&wanted.bus?{...wanted,bus:false}:wanted;
   const clear=b=>{
    if(persistentStreet(wanted)&&(!closurePermit(current,entry.body,b)||!dryAmbientStreet(world,entry.body,b)))return false;
    if((current.underpassSlot||wanted.underpassSlot)&&!underpassGround(world,entry.body,b))return false;
    if(!ordinaryRebuildRoad(world,key,wanted.bus&&!backgroundBus(wanted),entry.body,b)||
       backgroundBus(wanted)&&!backgroundBusGround(world,entry.body,b))return false;
    if(obstacles.some(o=>taperConflict(b,o))||committed.some(q=>taperConflict(b,q.to)))return false;
    const paddedObstacles=[];
    for(const o of obstacles)if(mayContactSweep(entry.body,b,o))paddedObstacles.push(neighbor(b,o,current));
    return avenueGrant(key,entry.body,b)&&expressGrant(key,entry.body,b)&&expressOpposingGrant(key,entry.body,b)&&coastGrant(key,entry.body,b)&&measuredGrant(key,entry.body,b)&&rebuiltGrant(key,current,entry.body,b,obstacles,committed)&&
     rule(signalActor,entry.body,b,obstacles,committed)&&
     (!closureClearing?.has(key)||rule===canAdvance||canAdvance(signalActor,entry.body,b,obstacles,committed))&&
     !roadVehicleContact(paddedObstacles,entry.body,b)&&
     !reserving.some(group=>group.some(q=>passing(entry.body,b,q,q)))&&
     !committed.some(q=>mayRelativePass(entry.body,b,q)&&passing(entry.body,b,q.from,neighbor(b,q.to)));
   };
   // Leave a little bumper gap on contact. Bounded search with no tunneling
   // and collision consumers use precisely this accepted pose this frame.
   if(accepted>0&&!clear(body)){
    let lo=0,hi=accepted;
    for(let k=0;k<7;k++){
     const mid=(lo+hi)/2,probe=bodyAt(at(mid));
     if(probe&&clear(probe))lo=mid;else hi=mid
    }
    accepted=lo;pose=at(accepted);body=bodyAt(pose)??entry.body;
   }
   const travel=Math.hypot(pose.x-current.x,pose.y-current.y);
   let held=accepted+1e-7<wantedStep||wantedStep===0&&dt>0&&Math.hypot(dx,dy)>.1||travel<1e-4&&(wanted.stopped||wanted.brake);
   const stuckFor=held?now-(entry.heldSince??entry.since??now):0;
   // Ambient deadlock breaker: after 7s behind a non-signal stall, creep
   // sideways or ease forward. Scheduled red-light stops stay untouched.
   if(held&&!/^[hva][0-9]/.test(key)&&!clearing.has(key)&&stuckFor>=7000&&!wanted.stopped){
    const bodyNow=bodyAt(pose)??entry.body;
    let freed=null;
    for(const side of [1,-1,0]){
     const creep=side===0
      ?{...pose,x:pose.x+bodyNow.c*10,y:pose.y+bodyNow.s*10}
      :{...pose,x:pose.x-bodyNow.s*side*12,y:pose.y+bodyNow.c*side*12};
     const probe=footprint(creep);
     if(probe&&creepInLane(world,wanted,probe)&&clear(probe)){freed={pose:creep,body:probe};break}
    }
    if(freed){pose=freed.pose;body=freed.body;held=false}
   }
   const spin=rollWheelSpin(current.spin,current,pose);
   const stopped=!!wanted.stopped||held&&Math.hypot(pose.x-current.x,pose.y-current.y)<1e-4;
   const car=held?{...pose,brake:true,spin,stopped,hazard:!!scare,panicCue:scare?.cue}:{...pose,spin,stopped:!!wanted.stopped&&Math.hypot(pose.x-current.x,pose.y-current.y)<1e-4,hazard:!!scare,panicCue:scare?.cue,brake:!!wanted.brake};
   output.push(car);committed.push({from:entry.body,to:body});
   nextFrame.set(key,{car,body,clearing:clearing.has(key),closureClearing:!!closureClearing?.has(key),held:!!held,since:held?(entry.held?entry.since:now):now,heldSince:held?(entry.heldSince??entry.since??now):null,cruise,speed:held?0:speed,wx:wanted.x,wy:wanted.y})
  }
  // A blocked, visible vehicle doesn't vanish just because its nominal
  // clock position left the pane. It remains occupied, stopped, and can
  // rejoin if its route sample becomes reachable again.
  for(const [key,body] of unmoved){
   const e=previous.get(key);
   if((e.held||persistentStreet(e.car))&&visible(e.car,body)){
    const car={...e.car,brake:true,stopped:true};
    output.push(car);nextFrame.set(key,persistentStreet(e.car)?{...e,car,body,held:true,heldSince:e.heldSince??now,speed:0}:{...e,car,body})
   }
  }
  previous.clear();for(const [key,entry] of nextFrame)previous.set(key,entry);
  return output;
 };
}
