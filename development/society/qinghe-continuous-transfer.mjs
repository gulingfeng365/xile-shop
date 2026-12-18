// Isolated Qinghe 4→5 transfer. The same physical vehicle does not make
// the old seat valid on the next route. No production booking, wallet or route.
import {visibleStreetBusBoarding,streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {readPublicClock} from '../../site/city2d-world-calendar.js';
const route4='city-physical-bus:0:9463:11617:9459:11617';
const route5='city-physical-bus:0:9463:11617:9467:11617';
const from='清河北苑西站',hub='清河北苑',to='清河北苑东站';
const rideId='city-interline:qinghe-north:01';
const ids=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const distance=(a,b)=>point(a)&&point(b)?Math.hypot(a.x-b.x,a.y-b.y):Infinity;

export function qingheContinuousTransfer({enabled=false,role,world,dispatch,getLocalObservation,
 acceptCommittedExit,createNextSeat,walkable}={}){
 if(enabled!==true||!ids(role)||!dispatch?.at||!world||
    [getLocalObservation,acceptCommittedExit,createNextSeat,walkable].some(v=>typeof v!=='function'))return null;
 let ticket=null,lastMotion=-1,waiting=null,nextSeat=null;
 function planned(plan){
  const [a,b]=plan?.legs??[];
  return plan?.kind==='bus'&&plan.legs.length===2&&a.line?.route===route4&&a.from===from&&a.to===hub&&
   b.line?.route===route5&&b.from===hub&&b.to===to
 }
 function begin(plan,boarded){
  if(ticket||!planned(plan)||boarded?.role!==role||!ids(boarded.receipt)||
     boarded.route!==route4||boarded.from!==from||boarded.to!==hub||boarded.vehicleId!==rideId||
     !Number.isSafeInteger(boarded.boardedMotionMs)||!Number.isSafeInteger(boarded.cycle)||
     !Number.isFinite(boarded.arrivalPhase))return false;
  const orig=dispatch.at(world,boarded.boardedMotionMs,route4);
  if(!orig||orig.vehicleId!==rideId||orig.cycle!==boarded.cycle||orig.arrivalPhase!==boarded.arrivalPhase||
     !orig.stopped||orig.atStop!==from||orig.nextStop!==hub)return false;
  ticket=Object.freeze({...boarded});lastMotion=boarded.boardedMotionMs;return true
 }
 function observe(){
  const o=getLocalObservation(),c=readPublicClock(o?.clock);
  if(!o||o.role!==role||!c||c.paused||c.phase<lastMotion||o.motionMs!==c.phase||
     o.complete!==true||!point(o.foot)||!Array.isArray(o.bodies))return null;
  lastMotion=c.phase;return o
 }
 function alightForConnection(){
  if(!ticket||waiting||nextSeat)return false;
  const o=observe();
  if(!o||lastMotion<ticket.arrivalPhase)return false;
  const receipt=acceptCommittedExit(ticket,o);
  if(receipt?.role!==role||receipt.oldSeat!==ticket.receipt||receipt.route!==route4||receipt.vehicleId!==rideId||
     receipt.cycle!==ticket.cycle||receipt.stop!==hub||receipt.closed!==true||!point(receipt.foot)||
     distance(receipt.foot,o.foot)>.01||!walkable(receipt.foot.x,receipt.foot.y))return false;
  waiting=Object.freeze({foot:Object.freeze({...receipt.foot}),at:hub,expectedRoute:route5});
  return true
 }
 function trySecondDoor(){
  if(!waiting||nextSeat)return false;
  const o=observe();
  if(!o||distance(waiting.foot,o.foot)>=29)return false;
  const current=dispatch.at(world,lastMotion,route5),frame=o.frame;
  if(current?.route!==route5||current.vehicleId!==rideId||current.atStop!==hub||current.nextStop!==to||
     frame?.motionMs!==lastMotion||!frame.stopped||
     !visibleStreetBusBoarding(current,frame,o.foot.x,o.foot.y,{walkable,bodies:o.bodies}))return false;
  const foot=streetBusStandingPoint(current);
  if(distance(foot,waiting.foot)>=29)return false;
  const receipt=createNextSeat({role,route:route5,vehicleId:current.vehicleId,cycle:current.cycle,
   from:hub,to,abandonedOldSeat:ticket.receipt,phase:lastMotion});
  if(!ids(receipt)||receipt===ticket.receipt)return false;
  nextSeat=receipt;return true
 }
 return {begin,alightForConnection,trySecondDoor,current:()=>nextSeat?'second-riding':waiting?'waiting-for-second':ticket?'first-riding':'idle'}
}
