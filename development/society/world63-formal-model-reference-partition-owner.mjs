// Existing formal scope owner, no original roster/model renderer imported.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
const districtBounds=new Map(populationIndexInfo().districts.map(x=>[x.district,x]));
import {modelReferencePartitionAuthority,readModelReferenceGrant,monotonicReferenceClock,mode,H,N,K,same,keys,pins,flags,fail,legalRequest,mappingDigest} from './world63-national-life-reference-grant.mjs';
// Reuse original current admitted initialized-partition owner. No source PN,
// CID or overlay state sent to the model worker. No per-member formal DB reads.
export function createFormalAnonymousReferencePartitionOwner({populationState,formalPopulationStateAuthority,now=Date.now}={}){
 const busy=new Set(),issued=new WeakMap();
 const bit=(a,i)=>!!(a[i>>3]&(1<<(i&7)));
 function project(p,q,g){
  if(p?.ok!==true||p.contract!=='formal-population-simulation-partition-v1'||p.rightsAuthority!==false||!same(p,g,pins)||p.receiptId!==q.receiptId||!H(p.stateHash)||!H(p.stateId)||!H(p.currentOverlayDigest)||!K(p.originDistrict)||!N(p.firstOrdinal,1,25000000)||!N(p.count,1,512)||p.lastOrdinal!==p.firstOrdinal+p.count-1)return null;
  const b=p.activityBitmap,init=p.initializedBitmap,overlay=p.currentOverlayBitmap,reserved=p.reservedOverlayBitmap;
  if(![b,init,overlay,reserved].every(v=>v instanceof Uint8Array&&v.length===Math.ceil(p.count/8)))return null;
  const bounds=districtBounds.get(p.originDistrict);if(!bounds||p.firstOrdinal<bounds.ordinalFirst||p.lastOrdinal>bounds.ordinalLast||[b,init,overlay,reserved].some(v=>p.count%8&&v.at(-1)>>>(p.count%8)))return null;
  const coords=[];for(let i=0;i<p.count;i++){if(bit(b,i)!==(bit(init,i)&&!bit(overlay,i))||bit(init,i)&&bit(reserved,i))return null;if(bit(b,i))coords.push(p.firstOrdinal+i)}
  if(coords.length!==p.activeSimulatedActors)return null;
  return {grantDigest:g.grantDigest,receiptId:p.receiptId,stateHash:p.stateHash,overlayDigest:p.currentOverlayDigest,district:p.originDistrict,firstOrdinal:p.firstOrdinal,count:p.count,coordinates:coords};
 }
 async function read(env,q,authority){
  if(authority!==modelReferencePartitionAuthority||!keys(q,['receiptId'])||!H(q.receiptId)||!populationState?.readInitializedPartition||!formalPopulationStateAuthority||busy.size>=3||busy.has(q.receiptId))return fail('private-formal-owner-required');
  busy.add(q.receiptId);
  const requestNow=monotonicReferenceClock(now);
  try{
   const g=await readModelReferenceGrant(env,requestNow),service=env.WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE;
   if(!g||typeof service?.readReferencePartition!=='function')return fail('reference-scope-not-open');
   const query={...Object.fromEntries(pins.map(k=>[k,g[k]])),receiptId:q.receiptId},a=await populationState.readInitializedPartition(env,query,formalPopulationStateAuthority),before=project(a,q,g);
   if(!before)return fail('formal-partition-not-verified');
   if(!before.coordinates.length){const fresh=await readModelReferenceGrant(env,requestNow);if(fresh?.grantDigest!==g.grantDigest||env.WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE!==service)return fail('formal-approval-or-overlay-changed');return Object.freeze({ok:true,source:'no-eligible-model-coordinate',eligible:0,withheld:before.count,...flags});}
   const m=await service.readReferencePartition(before),bounds=districtBounds.get(before.district);
   if(m?.ok!==true||m.source!=='sealed-anonymous-reference-partition-v1'||!N(m.sealedDay,1)||!H(m.sealDigest)||!H(m.shardDigest)||!H(m.mappingDigest)||!same(m,flags,Object.keys(flags))||!Array.isArray(m.references)||m.references.length!==before.coordinates.length||m.references.some((x,i)=>!keys(x,['referenceCoordinate','anonymousModelSlot'])||x.referenceCoordinate!==before.coordinates[i]||!N(x.anonymousModelSlot,bounds.ordinalFirst,bounds.ordinalLast))||new Set(m.references.map(x=>x.anonymousModelSlot)).size!==m.references.length||await mappingDigest(before,g,m)!==m.mappingDigest)return fail('sealed-model-reference-unverified');
   const b=await populationState.readInitializedPartition(env,query,formalPopulationStateAuthority),after=project(b,q,g),fresh=await readModelReferenceGrant(env,requestNow);
   if(!after||JSON.stringify(after)!==JSON.stringify(before)||fresh?.grantDigest!==g.grantDigest||env.WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE!==service)return fail('formal-approval-or-overlay-changed');
   // Never expose the private mapping. Same-instance internal selector may
   // request one anonymous view only after a fresh formal read; not identity.
   const result=Object.freeze({ok:true,source:'formal-admitted-anonymous-reference-partition-v1',eligible:m.references.length,withheld:before.count-m.references.length,sealedDay:m.sealedDay,sealDigest:m.sealDigest,...flags});
   issued.set(result,{q,before,query,grant:g,value:m,service,observedRealMs:requestNow.last()});return result;
  }catch{return fail('private-reference-partition-unavailable')}finally{busy.delete(q.receiptId)}
 }
 read.select=async(env,result,coordinate,authority)=>{
  if(authority!==modelReferencePartitionAuthority||!N(coordinate,1,25000000))return null;const v=issued.get(result);if(!v)return null;issued.delete(result);const requestNow=monotonicReferenceClock(now,v.observedRealMs),g=await readModelReferenceGrant(env,requestNow);
  if(g?.grantDigest!==v.grant.grantDigest||env.WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE!==v.service)return null;
  const current=project(await populationState.readInitializedPartition(env,v.query,formalPopulationStateAuthority),v.q,g);
  if(!current||JSON.stringify(current)!==JSON.stringify(v.before)||(await readModelReferenceGrant(env,requestNow))?.grantDigest!==g.grantDigest||env.WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE!==v.service)return null;
  const r=v.value.references.find(x=>x.referenceCoordinate===coordinate);if(!r)return null;
  return Object.freeze({source:'anonymous-opening-coordinate-reference-not-person-v1',referenceCoordinate:r.referenceCoordinate,modelSlot:r.anonymousModelSlot,sealedDay:v.value.sealedDay,sealDigest:v.value.sealDigest,mappingDigest:v.value.mappingDigest,...flags});
 };
 return Object.freeze(read);
}
export {modelReferencePartitionAuthority} from './world63-national-life-reference-grant.mjs';
