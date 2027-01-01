-- SOURCE-ONLY prospective additive queue. No prior job, clock or player writes.
-- Existing activity tick gate/receipt remains authoritative; new triggers
-- touch only a separately approved new continuous activity job id.
CREATE TABLE world63_pop_activity_queue_job_v1(
 job_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),
 manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),
 origin_district TEXT NOT NULL,initialization_approval_id TEXT NOT NULL,
 approval_hash TEXT NOT NULL REFERENCES world63_pop_activity_approval_v1(approval_hash),
 approved_slots INTEGER NOT NULL CHECK(approved_slots BETWEEN 1 AND 24),
 approved_people INTEGER NOT NULL CHECK(approved_people BETWEEN 1 AND 12288),
 start_world_ms INTEGER NOT NULL,end_world_ms INTEGER NOT NULL CHECK(end_world_ms>start_world_ms),
 issued_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms),
 max_claims_hour INTEGER NOT NULL CHECK(max_claims_hour BETWEEN 3 AND 240)
);
CREATE TABLE world63_pop_activity_queue_slot_v1(
 job_id TEXT NOT NULL REFERENCES world63_pop_activity_queue_job_v1(job_id),
 state_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_partition_v1(state_id),
 receipt_id TEXT NOT NULL,state_hash TEXT NOT NULL,first_ordinal INTEGER NOT NULL,last_ordinal INTEGER NOT NULL,
 sequence INTEGER NOT NULL CHECK(sequence>=1),cursor_hash TEXT NOT NULL,through_world_ms INTEGER NOT NULL,
 world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,
 due_world_ms INTEGER,status TEXT NOT NULL CHECK(status IN('ready','claimed','complete')),claim_id TEXT,
 PRIMARY KEY(job_id,state_id),UNIQUE(job_id,receipt_id),
 CHECK((status='claimed')=(claim_id IS NOT NULL)),CHECK((status='complete')=(due_world_ms IS NULL))
);
CREATE UNIQUE INDEX world63_pop_activity_queue_active_partition_v1 ON world63_pop_activity_queue_slot_v1(state_id) WHERE status IN('ready','claimed');
CREATE INDEX world63_pop_activity_queue_due_v1 ON world63_pop_activity_queue_slot_v1(job_id,status,due_world_ms,state_id);
CREATE INDEX world63_pop_activity_queue_world_head_v1 ON world63_pop_activity_queue_slot_v1(job_id,world_version DESC);
CREATE INDEX world63_pop_activity_queue_processed_head_v1 ON world63_pop_activity_queue_slot_v1(job_id,processed_world_ms DESC);
CREATE INDEX world63_pop_activity_queue_revision_head_v1 ON world63_pop_activity_queue_slot_v1(job_id,clock_revision DESC);
CREATE INDEX world63_pop_activity_queue_clock_head_v1 ON world63_pop_activity_queue_slot_v1(job_id,clock_world_ms DESC);
CREATE TABLE world63_pop_activity_queue_claim_v1(
 claim_id TEXT PRIMARY KEY CHECK(length(claim_id)=64),wave_id TEXT NOT NULL CHECK(length(wave_id)=64),job_id TEXT NOT NULL,state_id TEXT NOT NULL,
 receipt_id TEXT NOT NULL,expected_sequence INTEGER NOT NULL,expected_hash TEXT NOT NULL,expected_from INTEGER NOT NULL,target_through INTEGER NOT NULL,
 world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,
 real_ms INTEGER NOT NULL,real_hour INTEGER NOT NULL CHECK(real_hour=CAST(real_ms/3600000 AS INTEGER)),
 FOREIGN KEY(job_id,state_id) REFERENCES world63_pop_activity_queue_slot_v1(job_id,state_id)
);
CREATE INDEX world63_pop_activity_queue_wave_v1 ON world63_pop_activity_queue_claim_v1(wave_id);
CREATE INDEX world63_pop_activity_queue_hour_v1 ON world63_pop_activity_queue_claim_v1(job_id,real_hour);
CREATE TABLE world63_pop_activity_queue_claim_outcome_v1(
 claim_id TEXT PRIMARY KEY REFERENCES world63_pop_activity_queue_claim_v1(claim_id),
 disposition TEXT NOT NULL CHECK(disposition IN('durable','prewrite-aborted')),
 resulting_sequence INTEGER NOT NULL,resulting_hash TEXT NOT NULL,observed_real_ms INTEGER NOT NULL
);
CREATE TRIGGER world63_pop_activity_queue_job_guard_v1 BEFORE INSERT ON world63_pop_activity_queue_job_v1 BEGIN
 SELECT RAISE(ABORT,'queue scope or activity approval mismatch') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_activity_approval_v1 a WHERE a.activity_approval_id=NEW.job_id AND a.approval_hash=NEW.approval_hash AND a.initialization_approval_id=NEW.initialization_approval_id
 AND a.origin_district=NEW.origin_district AND a.start_world_ms=NEW.start_world_ms AND a.end_world_ms=NEW.end_world_ms AND a.issued_real_ms=NEW.issued_real_ms AND a.expires_real_ms=NEW.expires_real_ms
 AND json_extract(NEW.manifest_json,'$.scopeDigest')=NEW.scope_digest AND json_extract(NEW.manifest_json,'$.jobId')=NEW.job_id AND json_array_length(json_extract(NEW.manifest_json,'$.entries'))=NEW.approved_slots
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=a.activity_approval_id));
END;
CREATE TRIGGER world63_pop_activity_queue_slot_guard_v1 BEFORE INSERT ON world63_pop_activity_queue_slot_v1 BEGIN
 SELECT RAISE(ABORT,'queue slot not exact committed prior head') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_activity_queue_job_v1 j JOIN json_each(json_extract(j.manifest_json,'$.entries')) e
 JOIN world63_pop_initial_simulation_partition_v1 i ON i.state_id=NEW.state_id AND i.receipt_id=NEW.receipt_id AND i.state_hash=NEW.state_hash AND i.initialization_approval_id=j.initialization_approval_id
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=i.receipt_id AND r.origin_district=j.origin_district AND r.first_ordinal=NEW.first_ordinal AND r.last_ordinal=NEW.last_ordinal
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=i.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=i.state_id)
 WHERE j.job_id=NEW.job_id AND json_extract(e.value,'$.receiptId')=i.receipt_id AND json_extract(e.value,'$.approvalHash')=i.initialization_approval_hash AND json_extract(e.value,'$.firstOrdinal')=r.first_ordinal AND json_extract(e.value,'$.lastOrdinal')=r.last_ordinal
 AND t.activity_approval_id=json_extract(j.manifest_json,'$.priorActivityApprovalId')
 AND ((NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_job_v1 pj WHERE pj.job_id=t.activity_approval_id) AND t.through_world_ms=i.initialization_world_ms+7200000)
 OR EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 ps JOIN world63_pop_activity_queue_job_v1 pj ON pj.job_id=ps.job_id WHERE ps.job_id=t.activity_approval_id AND ps.state_id=i.state_id AND ps.status='complete' AND ps.sequence=t.sequence AND ps.cursor_hash=t.tick_hash AND ps.through_world_ms=t.through_world_ms AND pj.end_world_ms=t.through_world_ms))
 AND t.sequence=NEW.sequence AND t.tick_hash=NEW.cursor_hash AND t.state_hash=NEW.state_hash AND t.through_world_ms=NEW.through_world_ms AND t.world_version=NEW.world_version AND t.processed_world_ms=NEW.processed_world_ms AND t.clock_revision=NEW.clock_revision AND t.clock_world_ms=NEW.clock_world_ms
 AND NEW.through_world_ms>=j.start_world_ms AND NEW.through_world_ms<j.end_world_ms AND NEW.due_world_ms=min(NEW.through_world_ms+7200000,j.end_world_ms) AND NEW.status='ready' AND NEW.claim_id IS NULL);
END;
CREATE TRIGGER world63_pop_activity_queue_claim_guard_v1 BEFORE INSERT ON world63_pop_activity_queue_claim_v1 BEGIN
 SELECT RAISE(ABORT,'queue claim revoked, stale, expired or not due') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_activity_queue_slot_v1 s JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=s.job_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=s.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=s.state_id)
 WHERE s.job_id=NEW.job_id AND s.state_id=NEW.state_id AND s.receipt_id=NEW.receipt_id AND s.status='ready' AND s.claim_id IS NULL
 AND s.sequence=NEW.expected_sequence AND s.cursor_hash=NEW.expected_hash AND s.through_world_ms=NEW.expected_from AND s.due_world_ms=NEW.target_through
 AND t.sequence=s.sequence AND t.tick_hash=s.cursor_hash AND t.through_world_ms=s.through_world_ms
 AND NEW.processed_world_ms>=NEW.target_through AND NEW.clock_world_ms>=NEW.processed_world_ms
 AND NEW.world_version>=s.world_version AND NEW.processed_world_ms>=s.processed_world_ms AND NEW.clock_revision>=s.clock_revision AND NEW.clock_world_ms>=s.clock_world_ms
 AND NEW.real_ms>=j.issued_real_ms AND NEW.real_ms<j.expires_real_ms AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=j.job_id)
 AND (SELECT COUNT(*) FROM world63_pop_activity_queue_slot_v1 x WHERE x.job_id=j.job_id)=j.approved_slots);
 SELECT RAISE(ABORT,'another region wave unresolved or wave limit exceeded') WHERE EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 s JOIN world63_pop_activity_queue_claim_v1 c ON c.claim_id=s.claim_id WHERE s.job_id=NEW.job_id AND s.status='claimed' AND c.wave_id<>NEW.wave_id) OR (SELECT COUNT(*) FROM world63_pop_activity_queue_claim_v1 c WHERE c.wave_id=NEW.wave_id)>=3;
 SELECT RAISE(ABORT,'queue per-real-hour budget exhausted') WHERE (SELECT COUNT(*) FROM world63_pop_activity_queue_claim_v1 c WHERE c.job_id=NEW.job_id AND c.real_hour=NEW.real_hour)>=(SELECT max_claims_hour FROM world63_pop_activity_queue_job_v1 j WHERE j.job_id=NEW.job_id);
END;
CREATE TRIGGER world63_pop_activity_queue_reserve_v1 AFTER INSERT ON world63_pop_activity_queue_claim_v1 BEGIN
 UPDATE world63_pop_activity_queue_slot_v1 SET status='claimed',claim_id=NEW.claim_id WHERE job_id=NEW.job_id AND state_id=NEW.state_id;
END;
CREATE TRIGGER world63_pop_activity_queue_exclusive_writer_v1 BEFORE INSERT ON world63_pop_activity_tick_v1 WHEN EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 s WHERE s.state_id=NEW.state_id AND s.status IN('ready','claimed') AND s.job_id<>NEW.activity_approval_id) BEGIN SELECT RAISE(ABORT,'active continuous queue owns this partition'); END;
CREATE TRIGGER world63_pop_activity_queue_tick_guard_v1 BEFORE INSERT ON world63_pop_activity_tick_v1 WHEN EXISTS(SELECT 1 FROM world63_pop_activity_queue_job_v1 j WHERE j.job_id=NEW.activity_approval_id) BEGIN
 SELECT RAISE(ABORT,'continuous activity requires exact claimed due partition') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_activity_queue_slot_v1 s JOIN world63_pop_activity_queue_claim_v1 c ON c.claim_id=s.claim_id JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=s.job_id
 WHERE s.job_id=NEW.activity_approval_id AND s.state_id=NEW.state_id AND s.receipt_id=NEW.receipt_id AND s.state_hash=NEW.state_hash AND s.status='claimed'
 AND NEW.approval_hash=j.approval_hash AND NEW.sequence=c.expected_sequence+1 AND NEW.previous_hash=c.expected_hash AND NEW.from_world_ms=c.expected_from AND NEW.through_world_ms=c.target_through
 AND NEW.world_version=c.world_version AND NEW.processed_world_ms=c.processed_world_ms AND NEW.clock_revision=c.clock_revision AND NEW.clock_world_ms>=c.clock_world_ms
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_claim_outcome_v1 o WHERE o.claim_id=c.claim_id));
END;
CREATE TRIGGER world63_pop_activity_queue_outcome_guard_v1 BEFORE INSERT ON world63_pop_activity_queue_claim_outcome_v1 BEGIN
 SELECT RAISE(ABORT,'queue outcome not exact tick or unchanged cursor') WHERE NOT EXISTS(
 SELECT 1 FROM world63_pop_activity_queue_claim_v1 c JOIN world63_pop_activity_queue_slot_v1 s ON s.job_id=c.job_id AND s.state_id=c.state_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=s.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 WHERE state_id=s.state_id)
 WHERE c.claim_id=NEW.claim_id AND s.claim_id=c.claim_id AND s.status='claimed' AND NEW.observed_real_ms>=c.real_ms
 AND ((NEW.disposition='durable' AND t.activity_approval_id=c.job_id AND t.sequence=c.expected_sequence+1 AND t.previous_hash=c.expected_hash AND t.from_world_ms=c.expected_from AND t.through_world_ms=c.target_through AND NEW.resulting_sequence=t.sequence AND NEW.resulting_hash=t.tick_hash)
 OR (NEW.disposition='prewrite-aborted' AND t.sequence=c.expected_sequence AND t.tick_hash=c.expected_hash AND t.through_world_ms=c.expected_from AND NEW.resulting_sequence=s.sequence AND NEW.resulting_hash=s.cursor_hash)));
END;
CREATE TRIGGER world63_pop_activity_queue_apply_tick_v1 AFTER INSERT ON world63_pop_activity_tick_v1 WHEN EXISTS(SELECT 1 FROM world63_pop_activity_queue_job_v1 j WHERE j.job_id=NEW.activity_approval_id) BEGIN
 INSERT INTO world63_pop_activity_queue_claim_outcome_v1 SELECT s.claim_id,'durable',NEW.sequence,NEW.tick_hash,MAX(NEW.approved_real_ms,(SELECT real_ms FROM world63_pop_activity_queue_claim_v1 WHERE claim_id=s.claim_id)) FROM world63_pop_activity_queue_slot_v1 s WHERE s.job_id=NEW.activity_approval_id AND s.state_id=NEW.state_id;
 UPDATE world63_pop_activity_queue_slot_v1 SET sequence=NEW.sequence,cursor_hash=NEW.tick_hash,through_world_ms=NEW.through_world_ms,world_version=NEW.world_version,processed_world_ms=NEW.processed_world_ms,clock_revision=NEW.clock_revision,clock_world_ms=NEW.clock_world_ms,
 due_world_ms=CASE WHEN NEW.through_world_ms>=(SELECT end_world_ms FROM world63_pop_activity_queue_job_v1 WHERE job_id=NEW.activity_approval_id) THEN NULL ELSE min(NEW.through_world_ms+7200000,(SELECT end_world_ms FROM world63_pop_activity_queue_job_v1 WHERE job_id=NEW.activity_approval_id)) END,
 status=CASE WHEN NEW.through_world_ms>=(SELECT end_world_ms FROM world63_pop_activity_queue_job_v1 WHERE job_id=NEW.activity_approval_id) THEN 'complete' ELSE 'ready' END,claim_id=NULL
 WHERE job_id=NEW.activity_approval_id AND state_id=NEW.state_id;
END;
CREATE TRIGGER world63_pop_activity_queue_abort_v1 AFTER INSERT ON world63_pop_activity_queue_claim_outcome_v1 WHEN NEW.disposition='prewrite-aborted' BEGIN
 UPDATE world63_pop_activity_queue_slot_v1 SET status='ready',claim_id=NULL WHERE claim_id=NEW.claim_id;
END;
CREATE TRIGGER world63_pop_activity_queue_slot_update_guard_v1 BEFORE UPDATE ON world63_pop_activity_queue_slot_v1 BEGIN
 SELECT RAISE(ABORT,'queue slot identity immutable') WHERE NEW.job_id<>OLD.job_id OR NEW.state_id<>OLD.state_id OR NEW.receipt_id<>OLD.receipt_id OR NEW.state_hash<>OLD.state_hash OR NEW.first_ordinal<>OLD.first_ordinal OR NEW.last_ordinal<>OLD.last_ordinal;
 SELECT RAISE(ABORT,'queue cursor update not backed by exact immutable claim/outcome') WHERE COALESCE((
 (OLD.status='ready' AND NEW.status='claimed' AND NEW.sequence=OLD.sequence AND NEW.cursor_hash=OLD.cursor_hash AND NEW.through_world_ms=OLD.through_world_ms AND NEW.due_world_ms=OLD.due_world_ms AND NEW.world_version=OLD.world_version AND NEW.processed_world_ms=OLD.processed_world_ms AND NEW.clock_revision=OLD.clock_revision AND NEW.clock_world_ms=OLD.clock_world_ms
 AND EXISTS(SELECT 1 FROM world63_pop_activity_queue_claim_v1 c WHERE c.claim_id=NEW.claim_id AND c.job_id=OLD.job_id AND c.state_id=OLD.state_id AND c.expected_sequence=OLD.sequence AND c.expected_hash=OLD.cursor_hash AND c.expected_from=OLD.through_world_ms))
 OR (OLD.status='claimed' AND NEW.status='ready' AND NEW.claim_id IS NULL AND NEW.sequence=OLD.sequence AND NEW.cursor_hash=OLD.cursor_hash AND NEW.through_world_ms=OLD.through_world_ms AND NEW.due_world_ms=OLD.due_world_ms AND NEW.world_version=OLD.world_version AND NEW.processed_world_ms=OLD.processed_world_ms AND NEW.clock_revision=OLD.clock_revision AND NEW.clock_world_ms=OLD.clock_world_ms
 AND EXISTS(SELECT 1 FROM world63_pop_activity_queue_claim_outcome_v1 o WHERE o.claim_id=OLD.claim_id AND o.disposition='prewrite-aborted'))
 OR (OLD.status='claimed' AND NEW.claim_id IS NULL AND NEW.sequence=OLD.sequence+1 AND EXISTS(
 SELECT 1 FROM world63_pop_activity_queue_claim_outcome_v1 o JOIN world63_pop_activity_tick_v1 t ON t.state_id=OLD.state_id AND t.sequence=o.resulting_sequence AND t.tick_hash=o.resulting_hash JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=OLD.job_id
 WHERE o.claim_id=OLD.claim_id AND o.disposition='durable' AND t.activity_approval_id=OLD.job_id AND t.sequence=NEW.sequence AND t.tick_hash=NEW.cursor_hash AND t.through_world_ms=NEW.through_world_ms AND t.world_version=NEW.world_version AND t.processed_world_ms=NEW.processed_world_ms AND t.clock_revision=NEW.clock_revision AND t.clock_world_ms=NEW.clock_world_ms
 AND ((t.through_world_ms=j.end_world_ms AND NEW.status='complete' AND NEW.due_world_ms IS NULL) OR (t.through_world_ms<j.end_world_ms AND NEW.status='ready' AND NEW.due_world_ms=min(t.through_world_ms+7200000,j.end_world_ms)))))),0)=0;
END;
CREATE TRIGGER world63_pop_activity_queue_job_immutable_update_v1 BEFORE UPDATE ON world63_pop_activity_queue_job_v1 BEGIN SELECT RAISE(ABORT,'queue journal immutable'); END;
CREATE TRIGGER world63_pop_activity_queue_claim_immutable_update_v1 BEFORE UPDATE ON world63_pop_activity_queue_claim_v1 BEGIN SELECT RAISE(ABORT,'queue journal immutable'); END;
CREATE TRIGGER world63_pop_activity_queue_claim_outcome_immutable_update_v1 BEFORE UPDATE ON world63_pop_activity_queue_claim_outcome_v1 BEGIN SELECT RAISE(ABORT,'queue journal immutable'); END;
CREATE TRIGGER world63_pop_activity_queue_job_immutable_delete_v1 BEFORE DELETE ON world63_pop_activity_queue_job_v1 BEGIN SELECT RAISE(ABORT,'queue journal immutable'); END;
CREATE TRIGGER world63_pop_activity_queue_slot_immutable_delete_v1 BEFORE DELETE ON world63_pop_activity_queue_slot_v1 BEGIN SELECT RAISE(ABORT,'queue journal immutable'); END;
CREATE TRIGGER world63_pop_activity_queue_claim_immutable_delete_v1 BEFORE DELETE ON world63_pop_activity_queue_claim_v1 BEGIN SELECT RAISE(ABORT,'queue journal immutable'); END;
CREATE TRIGGER world63_pop_activity_queue_claim_outcome_immutable_delete_v1 BEFORE DELETE ON world63_pop_activity_queue_claim_outcome_v1 BEGIN SELECT RAISE(ABORT,'queue journal immutable'); END;
