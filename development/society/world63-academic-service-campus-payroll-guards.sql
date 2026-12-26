-- Install exclusively in a new synthetic school with the payroll lesson
-- view. The original reserve, work and settlement owners are unchanged.
CREATE TRIGGER pop_pilot_campus_pay_open BEFORE INSERT ON pop_pilot_campus_receipt
 WHEN NEW.expected_revision=0 BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_work_desk d
  JOIN pop_pilot_duty_receipt k ON k.epoch_id=d.epoch AND k.request_id=d.checkin_receipt
   AND k.kind='checkin' AND k.proof_key=json_extract(NEW.lesson,'$.origin.checkIn')
  WHERE d.pilot_id=NEW.pilot_id AND d.epoch=NEW.epoch AND d.economy_rev=NEW.economy_rev
   AND d.world_version=NEW.expected_world AND d.scene_rev=NEW.expected_scene AND d.world_ms=NEW.expected_ms
   AND d.required_service='lesson' AND d.checked_in_at=d.shift_start AND d.cid=NEW.teacher_cid
   AND d.actor_index=json_extract(NEW.lesson,'$.origin.actorIndex')
   AND d.assignment_id=json_extract(NEW.lesson,'$.origin.assignmentId')
   AND d.generation=json_extract(NEW.lesson,'$.performer.generation')
   AND d.role_key=json_extract(NEW.lesson,'$.performer.roleKey')
   AND d.desk_room=json_extract(NEW.lesson,'$.event.room')
   AND d.desk_x=json_extract(NEW.lesson,'$.origin.staff.x') AND d.desk_y=json_extract(NEW.lesson,'$.origin.staff.y')
   AND d.shift_start<=NEW.expected_ms AND d.shift_end>=json_extract(NEW.lesson,'$.event.end')
   AND json_extract(NEW.lesson,'$.origin.source')='campus-duty-v1'
   AND json_extract(NEW.lesson,'$.origin.staff.station')=json_extract(NEW.after_slot,'$.staff')
   AND json_extract(NEW.lesson,'$.origin.seat.station')=json_extract(NEW.after_slot,'$.seat')
 ) THEN RAISE(ABORT,'no verified teaching reservation') END;
END;
CREATE TRIGGER pop_pilot_campus_pay_attend AFTER INSERT ON pop_pilot_campus_receipt
 WHEN NEW.expected_revision=1 BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM pop_pilot_work_academic_event e
  WHERE e.pilot_id=NEW.pilot_id AND e.epoch=NEW.epoch
   AND e.proof='teach:'||json_extract(NEW.after_slot,'$.book.openingId')
   AND e.performed_at=json_extract(NEW.after_slot,'$.startMs')
 ) THEN RAISE(ABORT,'class not covered by signed work intervals') END;
END;
