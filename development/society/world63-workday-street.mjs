import {generatedFormalCidProposal,formalPopEventProofDescriptor,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {staticMotionReleaseRuntime as release} from './world63-static-motion-release-adapter.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

// Bounded owner pilot. Only a fresh committed walk can appear outdoors.
// Use the current motion head, never the approved route or an initial anchor.
const sql=`SELECT h.x,h.y,h.real_ms,i.x0
 FROM world63_formal_motion_heads h
 JOIN world63_formal_motion_receipts r USING(epoch_id,epoch_at,subject_kind,subject_key,cid,generation)
 JOIN world63_npc_bakery_commute_intents i ON i.request_id=h.last_request
 JOIN world63_npc_bakery_commute_trips t ON t.trip_id=i.trip_id AND t.topology_hash=h.topology_hash
 JOIN world63_npc_wage_reservations b ON b.reservation_id=t.reservation_id
 JOIN society_pop_members m ON m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at
  AND m.ordinal=t.ordinal AND m.cid=h.cid AND m.generation=h.generation
 JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key='46'
  AND h.topology_hash=? AND h.real_ms BETWEEN ? AND ? AND h.world_ms<=? AND h.world_version<=w.version
  AND h.x BETWEEN ? AND ? AND h.y BETWEEN ? AND ?
  AND r.request_id=h.last_request AND r.kind='walk' AND r.expected_seq=h.seq-1 AND r.topology_hash=h.topology_hash
  AND r.x=h.x AND r.y=h.y AND r.real_ms=h.real_ms AND r.world_ms=h.world_ms AND r.world_version=h.world_version
  AND i.kind=r.kind AND i.x=h.x AND i.y=h.y AND i.x0=r.x0 AND i.y0=r.y0 AND i.expected_seq=r.expected_seq
  AND (i.x0<>i.x OR i.y0<>i.y) AND t.epoch_id=h.epoch_id AND t.epoch_at=h.epoch_at
  AND t.ordinal=46 AND t.cid=h.cid AND t.generation=h.generation AND t.assignment_id=b.assignment_id
  AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active'
  AND json_extract(m.current_json,'$.occupation.assignmentId')=b.assignment_id
  AND b.shift_end>json_extract(w.body,'$.now')
  AND NOT EXISTS(SELECT 1 FROM world63_npc_bakery_walks a WHERE a.reservation_id=t.reservation_id)
  AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases u WHERE u.reservation_id=t.reservation_id)`;

export async function readWorkdayStreet(db,viewer,topologyHash,now){
 const {version,processedMs,epochId,epochAt,x,y}=viewer;
 try{
  const row=await db.prepare(sql).bind(version,processedMs,epochId,epochAt,topologyHash,
   now-2500,now,processedMs,x-1500,x+1500,y-1500,y+1500).first();
  if(!row||Math.hypot(x-row.x,y-row.y)>1500)return null;
  return {x:row.x,y:row.y,dir:Math.sign(row.x-row.x0)||1,ttl:2500-(now-row.real_ms)};
 }catch{return null} // Optional tables absent on older releases.
}

// Independent read scope. The bakery's dedicated trip policy is never widened.
export const nationalStreetEnabled=env=>env?.WORLD63_WORKDAY_STREET_NATIONAL==='owner-approved-materialized-walks-v1';
const integer=Number.isSafeInteger;
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),
 b=>b.toString(16).padStart(2,'0')).join('');

// Two disjoint seeks on the existing x/y index, starting at the viewer.
// Each can supply the whole shortlist if the other side is empty. Ordering
// by radial distance happens on at most 96 rows, never the whole x stripe.
const side=order=>`SELECT *, (x-?)*(x-?)+(y-?)*(y-?) AS distance2
 FROM world63_formal_motion_heads INDEXED BY world63_formal_motion_scene_index
 WHERE epoch_id=? AND epoch_at=? AND subject_kind='generated-npc'
 AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND real_ms>? AND real_ms<=?
 AND topology_hash=? AND seq>0 AND generation=1 AND subject_key<>'46'
 AND last_request NOT LIKE 'bakery-commute:%' AND last_request NOT LIKE 'npc-return-bridge:%'
 AND distance2 BETWEEN 1024 AND 2250000
 ORDER BY x ${order},y ${order} LIMIT 48`;
const candidates=`WITH h AS MATERIALIZED (
 SELECT * FROM (
  SELECT * FROM (${side('DESC')}) AS west
  UNION ALL
  SELECT * FROM (${side('ASC')}) AS east
 ) AS nearby ORDER BY distance2,real_ms DESC,subject_key LIMIT 48
)
SELECT h.*,r.x0,r.y0,r.payload_hash,r.source_receipt,m.ordinal,m.revision,m.current_json,m.state_hash,
 m.population_ref,a.manifest_id,j.payload_json appointment,j.payload_hash job_hash,
 j.request_id job_request,j.proof_id job_proof,j.expected_revision job_revision,
 j.world_version job_version,j.world_ms job_ms,
 f.request_id frame_request,f.expected_seq frame_seq,f.room_after,f.operation,f.role_revision,
 f.role_hash,f.static_map_revision,f.payload_hash frame_hash,
 CASE WHEN f.operation='street-walk' THEN json_array('interior-motion-extension-v1',f.epoch_id,f.epoch_at,
 f.subject_kind,f.subject_key,f.cid,f.generation,f.role_revision,f.role_hash,f.manifest_id,f.request_id,
 f.expected_seq,f.prior_receipt,f.operation,f.world_version,f.processed_ms,f.world_ms,f.accepted_real_ms,
 f.real_ms,f.topology_hash,f.static_map_revision,f.plot_id,f.room_before,f.room_after,f.from_x,f.from_y,
 f.to_x,f.to_y,f.street_x0,f.street_y0,f.street_x,f.street_y,f.station_id,f.lease_id,f.lease_until,f.geometry_hash,
 f.source_proof) END frame
FROM h
CROSS JOIN society_world w
CROSS JOIN world63_formal_motion_receipts r
CROSS JOIN society_pop_members m
CROSS JOIN world63_c38_allocation_manifest a
CROSS JOIN society_pop_events j
CROSS JOIN society_pop_authority_proofs p
LEFT JOIN world63_formal_interior_frame_v1 f ON
 (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key)
 AND f.expected_seq=(SELECT z.expected_seq FROM world63_formal_interior_frame_v1 z
 WHERE (z.epoch_id,z.epoch_at,z.subject_kind,z.subject_key)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key)
 ORDER BY z.expected_seq DESC LIMIT 1)
WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2
 AND (SELECT count(*) FROM sqlite_schema WHERE type='trigger' AND tbl_name='world63_formal_motion_receipts'
 AND name IN ('world63_formal_motion_receipt_no_update','world63_formal_motion_receipt_no_delete'))=2
 AND h.world_ms BETWEEN h.epoch_at AND json_extract(w.body,'$.now') AND h.world_version BETWEEN 1 AND w.version
 AND (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=
 (h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)
 AND (r.cid,r.generation,r.expected_seq+1,r.kind,r.topology_hash,r.x,r.y,r.real_ms,r.world_ms,r.world_version)=
 (h.cid,h.generation,h.seq,'walk',h.topology_hash,h.x,h.y,h.real_ms,h.world_ms,h.world_version)
 AND m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND m.ordinal=CAST(h.subject_key AS INTEGER)
 AND CAST(m.ordinal AS TEXT)=h.subject_key AND m.cid=h.cid AND m.generation=1 AND m.source_kind='generated-npc'
 AND m.source_key=m.population_ref AND m.source_revision=0 AND m.world_version<=h.world_version
 AND m.last_world_ms BETWEEN h.epoch_at AND h.world_ms AND m.revision>1
 AND a.epoch_id=h.epoch_id AND a.epoch_at=h.epoch_at
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=a.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index c WHERE c.formal_cid=h.cid
 AND (c.formal_ordinal<>m.ordinal OR c.generation<>1 OR c.manifest_id<>a.manifest_id))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index c WHERE c.formal_ordinal=m.ordinal
 AND (c.formal_cid<>h.cid OR c.generation<>1 OR c.manifest_id<>a.manifest_id))
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=h.epoch_id AND l.epoch_at=h.epoch_at AND l.cid=h.cid)
 AND NOT EXISTS(SELECT 1 FROM society_entities s INDEXED BY society_pop_source_cid_idx
 WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=+h.cid)
 AND EXISTS(SELECT 1 FROM society_pop_authority_proofs b WHERE b.epoch_id=m.epoch_id AND b.epoch_at=m.epoch_at
 AND b.proof_id=m.admission_proof AND b.ordinal=m.ordinal AND b.cid=m.cid AND b.generation=1 AND b.kind='admit'
 AND b.expected_revision=0 AND b.authority_domain='formal-generated-admission' AND b.payload_hash=m.registration_hash
 AND b.consumed_request='admit:'||m.registration_request AND b.world_version<=m.world_version)
 AND EXISTS(SELECT 1 FROM society_pop_events e WHERE e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at
 AND e.request_id=m.last_request AND e.ordinal=m.ordinal AND e.cid=m.cid AND e.generation=1 AND e.revision=m.revision
 AND e.next_state_hash=m.state_hash AND e.next_state_json=m.current_json AND e.world_ms=m.last_world_ms AND e.world_version=m.world_version)
 AND j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=1
 AND j.event_type='appointment' AND j.world_ms BETWEEN m.epoch_at AND m.last_world_ms AND j.world_version<=m.world_version
 AND j.revision=(SELECT z.revision FROM society_pop_events z WHERE z.epoch_id=m.epoch_id AND z.epoch_at=m.epoch_at
 AND z.ordinal=m.ordinal AND z.revision<=m.revision AND z.event_type IN ('appointment','leave') ORDER BY z.revision DESC LIMIT 1)
 AND p.epoch_id=j.epoch_id AND p.epoch_at=j.epoch_at AND p.proof_id=j.proof_id AND p.ordinal=j.ordinal
 AND p.cid=j.cid AND p.generation=1 AND p.expected_revision=j.expected_revision AND p.world_version=j.world_version
 AND p.kind='event' AND p.authority_domain='formal-employment' AND p.payload_hash=j.payload_hash
 AND p.consumed_request='event:'||j.request_id
 AND (f.request_id IS NULL OR (f.room_after='street' AND f.expected_seq<h.seq AND f.cid=h.cid AND f.generation=1
 AND f.manifest_id=a.manifest_id AND f.topology_hash=h.topology_hash AND f.real_ms<=h.real_ms
 AND (f.expected_seq<h.seq-1 OR (f.request_id=h.last_request AND f.operation='street-walk' AND f.room_before='street'
 AND f.world_version=h.world_version AND f.world_ms=h.world_ms AND f.real_ms=h.real_ms
 AND (f.street_x0,f.street_y0,f.street_x,f.street_y)=(r.x0,r.y0,h.x,h.y)))))
 ORDER BY h.real_ms DESC,h.distance2,h.subject_key LIMIT 48`;

async function verified(r,map,staticRevision){
 const {x,y,x0,y0}=r,dx=x-x0,dy=y-y0,d=Math.hypot(dx,dy);
 if(![x,y,x0,y0,r.seq,r.world_ms,r.world_version,r.real_ms].every(integer)||!r.last_request||
    d<=0||d>80||dx&&dy||!map?.at)return false;
 const q={epochId:r.epoch_id,epochAt:r.epoch_at,ordinal:r.ordinal};
 if(resolveGeneratedPopulation(r.ordinal,q)?.populationReference!==r.population_ref||
    await generatedFormalCidProposal(q)!==r.cid)return false;
 const state=JSON.parse(r.current_json),job=state.occupation;
 if(state.lifeState!=='active'||!integer(state.age)||state.age<18||state.age>130||!job||
    state.suspended||state.deceased||state.vehicle||state.ride||state.busRide||state.railJourney||
    state.room!=null&&state.room!=='street'||state.attendance!==null&&
    (state.attendance?.duty!=='off-duty'||state.attendance.assignmentId!==job.assignmentId)||
    await digest(r.current_json)!==r.state_hash)return false;
 const proof=await formalPopEventProofDescriptor({...q,cid:r.cid,generation:1,populationReference:r.population_ref,
  expectedRevision:r.job_revision,worldMs:r.job_ms,worldVersion:r.job_version,requestId:r.job_request,
  proofId:r.job_proof,type:'appointment',data:job},formalPopDurableAuthority);
 if(!proof||proof.payloadHash!==r.job_hash||await digest(r.appointment)!==r.job_hash)return false;
 if(r.source_receipt==='interior-v1:'+r.last_request){
  if(!staticRevision||r.static_map_revision!==staticRevision||r.frame_request!==r.last_request||
    r.frame_seq!==r.seq-1||r.operation!=='street-walk'||r.role_revision!==r.revision||
    r.role_hash!==r.state_hash||r.frame_hash!==r.payload_hash||
    await digest(JSON.stringify(JSON.parse(r.frame)))!==r.frame_hash)return false;
 }else{
  const dir=dx>0?'east':dx<0?'west':dy>0?'south':'north';
  if(r.frame_seq===r.seq-1||r.source_receipt!=='direction:'+dir||
     await digest(JSON.stringify([r.epoch_id,r.epoch_at,'generated-npc',r.subject_key,r.cid,1,
      r.last_request,r.seq-1,'walk',r.source_receipt,[x0,y0],[x,y],r.topology_hash]))!==r.payload_hash)return false;
 }
 for(let i=0;i<=d;i+=1){
  const a=x0+Math.sign(dx)*i,b=y0+Math.sign(dy)*i,t=map.at(a,b);
  if(!t||t.water||t.lake||t.network?.tunnel||t.network?.closed||blocker('street',a,b,map,true)||
     pedestrianRoadPlace(t,a,b)==='road')return false;
 }
 return true;
}

export async function readNationalWorkdayStreet(env,viewer,map,topologyHash){
 if(!nationalStreetEnabled(env)||viewer?.room!=='street'||viewer.vehicle!==0||viewer.suspended||!/^[0-9a-f]{64}$/.test(topologyHash))return [];
 const {epochId,epochAt,version,processedMs,x,y}=viewer,now=Date.now();
 if(![epochAt,version,processedMs,x,y,viewer.seen].every(integer)||version<1||processedMs<epochAt||
    viewer.seen<now-8000||viewer.seen>now+1000||!viewer.uid||!viewer.cid||!viewer.generation)return [];
 try{
  const scope=await release.resolve(env,viewer);
  if(scope.phase==='blocked'||scope.phase==='active'&&scope.topologyHash!==topologyHash)return [];
  const bounds=(lo,hi)=>[x,x,y,y,epochId,epochAt,lo,hi,y-1500,y+1500,now-2500,now,topologyHash];
  const stmt=env.XILE_DB.prepare(candidates).bind(...bounds(x-1500,x-1),...bounds(x,x+1500),version,processedMs);
  const read=async()=>{
   const a=await stmt.all();
   if(a.success===false||!Array.isArray(a.results)||a.results.length>48)throw Error('street unavailable');
   return a.results;
  };
  // Bad proofs and overlapping walkers must not consume display slots.
  // Only verified records may suppress a later neighbour.
  const rows=await read(),proofs=new Set(),chosen=[];
  for(const r of rows){
   const distance=Math.hypot(x-r.x,y-r.y);
   if(distance<32||distance>1500||chosen.some(p=>Math.hypot(p.x-r.x,p.y-r.y)<32))continue;
   try{
    if(!await verified(r,map,scope.staticMapRevision))continue;
    proofs.add(JSON.stringify(r));chosen.push(r);
    if(chosen.length===12)break;
   }catch{}
  }
  if(!proofs.size||!release.equal(scope,await release.resolve(env,viewer)))return [];
  const result=[],latest=await read(),stamp=Date.now();
  if(stamp<now)return [];
  for(const r of latest){
   const ttl=2500-(stamp-r.real_ms);
   if(ttl<=0||!proofs.has(JSON.stringify(r))||result.some(p=>Math.hypot(p.x-r.x,p.y-r.y)<32))continue;
   result.push({x:r.x,y:r.y,dir:Math.sign(r.x-r.x0)||1,ttl});
  }
  return result;
 }catch{return []}
}
