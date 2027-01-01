// Current original bus positive-source reader. No writes, grants, public route,
// synthetic external occupancy, fee or automatic seat. A signed timetable is
// not a physically committed frame or evidence of whole-scene coverage.
import {surveyLine,fleet} from '../../site/city2d-apricot-network.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
export const originalBusSourceAuthority=Symbol('private original bus source v1');
const N=n=>Number.isSafeInteger(n)&&n>=0,T=s=>typeof s==='string'&&s.length>0&&s.length<=200,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),sort=a=>[...a].sort();
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const scopeKeys=['epochId','epochAt','worldVersion','topologyHash'];
const clockKeys=['protocol','revision','rate','paused'];
const validClock=c=>c&&c.protocol==='world63-dual-phase-v1'&&c.paused===false&&[1.5,50].includes(c.rate)&&N(c.motionMs)&&N(c.worldMs)&&N(c.revision)&&c.revision>0;
const validContext=(c,uid)=>!!c&&c.uid===uid&&c.clockRunning===true&&T(c.epochId)&&N(c.epochAt)&&N(c.worldVersion)&&c.worldVersion>0&&N(c.processedMs)&&N(c.worldMs)&&c.processedMs<=c.worldMs&&H(c.topologyHash)&&typeof c.map?.at==='function';
const qSame=(a,b,uid)=>validContext(a,uid)&&validContext(b,uid)&&same(a,b,[...scopeKeys,'actorCid','actorGeneration','processedMs','topologyRevision'])&&eq(a.staticMotionFence??null,b.staticMotionFence??null)&&a.map===b.map&&b.worldMs>=a.worldMs;
const hullValid=h=>h&&[h.x,h.y,h.c,h.s,h.halfLength,h.halfWidth].every(Number.isFinite)&&Math.abs(h.c*h.c+h.s*h.s-1)<.0001&&h.halfLength>0&&h.halfWidth>0;
const ownedVehicle=v=>typeof v==='string'&&/^apricot-city-v2\/6(?:#\d+)?$/.test(v);
const ids=a=>Array.isArray(a)&&a.every(T)&&new Set(a).size===a.length;
const phaseKey=c=>({clockRevision:c.revision,clockWorldMs:c.worldMs,motionMs:c.motionMs,clockRate:c.rate});
const safeFrameBody=b=>b&&b.source==='committed-vehicle-frame'&&T(b.vehicleId)&&T(b.route)&&N(b.cycle)&&N(b.version)&&N(b.worldMs)&&N(b.motionMs)&&N(b.revision)&&T(b.surfaceToken)&&[b.x,b.y,b.angle].every(Number.isFinite)&&typeof b.safe==='boolean'&&typeof b.doorOpen==='boolean';
const activeSQL=`SELECT r.lease_id,r.seat_id,r.cid,r.generation,r.uid,r.boarding_receipt,r.geometry_digest,r.clock_revision,
 e.lease_id board_evidence,m.lease motion_lease,m.receipt motion_receipt,
 json_extract(p.body,'$.cid') actor_cid,json_extract(p.body,'$.generation') actor_generation,
 h.handoff_id formal_handoff FROM world63_confirmed_bus_rides r
 LEFT JOIN world63_bus_board_evidence e USING(lease_id)
 LEFT JOIN world63_bus_motion m ON m.lease=r.lease_id AND m.uid=r.uid AND m.cid=r.cid AND m.generation=r.generation AND m.world_epoch=r.world_epoch
 LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=r.uid
 LEFT JOIN world63_bus_formal_handoff_v1 h ON h.uid=r.uid AND h.cid=r.cid AND h.generation=r.generation AND h.epoch_id||':'||h.epoch_at=r.world_epoch AND h.closed_receipt IS NULL
 WHERE r.world_epoch=? AND r.vehicle_id=? AND r.delivered_motion_ms IS NULL ORDER BY r.seat_id LIMIT 65`;
const frameSQL=`SELECT f.*,s.token matched_surface,s.revision surface_revision,s.world_version surface_world_version,s.motion_ms surface_motion_ms,s.surface_version matched_surface_version,s.body surface_body
 FROM world63_bus_vehicle_frames f JOIN world63_bus_surfaces s ON s.world_epoch=f.world_epoch AND s.vehicle_id=f.vehicle_id AND s.token=json_extract(f.body,'$.surfaceToken')
 WHERE f.world_epoch=? AND f.vehicle_id=?`;
export function createOriginalBusSource({readContext,readClock,readProcessedClock,readExternalSeatProof,seatSourceHash,wall=Date.now}={},authority){
 if(authority!==originalBusSourceAuthority||[readContext,readClock,wall].some(f=>typeof f!=='function'))throw Error('private original bus clock/map owner required');
 const maps=new WeakMap();
 async function warm(env,uid,cap){
  if(cap!==originalBusSourceAuthority||!env?.XILE_DB?.prepare||!T(uid))return null;
  try{const q=await readContext(env,uid);if(!validContext(q,uid))return null;const rev=q.map.busGroundRevision?.()??0;
   if(!N(rev))return null;const previous=maps.get(q.map);if(previous&&previous.topologyHash===q.topologyHash&&previous.revision===rev)return {ok:true,geometryDigest:previous.geometryDigest};
   const work=surveyLine(q.map,apricotLines[5],new Map());let n;do{n=work.next()}while(!n.done);const table=n.value;
   if(!table||table.line.key!=='apricot-city-v2/6'||q.map.busGroundRevision?.()!==undefined&&q.map.busGroundRevision()!==rev||table.runs.length<2||table.runs[0].r.key!=='apricot-city-v2/6/0')return null;
   const q2=await readContext(env,uid);if(!qSame(q,q2,uid))return null;
   const entry={revision:rev,topologyHash:q.topologyHash,table,geometryDigest:await digest(['apricot-city-v2/verified-frame/1',rev,apricotLines,apricotTiming])};maps.set(q.map,entry);return {ok:true,geometryDigest:entry.geometryDigest};
  }catch{return null}
 }
 async function snapshot(env,uid){
  const q=await readContext(env,uid),clock=await readClock(env),cached=q&&maps.get(q.map);
  if(!validContext(q,uid)||!validClock(clock)||!cached||cached.topologyHash!==q.topologyHash||cached.revision!==(q.map.busGroundRevision?.()??0)||Math.abs(clock.worldMs-q.worldMs)>100000||clock.worldMs<q.processedMs)return null;
  const processed=typeof readProcessedClock==='function'?await readProcessedClock(env):null;
  const aligned=processed?.source==='formal-committed-processed-clock-v1'&&processed.ok===true&&processed.readyForActualActivities===true&&processed.paused===false&&same(processed,q,['epochId','epochAt','worldVersion'])&&processed.processedWorldMs===q.processedMs&&processed.clockRevision===clock.revision;
  return {q,clock,cached,aligned}
 }
 async function again(env,uid,a){
  const q=await readContext(env,uid),c=await readClock(env);
  return qSame(a.q,q,uid)&&validClock(c)&&same(a.clock,c,clockKeys)&&c.motionMs>=a.clock.motionMs&&c.motionMs-a.clock.motionMs<=200&&c.worldMs>=a.clock.worldMs&&(q.map.busGroundRevision?.()??0)===a.cached.revision;
 }
 function proposed(a,t){
  const rows=fleet(a.cached.table,t,a.cached.revision);if(!Array.isArray(rows)||!rows.length||rows.length>16||new Set(rows.map(b=>b.vehicleId)).size!==rows.length)return null;
  const all=[];let omitted=0;for(const b of rows){const h=roadVehicleFootprint(b);if(!ownedVehicle(b.vehicleId)||!T(b.route)||!N(b.cycle)||b.groundRevision!==a.cached.revision||!hullValid(h)||!clearDriveHull(a.q.map,[h.halfLength,h.halfWidth],b.x,b.y,b.angle)){omitted++;continue;}
   all.push({vehicleId:b.vehicleId,route:b.route,cycle:b.cycle,x:b.x,y:b.y,angle:b.angle,stopped:b.stopped===true,atStop:b.atStop??null,nextStop:b.nextStop??null,doorX:b.doorX??null,doorY:b.doorY??null,arrivalPhase:b.arrivalPhase??null,hull:{x:h.x,y:h.y,c:h.c,s:h.s,halfLength:h.halfLength,halfWidth:h.halfWidth,level:'surface'}})
  }return {rows:all,omitted}
 }
 async function proposal(env,uid,cap){
  if(cap!==originalBusSourceAuthority)return null;
  try{const a=await snapshot(env,uid);if(!a)return null;const result=proposed(a,a.clock.motionMs);if(!result?.rows.length||!await again(env,uid,a))return null;const rows=result.rows;
   const scope={...Object.fromEntries(scopeKeys.map(k=>[k,a.q[k]])),processedWorldMs:a.q.processedMs,...phaseKey(a.clock),geometryDigest:a.cached.geometryDigest,groundRevision:a.cached.revision};
   return Object.freeze({source:'original-signed-schedule-proposal-v1',scope,processedAligned:!!a.aligned,scheduledVehicles:rows,omittedStaticInvalid:result.omitted,sourceDigest:await digest([scope,rows,result.omitted]),complete:false,formalPosition:false,collisionAuthority:false,seatAuthority:false,displayAuthority:false,writes:0})
  }catch{return null}
 }
 async function committed(env,uid,vehicleId,cap){
  if(cap!==originalBusSourceAuthority||!ownedVehicle(vehicleId))return null;
  try{const a=await snapshot(env,uid);if(!a)return null;const db=env.XILE_DB,epoch=a.q.epochId+':'+a.q.epochAt,read=()=>db.prepare(frameSQL).bind(epoch,vehicleId).first(),row=await read(),body=parse(row?.body),surface=parse(row?.surface_body);
   if(!row||!safeFrameBody(body)||body.vehicleId!==vehicleId||row.world_epoch!==epoch||body.epoch!==epoch||row.world_version!==a.q.worldVersion||body.version!==a.q.worldVersion||row.revision!==a.clock.revision||body.revision!==row.revision||row.ground_revision!==a.cached.revision||!N(row.motion_ms)||row.motion_ms>a.clock.motionMs||a.clock.motionMs-row.motion_ms>200||body.motionMs!==row.motion_ms||body.worldMs!==row.world_ms||row.world_ms>a.clock.worldMs||
    !T(row.capture_id)||row.matched_surface!==body.surfaceToken||row.surface_revision!==row.revision||row.surface_world_version!==row.world_version||row.surface_motion_ms!==row.motion_ms||row.matched_surface_version!==row.surface_version||body.surfaceVersion!==row.surface_version||surface?.route!==body.route||surface.cycle!==body.cycle)return null;
   const result=proposed(a,row.motion_ms),match=result?.rows.find(x=>x.vehicleId===vehicleId);
   if(!match||match.route!==body.route||match.cycle!==body.cycle||match.x!==body.x||match.y!==body.y||match.angle!==body.angle||match.atStop!==(body.atStop??null)||match.nextStop!==(body.nextStop??null)||match.arrivalPhase!==(body.arrivalPhase??null)||match.doorX!==(body.doorX??null)||match.doorY!==(body.doorY??null))return null;
   const currentSeats=await db.prepare(activeSQL).bind(epoch,vehicleId).all(),active=currentSeats.results;if(!Array.isArray(active)||active.length>64||!ids(active.map(r=>r.seat_id)))return null;
   // Every positive actual occupant comes from original seat/board + own
   // formal handoff/role; a scheduledNPC reservation is not an actual person.
   if(active.some(r=>!T(r.lease_id)||r.lease_id!==r.board_evidence||r.lease_id!==r.motion_lease||r.boarding_receipt!==r.motion_receipt||r.actor_cid!==r.cid||r.actor_generation!==r.generation||!T(r.formal_handoff)||r.geometry_digest!==a.cached.geometryDigest||r.clock_revision!==a.clock.revision))return null;
   let external=null,available=null,seatProof=null,inventory=surface.inventory;
   const scope={epoch,worldVersion:row.world_version,worldMs:row.world_ms,motionMs:row.motion_ms,revision:row.revision,vehicleId,captureId:row.capture_id,surfaceToken:body.surfaceToken,topologyHash:a.q.topologyHash,geometryDigest:a.cached.geometryDigest};
   if(body.safe&&body.doorOpen&&inventory&&inventory.model==='v-city'&&N(inventory.capacity)&&N(inventory.reserved)&&inventory.reserved<=inventory.capacity&&ids(inventory.seats)&&ids(inventory.external)&&typeof readExternalSeatProof==='function'&&H(seatSourceHash)&&a.aligned){
    const s=await readExternalSeatProof(env,scope,cap);
    if(s?.source==='actual-exclusive-bus-seat-coverage-v1'&&s.verified===true&&s.complete===true&&s.sameTransactionalDatabase===true&&s.allSeatWritersFenced===true&&s.db===db&&s.sourceHash===seatSourceHash&&H(s.proofHash)&&eq(s.scope,scope)&&ids(s.externalSeatIds)&&eq(sort(s.externalSeatIds),sort(inventory.external))){
      seatProof={sourceHash:s.sourceHash,proofHash:s.proofHash,scope:s.scope,externalSeatIds:s.externalSeatIds};external=s.externalSeatIds.length;available=inventory.seats.filter(id=>!active.some(r=>r.seat_id===id));
      if(available.length+active.length+external+inventory.reserved>inventory.capacity){external=null;available=null;seatProof=null}
    }
   }
   if(seatProof){const verify=await readExternalSeatProof(env,scope,cap);if(verify?.db!==db||verify.verified!==true||verify.complete!==true||verify.sameTransactionalDatabase!==true||verify.allSeatWritersFenced!==true||!eq(seatProof,{sourceHash:verify.sourceHash,proofHash:verify.proofHash,scope:verify.scope,externalSeatIds:verify.externalSeatIds}))return null;}
   if(!eq(await read(),row)||!eq((await db.prepare(activeSQL).bind(epoch,vehicleId).all()).results,active)||!await again(env,uid,a))return null;
   return Object.freeze({source:'original-committed-bus-frame-positive-v1',scope,processedAligned:!!a.aligned,frame:{...match,receiptId:row.capture_id,safe:body.safe,doorOpen:body.doorOpen},
    originalFormalSeatCount:active.length,modeledReservedSeats:N(inventory?.reserved)?inventory.reserved:null,externalSeatCount:external,availableSeatIds:available,seatCoverage:available!==null,complete:false,collisionAuthority:false,displayAuthority:false,authorizesBoard:false,sourceDigest:await digest([scope,body,surface,active.map(x=>[x.lease_id,x.seat_id,x.boarding_receipt])]),writes:0})
  }catch{return null}
 }
 return Object.freeze({warm,proposal,committed})
}
