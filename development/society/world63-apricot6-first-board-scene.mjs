// Development-only reader for the original Apricot 6 boarding writer. Not an
// HTTP route, not a grant to board and not an owner/traffic producer.
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {apricotBusAt} from '../../site/city2d-physical-bus.js';
import {resumableLine} from '../../site/city2d-bus-continuation.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {roadVehicleFootprint,stationaryRoadOverlap,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {blocker} from '../../site/city2d-geometry.js';

const scope=['uid','cid','generation','worldEpoch','topologyVersion','proof','footRevision'];
const clocks=['clockRevision','motionMs','worldMs','groundRevision'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim();
const same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const contains=(r,x,y)=>[r?.left,r?.right,r?.top,r?.bottom,x,y].every(Number.isFinite)&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
const grounded=b=>['surface','underpass','elevated'].includes(b?.level)&&
 [b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0&&Math.abs(b.c*b.c+b.s*b.s-1)<.001;
const denied=code=>Object.freeze({ok:false,code});
const finitePose=p=>[p?.x,p?.y,p?.angle,p?.doorX,p?.doorY].every(Number.isFinite);

// A trusted local engine must read its actual actor, bus instance AND bounded
// obstruction coverage at one commit revision. The schedule is only an
// independent correspondence check: successful timing never fills an absent actor.
export function makeApricot6FirstBoardScene({enabled=false,mode,owner,route,world,topologyVersion,
 readPinnedClock,readCommittedBoardScene,confirmCommittedBoardScene,requireObservationRevision=false}={}){
 const ready=enabled===true&&mode==='isolated-fixture'&&owner&&typeof owner==='object'&&
  route?.key===resumableLine&&typeof world?.at==='function'&&id(topologyVersion)&&
  [readPinnedClock,readCommittedBoardScene,confirmCommittedBoardScene].every(x=>typeof x==='function');
 async function inspect(expected){
  if(!ready)return denied('motion-source-unwired');
  if(!expected||expected.topologyVersion!==topologyVersion||
   !['uid','cid','worldEpoch','proof','stop'].every(k=>id(expected[k]))||
   !nat(expected.generation)||expected.generation===0||!nat(expected.footRevision)||!nat(expected.cycle))return denied('motion-scope-unavailable');
  let failure='motion-clock-unverified';
  try{
   const readClock=async()=>{
    const raw=await readPinnedClock(owner);
    const t=admittedWorldClock(raw?.clock,{dual:true});
    const groundRevision=world.busGroundRevision?.()??0;
    return raw?.owner===owner&&raw.worldEpoch===expected.worldEpoch&&raw.topologyVersion===topologyVersion&&
     t.protocol===dualPhaseV1&&!t.paused&&nat(groundRevision)?
     {clockRevision:t.revision,motionMs:t.motionMs,worldMs:t.worldMs,groundRevision}:null;
   };
   const pin=await readClock();
   if(!pin)return denied(failure);
   failure='bus-window-unconfirmed';
   const predicted=apricotBusAt(pin.motionMs,route);
   if(!finitePose(predicted)||predicted.stopped!==true||predicted.atStop!==expected.stop||predicted.cycle!==expected.cycle)return denied(failure);
   const hull=roadVehicleFootprint(predicted);
   const radius=hull&&Math.hypot(hull.halfLength,hull.halfWidth);
   if(!Number.isFinite(radius))return denied('bus-geometry-unavailable');
   const query=Object.freeze({...expected,...pin,vehicleId:resumableLine,x:predicted.x,y:predicted.y,radius});
   failure='motion-frame-unavailable';
   const frame=await readCommittedBoardScene(owner,query),p=frame?.bus,foot=frame?.foot;
   if(!frame)return denied(failure);
   if(frame.owner!==owner||frame.source!=='synthetic-committed-apricot6-scene')
    return denied('motion-owner-unverified');
   if(!same(frame,query,scope))return denied('motion-scope-changed');
   if((requireObservationRevision&&!nat(frame.observationRevision))||!same(frame,query,clocks)||
    frame.frameRevision!==expected.footRevision||!nat(frame.blockerRevision)||!nat(frame.controlRevision))
    return denied('motion-revision-mismatch');
   if(!same(foot,frame,['frameRevision','motionMs','worldMs','controlRevision'])||
    foot.room!=='street'||foot.locomotion!=='foot'||foot.level!=='surface'||![foot.x,foot.y].every(nat))
    return denied('role-foot-unverified');
   if(!p||!id(p.vehicleId))return denied('bus-instance-missing');
   if(!same(p,frame,['frameRevision','clockRevision','motionMs','worldMs'])||
    !finitePose(p)||p.vehicleId!==resumableLine||p.route!==resumableLine||p.stopped!==true||p.level!=='surface'||
    !same(p,predicted,['cycle','atStop','nextStop','doorX','doorY'])||
    Math.hypot(p.x-predicted.x,p.y-predicted.y)>=.01||Math.abs(p.angle-predicted.angle)>=.001)
    return denied('bus-instance-mismatch');
   if(frame.complete!==true||!Array.isArray(frame.bodies)||frame.bodies.length>288||!frame.bodies.every(grounded)||
    !frame.bodies.every(q=>same(q,frame,['frameRevision','motionMs'])))return denied('obstruction-coverage-unproven');
   const door=streetBusAccess(p,'公交'),r=frame.coverage;
   const pad={x:foot.x,y:foot.y,c:1,s:0,halfLength:7,halfWidth:7,level:'surface'};
   const present=frame.bodies.filter(b=>b.level==='surface'&&!(b.kind==='bus'&&b.route===resumableLine&&
    b.vehicleId===p.vehicleId&&b.cycle===p.cycle&&Math.hypot(b.x-p.x,b.y-p.y)<.01));
   // Check known right door and complete coverage before calling it clear or blocked.
   if(door?.side!==1)return denied('bus-right-door-unverified');
   if(!contains(r,p.x-radius,p.y-radius)||!contains(r,p.x+radius,p.y+radius)||
    !contains(r,foot.x,foot.y)||!contains(r,door.thresholdX,door.thresholdY))
    return denied('obstruction-coverage-unproven');
   if(present.some(b=>stationaryRoadOverlap(pad,b))||
    !visibleStreetBusBoarding(p,p,foot.x,foot.y,{walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:frame.bodies}))
    return denied('right-door-path-blocked');
   failure='motion-observation-changed';
   if(await confirmCommittedBoardScene(owner,Object.freeze({...query,frameRevision:frame.frameRevision,
    blockerRevision:frame.blockerRevision,controlRevision:frame.controlRevision,
    ...(nat(frame.observationRevision)?{observationRevision:frame.observationRevision}:{})}))!==true||
    !same(await readClock(),pin,clocks))return denied(failure);
   return {ok:true,frame:{...expected,...pin,frameRevision:frame.frameRevision,blockerRevision:frame.blockerRevision,
    controlRevision:frame.controlRevision,
    ...(nat(frame.observationRevision)?{observationRevision:frame.observationRevision}:{}),bodies:frame.bodies.map(q=>({...q}))}};
  }catch{return denied(failure)}
 }
 const read=async expected=>(await inspect(expected)).frame??null;
 // Private, constant-shape diagnosis; no keys, coordinates or access grant.
 read.readReadiness=async expected=>{
  const verdict=await inspect(expected);
  return verdict.ok?Object.freeze({ok:true,state:'geometry-ready-in-isolation'}):verdict;
 };
 return read;
}
