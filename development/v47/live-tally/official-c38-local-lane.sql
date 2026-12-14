-- Apply to the official election D1 only. This is a dedicated C38 work envelope,
-- not billing data. Nothing in this migration inserts or changes a public vote.
CREATE TABLE IF NOT EXISTS xile_c38_local_attempt (
 election_id TEXT NOT NULL CHECK(election_id GLOB 'c38-ref-*' AND length(election_id) BETWEEN 9 AND 62),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 attempt INTEGER NOT NULL CHECK(attempt IN(0,1)),
 expected_rows INTEGER NOT NULL CHECK(expected_rows BETWEEN 1 AND 50000),
 claim TEXT NOT NULL UNIQUE CHECK(length(claim)=32 AND claim NOT GLOB '*[^0-9a-f]*'),
 worker_version TEXT NOT NULL CHECK(length(worker_version)=36),
 started_at INTEGER NOT NULL CHECK(started_at>0),
 ended_at INTEGER,
 outcome TEXT CHECK(outcome IN('checkpointed','retryable','stopped')),
 statements INTEGER CHECK(statements BETWEEN 1 AND 192),
 rows_read INTEGER CHECK(rows_read BETWEEN 0 AND 1000000),
 rows_written INTEGER CHECK(rows_written BETWEEN 0 AND 1000),
 CHECK((ended_at IS NULL AND outcome IS NULL AND statements IS NULL AND rows_read IS NULL AND rows_written IS NULL)
  OR (ended_at>=started_at AND outcome IS NOT NULL AND statements IS NOT NULL AND rows_read IS NOT NULL AND rows_written IS NOT NULL)),
 PRIMARY KEY(election_id,part,attempt)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_c38_local_by_time ON xile_c38_local_attempt(started_at);
CREATE INDEX IF NOT EXISTS xile_c38_local_unsettled ON xile_c38_local_attempt(ended_at) WHERE ended_at IS NULL;
CREATE TRIGGER IF NOT EXISTS xile_c38_local_claim_guard BEFORE INSERT ON xile_c38_local_attempt BEGIN
 SELECT CASE WHEN NEW.ended_at IS NOT NULL OR NEW.started_at<>CAST(unixepoch('subsec')*1000 AS INTEGER) OR EXISTS(
  SELECT 1 FROM xile_c38_local_attempt WHERE ended_at IS NULL
 ) THEN RAISE(ABORT,'c38-unresolved-work') END;
 SELECT CASE WHEN (SELECT count(*) FROM xile_c38_local_attempt WHERE started_at>=NEW.started_at-86400000)>=1200
  OR (SELECT count(*) FROM xile_c38_local_attempt WHERE started_at>=NEW.started_at-2764800000)>=4000
  THEN RAISE(ABORT,'c38-local-horizon-limit') END;
 SELECT CASE WHEN NEW.attempt=1 AND NOT EXISTS(
  SELECT 1 FROM xile_c38_local_attempt p WHERE p.election_id=NEW.election_id AND p.part=NEW.part
   AND p.attempt=0 AND p.outcome='retryable' AND NEW.started_at>=max(p.started_at+120000,p.ended_at)
 ) THEN RAISE(ABORT,'c38-retry-not-due') END;
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM xile_new_referendum e
  JOIN xile_ref_publication_seal s ON s.election_id=e.id
  JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=s.plan_digest
  JOIN xile_ref_basis b ON b.election_id=e.id AND b.npc_manifest=a.npc_manifest
  LEFT JOIN xile_npc_v2_count_cursor c ON c.contest_id=e.id
  WHERE e.id=NEW.election_id AND e.rule='xile-next-referendum-equal-v1'
   AND e.closed_by_ms IS NOT NULL AND e.closed_by_ms>=e.end_ms AND NEW.part<e.chunks
   AND e.chunks=CAST((b.political_population+49999)/50000 AS INTEGER)
   AND coalesce(c.next_part,0)=NEW.part AND (c.contest_id IS NULL OR (c.commitment=e.commitment AND c.manifest=b.npc_manifest))
   AND NEW.expected_rows=min(50000,b.political_population-NEW.part*50000)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)
 ) THEN RAISE(ABORT,'c38-not-a-sealed-closed-shard') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_local_close_guard BEFORE UPDATE ON xile_c38_local_attempt BEGIN
 SELECT CASE WHEN OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL OR NEW.outcome IS NULL
   OR NEW.election_id<>OLD.election_id OR NEW.part<>OLD.part OR NEW.attempt<>OLD.attempt
   OR NEW.expected_rows<>OLD.expected_rows OR NEW.started_at<>OLD.started_at
   OR NEW.claim<>OLD.claim OR NEW.worker_version<>OLD.worker_version
   OR NEW.ended_at<>CAST(unixepoch('subsec')*1000 AS INTEGER)
  THEN RAISE(ABORT,'c38-immutable-work') END;
 SELECT CASE WHEN NEW.outcome='checkpointed' AND NOT EXISTS(
  SELECT 1 FROM xile_npc_v2_count_cursor c
  JOIN xile_ref_receipt_proof p ON p.election_id=c.contest_id AND p.source='political-npc' AND p.part=NEW.part
  WHERE c.contest_id=NEW.election_id AND c.next_part>NEW.part
 ) THEN RAISE(ABORT,'c38-checkpoint-not-durable') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_local_no_delete BEFORE DELETE ON xile_c38_local_attempt
 BEGIN SELECT RAISE(ABORT,'c38-immutable-work'); END;
