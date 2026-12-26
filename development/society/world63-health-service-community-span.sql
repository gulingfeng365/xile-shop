-- community-reception-v1
-- Readthrough for a receptionist at the verified, occupied counter.
-- Consume only the same private clock changes as the arrival, queue,
-- physician's commute, clinic walk and physician's measured work.
UNION ALL SELECT w.pilot_id,w.epoch,w.local_id,w.actor_index,w.cid,w.generation,w.identity_rev,w.assignment_id,
 w.assignment_rev,w.employer_id,w.contract_rev,w.role_key,w.shift_id,w.shift_start,w.shift_end,
 x.begin_ms,min(x.end_ms,w.shift_end),x.world_version,x.scene_rev,x.receipt
FROM pop_pilot_work_held w
JOIN pop_pilot_community_counter c ON c.pilot_id=w.pilot_id AND c.epoch=w.epoch AND c.local_id=w.local_id
 AND c.cid=w.cid AND c.generation=w.generation AND c.assignment_id=w.assignment_id AND c.shift_id=w.shift_id
 AND c.shift_start=w.shift_start AND c.shift_end=w.shift_end
 AND json_extract(c.body,'$.identityRevision')=w.identity_rev AND json_extract(c.body,'$.assignmentRevision')=w.assignment_rev
 AND json_extract(c.body,'$.employerId')=w.employer_id AND json_extract(c.body,'$.employerRevision')=w.contract_rev
 AND json_extract(c.body,'$.room')=w.desk_room AND json_extract(c.body,'$.position[0]')=w.desk_x
 AND json_extract(c.body,'$.position[1]')=w.desk_y
JOIN pop_pilot_duty_receipt k ON k.epoch_id=w.epoch AND k.request_id=c.checkin AND k.actor_index=w.actor_index
 AND k.cid=w.cid AND k.generation=w.generation AND k.assignment_id=w.assignment_id AND k.assignment_rev=w.assignment_rev
 AND k.employer_id=w.employer_id AND k.employer_rev=w.contract_rev AND k.role_key=w.role_key
 AND k.kind='checkin' AND k.shift_start=w.shift_start AND k.performed_at=w.shift_start
JOIN pop_pilot_community_event d ON d.pilot_id=c.pilot_id AND d.epoch=c.epoch AND d.stage=2
 AND d.guide_cid=w.cid AND d.offer=c.permit AND json_extract(d.record,'$.counter')=c.request_id
JOIN (
 SELECT q.pilot_id,q.epoch,q.offer,json_extract(q.record,'$.walkStart') begin_ms,q.world_ms end_ms,
  q.world_version,q.scene_rev,'intake-queue:'||q.request_id receipt
 FROM pop_pilot_community_event q WHERE q.stage=0
 UNION ALL
 SELECT a.pilot_id,a.epoch,a.offer,json_extract(i.value,'$[0]'),json_extract(i.value,'$[1]'),
  json_extract(i.value,'$[2]'),json_extract(i.value,'$[3]'),'intake-wait:'||a.request_id||':'||i.key
 FROM pop_pilot_community_event a JOIN json_each(a.record,'$.intervals') i WHERE a.stage=1
 UNION ALL
 SELECT r.pilot_id,r.epoch,f.offer,r.expected_ms,r.next_ms,r.expected_world+1,r.expected_scene+1,'intake-duty:'||r.request_id
 FROM pop_pilot_scene_receipts r
 JOIN pop_pilot_community_event f ON f.pilot_id=r.pilot_id AND f.epoch=r.epoch AND f.stage=1
  AND r.cid=f.doctor_cid AND r.expected_ms>=f.world_ms AND r.op IN ('advance-commute','wait-for-shift')
  AND r.next_ms<=json_extract(f.record,'$.appointmentStart')
 UNION ALL
 SELECT a.pilot_id,a.epoch,f.offer,a.expected_ms,a.next_ms,a.expected_world+1,a.expected_scene+1,'intake-walk:'||a.request_id
 FROM pop_pilot_clinic_actions a JOIN pop_pilot_community_event f ON f.pilot_id=a.pilot_id AND f.epoch=a.epoch AND f.stage=2
  AND a.patient_cid=f.patient_cid AND a.doctor_cid=f.doctor_cid AND a.op='patient-step'
  AND a.expected_ms>=f.world_ms AND a.next_ms=a.expected_ms+8000
 UNION ALL
 SELECT i.pilot_id,i.epoch,f.offer,i.start_ms,i.end_ms,i.expected_world+1,i.expected_scene+1,'intake-work:'||i.request_id
 FROM pop_pilot_work_interval i JOIN pop_pilot_community_event f ON f.pilot_id=i.pilot_id AND f.epoch=i.epoch AND f.stage=2
  AND i.cid=f.doctor_cid AND i.role_key='base:0' AND i.shift_start=f.world_ms AND i.start_ms>=f.world_ms
) x ON x.pilot_id=c.pilot_id AND x.epoch=c.epoch AND x.offer=c.permit
WHERE w.role_key='extra:medical-receptionist' AND w.required_service='clinic'
 AND x.begin_ms>=w.shift_start AND x.begin_ms<w.shift_end AND x.end_ms-x.begin_ms BETWEEN 1 AND 600000;
