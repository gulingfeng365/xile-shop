// One-direction, explicit development-only compatibility bridge. The
// incumbent shared reader has no seated view: never create one by inference.
import {readPublicClock} from '../../site/city2d-world-calendar.js';
import {streetBusStandingPoint,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {makeHanduBusFinderPilot,handuRoute,handuVehicle,handuFrom,handuTo} from './world63-handu-bus-finder-pilot.mjs';

const curb={x:14722122,y:6550205};
const area=Object.freeze({left:curb.x-450,top:curb.y-450,right:curb.x+450,bottom:curb.y+450});
export const handuOriginSceneExtent=()=>({...area});
const n=x=>Number.isSafeInteger(x)&&x>=0;
const p=x=>Number.isFinite(x?.x)&&Number.isFinite(x?.y);
const bound=(box,x,y)=>[box?.left,box?.right,box?.top,box?.bottom].every(n)&&
 x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
const actorKeys=['uid','cid','generation','worldEpoch','topologyVersion','version'];
const frames=['controlRevision','frameRevision','blockerRevision','clockRevision','motionMs','worldMs'];
const same=(a,b,fields)=>fields.every(k=>Object.hasOwn(a,k)&&a[k]===b?.[k]);
const body=h=>p(h)&&Number.isFinite(h.heading)&&['surface','underpass','elevated'].includes(h.level)&&
 [h.halfLength,h.halfWidth].every(v=>Number.isFinite(v)&&v>0&&v<=256)
 ?{x:h.x,y:h.y,c:Math.cos(h.heading),s:Math.sin(h.heading),level:h.level,halfLength:h.halfLength,halfWidth:h.halfWidth}:null;

export function makeHanduSharedStreetReader({enabled=false,owner,readBoundControl,bindSharedScene,
 readConfirmedDoor,readParkedHull}={}){
 const active=enabled===true&&owner&&typeof owner==='object'&&
  typeof readBoundControl==='function'&&typeof bindSharedScene==='function';
 return async function read(tx,auth){
  if(!active||!tx||!auth)return null;
  const control=await readBoundControl(tx,auth);
  const actor=control?.actor,clock=readPublicClock(control?.clock);
  if(control?.owner!==owner||actor?.restricted!==false||!clock||clock.paused||
     control.clockRevision!==clock.revision||control.motionMs!==clock.phase||control.worldMs!==clock.worldMs||
     ![actor.generation,actor.version,...frames.map(k=>control[k])].every(n)||!actor.generation||!actor.version||
     typeof control.seatSessionBinding!=='string'||!/^[a-f0-9]{64}$/.test(control.seatSessionBinding)||
     control.locomotion!=='street-foot'||control.room!=='street')return null;
  const sceneReader=bindSharedScene(tx,auth);
  if(!sceneReader?.read)return null;
  const scene=await sceneReader.read(owner,control.clock,area);
  if(!scene||scene.source!=='isolated-world63-local-physics-v1'||scene.complete!==true||
     !same(scene,actor,actorKeys)||!same(scene,control,frames)||!p(scene.foot)||
     scene.foot.level!=='surface'||scene.foot.mode!=='foot'||
     !same(scene.foot,control,['frameRevision','motionMs'])||
     !bound(scene.coverage,area.left,area.top)||!bound(scene.coverage,area.right,area.bottom)||
     !bound(area,scene.foot.x,scene.foot.y)||!Array.isArray(scene.obstacles)||!Array.isArray(scene.vehicles))
   return null;
  const bodies=scene.obstacles.map(body);
  if(bodies.some(h=>!h))return null;
  for(const parked of scene.vehicles){
   // The common record deliberately omits hull dimensions. Use only the
   // registered same-frame native hull (or halt, never invent a sedan shape).
   const hull=typeof readParkedHull==='function'?await readParkedHull(tx,auth,parked):null;
   if(!hull||hull.owner!==owner||hull.source!=='isolated-handu-registered-hull-v1'||
      !same(hull,parked,['vehicleInstanceId','frameRevision','motionMs','x','y','heading','level'])||!body(hull))
    return null;
   bodies.push(body(hull))
  }
  // 15fb does not state anything about moving buses. An independent
  // same-transaction local-motion source must actualize the one visible door.
  const door=typeof readConfirmedDoor==='function'?await readConfirmedDoor(tx,auth,{...area}):null;
  let bus=null;
  if(door?.owner===owner&&door.source==='isolated-handu-active-door-v1'&&door.complete===true&&
     same(door,actor,actorKeys)&&same(door,control,frames)&&door.bus?.route===handuRoute&&
     door.bus.vehicleId===handuVehicle&&door.bus.atStop===handuFrom&&door.bus.nextStop===handuTo&&
     door.bus.level==='surface'&&door.bus.stopped===true&&same(door.bus,control,['frameRevision','blockerRevision','clockRevision','motionMs'])){
   const access=streetBusAccess(door.bus),stand=streetBusStandingPoint(door.bus,access),h=roadVehicleFootprint(door.bus);
   const radius=h?Math.hypot(h.halfLength,h.halfWidth):Infinity;
   if(access?.side===1&&p(stand)&&Math.hypot(stand.x-curb.x,stand.y-curb.y)<.01&&
      bound(scene.coverage,access.thresholdX,access.thresholdY)&&bound(scene.coverage,stand.x,stand.y)&&
      bound(scene.coverage,door.bus.x-radius,door.bus.y-radius)&&bound(scene.coverage,door.bus.x+radius,door.bus.y+radius))
    bus=door.bus;
  }
  return {owner,source:'authoritative-world63-motion',actor,seatSessionBinding:control.seatSessionBinding,
   locomotion:'street-foot',room:'street',clock:control.clock,...Object.fromEntries(frames.map(k=>[k,control[k]])),
   blockersKnown:true,bodies,bus,foot:{x:scene.foot.x,y:scene.foot.y}};
 };
}

export function makeHanduSharedStreetPilot({enabled=false,owner,inTransaction,readScene,
 nativeWalkable,walkAccess,walkEgress}={}){
 if(enabled!==true||typeof inTransaction!=='function'||typeof readScene!=='function')return async ()=>({state:'disabled'});
 return async (auth,request)=>inTransaction(async tx=>{
  // Return unavailability for seated phases with this reader. Neither the
  // async authorities nor the durable seat/receipt transaction may escape tx.
  const frame=await readScene(tx,auth);
  const handler=makeHanduBusFinderPilot({enabled:true,owner,transact:write=>write(tx),
    readCommittedFrame:()=>frame,nativeWalkable,walkAccess,walkEgress});
  return handler(auth,request);
 });
}
