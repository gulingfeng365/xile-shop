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
