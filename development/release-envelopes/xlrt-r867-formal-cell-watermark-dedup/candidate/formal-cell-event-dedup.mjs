// Private scheduling dedup only, never a visibility/lease or movement grant.
// Original formal stationary source owner re-verifies its exact observation;
// its durable per-source cell watermark must be current and unexpired.
// A source cell is not an XLRT Area: never treat a subcell as full coverage.
import {regionalReadinessAuthority} from './regional-readiness.mjs';
export const formalCellEventAuthority=Symbol('private-formal-cell-event-v1');
const N=(n,m=0)=>Number.isSafeInteger(n)&&n>=m,K=x=>typeof x==='string'&&x.length>0&&x.length<=220,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const sk=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','clockRevision'];
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sourceSQL=`SELECT source_owner,source_revision,receipt_id,source_digest,valid,min_x,min_y,max_x,max_y,city,topology_hash,world_version,world_ms,clock_revision,from_real_ms,through_real_ms,from_motion_ms,motion_ms
 FROM world63_region_source_watermark_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=? AND category='formal-motion'`;
const sourceKey='world63-original-formal-stationary-owner-v2';
export function createFormalCellEventOwner({stationaryOwner,wall=Date.now},cap){
 if(cap!==formalCellEventAuthority||typeof stationaryOwner?.verifyFrameReceipt!=='function'||typeof wall!=='function')throw Error('private original formal source required');
 const row=(db,f)=>db.prepare(sourceSQL).bind(f.scope.epochId,f.scope.epochAt,f.cellKey).first();
 function matches(w,f,s,now){
  const q=f.scope,b=f.bounds;return w?.valid===1&&w.source_owner===sourceKey&&w.source_revision===s.sourceRevision&&w.receipt_id===s.receiptId&&w.source_digest===s.sourceDigest&&[w.min_x,w.min_y,w.max_x,w.max_y].every((v,i)=>v===b[i])&&w.city===q.city&&w.topology_hash===q.topologyHash&&w.world_version===q.worldVersion&&w.world_ms===q.worldMs&&w.clock_revision===q.clockRevision&&w.from_real_ms===f.fromRealMs&&w.through_real_ms===f.throughRealMs&&w.from_motion_ms===f.fromMotionMs&&w.motion_ms===f.motionMs&&N(w.through_real_ms)&&w.through_real_ms<=now&&w.through_real_ms+2000>now;
 }
 async function read(env,input,authority){
  if(authority!==formalCellEventAuthority||!env?.XILE_DB?.prepare||!input?.frame||input.source?.category!=='formal-motion'||input.source?.sourceOwner!==sourceKey||input.source?.complete!==true||!N(input.source?.sourceRevision,1)||!H(input.source?.sourceDigest)||!K(input.source?.receiptId))return null;
  try{const db=env.XILE_DB,f=input.frame,q=f.scope;if(!q||!K(q.epochId)||!N(q.epochAt,1)||!N(q.worldVersion,1)||!N(q.worldMs,q.epochAt)||!N(q.city)||q.city>62||!H(q.topologyHash)||!N(q.clockRevision)||!K(f.cellKey)||!Array.isArray(f.bounds)||f.bounds.length!==4||!f.bounds.every(Number.isSafeInteger)||f.bounds[0]>=f.bounds[2]||f.bounds[1]>=f.bounds[3]||!N(f.fromRealMs,1)||!N(f.throughRealMs,f.fromRealMs+1)||f.throughRealMs-f.fromRealMs>2000||!N(f.fromMotionMs)||!N(f.motionMs,f.fromMotionMs+1)||f.motionMs-f.fromMotionMs>2000)return null;
   const before=await row(db,f);if(!matches(before,f,input.source,wall()))return null;
   const p=await stationaryOwner.verifyFrameReceipt(env,input,regionalReadinessAuthority);
   if(!p||p.verified!==true||p.sameTransactionalDatabase!==true||p.db!==db||p.category!=='formal-motion'||p.sourceOwner!==sourceKey||p.sourceRevision!==input.source.sourceRevision||p.receiptId!==input.source.receiptId||p.sourceDigest!==input.source.sourceDigest||p.cellKey!==f.cellKey||!same(p.scope,q,sk)||!exact(p.bounds,f.bounds)||!H(p.ownerProofHash)||!H(p.sourceHash))return null;
   const identity=await hash(['formal-cell-event-v1',q.epochId,q.epochAt,f.cellKey,q.topologyHash,p.sourceOwner,p.sourceHash,p.ownerProofHash,p.sourceRevision,p.sourceDigest,p.receiptId]),scope=await hash(['formal-cell-event-scope-v1',q.epochId,q.epochAt,f.cellKey,q.topologyHash,p.sourceOwner,p.sourceHash,p.ownerProofHash]);
   const after=await row(db,f);if(!exact(before,after)||!matches(after,f,input.source,wall()))return null;
   // No coordinates, member identity, private receipt ID or full frame. This
   // is an event scheduling token only. Consumers still revalidate the source
   // and individual grant before publication; no stale retransmission.
   return Object.freeze({source:'verified-formal-cell-event-v1',category:'formal-motion',scope,eventKey:identity,sourceRevision:p.sourceRevision,sourceDigest:p.sourceDigest,observedAt:after.through_real_ms,until:after.through_real_ms+2000,complete:false,displayAuthority:false,authorizesMovement:false,authorizesGrant:false})
  }catch{return null}
 }
 return Object.freeze({read})
}
// One bounded Durable Object local namespace, preserving revision ordering
// across reconnection/restart. Accept only a freshly reverified exact event
// returned by the private original source owner. An invalidation must stop
// display independently; this receipt cannot itself authorize a frame.
export function createFormalCellEventDeduper({owner,storage,scope,wall=Date.now},cap){
 if(cap!==formalCellEventAuthority||typeof owner?.read!=='function'||typeof storage?.transaction!=='function'||!H(scope)||typeof wall!=='function')throw Error('private original cell scope required');
 async function reserve(env,input,authority){
  if(authority!==formalCellEventAuthority)return null;
  const event=await owner.read(env,input,authority);if(!event||event.scope!==scope||event.until<=wall())return null;
  const key='formal-event-watermark-v1:'+scope;
  return storage.transaction(async tx=>{if(event.until<=wall())return null;const current=await tx.get(key);if(current){if(event.sourceRevision<current.revision)return null;if(event.sourceRevision===current.revision){return current.eventKey===event.eventKey?{state:'duplicate',scheduled:false}:null}}await tx.put(key,{revision:event.sourceRevision,eventKey:event.eventKey});return {state:'new',scheduled:true,event}})
 }
 return Object.freeze({reserve})
}
