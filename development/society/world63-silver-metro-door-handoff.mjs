// Development pilot only. Not mounted by build or a browser/public route.
// Supply one trusted transaction reader from the original movement/seat owner.
// Never substitute the painted bus, timetable, presence, or same-page arrival object.
import {silverRightBus} from '../../site/city2d-physical-bus.js';
import {metro2Stops} from '../../site/city2d-corridors.js';
import {verifyBusConnector} from '../../site/city2d-traffic-clock.js';

const [station,metroDestination]=metro2Stops;
const origin='大学路';
const serviceRevision='silver-right-berths-v1';
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const samePoint=(a,b)=>point(a)&&point(b)&&Math.hypot(a.x-b.x,a.y-b.y)<.15;
const scope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const keys=['scope','seatSessionBinding','cid','generation','worldId','worldEpoch','tripId','cycle','topologyVersion'];
const validIntent=i=>scope(i?.scope)&&scope(i.seatSessionBinding)&&id(i.cid)&&integer(i.generation)&&i.generation>0&&id(i.worldId)&&id(i.worldEpoch)&&
 id(i.tripId)&&integer(i.cycle)&&id(i.topologyVersion)&&i.route===silverRightBus.key&&i.from===origin&&i.to===station&&
 i.nextMode==='地铁'&&i.nextDestination===metroDestination&&i.stage==='awaiting-confirmed-bus-alight';
const sameIntent=(a,b)=>validIntent(a)&&validIntent(b)&&keys.every(k=>a[k]===b[k]);
const reply=status=>Object.freeze({status});
export function createSilverMetroDoorHandoff({
 enabled=false,readCurrentIntent,readCommittedContinuation,stopFoot,registeredMetroGate,walkable,walk
}={}){
 if(enabled!==true)return Object.freeze({check:async()=>reply('disabled')});
 if(![readCurrentIntent,readCommittedContinuation,stopFoot,registeredMetroGate,walkable,walk].every(f=>typeof f==='function'))
   throw TypeError('Silver transfer requires original actor, receipt, and map readers');
 let waiting=false,completedTrip=null;
 async function check(){
  if(waiting)return reply('pending');
  const current=readCurrentIntent();
  if(!validIntent(current))return reply('no-intent');
  // Copy identity fields before awaiting; do not trust a mutable host object.
  const latch=Object.freeze({...current});
  if(completedTrip&&sameIntent(latch,completedTrip))return reply('already-offered');
  let frame;
  waiting=true;
  try{frame=await readCommittedContinuation(latch)}
  catch{return reply('pending')}
  finally{waiting=false}
  if(!sameIntent(latch,readCurrentIntent()))return reply('changed');
  if(!frame)return reply('pending');
  // Both rows come from the same committed frame and same identity. No public
  // args, client coordinates, casual presence, or old local arrival record qualify.
  const {receipt,foot}=frame;
  if(frame.context!=='committed-native-bus-exit'||
     !integer(frame.revision)||!keys.every(k=>frame[k]===latch[k])||
     !id(receipt?.id)||receipt.kind!=='vehicle-exit-committed'||receipt.seatClosed!==true||
     receipt.route!==silverRightBus.key||receipt.vehicleId!==silverRightBus.key||
     receipt.from!==origin||receipt.to!==station||receipt.boardingCycle!==latch.cycle||
     receipt.serviceRevision!==serviceRevision||
     foot?.mode!=='street-foot'||foot.frameRevision!==frame.revision||
     foot.exitReceiptId!==receipt.id||!samePoint(foot,receipt.landing))
   return reply('unverified-exit');
  const landing=stopFoot(station);
  if(!samePoint(foot,landing)||!walkable(foot.x,foot.y))return reply('unverified-exit');
  const gate=registeredMetroGate(station);
  const registered=gate?.tile?.key===0?gate.tile.stops?.['metro-0']:null;
  if(!point(gate)||gate.id!=='metro-0'||gate.checkpoint!=='service'||gate.tile?.subway?.name!==station||
     gate.tile.terminal||!walkable(gate.x,gate.y)||registered?.[0]!==gate.x||registered[1]!==gate.y)
   return reply('door-unverified');
  const target=verifyBusConnector(null,foot,{name:station+'地铁口',x:gate.x,y:gate.y},{walk,maxWalk:750});
  if(!target)return reply('door-unreachable');
  completedTrip=latch;
  // Return only an ordinary outdoor walking target. Never write position,
  // start a ride or enter a station; even a valid exit does not board a train.
  return Object.freeze({status:'walk-to-door',point:Object.freeze({...target,exactFootPoint:true})})
 }
 return Object.freeze({check})
}
