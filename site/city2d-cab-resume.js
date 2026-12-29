import {cabLegs} from './city2d-cab-route.js';
import {cabDoorGeometry} from './city2d-cab-physical.js';
import {cabFareConfirmed} from './city2d-cab-dispatch.js';
const key='xl32.cab.pendingArrival.v1';
const validScope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function clearCabExit(storage){
 try{storage().removeItem(key)}catch{}
}
// A tab marker is only evidence of an interrupted local action. The
// server's latest receipt, generation, stop and arrival must all agree.
export function rememberCabExit(storage,scope,me,id){
 const q=me?.cabJourney;
 if(!validScope(scope)||!me.cid||!q||q.state!=='riding'||q.id!==id||
    q.generation!==me.generation||!cabFareConfirmed(q,me.cabReceipt)||!cabDoorGeometry(1-q.index,q.exitDoor))return false;
 try{
  storage().setItem(key,JSON.stringify({scope,cid:me.cid,id,generation:q.generation,
   receipt:me.cabReceipt.receiptId,from:q.from,to:q.to,door:q.exitDoor,vehicleId:q.vehicleId}));
  return true;
 }catch{return false}
}
export function pendingCabExit(storage,scope,me,origin,now){
 if(!me||!validScope(scope)||!Number.isFinite(now))return null;
 let marker;
 try{marker=JSON.parse(storage().getItem(key))}catch{clearCabExit(storage);return null}
 if(!marker)return null;
 const reject=()=>{clearCabExit(storage);return null};
 if(scope!==marker.scope||marker.cid!==me.cid||marker.generation!==me.generation||
    me.railJourney||me.metro2Journey||me.ride||me.tram||me.incident)return reject();
 if(me.cabJourney)return me.cabJourney.id===marker.id?null:reject();
 const a=me.cabArrival,r=me.cabReceipt;
 const from=cabLegs.findIndex(l=>l.name===marker.from),to=cabLegs[1-from];
 if(!to||!a||!r||a.id!==marker.id||r.id!==marker.id||r.receiptId!==marker.receipt||
    r.status!=='settled'||a.generation!==me.generation||a.to!==to.name||
    marker.to!==to.name||r.to!==to.name||r.from!==marker.from||
    !Number.isSafeInteger(a.motionMs)||now-a.motionMs>120000||
    a.stationPoint?.x!==to.point.x||a.stationPoint?.y!==to.point.y||a.vehicleId!==marker.vehicleId||
    a.receiptId!==marker.receipt||!cabDoorGeometry(1-from,marker.door)||
    a.point?.x!==marker.door.x||a.point?.y!==marker.door.y)return reject();
 if(now<a.motionMs||origin==null)return null;
 if(origin!==from)return reject();
 return a.point;
}
