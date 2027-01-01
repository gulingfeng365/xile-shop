// Private partial generated NPC public-transit carrier proof. The current
// original bus seat/motion tables are users(id)-bound and never a source of
// generated NPC ownership. No new seat, route, passenger, write or display.
export const generatedTransitOverlayAuthority=Symbol('private typed generated transit overlay');
const mode='owner-reviewed-generated-transit-overlay-v1',MAX=64,TTL=2000;
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,K=x=>typeof x==='string'&&x.length>0&&x.length<=200,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const scopeKeys=['epochId','epochAt','worldVersion','worldMs','topologyHash','clockRevision'];
const same=(a,b,keys=scopeKeys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const validScope=q=>q&&K(q.epochId)&&N(q.epochAt,1)&&N(q.worldVersion,1)&&N(q.worldMs,q.epochAt)&&H(q.topologyHash)&&N(q.clockRevision);
const fail=reason=>({category:'public-transit-carrier',verified:false,complete:false,displayAuthority:false,authorizesMovement:false,rows:[],writes:0,reason});
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
// Original physical inventory guard. A real player lease is a conflict,
// NEVER a proof for any generated NPC, even when a CID or ordinal is equal.
// This is read-only and also useful before a future typed writer is installed.
export async function originalUserSeatConflict(db,epoch,vehicle,seat,authority){
 if(authority!==generatedTransitOverlayAuthority||!db?.prepare||![epoch,vehicle,seat].every(K))return null;
 try{const x=await db.prepare(`SELECT count(*) n,sum(CASE WHEN e.lease_id=r.lease_id AND m.lease=r.lease_id AND m.receipt=r.boarding_receipt AND m.cid=r.cid AND m.generation=r.generation THEN 1 ELSE 0 END) exact
 FROM world63_confirmed_bus_rides r LEFT JOIN world63_bus_board_evidence e USING(lease_id)
 LEFT JOIN world63_bus_motion m ON m.uid=r.uid AND m.cid=r.cid AND m.generation=r.generation AND m.world_epoch=r.world_epoch
 WHERE r.world_epoch=? AND r.vehicle_id=? AND r.seat_id=? AND r.delivered_motion_ms IS NULL`).bind(epoch,vehicle,seat).first();
 if(!N(x?.n)||x.n>1)return null;
 return Object.freeze({occupied:x.n===1,verifiedOriginalUserLease:x.n===1&&x.exact===1,generatedAuthority:false,complete:false});
 }catch{return null}
}
const wantedSQL=`WITH wanted AS (SELECT value j FROM json_each(?))
 SELECT h.subject_key ordinalKey,h.cid,h.generation,h.last_request receiptId,h.seq,p.state_hash stateHash,
 f.capture_id frameReceipt,f.body frameBody,s.token surfaceToken,s.body surfaceBody
 FROM wanted a JOIN society_pop_members p ON p.epoch_id=? AND p.epoch_at=? AND p.ordinal=json_extract(a.j,'$.ordinal')
 AND p.source_kind='generated-npc' AND p.source_key=CAST(p.ordinal AS TEXT) AND p.cid=json_extract(a.j,'$.cid') AND p.generation=json_extract(a.j,'$.generation')
 AND json_extract(p.current_json,'$.lifeState')='active'
 JOIN world63_formal_motion_heads h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at AND h.subject_kind='generated-npc' AND h.subject_key=CAST(p.ordinal AS TEXT) AND h.cid=p.cid AND h.generation=p.generation AND h.last_request=json_extract(a.j,'$.footReceipt') AND h.seq=json_extract(a.j,'$.footSeq') AND h.topology_hash=?
 JOIN world63_formal_motion_receipts mr ON mr.epoch_id=h.epoch_id AND mr.epoch_at=h.epoch_at AND mr.subject_kind=h.subject_kind AND mr.subject_key=h.subject_key AND mr.request_id=h.last_request AND mr.cid=h.cid AND mr.generation=h.generation AND mr.expected_seq+1=h.seq AND mr.x=h.x AND mr.y=h.y AND mr.real_ms=h.real_ms AND mr.topology_hash=h.topology_hash
 JOIN world63_bus_vehicle_frames f ON f.world_epoch=p.epoch_id||':'||p.epoch_at AND f.vehicle_id=json_extract(a.j,'$.vehicleId') AND f.capture_id=json_extract(a.j,'$.frameReceipt') AND f.revision=? AND f.world_version=? AND f.motion_ms=json_extract(a.j,'$.motionMs') AND f.world_ms=json_extract(a.j,'$.frameWorldMs')
 JOIN world63_bus_surfaces s ON s.world_epoch=f.world_epoch AND s.vehicle_id=f.vehicle_id AND s.token=json_extract(f.body,'$.surfaceToken') AND s.token=json_extract(a.j,'$.surfaceToken') AND s.revision=f.revision AND s.world_version=f.world_version AND s.motion_ms=f.motion_ms AND s.surface_version=f.surface_version
 WHERE json_extract(f.body,'$.source')='committed-vehicle-frame' AND json_extract(f.body,'$.route')=json_extract(a.j,'$.route') AND json_extract(f.body,'$.cycle')=json_extract(a.j,'$.cycle')
 AND json_extract(s.body,'$.route')=json_extract(a.j,'$.route') AND json_extract(s.body,'$.cycle')=json_extract(a.j,'$.cycle')
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE r.world_epoch=f.world_epoch AND r.vehicle_id=f.vehicle_id AND r.seat_id=json_extract(a.j,'$.seatId') AND r.delivered_motion_ms IS NULL)
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=p.epoch_id AND e.world_ms=p.epoch_at)
 ORDER BY p.ordinal LIMIT 65`;
export function createGeneratedTransitOverlay({readAuthorizedContext,readOriginalCommittedFrame,readTypedGeneratedSeatBatch=null,expectedGeneratedOwnerHash,wall=Date.now}={}){
 if([readAuthorizedContext,readOriginalCommittedFrame,wall].some(f=>typeof f!=='function'))throw Error('original scoped context and carrier frame owner required');
 return async function read(env,q,authority){
  if(authority!==generatedTransitOverlayAuthority||env?.WORLD63_REALTIME_GENERATED_TRANSIT_OVERLAY!==mode||!env.XILE_DB?.prepare)return fail('disabled');
  if(!validScope(q?.scope)||!Array.isArray(q.subjects)||q.subjects.length>MAX||!q.subjects.every(x=>N(x.ordinal,1)&&x.ordinal<=25000000&&K(x.cid)&&N(x.generation,1)&&K(x.receiptId)&&N(x.seq))||new Set(q.subjects.map(x=>x.ordinal)).size!==q.subjects.length)return fail('scope');
  const db=env.XILE_DB,scope=q.scope,s=q.subjects;
  if(typeof readTypedGeneratedSeatBatch!=='function'||!H(expectedGeneratedOwnerHash))return fail('typed-generated-seat-owner-unavailable');
  try{
   const ctx=await readAuthorizedContext(env,q,authority);
   if(ctx?.db!==db||ctx.verified!==true||!same(ctx,scope)||!ctx.fence?.sql||!Array.isArray(ctx.fence.bind))return fail('original-context-unavailable');
   // A generated-specific owner must provide the actual immutable grant,
   // active live seat, boarding/foot retirement receipt and current frame
   // observation under the SAME database and writer CAS. No user ride shim.
   const proof=await readTypedGeneratedSeatBatch(env,q,authority),at=wall();
   if(proof?.source!=='formal-generated-exclusive-bus-seat-v1'||proof.sourceHash!==expectedGeneratedOwnerHash||proof.db!==db||proof.verified!==true||proof.allSeatWritersFenced!==true||proof.sameTransactionalDatabase!==true||!same(proof.scope,scope)||!N(proof.at)||proof.at>at||at-proof.at>=TTL||!proof.fence?.sql||!Array.isArray(proof.fence.bind)||!Array.isArray(proof.rows)||proof.rows.length>MAX)return fail('typed-generated-seat-proof-unavailable');
   const rows=proof.rows, seen=new Set(),seats=new Set();
   for(const r of rows){
    const a=s.find(x=>x.ordinal===r.ordinal),seatKey=JSON.stringify([r.vehicleId,r.seatId]);
    if(r.subjectKind!=='generated-npc'||!a||r.cid!==a.cid||r.generation!==a.generation||r.footReceipt!==a.receiptId||r.footSeq!==a.seq||r.state!=='carrier-owned'||r.mode!=='bus'||![r.vehicleId,r.route,r.seatId,r.leaseId,r.boardingReceipt,r.frameReceipt,r.surfaceToken].every(K)||!H(r.claimDigest)||!N(r.cycle)||!N(r.motionMs)||!N(r.frameWorldMs,scope.epochAt)||r.frameWorldMs>scope.worldMs||!N(r.observedRealMs,1)||r.observedRealMs>at||at-r.observedRealMs>=TTL||seen.has(r.ordinal)||seats.has(seatKey))return fail('typed-seat-row-mismatch');
    seen.add(r.ordinal);seats.add(seatKey);
   }
   if(!rows.length)return fail('no-positive-generated-carrier');
   if(new Set(rows.map(r=>r.vehicleId)).size>8)return fail('bounded-original-fleet-unavailable');
   const conflict=await db.prepare(`SELECT count(*) n FROM json_each(?) a JOIN world63_confirmed_bus_rides r ON r.world_epoch=? AND r.vehicle_id=json_extract(a.value,'$.vehicleId') AND r.seat_id=json_extract(a.value,'$.seatId') AND r.delivered_motion_ms IS NULL`).bind(JSON.stringify(rows),scope.epochId+':'+scope.epochAt).first();
   if(!N(conflict?.n)||conflict.n>0)return fail('original-user-seat-conflict');
   // Frame owner is independent from generated seat owner. Only actual
   // committed current physical frame, never schedule proposal/model count.
   const frames=new Map();
   for(const r of rows){if(frames.has(r.vehicleId))continue;const frame=await readOriginalCommittedFrame(env,ctx,r.vehicleId,authority);
    if(frame?.source!=='original-committed-bus-frame-positive-v1'||!frame.processedAligned||frame.scope?.epoch!==scope.epochId+':'+scope.epochAt||frame.scope?.worldVersion!==scope.worldVersion||frame.scope?.topologyHash!==scope.topologyHash||frame.scope?.revision!==scope.clockRevision||!H(frame.sourceDigest))return fail('actual-original-frame-unavailable');
    frames.set(r.vehicleId,frame)
   }
   if(!rows.every(r=>{const f=frames.get(r.vehicleId);return f.scope.captureId===r.frameReceipt&&f.scope.surfaceToken===r.surfaceToken&&f.scope.motionMs===r.motionMs&&f.scope.worldMs===r.frameWorldMs&&f.frame?.route===r.route&&f.frame?.cycle===r.cycle}))return fail('frame-pair-mismatch');
   // The future typed owner fence must bind its exact claims/leases and
   // actual fresh frame observations under its atomic writer discipline.
   const sql=wantedSQL.replace(' ORDER BY p.ordinal',' AND ('+ctx.fence.sql+') AND ('+proof.fence.sql+') ORDER BY p.ordinal');
   const args=[JSON.stringify(rows),scope.epochId,scope.epochAt,scope.topologyHash,scope.clockRevision,scope.worldVersion,scope.worldVersion,scope.worldMs,...ctx.fence.bind,...proof.fence.bind];
   const live=(await db.prepare(sql).bind(...args).all()).results;
   if(!Array.isArray(live)||live.length!==rows.length||!rows.every(r=>live.some(x=>x.ordinalKey===String(r.ordinal)&&x.cid===r.cid&&x.generation===r.generation&&x.receiptId===r.footReceipt&&x.seq===r.footSeq&&x.frameReceipt===r.frameReceipt&&x.surfaceToken===r.surfaceToken)))return fail('original-foot-frame-or-seat-conflict');
   const out=[];for(const r of rows)out.push({cid:r.cid,generation:r.generation,receiptId:r.footReceipt,seq:r.footSeq,state:'carrier-owned',until:Math.min(r.observedRealMs,proof.at)+TTL,sourceReceipt:await digest(['generated-original-transit-positive-v1',scope,r.claimDigest,r.boardingReceipt,r.leaseId,frames.get(r.vehicleId).sourceDigest])});
   const final=(await db.prepare(sql).bind(...args).all()).results,now=wall();
   if(!eq(live,final)||now-at>=TTL||out.some(r=>r.until<=now))return fail('changed-or-expired');
   return {category:'public-transit-carrier',verified:true,complete:false,displayAuthority:false,authorizesMovement:false,rows:out,unknownCount:s.length-out.length,at:now,writes:0};
  }catch{return fail('source-unavailable')}
 };
}
