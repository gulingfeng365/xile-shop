-- Prospective additive claim-token fence; NOT a production instruction.
-- Existing tick hashes, approvals, old receipts and non-queue writers unchanged.
ALTER TABLE world63_pop_activity_tick_v1 ADD COLUMN queue_claim_id TEXT CHECK(queue_claim_id IS NULL OR length(queue_claim_id)=64);
CREATE TRIGGER world63_pop_activity_queue_token_guard_v1 BEFORE INSERT ON world63_pop_activity_tick_v1
WHEN NEW.queue_claim_id IS NOT NULL OR EXISTS(SELECT 1 FROM world63_pop_activity_queue_job_v1 j WHERE j.job_id=NEW.activity_approval_id)
BEGIN
 SELECT RAISE(ABORT,'queued tick requires exact current immutable claim token') WHERE NEW.queue_claim_id IS NULL OR NOT EXISTS(
  SELECT 1 FROM world63_pop_activity_queue_slot_v1 s
  JOIN world63_pop_activity_queue_claim_v1 c ON c.claim_id=s.claim_id AND c.job_id=s.job_id AND c.state_id=s.state_id
  JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=s.job_id
  WHERE s.job_id=NEW.activity_approval_id AND s.state_id=NEW.state_id AND s.receipt_id=NEW.receipt_id
   AND s.state_hash=NEW.state_hash AND s.status='claimed' AND c.claim_id=NEW.queue_claim_id AND c.receipt_id=NEW.receipt_id
   AND NEW.approval_hash=j.approval_hash AND NEW.sequence=c.expected_sequence+1 AND NEW.previous_hash=c.expected_hash
   AND NEW.from_world_ms=c.expected_from AND NEW.through_world_ms=c.target_through
   AND NEW.world_version=c.world_version AND NEW.processed_world_ms=c.processed_world_ms AND NEW.clock_revision=c.clock_revision
   AND NEW.clock_world_ms>=c.clock_world_ms AND NEW.approved_real_ms>=c.real_ms AND NEW.approved_real_ms<j.expires_real_ms
   AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_claim_outcome_v1 o WHERE o.claim_id=c.claim_id)
 );
END;
