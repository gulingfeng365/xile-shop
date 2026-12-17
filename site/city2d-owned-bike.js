import {advanceCycle,twoWheelProps} from './city2d-two-wheel.js';

// Map view only. Call this exclusively on the response to an authenticated
// successful mount. Never reconstruct a live ride from localStorage or the
// list of purchased SKUs, and never use rendered motion as a server receipt.
export function ownedBikeView(result,asset){
 const lease=result?.lease,p=result?.pickup;
 if(!result?.ok||!lease||lease.kind!=='bike'||lease.asset!==asset||
    typeof asset!=='string'||typeof lease.leaseId!=='string'||!Number.isSafeInteger(lease.revision)||
    !p||![p.x,p.y,p.heading].every(Number.isFinite))return null;
 return {id:'bike',instanceId:asset,leaseId:lease.leaseId,revision:lease.revision,
  x:p.x,y:p.y,heading:p.heading,speed:0,roll:0};
}
export function ownedBikeFootprint(view){
 if(view?.id!=='bike'||typeof view.instanceId!=='string'||typeof view.leaseId!=='string')return null;
 const shape=twoWheelProps(view);
 return shape&&{...shape,instanceId:view.instanceId}
}
export function stepOwnedBike(view,controls,dt,geometry){
 if(!ownedBikeFootprint(view))return null;
 return advanceCycle(view,controls,dt,geometry)
}
