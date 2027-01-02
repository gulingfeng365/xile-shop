// Source-only metadata review for a possible native freight allocation extension.
// No DB API, no transaction/receipt constructor, no mint, no installation/export to runtime.
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const T=x=>typeof x==="string"&&x.length>0&&x.length<=250;
const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const unknown=Object.freeze({ready:false,committable:false,authorized:false,reason:"original-native-freight-geometry-hull-occupancy-lifecycle-owner-not-installed"});
export function nativeAllocationReadiness(){return unknown}
export const originalOwnerInputs=Object.freeze([
 "authenticated original title, actual CID/generation and stable vehicle instance; legacy unknown remains blocked",
 "original active signed geometry host and stable freight door/bay identity; exact current map/manifest/release and epoch",
 "original native legal hull, side door and continuous access proof with actual foot receipt",
 "genuine complete original registered-parked/moving occupancy and reservation owner, current per-cell generation, lease and atomic revalidation",
 "same original D1 accepted zero-delta parking receipt, same world version/entity revision and original atomic fenced batch",
 "all original departure/return/sale/expiry/recovery/death/inheritance/map remap lifecycle owners participate; expiry alone never releases"
]);
function claimShape(c){
 return c&&T(c.actor)&&T(c.claimRequestId)&&T(c.cid)&&N(c.generation,1)&&T(c.vehicleInstanceId)&&T(c.plate)&&N(c.purchased)&&N(c.model)&&
 N(c.city)&&c.city<=62&&["rented","owned"].includes(c.tenure)&&N(c.tenureUntil,c.purchased+1)&&T(c.district)&&
 c.door==="district-"+c.city+"-8"&&N(c.ordinal,1)&&c.ordinal<=32&&c.bay==="bay/"+c.door+"/"+c.ordinal&&H(c.manifest)&&H(c.release)&&
 T(c.epochId)&&N(c.epochAt,1)&&H(c.geometryDigest)&&N(c.occupancyGeneration,1)&&H(c.occupancyDigest)&&N(c.worldVersion,1)&&N(c.parkingRevision,1)&&
 c.pose&&N(c.pose.x)&&N(c.pose.y)&&Number.isFinite(c.pose.angle)&&Math.abs(c.pose.angle)<=2*Math.PI&&c.releaseRequestId===null;
}
function titleMatches(c,p){
 let v=p?.caravan;
 return p?.cid===c.cid&&p.generation===c.generation&&v?.vehicleInstanceId===c.vehicleInstanceId&&v.plate===c.plate&&v.purchased===c.purchased&&v.model===c.model&&v.city===c.city&&
 (c.tenure==="rented"?v.rentedUntil===c.tenureUntil:!Object.hasOwn(v,"rentedUntil")&&v.insuredUntil===c.tenureUntil);
}
function receiptMatches(c,r,request,version,ops){
 if(r?.actor!==c.actor||r.requestId!==request||r.version!==version||r.delta!==0||typeof r.command!=="string")return false;
 let q;try{q=JSON.parse(r.command)}catch{return false}
 return q?.type==="vehicleParking"&&ops.includes(q.op)&&q.plate===c.plate&&q.purchased===c.purchased;
}
// Compare metadata against the actual existing receipt/body fields. This cannot authenticate the input,
// certify native occupancy, sign a map, issue a receipt, or allow an allocation.
export function reviewClaimMetadata(c,context){
 try{
  const {receipt,person,entityRevision,worldVersion,activeClaims,geometry}=context??{};
  const v=person?.caravan?.vehicleParking;
  const matched=claimShape(c)&&titleMatches(c,person)&&receiptMatches(c,receipt,c.claimRequestId,c.worldVersion,["preparePickup","startArrivalFoot","park"])&&
   entityRevision===c.worldVersion&&worldVersion===c.worldVersion&&v?.status==="parked"&&v.kind==="depot"&&v.key===c.bay&&v.revision===c.parkingRevision&&same(v.pose,c.pose)&&
   geometry?.source==="native-freight-geometry-only"&&geometry.actualGeometryRead===true&&geometry.committable===false&&geometry.formalPickup===null&&geometry?.pin?.manifestDigest===c.manifest&&geometry.releaseDigest===c.release&&geometry.district===c.district&&geometry.door?.id===c.door&&
   Array.isArray(geometry.bays)&&geometry.bays.filter(b=>b.id===c.bay&&Array.isArray(b.point)&&same(b.point,[c.pose.x,c.pose.y])&&b.angle===c.pose.angle&&b.occupied===null&&b.assignedTo===null).length===1&&
   Array.isArray(activeClaims)&&activeClaims.every(a=>a&&T(a.actor)&&T(a.claimRequestId)&&T(a.vehicleInstanceId)&&T(a.bay)&&(a.releaseRequestId===null||T(a.releaseRequestId)))&&!activeClaims.some(a=>a&&((a.actor===c.actor&&a.claimRequestId===c.claimRequestId)||(a.releaseRequestId===null&&(a.bay===c.bay||a.vehicleInstanceId===c.vehicleInstanceId))));
  return {...unknown,metadataMatches:matched===true,geometryOrOccupancyAuthorized:false};
 }catch{return {...unknown,metadataMatches:false,geometryOrOccupancyAuthorized:false}}
}
export function reviewReleaseMetadata(c,release,context){
 try{
  const {receipt,person,entityRevision,worldVersion,existingReleaseClaims}=context??{},v=person?.caravan?.vehicleParking;
  const matched=claimShape(c)&&release?.actor===c.actor&&T(release.requestId)&&release.requestId!==c.claimRequestId&&N(release.worldVersion,c.worldVersion+1)&&
   N(release.parkingRevision,c.parkingRevision+1)&&receiptMatches(c,receipt,release.requestId,release.worldVersion,["depart"])&&
   entityRevision===release.worldVersion&&worldVersion===release.worldVersion&&Array.isArray(existingReleaseClaims)&&existingReleaseClaims.every(a=>a&&T(a.actor)&&T(a.requestId))&&!existingReleaseClaims.some(a=>a.actor===c.actor&&a.requestId===release.requestId)&&titleMatches(c,person)&&v?.status==="driving"&&v.revision===release.parkingRevision;
  return {...unknown,metadataMatches:matched===true,geometryOrOccupancyAuthorized:false};
 }catch{return {...unknown,metadataMatches:false,geometryOrOccupancyAuthorized:false}}
}
