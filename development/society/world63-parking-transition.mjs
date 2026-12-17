// Called by a trusted writer after the authoritative map simulation issues
// its event. No HTTP, client positions, car plates, or implicit timed release.
const key=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9:_-]{0,79}$/i.test(x);
const revision=x=>Number.isSafeInteger(x)&&x>=0;
const deny=reason=>({ok:false,reason});
export function parkingTransition({event,bay,title,atBay,forVehicle,prior}={}){
 if(event?.source!=='verified-scene-motion-v1'||!['park','depart'].includes(event.type)||
    !key(event.eventId)||!key(event.vehicleId)||!key(event.bayId)||!revision(event.seq)||
    !key(event.worldEpoch)||!key(event.driverScope))return deny('unverified-event');
 if(prior)return ['eventId','type','vehicleId','bayId','seq','worldEpoch','driverScope'].every(p=>prior[p]===event[p])?
  {ok:true,replay:true}:deny('event-conflict');
 if(bay?.id!==event.bayId||bay.active!==true||bay.worldEpoch!==event.worldEpoch||
    event.verifiedHullClear!==true)return deny('bay-or-motion-unverified');
 if(event.type==='depart'){
  if(!atBay||atBay.vehicleId!==event.vehicleId||atBay.worldEpoch!==event.worldEpoch||
     atBay.driverScope!==event.driverScope||event.hullBeyondBay!==true||event.seq<=atBay.seq)return deny('still-parked');
  return {ok:true,release:{bayId:event.bayId,vehicleId:event.vehicleId,seq:atBay.seq,worldEpoch:event.worldEpoch},receipt:receipt(event)}
 }
 if(!title||title.vehicleId!==event.vehicleId||title.driverScope!==event.driverScope||title.worldEpoch!==event.worldEpoch||
    title.active!==true||bay.permitsVehicle!==true||event.hullWithinBay!==true)return deny('title-or-placement-unverified');
 if(atBay||forVehicle)return deny('occupied');
 return {ok:true,claim:{bayId:event.bayId,vehicleId:event.vehicleId,seq:event.seq,worldEpoch:event.worldEpoch,driverScope:event.driverScope},receipt:receipt(event)}
}
function receipt(e){
 const {eventId,type,vehicleId,bayId,seq,worldEpoch,driverScope}=e;
 return {eventId,type,vehicleId,bayId,seq,worldEpoch,driverScope}
}
