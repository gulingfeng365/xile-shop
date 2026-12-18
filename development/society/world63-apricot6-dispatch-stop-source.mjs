// One disabled Apricot 6 dispatch evidence source. It observes frame progression
// from the existing bus simulator on an isolated server tick, not browser paint.
// No seat creation, charge, passenger landing, public endpoint or DB migration.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {resumableLine} from '../../site/city2d-bus-continuation.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {roadVehicleFootprint,streetBusStandingPoint,stationaryRoadOverlap,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {blocker} from '../../site/city2d-geometry.js';

const natural=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const finiteBody=b=>['surface','underpass','elevated'].includes(b?.level)&&
 [b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0;
const has=(r,x,y)=>[r?.left,r?.right,r?.top,r?.bottom].every(Number.isFinite)&&
 x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
const exactPose=(a,b)=>a?.route===b.route&&a.cycle===b.cycle&&a.stopped===true&&a.atStop===b.atStop&&
 a.nextStop===b.nextStop&&Math.hypot(a.x-b.x,a.y-b.y)<.001&&
 Math.abs(a.angle-b.angle)<.001&&a.doorX===b.doorX&&a.doorY===b.doorY;
const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const identity=['uid','cid','generation','worldEpoch','topologyVersion','receiptId','vehicleId','boardedCycle','arrivalCycle','stop','clockRevision','motionMs','worldMs'];
const same=(a,b,keys)=>keys.every(k=>Object.hasOwn(a,k)&&a[k]===b?.[k]);

export function makeApricot6DispatchStopSource({enabled=false,owner,route,world,worldEpoch,topologyVersion,
 readPinnedDispatchClock,readSameTickTraffic,readCommittedSeatedMotion,now=()=>performance.now()}={}){
 const active=enabled===true&&owner&&typeof owner==='object'&&route?.key===resumableLine&&!!world?.at&&
  key(worldEpoch)&&key(topologyVersion)&&[readPinnedDispatchClock,readSameTickTraffic,readCommittedSeatedMotion].every(x=>typeof x==='function');
 let previous=null,movement=null,dock=null,fresh=null,seq=0;
 const clear=()=>{previous=movement=dock=fresh=null;return false};
 async function tick(caller){
  if(!active||caller!==owner)return false;
  const request=++seq;fresh=null;
  const receivedAt=now();if(!Number.isFinite(receivedAt)||receivedAt<0)return clear();
  const raw=await readPinnedDispatchClock(owner);
  let time;try{time=admittedWorldClock(raw?.clock,{dual:true})}catch{return request===seq?clear():false}
  if(request!==seq)return false;
  if(raw.owner!==owner||raw.worldEpoch!==worldEpoch||raw.topologyVersion!==topologyVersion||
     time.protocol!==dualPhaseV1||time.paused)return clear();
  const ground=world.busGroundRevision?.()??0,velocityPhase=time.motionMs;
  const pose=apricotBusAt(velocityPhase,route);
  if(!pose)return clear();
  const hull=roadVehicleFootprint(pose),area={x:pose.x,y:pose.y,r:hull&&Math.hypot(hull.halfLength,hull.halfWidth)};
  if(!Number.isFinite(area.r))return clear();
  const pin={worldEpoch,topologyVersion,clockRevision:time.revision,motionMs:velocityPhase,worldMs:time.worldMs,groundRevision:ground};
  const obs=await readSameTickTraffic(owner,Object.freeze({...pin}),Object.freeze(area));
  if(request!==seq)return false;
  if((world.busGroundRevision?.()??0)!==ground||obs?.owner!==owner||obs.source!=='isolated-authoritative-local-traffic'||
     obs.complete!==true||!same(obs,pin,Object.keys(pin))||!natural(obs.frameRevision)||!natural(obs.blockerRevision)||
     !Array.isArray(obs.bodies)||!obs.bodies.every(finiteBody)||
     !has(obs.coverage,pose.x-area.r,pose.y-area.r)||!has(obs.coverage,pose.x+area.r,pose.y+area.r))return clear();
  const awake=previous&&previous.pin.clockRevision===pin.clockRevision&&previous.pin.groundRevision===ground&&
   pin.motionMs>previous.pin.motionMs&&pin.motionMs-previous.pin.motionMs<=500&&pin.worldMs>=previous.pin.worldMs&&
   obs.frameRevision>previous.frameRevision&&obs.blockerRevision>=previous.blockerRevision;
  if(!awake){movement=null;dock=null;}
  const surface=obs.bodies.filter(b=>b.level==='surface'&&!(b.kind==='bus'&&b.route===resumableLine&&delta(b,pose)<.01));
  if(surface.some(b=>stationaryRoadOverlap({...hull,level:'surface'},b)))return clear();
  const frame={pose,pin,frameRevision:obs.frameRevision,blockerRevision:obs.blockerRevision};
  if(!pose.stopped){
   if(awake&&!previous.pose.stopped&&pose.cycle===previous.pose.cycle&&pose.nextStop===previous.pose.nextStop&&delta(pose,previous.pose)>.01)
    movement={cycle:pose.cycle,to:pose.nextStop,at:velocityPhase};
   previous=frame;dock=null;return false
  }
  const door=streetBusAccess(pose,'公交'),foot=streetBusStandingPoint(pose,door);
  if(!door||door.side!==1||!foot||!has(obs.coverage,foot.x,foot.y)||
     !has(obs.coverage,door.thresholdX,door.thresholdY)){previous=frame;dock=null;return false}
  const walkable=(x,y)=>!blocker('street',x,y,world,true);
  // A correctly stopped vehicle may still be physically impossible to leave.
  // Hold pending rather than treating an incomplete path as a usable door.
  if(!visibleStreetBusBoarding(pose,pose,foot.x,foot.y,{walkable,bodies:obs.bodies})){
   previous=frame;dock=null;return false
  }
  const arrivalCycle=movement&&movement.cycle+(route.stations[0].name===movement.to?1:0);
  if(!dock&&awake&&movement?.to===pose.atStop&&arrivalCycle===pose.cycle&&
     velocityPhase-movement.at<=500&&!previous.pose.stopped)dock={first:velocityPhase,pose};
  if(dock&&awake&&exactPose(dock.pose,pose)&&velocityPhase-dock.first>=80)
   fresh={...frame,receivedAt,bodies:obs.bodies.map(b=>({...b}))};
  previous=frame;
  return !!fresh
 }

 async function readAuthoritativeExitFrame(expected){
  const proof=fresh;
  const still=()=>proof&&Number.isFinite(now())&&now()>=proof.receivedAt&&now()-proof.receivedAt<250;
  if(!active||!still()||!expected||expected.worldEpoch!==worldEpoch||expected.topologyVersion!==topologyVersion||
     expected.vehicleId!==resumableLine||expected.stop!==proof.pose.atStop||expected.arrivalCycle!==proof.pose.cycle||
     !same(expected,proof.pin,['clockRevision','motionMs','worldMs']))return null;
  const seat=await readCommittedSeatedMotion(owner,expected);
  if(fresh!==proof||!still()||seat?.owner!==owner||seat.source!=='authoritative-world63-motion'||seat.locomotion!=='bus-seat'||
     !same(seat,expected,identity)||!same(seat,proof,['frameRevision','blockerRevision'])||!natural(seat.controlRevision))
   return null;
  const raw=await readPinnedDispatchClock(owner);
  let current;try{current=admittedWorldClock(raw?.clock,{dual:true})}catch{return null}
  if(!still()||fresh!==proof||raw.owner!==owner||raw.worldEpoch!==worldEpoch||raw.topologyVersion!==topologyVersion||
     current.paused||current.revision!==proof.pin.clockRevision||current.motionMs!==proof.pin.motionMs||
     current.worldMs!==proof.pin.worldMs)return null;
  return {...expected,controlRevision:seat.controlRevision,frameRevision:proof.frameRevision,
    blockerRevision:proof.blockerRevision,bodies:proof.bodies.map(b=>({...b}))};
 }
 return Object.freeze({tick,readAuthoritativeExitFrame});
}
