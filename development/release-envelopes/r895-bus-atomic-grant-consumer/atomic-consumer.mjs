// Source-only atomic consumer candidate; no grant issuer and no production mount.
// The private #1535 grant ID is only a lookup key. The required durable row,
// exact six-source references and verified issuer must exist in the same DB.
export const isolatedAtomicGrantAuthority=Symbol('isolated bus atomic grant candidate');
const brands=new WeakSet();
const N=(n,min=0)=>Number.isSafeInteger(n)&&n>=min,T=s=>typeof s==='string'&&s.length>0&&s.length<=200,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const QUERY=Object.freeze({"board":"dfdcc4ccbf1e6bc8f90533b8394b830b489b14fbcecea10bd4cacaffcec4d67f","recover":"ba91bc98500549f515b6043b30560eaf803961e8c3536a5d62adab99c479d928","release":"0a1049af6ebe360dc2c7686adfdfc3834930560f7c006d98489bde91ee8333f2"});
const hash=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const now="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const gtable='world63_bus_atomic_grant_candidate_v1',utable='world63_bus_atomic_grant_use_candidate_v1';
const reserve=`WITH q AS (SELECT json(?) j)
 INSERT INTO ${utable}(grant_id,attempt_id,lease_id,receipt_id,op,write_world_ms,write_motion_ms,state,surface_token,frame_id)
 SELECT g.grant_id,json_extract(q.j,'$.attempt'),json_extract(q.j,'$.leaseId'),json_extract(q.j,'$.receiptId'),g.op,json_extract(q.j,'$.writeWorldMs'),json_extract(q.j,'$.writeMotionMs'),'reserved',json_extract(q.j,'$.surfaceToken'),json_extract(q.j,'$.frameId')
 FROM ${gtable} g,q
 WHERE g.grant_id=json_extract(q.j,'$.grantId') AND NOT EXISTS(SELECT 1 FROM ${utable} u WHERE u.grant_id=g.grant_id)
 AND (g.uid,g.cid,g.generation,g.epoch_id,g.epoch_at,g.topology_hash,g.geometry_digest,g.world_version,g.world_ms,g.motion_ms,g.clock_revision,g.surface_version,g.op,g.vehicle_id,g.route_key,g.cycle,g.surface_route,g.surface_cycle,g.source_hash)
 =(json_extract(q.j,'$.uid'),json_extract(q.j,'$.cid'),json_extract(q.j,'$.generation'),json_extract(q.j,'$.epochId'),json_extract(q.j,'$.epochAt'),json_extract(q.j,'$.topologyHash'),json_extract(q.j,'$.geometryDigest'),json_extract(q.j,'$.worldVersion'),json_extract(q.j,'$.worldMs'),json_extract(q.j,'$.motionMs'),json_extract(q.j,'$.clockRevision'),json_extract(q.j,'$.surfaceVersion'),json_extract(q.j,'$.op'),json_extract(q.j,'$.vehicleId'),json_extract(q.j,'$.route'),json_extract(q.j,'$.cycle'),json_extract(q.j,'$.surfaceRoute'),json_extract(q.j,'$.surfaceCycle'),json_extract(q.j,'$.sourceHash'))
 AND g.seat_source_hash=json_extract(q.j,'$.seatOwnerHash') AND length(g.seat_proof_hash)=64 AND g.seat_proof_hash NOT GLOB '*[^0-9a-f]*'
 AND (SELECT count(DISTINCT value) FROM json_each(g.external_seats))=json_array_length(g.external_seats) AND NOT EXISTS(SELECT 1 FROM json_each(g.external_seats) x WHERE x.type<>'text' OR length(x.value)<1 OR length(x.value)>200)
 AND g.revoked=0 AND g.scope_vehicle IS json_extract(q.j,'$.scopeVehicle') AND g.frame_refs=json_extract(q.j,'$.frameRefs')
 AND (g.city,g.min_x,g.max_x,g.min_y,g.max_y)=(json_extract(q.j,'$.city'),json_extract(q.j,'$.rect[0]'),json_extract(q.j,'$.rect[2]'),json_extract(q.j,'$.rect[1]'),json_extract(q.j,'$.rect[3]')) AND length(g.proof_hash)=64 AND g.proof_hash NOT GLOB '*[^0-9a-f]*' AND length(g.source_digest)=64 AND g.source_digest NOT GLOB '*[^0-9a-f]*'
 AND g.issued_real_ms<=${now} AND g.expires_real_ms>${now}
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=g.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=g.committed_world_ms)
 AND EXISTS(SELECT 1 FROM society_entities p WHERE p.kind='people' AND p.entity_id=g.uid AND p.revision<=g.world_version AND json_extract(p.body,'$.cid')=g.cid AND json_extract(p.body,'$.generation')=g.generation
 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased' AND json_extract(p.body,'$.incident') IS NULL
 AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND json_extract(p.body,'$.busRide') IS NULL AND json_extract(p.body,'$.ride') IS NULL AND json_extract(p.body,'$.railJourney') IS NULL AND json_extract(p.body,'$.metro2Journey') IS NULL AND json_extract(p.body,'$.tram') IS NULL AND json_extract(p.body,'$.coastRide') IS NULL AND json_extract(p.body,'$.serverDrive') IS NULL AND json_extract(p.body,'$.flight') IS NULL)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=g.epoch_id AND e.world_ms=g.epoch_at)
 -- Recheck exact #1311/#1497 regional CAS references at the seat mutation,
 -- not just before a network/tool read. Current valid head + original event
 -- and all six exact watermarks must still agree.
 AND (SELECT count(DISTINCT json_extract(r.value,'$[0]')) FROM json_each(g.frame_refs) r)=json_array_length(g.frame_refs)
 AND NOT EXISTS(SELECT 1 FROM json_each(g.frame_refs) r WHERE json_type(r.value)<>'array' OR json_array_length(r.value)<>3 OR NOT EXISTS(
 SELECT 1 FROM world63_region_frame_head_v1 h JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision)
 WHERE h.epoch_id=g.epoch_id AND h.epoch_at=g.epoch_at AND h.cell_key=json_extract(r.value,'$[0]') AND h.revision=json_extract(r.value,'$[1]') AND h.frame_hash=json_extract(r.value,'$[2]') AND h.valid=1 AND f.frame_hash=h.frame_hash
 AND f.city=g.city AND EXISTS(SELECT 1 FROM json_each(q.j,'$.cells') cell WHERE json_extract(cell.value,'$[0]')=f.cell_key AND (f.min_x,f.max_x,f.min_y,f.max_y)=(json_extract(cell.value,'$[1]'),json_extract(cell.value,'$[3]'),json_extract(cell.value,'$[2]'),json_extract(cell.value,'$[4]')))
 AND f.topology_hash=g.topology_hash AND f.world_version=g.world_version AND f.world_ms=g.committed_world_ms AND f.clock_revision=g.clock_revision AND f.motion_ms=g.motion_ms
 AND f.through_real_ms<=${now} AND ${now}-f.through_real_ms<2000
 AND json_array_length(f.frame_json,'$.sources')=6
 AND (SELECT count(DISTINCT json_extract(s.value,'$.category')) FROM json_each(f.frame_json,'$.sources') s)=6
 AND NOT EXISTS(SELECT 1 FROM json_each(f.frame_json,'$.sources') s WHERE json_extract(s.value,'$.complete') IS NOT 1 OR NOT EXISTS(
 SELECT 1 FROM world63_region_source_watermark_v1 w
 WHERE (w.epoch_id,w.epoch_at,w.cell_key,w.category,w.source_owner,w.source_revision,w.receipt_id,w.source_digest,w.valid)
 =(g.epoch_id,g.epoch_at,h.cell_key,json_extract(s.value,'$.category'),json_extract(s.value,'$.sourceOwner'),json_extract(s.value,'$.sourceRevision'),json_extract(s.value,'$.receiptId'),json_extract(s.value,'$.sourceDigest'),1)
 AND (w.topology_hash,w.world_version,w.world_ms,w.clock_revision,w.city,w.min_x,w.max_x,w.min_y,w.max_y)
 =(g.topology_hash,g.world_version,g.committed_world_ms,g.clock_revision,f.city,f.min_x,f.max_x,f.min_y,f.max_y)
 AND w.from_real_ms<=f.from_real_ms AND w.through_real_ms>=f.through_real_ms AND w.from_motion_ms<=f.from_motion_ms AND w.motion_ms>=f.motion_ms))
 ))
 -- The original surface token and exact captured frame/live arrival window
 -- remain required. Recovery uses a new actual landing surface, never time
 -- or a schedule alone. The pre-existing original query also rechecks them.
 AND EXISTS(SELECT 1 FROM world63_bus_surfaces s
 WHERE s.token=json_extract(q.j,'$.surfaceToken') AND s.world_epoch=g.epoch_id||':'||g.epoch_at
 AND s.vehicle_id=CASE WHEN g.op='recover' THEN 'landing:'||json_extract(q.j,'$.leaseId') ELSE g.vehicle_id END
 AND s.world_version=g.world_version AND s.revision=g.clock_revision AND s.surface_version=g.surface_version
 AND s.motion_ms<=g.motion_ms AND g.motion_ms-s.motion_ms<=100
 AND json_extract(s.body,'$.route')=g.surface_route AND json_extract(s.body,'$.cycle')=g.surface_cycle
 AND ((g.op='recover' AND json_array_length(g.external_seats)=0) OR (g.op<>'recover' AND json_type(s.body,'$.inventory.external')='array' AND json_array_length(s.body,'$.inventory.external')=json_array_length(g.external_seats) AND NOT EXISTS(SELECT 1 FROM json_each(g.external_seats) x WHERE NOT EXISTS(SELECT 1 FROM json_each(s.body,'$.inventory.external') y WHERE y.value=x.value)))))
 AND ((g.op='recover' AND EXISTS(SELECT 1 FROM world63_bus_arrival_windows w JOIN world63_confirmed_bus_rides r ON r.lease_id=w.lease_id WHERE w.lease_id=json_extract(q.j,'$.leaseId') AND w.frame=json_extract(q.j,'$.frameId') AND r.curb_x BETWEEN g.min_x AND g.max_x AND r.curb_y BETWEEN g.min_y AND g.max_y))
 OR (g.op<>'recover' AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames f WHERE f.capture_id=json_extract(q.j,'$.frameId') AND f.world_epoch=g.epoch_id||':'||g.epoch_at AND f.vehicle_id=g.vehicle_id AND f.world_version=g.world_version AND f.revision=g.clock_revision AND json_extract(f.body,'$.surfaceToken')=json_extract(q.j,'$.surfaceToken') AND json_extract(f.body,'$.route')=g.surface_route AND json_extract(f.body,'$.cycle')=g.surface_cycle AND json_extract(f.body,'$.x') BETWEEN g.min_x AND g.max_x AND json_extract(f.body,'$.y') BETWEEN g.min_y AND g.max_y AND json_extract(f.body,'$.doorX') BETWEEN g.min_x AND g.max_x AND json_extract(f.body,'$.doorY') BETWEEN g.min_y AND g.max_y)))
 AND (g.op='board' OR EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE r.lease_id=json_extract(q.j,'$.leaseId') AND r.boarding_receipt=json_extract(q.j,'$.receiptId') AND r.delivered_motion_ms IS NULL AND (r.uid,r.cid,r.generation,r.world_epoch,r.route_key,r.vehicle_id,r.cycle,r.geometry_digest)=(g.uid,g.cid,g.generation,g.epoch_id||':'||g.epoch_at,g.route_key,g.vehicle_id,g.cycle,g.geometry_digest)))
 RETURNING grant_id`;
const finalize=`UPDATE ${utable} SET state='consumed' WHERE grant_id=? AND attempt_id=? AND state='reserved'
 AND EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE r.lease_id=${utable}.lease_id AND r.boarding_receipt=${utable}.receipt_id
 AND ((${utable}.op='board' AND r.delivered_motion_ms IS NULL AND r.boarded_world_ms=${utable}.write_world_ms AND r.boarded_motion_ms=${utable}.write_motion_ms)
 OR (${utable}.op IN('release','recover') AND r.delivered_world_ms=${utable}.write_world_ms AND r.delivered_motion_ms=${utable}.write_motion_ms)))
 RETURNING grant_id`;
const cleanup=`DELETE FROM ${utable} WHERE grant_id=? AND attempt_id=? AND state='reserved'`;
export function isIsolatedAtomicGrantConsumer(v,db){return !!v&&brands.has(v)&&v.db===db}
// This is intentionally source-only, exposed solely to a native explicit-
// synthetic fixture. A future production consumer must separately prove
// authoritative issuer, canonical role/foot context and all source writers.
export function createIsolatedAtomicGrantConsumer({db,topologyHash,expectedGrantOwnerHash,expectedSeatOwnerHash,expectedCells,fixture}={},authority){
 if(authority!==isolatedAtomicGrantAuthority||fixture!=='explicit-synthetic-six-source-bus-grant-v1'||!db?.prepare||typeof db.batch!=='function'||!H(topologyHash)||!H(expectedGrantOwnerHash)||!H(expectedSeatOwnerHash)||typeof expectedCells!=='function')return null;
 async function write(c,sql,args){
  const a=c?.actor,op=c?.op,clock=a?.clock,epoch=a?.epoch,s=c?.surface;
  if(!QUERY[op]||typeof sql!=='string'||!Array.isArray(args)||await hash(sql)!==QUERY[op]||
   !T(s?.privateGrant)||!T(a?.uid)||!T(a?.cid)||!N(a?.generation,1)||!T(epoch?.id)||!N(epoch?.at,1)||!N(a?.expectedVersion,1)||
   clock?.paused!==false||!N(clock?.worldMs)||!N(clock?.motionMs)||!N(clock?.revision)||!N(s?.version)||
   ![c.leaseId,c.receiptId,c.vehicleId,c.route,c.surfaceRoute,c.surfaceToken,c.frameId].every(T)||!N(c.cycle)||!N(c.surfaceCycle)||!N(c.writeWorldMs)||!N(c.writeMotionMs)||!H(c.geometryDigest)||
   c.writeMotionMs>clock.motionMs||clock.motionMs-c.writeMotionMs>100||c.writeWorldMs>clock.worldMs)return null;
  const attempt=crypto.randomUUID(),grantId=s.privateGrant;
  let grant,refs,rect,cells;
  try{
   grant=await db.prepare("SELECT city,min_x,max_x,min_y,max_y,frame_refs FROM "+gtable+" WHERE grant_id=? AND revoked=0").bind(grantId).first();
   if(!grant||!N(grant.city)||grant.city>=63)return null;
   rect=[grant.min_x,grant.min_y,grant.max_x,grant.max_y];if(!rect.every(Number.isSafeInteger)||rect[0]>rect[2]||rect[1]>rect[3]||rect[2]-rect[0]>720||rect[3]-rect[1]>720)return null;
   refs=JSON.parse(grant.frame_refs);cells=await expectedCells(rect);
   if(!Array.isArray(refs)||!Array.isArray(cells)||!cells.length||cells.length>9||cells.length!==refs.length||
    cells.some(x=>!T(x.cellKey)||!Array.isArray(x.bounds)||x.bounds.length!==4||!x.bounds.every(Number.isSafeInteger))||
    refs.some(x=>!Array.isArray(x)||x.length!==3||!T(x[0])||!N(x[1],1)||!H(x[2]))||
    new Set(cells.map(x=>x.cellKey)).size!==cells.length||new Set(refs.map(x=>x[0])).size!==refs.length||
    !cells.every(x=>refs.some(r=>r[0]===x.cellKey)))return null;
  }catch{return null}
  const q={attempt,grantId,city:grant.city,rect,frameRefs:grant.frame_refs,cells:cells.map(x=>[x.cellKey,...x.bounds]),uid:a.uid,cid:a.cid,generation:a.generation,epochId:epoch.id,epochAt:epoch.at,topologyHash,geometryDigest:c.geometryDigest,
   worldVersion:a.expectedVersion,worldMs:clock.worldMs,motionMs:clock.motionMs,clockRevision:clock.revision,surfaceVersion:s.version,
   op,vehicleId:c.vehicleId,scopeVehicle:op==='recover'?null:c.vehicleId,route:c.route,cycle:c.cycle,surfaceRoute:c.surfaceRoute,surfaceCycle:c.surfaceCycle,sourceHash:expectedGrantOwnerHash,seatOwnerHash:expectedSeatOwnerHash,
   leaseId:c.leaseId,receiptId:c.receiptId,writeWorldMs:c.writeWorldMs,writeMotionMs:c.writeMotionMs,surfaceToken:c.surfaceToken,frameId:c.frameId};
  const anchor=op==='board'?' ORDER BY s.key LIMIT 1':' RETURNING lease_id';
  if(sql.split(anchor).length!==2)return null;
  const guarded=sql.replace(anchor,` AND EXISTS(SELECT 1 FROM ${utable} u JOIN ${gtable} g USING(grant_id) WHERE u.grant_id=? AND u.attempt_id=? AND u.state='reserved' AND g.revoked=0 AND g.expires_real_ms>${now})`+anchor);
  // The D1 batch must be atomic. An original failure removes only this
  // reservation; original success without exact consumption aborts via
  // the original-result guard in the cleanup trigger. No reused grant.
  try{
   const out=await db.batch([db.prepare(reserve).bind(JSON.stringify(q)),db.prepare(guarded).bind(...args,grantId,attempt),db.prepare(finalize).bind(grantId,attempt),db.prepare(cleanup).bind(grantId,attempt)]);
   const actual=out?.[1]?.results?.[0],consumed=out?.[2]?.results?.[0];
   return actual?.lease_id===c.leaseId&&consumed?.grant_id===grantId?actual:null;
  }catch{return null}
 }
 const candidate=Object.freeze({db,write});brands.add(candidate);return candidate
}
