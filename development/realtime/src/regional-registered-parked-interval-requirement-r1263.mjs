// Source-only requirement for registered-parked producer; not a second registry,
// actual watermark writer, authorization, or proof of empty interval.
export const originalRegisteredParkedIntervalRequirement=Object.freeze({
 source:'original-registered-parked-interval-producer-required-v1',
 category:'registered-parked',
 originalOwner:'native registered vehicle title, park, claim and member/lifecycle owner',
 existingPositiveReview:'#2652 / #2429 / #2401',
 generationAtomicWithEveryRelevantMutation:true,
 previousAndNextCellInvalidation:true,
 sourceGenerationIncludesUnlocatedSentinel:true,
 sameDbDurableIntervalStartAndEnd:true,
 sourceWatermarkAndLeaseCASRequired:true,
 privateGeometryOnly:true,
 signedCellRequirement:'exactOriginalSignedParkedCell from #2652 must use the genuine private original signed F4 world owner; actual tile key, x/y/dy, city and manifest binding read at exact midpoint; caller-supplied map or coordinates never proof',
 scopeKeys:Object.freeze(['epochId','epochAt','worldVersion','worldMs','clockRevision','topologyHash','releaseId','city','cellKey','bounds','fromRealMs','throughRealMs','fromMotionMs','motionMs']),
 endpointKeys:Object.freeze(['scope','generation','fullSourceDigest','unknownUnlocated','unknownInvalid','saturated','rejectedCandidates','positiveCount','indexedAllCount','fullCellVerified','sourceReceiptHash','realMs','motionMs']),
 missingNativeOwner:true
});
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const keys=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Reflect.ownKeys(x).length===k.length&&k.every(z=>Object.getOwnPropertyDescriptor(x,z)&&Object.hasOwn(Object.getOwnPropertyDescriptor(x,z),'value'));
const snap=x=>{if(x===null||typeof x==='string'||typeof x==='boolean'||Number.isSafeInteger(x))return x;if(Array.isArray(x)){const d=Object.getOwnPropertyDescriptors(x);if(Object.getPrototypeOf(x)!==Array.prototype||Reflect.ownKeys(d).length!==x.length+1)throw Error('array');return Array.from({length:x.length},(_,i)=>{if(!Object.hasOwn(d[i]??{},'value'))throw Error('array field');return snap(d[i].value)})}if(!x||Object.getPrototypeOf(x)!==Object.prototype)throw Error('object');const d=Object.getOwnPropertyDescriptors(x);return Object.fromEntries(Reflect.ownKeys(d).sort().map(k=>{if(typeof k!=='string'||!Object.hasOwn(d[k],'value')||!d[k].enumerable)throw Error('field');return [k,snap(d[k].value)]}))};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Pure non-authorizing comparator for a future original native bound stable-window
// producer. Reject any observed mutation (including ABA), never infer historical
// occupancy from equal digest alone. The future owner must actually produce
// private unforgeable durable endpoint receipts and generation, atomically
// increment with every affecting mutation, and hold exact lease/source CAS.
function matchesStableOriginalParkedIntervalMetadata(scope,start,end){
 try{
  const r=originalRegisteredParkedIntervalRequirement;
  if(!keys(scope,r.scopeKeys)||!keys(start,r.endpointKeys)||!keys(end,r.endpointKeys))return false;
  const q=snap(scope),a=snap(start),b=snap(end),rect=q.bounds;
  if(!K(q.epochId)||!N(q.epochAt,1)||!N(q.worldVersion,1)||!N(q.worldMs,q.epochAt)||!N(q.clockRevision)||!H(q.topologyHash)||!H(q.releaseId)||!N(q.city)||q.city>62||!K(q.cellKey)||!/^(0|[1-9][0-9]*)$/.test(q.cellKey)||!N(Number(q.cellKey))||String(Number(q.cellKey))!==q.cellKey||!Array.isArray(rect)||rect.length!==4||!rect.every(x=>N(x))||rect[2]-rect[0]!==840||![560,720].includes(rect[3]-rect[1])||
   !N(q.fromRealMs)||!N(q.throughRealMs,q.fromRealMs+1)||q.throughRealMs-q.fromRealMs>2000||!N(q.fromMotionMs)||!N(q.motionMs,q.fromMotionMs+1)||q.motionMs-q.fromMotionMs>2000)return false;
  for(const x of [a,b])if(!keys(x.scope,r.scopeKeys)||!same(x.scope,q)||!N(x.generation,1)||!H(x.fullSourceDigest)||!H(x.sourceReceiptHash)||x.fullCellVerified!==true||x.unknownUnlocated!==0||x.unknownInvalid!==0||x.saturated!==false||x.rejectedCandidates!==0||!N(x.positiveCount)||!N(x.indexedAllCount)||x.positiveCount!==x.indexedAllCount||x.indexedAllCount>256)return false;
  return a.realMs===q.fromRealMs&&b.realMs===q.throughRealMs&&a.motionMs===q.fromMotionMs&&b.motionMs===q.motionMs&&a.sourceReceiptHash!==b.sourceReceiptHash&&a.generation===b.generation&&a.fullSourceDigest===b.fullSourceDigest&&a.positiveCount===b.positiveCount;
 }catch{return false}
}
// Metadata is deliberately not a signed-cell match. Current R1263 has no
// installed branded original #2652 map-owner proof producer. A caller-supplied
// map, scope, token, boolean or same-shape cell cannot make this geometry true.
// The future original private owner must use exactOriginalSignedParkedCell:
// original map.world.at(cell midpoint), original native tile key/x/y/dy,
// width 840, height 560+dy, original urbanCity; same actual signed map/manifest
// and release/DB/request proof, not a client-constructed map or rectangle.
export function inspectStableOriginalParkedIntervalMetadata(scope,start,end){
 return Object.freeze({source:'registered-parked-original-interval-metadata-review-v1',metadataMatches:matchesStableOriginalParkedIntervalMetadata(scope,start,end),geometryUnverified:true,geometryVerified:false,requiresOriginalPrivateSignedCellProof:true,complete:false,committable:false,dynamicCoverageVerified:false})
}
export function matchesStableOriginalParkedInterval(){return false}
// No actual durable registered-parked interval producer/source generation exists
// in R1263. A shape, positive snapshot, matching caller proof or zero rows never
// authorizes publication, so this draft has no producer/mint/install API.
export function originalRegisteredParkedProducerReady(){return false}
export function readOriginalRegisteredParkedIntervalReadiness(){
 return Object.freeze({source:'registered-parked-original-interval-readiness-v1',code:'original-durable-parked-interval-producer-and-lease-owner-unavailable',complete:false,committable:false,dynamicCoverageVerified:false,writes:0})
}
