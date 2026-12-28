// Internal selection for the existing approved bakery owner. No write,
// HTTP input, placement or payroll authority. Always resume from D1, never
// from a previous response (which can be lost after a successful commit).
const stateSQL=`SELECT w.version,json_extract(w.body,'$.now') now,
 r.shift_start,r.shift_end,t.trip_id,t.approval_digest,h.last_request,h.x,h.y,
 i.kind,a.walk_id,s.arrived,coalesce(s.world_ms,a.started_ms) moved,
 (a.street_request=h.last_request AND a.street_seq=h.seq AND a.topology_hash=h.topology_hash
  AND a.cid=r.cid AND a.generation=r.generation AND a.site_id=r.site_id
  AND a.assignment_id=r.assignment_id AND i.kind='walk') walk_current,
 duty.proof_id checked_in,task.receipt_id produced,leave.proof_id checked_out,
 done.completion_id,auth.request_id payment,paid.delta,r.amount
 FROM world63_npc_wage_reservations r
 JOIN society_world w ON w.singleton=1 AND json_extract(w.body,'$.format')=2
 JOIN society_pop_members m ON m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at
  AND m.ordinal=r.ordinal AND m.cid=r.cid AND m.generation=r.generation
  AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active'
  AND json_extract(m.current_json,'$.occupation.assignmentId')=r.assignment_id
 LEFT JOIN world63_npc_bakery_commute_trips t ON t.reservation_id=r.reservation_id
 LEFT JOIN world63_formal_motion_heads h ON h.epoch_id=r.epoch_id AND h.epoch_at=r.epoch_at
  AND h.subject_kind='generated-npc' AND h.subject_key=CAST(r.ordinal AS TEXT)
 LEFT JOIN world63_npc_bakery_commute_intents i ON i.trip_id=t.trip_id AND i.request_id=h.last_request
  AND h.cid=r.cid AND h.generation=r.generation AND h.topology_hash=t.topology_hash
  AND i.x=h.x AND i.y=h.y
 LEFT JOIN world63_npc_bakery_walks a ON a.reservation_id=r.reservation_id
 LEFT JOIN world63_npc_bakery_walk_steps s ON s.walk_id=a.walk_id AND s.step=(
  SELECT max(step) FROM world63_npc_bakery_walk_steps WHERE walk_id=a.walk_id)
 LEFT JOIN world63_npc_bakery_attendance_receipts duty ON duty.trip_id=t.trip_id AND duty.duty='on-duty'
 LEFT JOIN world63_formal_npc_retail_production_tasks task ON task.reservation_id=r.reservation_id
 LEFT JOIN world63_npc_bakery_attendance_receipts leave ON leave.trip_id=t.trip_id AND leave.duty='off-duty'
 LEFT JOIN world63_npc_work_completion done ON done.reservation_id=r.reservation_id
 LEFT JOIN society_npc_economic_authorizations auth ON auth.proof_id=done.completion_id
 LEFT JOIN society_receipts paid ON paid.actor=r.principal_key AND paid.request_id=auth.request_id
  AND auth.principal_key=paid.actor AND auth.kind='npc-wage' AND paid.command=auth.kind AND paid.delta=auth.delta
 WHERE r.reservation_id=? AND r.epoch_id=? AND r.epoch_at=? AND r.ordinal=?
 AND r.cid=? AND r.generation=? AND r.assignment_id=? AND r.choice_id=? AND r.site_id=? AND r.firm_key=?
 AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases WHERE reservation_id=r.reservation_id)`;

export async function nextReservedWorkdayAction(db,trip,world){
 const p=trip.policy;
 const s=await db.prepare(stateSQL).bind(p.reservationId,p.epochId,p.epochAt,p.ordinal,
  p.cid,p.generation,p.assignmentId,p.choiceId,p.siteId,p.firmKey).first();
 const stop=code=>({ok:false,code});
 if(!s||s.version!==world.version||s.now!==world.now||s.shift_start!==p.shiftStart||
    s.shift_end!==p.shiftEnd||s.trip_id&&s.approval_digest!==trip.approvalDigest)
  return stop('workday-scope-changed');
 const act=op=>({ok:true,op});
 const wait=until=>({ok:true,waiting:true,until});
 if(s.payment)return s.delta===s.amount?{ok:true,finished:true}:stop('payment-unconfirmed');
 if(s.completion_id)return s.checked_out&&s.produced?act('pay'):stop('completion-inconsistent');
 if(s.checked_out)return s.produced?act('complete'):stop('production-missing');
 if(s.walk_id&&s.walk_current!==1)return stop('street-head-changed');
 if(s.produced)return s.now<s.shift_end?wait(s.shift_end):act('off-duty');
 if(s.now>=s.shift_end)return stop('production-window-missed');
 if(s.checked_in)return s.now<s.shift_start?wait(s.shift_start):act('produce');
 if(s.now>s.shift_start)return stop('attendance-window-missed');
 if(s.arrived===1)return act('on-duty');
 if(s.now===s.shift_start)return stop('commute-window-missed');
 if(!s.last_request)return s.walk_id?stop('missing-street-head'):act('begin');
 if(!s.kind)return stop('street-head-changed');
 const [x,y]=p.path.at(-1);
 if(s.x!==x||s.y!==y)return s.walk_id?stop('street-head-changed'):act('step');
 if(s.kind!=='walk')return stop('actual-walk-required');
 return s.moved===s.now?wait(s.now+1):act('walk');
}
