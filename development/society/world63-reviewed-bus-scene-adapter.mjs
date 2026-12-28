// Private bus scene adapter; actual six-source read review alone never grants
// collision or seat mutation. A distinct actual owner grant and seat source
// must bind the original fleet snapshot. Current R866 lacks both.
export const reviewedBusSceneAuthority=Symbol('private reviewed bus scene v1');
const N=n=>Number.isSafeInteger(n)&&n>=0,T=s=>typeof s==='string'&&s.length>0&&s.length<=200,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const C=['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'];
const keyFields=['epoch','revision','worldVersion','motionMs','worldMs','vehicleId'];
const keyOK=k=>k&&T(k.epoch)&&N(k.revision)&&N(k.worldVersion)&&N(k.motionMs)&&N(k.worldMs)&&(k.vehicleId===null||T(k.vehicleId));
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[0]<=r[2]&&r[1]<=r[3]&&r[2]-r[0]<=720&&r[3]-r[1]<=720;
const hull=h=>h&&T(h.id)&&[h.x,h.y,h.c,h.s,h.halfLength,h.halfWidth].every(Number.isFinite)&&Math.abs(h.c*h.c+h.s*h.s-1)<.0001&&h.halfLength>0&&h.halfWidth>0&&['surface','underpass'].includes(h.level);
const payloadRef=(f,s)=>({cellKey:f.cellKey,category:s.category,sourceOwner:s.sourceOwner,sourceRevision:s.sourceRevision,receiptId:s.receiptId,sourceDigest:s.sourceDigest,payload:s.payload});
const query=`SELECT h.cell_key,h.revision,h.frame_hash,h.valid,f.frame_json FROM world63_region_frame_head_v1 h JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision)
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.cell_key IN (SELECT value FROM json_each(?)) ORDER BY h.cell_key LIMIT 10`;
const scopeKeys=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','clockRevision'];
const denied=reason=>({source:'reviewed-bus-six-source-scene-v1',complete:false,collisionAuthority:false,seatAuthority:false,reason,writes:0});
// The resolver and projection callbacks are actual server owner contracts;
// no request body, browser coordinate, timetable, empty database or client
// supplied flag can satisfy them. They remain unmounted until a real owner.
export function createReviewedBusSceneAdapter({env,regionalOwner,regionalAuthority,resolveObservation,projectOwnerSource,readExternalSeatProof,readBusSpecificRegionGrant,readInstalledBusGrantConsumer,expectedConsumerHash,expectedGrantOwnerHash,expectedSeatOwnerHash,wall=Date.now},authority){
 if(authority!==reviewedBusSceneAuthority||!env?.XILE_DB?.prepare||typeof regionalOwner?.review!=='function'||typeof regionalOwner?.verifyFrameSources!=='function'||typeof resolveObservation!=='function'||typeof projectOwnerSource!=='function')throw Error('private exact regional bus owner required');
 const db=env.XILE_DB;
 async function inspect(key,cap){
  if(cap!==reviewedBusSceneAuthority||!keyOK(key))return denied('invalid-private-key');
  try{
   const o=await resolveObservation(env,key,cap);
   if(o?.source!=='original-bus-scene-observation-v1'||o.db!==db||o.verified!==true||!same(o.key,key,keyFields)||!T(o.observerUid)||!validRect(o.rect)||!H(o.topologyHash)||!H(o.ownerGeometryDigest))return denied('actual-scoped-observation-missing');
   const review=await regionalOwner.review(env,{observerUid:o.observerUid,rect:o.rect},regionalAuthority);
   if(!review?.verified||!review.sourceReady||review.mayTransition!==false||review.maySwitchCrowdRenderer!==false)return denied('actual-six-source-review-incomplete');
   const scope=review.scope,refs=review.frameRefs;
   if(!scope||scope.epochId+':'+scope.epochAt!==key.epoch||scope.worldVersion!==key.worldVersion||scope.clockRevision!==key.revision||scope.worldMs>key.worldMs||scope.topologyHash!==o.topologyHash||!Array.isArray(refs)||refs.length<1||refs.length>9||!N(review.throughRealMs)||review.throughRealMs>wall()||wall()-review.throughRealMs>2000)return denied('review-clock-or-scope-mismatch');
   const readRows=()=>db.prepare(query).bind(scope.epochId,scope.epochAt,JSON.stringify(refs.map(r=>r[0]))).all();
   const rows=(await readRows()).results,frames=[];
   if(!Array.isArray(rows)||rows.length!==refs.length)return denied('actual-frame-set-missing');
   for(const r of rows){const expected=refs.find(x=>x[0]===r.cell_key),f=JSON.parse(r.frame_json);
    if(!expected||r.valid!==1||r.revision!==expected[1]||r.frame_hash!==expected[2]||await sha(f)!==r.frame_hash||!same(f.scope,scope,scopeKeys)||f.motionMs!==key.motionMs||f.throughRealMs!==review.throughRealMs||!eq(f.sources.map(v=>v.category),C))return denied('actual-frame-drift');
    frames.push(f)
   }
   if(!await regionalOwner.verifyFrameSources(env,frames,{scope,rect:o.rect,cellKeys:refs.map(r=>r[0]),fenceProof:review.fenceProof,observerUid:o.observerUid}))return denied('owner-receipt-reverification-failed');
   const bodies=new Map(),internal=new Map();
   for(const f of frames)for(const s of f.sources){
    const ref=payloadRef(f,s),p=await projectOwnerSource(env,{scope,key,o,ref},cap);
    // Owner-specific typing (including actual canonical foot, actual
    // registered parked hulls and ordinary occupants) must account for
    // each source item, not use an inferred/empty subset.
    if(p?.source!=='original-regional-source-typed-projection-v1'||p.db!==db||p.verified!==true||p.complete!==true||!eq(p.ref,ref)||!Array.isArray(p.bodies)||!Array.isArray(p.internalOwnedBuses)||p.bodies.length>256||p.internalOwnedBuses.length>16)return denied('actual-typed-owner-projection-missing');
    const swept=s.payload.sweptBodies??[],heads=s.payload.stationaryHeadReceipts??[],parked=s.payload.parkedOwnerKeys??[],ordinary=s.payload.accountedPresenceActors??[],overlay=s.payload.overlayOwnerCids??[];
    if(overlay.length||!eq(p.accountedPresenceActors??[],ordinary)||p.bodies.length!==swept.length+heads.length+parked.length)return denied('unverified-owner-overlay-or-footprint-count');
    for(const h of swept){const actual=p.bodies.filter(x=>x.body?.id===h.id&&x.receiptId===h.receiptId);if(actual.length!==1||!same(actual[0].body,h,['x','y','c','s','halfLength','halfWidth','level'])||(s.category==='closures-signals'?actual[0].group!=='closures':['public-transit','private-commercial-moving'].includes(s.category)?actual[0].group!=='vehicles':!['vehicles','pedestrians'].includes(actual[0].group)))return denied('source-hull-changed');}
    for(const id of heads){const found=p.bodies.filter(x=>x.receiptId===id&&x.group==='pedestrians');if(found.length!==1)return denied('formal-head-projection-missing');const h=await db.prepare(`SELECT h.x,h.y,h.cid,h.generation,h.subject_kind,h.subject_key FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.last_request=? AND h.topology_hash=? AND h.seq=r.expected_seq+1 AND (h.cid,h.generation,h.x,h.y,h.real_ms)=(r.cid,r.generation,r.x,r.y,r.real_ms)`).bind(scope.epochId,scope.epochAt,id,scope.topologyHash).first();if(!h||found[0].body.x!==h.x||found[0].body.y!==h.y)return denied('formal-head-changed');
     if(h.subject_kind==='player'){const owned=await db.prepare('SELECT 1 FROM world63_bus_formal_handoff_v1 WHERE (epoch_id,epoch_at,uid,cid,generation)=(?,?,?,?,?) AND closed_receipt IS NULL').bind(scope.epochId,scope.epochAt,h.subject_key,h.cid,h.generation).first();if(owned)return denied('bus-owned-formal-head-not-foot');}
    }
    for(const id of parked){if(p.bodies.filter(x=>x.ownerKey===id&&x.group==='parked').length!==1)return denied('registered-parked-projection-missing')}
    for(const b of p.bodies){
     if(!['vehicles','parked','pedestrians','closures'].includes(b.group)||!hull(b.body)||!T(b.receiptId))return denied('invalid-typed-body');
     const old=bodies.get(b.body.id);
     if(old&&!eq(old,b))return denied('mixed-body-owner');
     bodies.set(b.body.id,b);if(bodies.size>256)return denied('body-budget-exceeded')
    }
    for(const b of p.internalOwnedBuses){
     // Only a public-transit source owner can omit an exact same private
     // fleet vehicle. A timetable proposal cannot justify this omission.
     if(s.category!=='public-transit'||b?.source!=='original-committed-bus-frame-positive-v1'||b.formalScheduleOnly===true||!T(b.vehicleId)||!T(b.receiptId)||!H(b.geometryDigest)||b.geometryDigest!==o.ownerGeometryDigest||!T(b.bodyId))return denied('unverified-internal-bus-exclusion');
     const old=internal.get(b.bodyId);if(old&&!eq(old,b))return denied('mixed-internal-bus-owner');internal.set(b.bodyId,b)
    }
   }
   for(const [id,i] of internal){const b=bodies.get(id);if(!b||b.group!=='vehicles'||b.receiptId!==i.receiptId)return denied('internal-bus-frame-not-in-source');bodies.delete(id)}
   const typed={vehicles:[],parked:[],pedestrians:[],closures:[]};for(const b of bodies.values())typed[b.group].push(b.body);
   // Do not upgrade a pure read result into an original fleet operation.
   const final=await regionalOwner.review(env,{observerUid:o.observerUid,rect:o.rect},regionalAuthority);
   if(!final?.verified||!final.sourceReady||!same(final.scope,scope,scopeKeys)||!eq(final.frameRefs,refs)||!eq(final.fenceProof,review.fenceProof)||!eq((await readRows()).results,rows))return denied('source-read-changed');
   return {source:'reviewed-bus-six-source-scene-v1',complete:false,collisionAuthority:false,seatAuthority:false,sourceReady:true,scope,refs,observation:o,typed,throughRealMs:review.throughRealMs,sourceDigest:await sha([scope,refs,typed,[...internal]]),writes:0}
  }catch{return denied('actual-scene-unavailable')}
 }
 async function readSnapshot(key,cap){
  if(cap!==reviewedBusSceneAuthority||typeof readBusSpecificRegionGrant!=='function'||typeof readExternalSeatProof!=='function'||typeof readInstalledBusGrantConsumer!=='function'||!H(expectedConsumerHash)||!H(expectedGrantOwnerHash)||!H(expectedSeatOwnerHash))return null;
  try{const consumer=await readInstalledBusGrantConsumer(env,cap);if(consumer?.db!==db||consumer.verified!==true||consumer.sourceHash!==expectedConsumerHash||consumer.atomicOriginalBoardAndRelease!==true||consumer.privateGrantPreserved!==true||!H(consumer.proofHash))return null;
   const scene=await inspect(key,cap);if(!scene.sourceReady)return null;
   const g=await readBusSpecificRegionGrant(env,{key,scene},cap);
   // Existing generated-foot regional lease and pure read review are not
   // bus grants. A genuine bus-specific owner must have atomic writer
   // fencing, expiring current scope, and a monotone surface revision.
   if(g?.source!=='actual-bus-specific-region-grant-v1'||g.db!==db||!g.verified||g.sameTransactionalDatabase!==true||g.allWritersFenced!==true||g.sourceHash!==expectedGrantOwnerHash||!H(g.proofHash)||!T(g.grantId)||!eq(g.scope,scene.scope)||!eq(g.frameRefs,scene.refs)||g.sourceDigest!==scene.sourceDigest||!same(g.key,key,keyFields)||!N(g.surfaceVersion)||!N(g.expiresRealMs)||g.expiresRealMs<=wall()||g.expiresRealMs-wall()>2000)return null;
   const s=await readExternalSeatProof(env,{key,scene,grant:g},cap);
   if(s?.source!=='actual-exclusive-bus-seat-coverage-v1'||s.db!==db||!s.verified||!s.complete||s.sameTransactionalDatabase!==true||s.allSeatWritersFenced!==true||s.sourceHash!==expectedSeatOwnerHash||!H(s.proofHash)||!same(s.key,key,keyFields)||s.grantId!==g.grantId||!Array.isArray(s.externalSeatIds)||s.externalSeatIds.some(x=>!T(x))||new Set(s.externalSeatIds).size!==s.externalSeatIds.length||key.vehicleId===null&&s.externalSeatIds.length)return null;
   const again=await readBusSpecificRegionGrant(env,{key,scene},cap),seatAgain=await readExternalSeatProof(env,{key,scene,grant:g},cap);
   const installed=await readInstalledBusGrantConsumer(env,cap);if(installed?.db!==db||installed.verified!==true||installed.atomicOriginalBoardAndRelease!==true||installed.privateGrantPreserved!==true||!same(installed,consumer,['sourceHash','proofHash']))return null;
   if(!same(again,g,['grantId','proofHash','sourceDigest','surfaceVersion','expiresRealMs'])||!same(seatAgain,s,['proofHash','grantId','sourceHash'])||!eq(seatAgain.externalSeatIds,s.externalSeatIds)||g.expiresRealMs<=wall())return null;
   // This adapter may be used only with a fleet owner that consumes and
   // atomically rechecks the private grant in its original transaction.
   return {...key,version:g.surfaceVersion,...scene.typed,occupiedSeats:[...s.externalSeatIds],coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},privateGrant:g.grantId}
  }catch{return null}
 }
 return Object.freeze({inspect,readSnapshot})
}
