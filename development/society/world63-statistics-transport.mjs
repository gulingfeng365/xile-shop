// An optional, append-only source of transport-owner commitments. Keep
// canonical walks in the motion reader. Only supplement their purpose.
export const transportTable='world63_npc_transport_steps_v1';
const modes=['walk','car','bus','tram'];
export const transportMetrics=['walked','car','bus','tram','commuteWalk','commuteCar','commuteBus','commuteTram'];
export const workWalk=`EXISTS(SELECT 1 FROM ${transportTable} v WHERE v.epoch_id=r.epoch_id
 AND v.epoch_at=r.epoch_at AND v.ordinal=CAST(r.subject_key AS INTEGER) AND v.motion_proof=r.request_id
 AND v.cid=r.cid AND v.generation=r.generation AND v.world_version=r.world_version AND v.world_ms=r.world_ms
 AND v.mode='walk' AND v.assignment_id IS NOT NULL AND v.site_id IS NOT NULL AND v.choice_id IS NOT NULL)`;

// A leg is attributed to the time its movement was observed. Stop at
// that timestamp, never extrapolate forward from a board, ETA or route.
export function vehicleSQL(both,identity){
  return `UNION ALL SELECT q.area,v.ordinal,v.world_ms=s.now AND v.moving=1,
    ${both?'v.world_ms>s.now-3600000,':''} v.assignment_id IS NOT NULL AND v.site_id IS NOT NULL
    AND v.choice_id IS NOT NULL, v.mode
   FROM guard CROSS JOIN s CROSS JOIN ranges q CROSS JOIN ${transportTable} v CROSS JOIN society_pop_members m
   WHERE NOT guard.limited AND v.epoch_id=s.eid AND v.epoch_at=s.origin AND v.ordinal BETWEEN q.lo AND q.hi
   AND v.world_ms>s.since AND v.world_ms<=s.now AND v.start_ms>=s.origin AND v.start_ms<v.world_ms
   AND v.world_version<=s.version AND v.generation=1 AND v.mode IN ('car','bus','tram')
   AND v.origin<>v.destination AND length(v.passenger_proof)>0 AND length(v.motion_proof)>0
   AND v.passenger_proof<>v.motion_proof AND v.cid GLOB 'npc-cid-*' AND length(v.cid)=72
   AND substr(v.cid,9) NOT GLOB '*[^a-f0-9]*' AND ${identity}
   AND m.epoch_id=s.eid AND m.epoch_at=s.origin AND m.ordinal=v.ordinal AND m.cid=v.cid
   AND m.generation=v.generation AND m.source_kind='generated-npc' AND m.world_version<=s.version
   AND EXISTS(SELECT 1 FROM society_pop_authority_proofs p WHERE p.epoch_id=s.eid AND p.epoch_at=s.origin
    AND p.proof_id=m.admission_proof AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation
    AND p.kind='admit' AND p.authority_domain='formal-generated-admission' AND p.world_version<=v.world_version
    AND p.expected_revision=0 AND p.payload_hash=m.registration_hash AND p.consumed_request='admit:'||m.registration_request)`;
}

// Use per-person flags. Transfers count once overall and once per mode.
// SQLite column names are case-insensitive, so names for the flags
// must not overlap the final count columns.
export function modeProjection(both){
  const variants=both?['','Hour']:[''];
  const grouped=[],counted=[],names=[];
  for (const suffix of variants){
    transportMetrics.forEach((metric,i)=>{
      const name=metric+suffix;
      grouped.push(`max(mode='${modes[i%4]}'${i>=4?' AND commute':''}${suffix?' AND withinHour':''}) flag_${name}`);
      counted.push(`count(*) FILTER(WHERE flag_${name}) ${name}`);
      names.push(name);
    });
  }
  return {grouped:','+grouped.join(','),counted:','+counted.join(','),names};
}
