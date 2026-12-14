-- Separate from parliamentary seats, public referendum tables, and their clocks.
-- No election, candidate, voter, objection or result is created on migration.
CREATE TABLE IF NOT EXISTS xile_presidential_candidate(
 contest_id TEXT NOT NULL CHECK(length(contest_id) BETWEEN 1 AND 96),
 candidate_id TEXT NOT NULL CHECK(length(candidate_id) BETWEEN 1 AND 96),
 party_id TEXT CHECK(party_id IS NULL OR length(party_id) BETWEEN 1 AND 96),
 PRIMARY KEY(contest_id,candidate_id)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_presidential_ballot_pin(
 contest_id TEXT PRIMARY KEY CHECK(length(contest_id) BETWEEN 1 AND 96),
 owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 96),
 package_digest TEXT NOT NULL CHECK(length(package_digest)=64 AND package_digest NOT GLOB '*[^0-9a-f]*'),
 roster_digest TEXT NOT NULL CHECK(length(roster_digest)=64 AND roster_digest NOT GLOB '*[^0-9a-f]*'),
 frozen_world_ms INTEGER NOT NULL CHECK(frozen_world_ms>=0),
 opens_utc_ms INTEGER NOT NULL CHECK(opens_utc_ms>=0),
 closes_utc_ms INTEGER NOT NULL CHECK(closes_utc_ms>opens_utc_ms),
 authorization_expires_utc_ms INTEGER NOT NULL CHECK(authorization_expires_utc_ms>closes_utc_ms),
 CHECK(package_digest<>roster_digest)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_presidential_pin_guard BEFORE INSERT ON xile_presidential_ballot_pin
 WHEN (SELECT COUNT(*) FROM xile_presidential_candidate WHERE contest_id=NEW.contest_id) NOT BETWEEN 2 AND 40
  OR NOT EXISTS(SELECT 1 FROM xile_world_now w WHERE w.server_ms<NEW.opens_utc_ms AND w.world_ms>=NEW.frozen_world_ms)
  OR EXISTS(SELECT 1 FROM xile_presidential_ballot_pin p WHERE p.contest_id=NEW.contest_id)
 BEGIN SELECT RAISE(ABORT,'presidential_release_not_unopened_prepared_ballot'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_candidate_insert_guard BEFORE INSERT ON xile_presidential_candidate
 WHEN EXISTS(SELECT 1 FROM xile_presidential_ballot_pin WHERE contest_id=NEW.contest_id)
  OR EXISTS(SELECT 1 FROM xile_presidential_candidate WHERE contest_id=NEW.contest_id AND candidate_id=NEW.candidate_id)
 BEGIN SELECT RAISE(ABORT,'presidential_candidate_immutable'); END;
CREATE TABLE IF NOT EXISTS xile_presidential_ballot_revocation(
 contest_id TEXT PRIMARY KEY REFERENCES xile_presidential_ballot_pin(contest_id),
 revoked_utc_ms INTEGER NOT NULL CHECK(revoked_utc_ms>0)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_presidential_revocation_insert_guard BEFORE INSERT ON xile_presidential_ballot_revocation
 WHEN EXISTS(SELECT 1 FROM xile_presidential_ballot_revocation WHERE contest_id=NEW.contest_id)
 BEGIN SELECT RAISE(ABORT,'presidential_revocation_immutable'); END;
CREATE TABLE IF NOT EXISTS xile_presidential_receipt(
 contest_id TEXT NOT NULL REFERENCES xile_presidential_ballot_pin(contest_id),
 voter_tag TEXT NOT NULL CHECK(length(voter_tag)=64 AND voter_tag NOT GLOB '*[^0-9a-f]*'),
 fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64 AND fingerprint NOT GLOB '*[^0-9a-f]*'),
 PRIMARY KEY(contest_id,voter_tag)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_presidential_anonymous_ballot(
 contest_id TEXT NOT NULL REFERENCES xile_presidential_ballot_pin(contest_id),
 ballot_nonce TEXT NOT NULL CHECK(length(ballot_nonce)=36),
 candidate_id TEXT NOT NULL,
 PRIMARY KEY(contest_id,ballot_nonce),
 FOREIGN KEY(contest_id,candidate_id) REFERENCES xile_presidential_candidate(contest_id,candidate_id)
) STRICT, WITHOUT ROWID;
CREATE VIEW IF NOT EXISTS xile_presidential_cast AS
 SELECT CAST(NULL AS TEXT) contest_id, CAST(NULL AS TEXT) voter_tag, CAST(NULL AS TEXT) fingerprint,
 CAST(NULL AS TEXT) ballot_nonce, CAST(NULL AS TEXT) candidate_id WHERE 0;
CREATE TRIGGER IF NOT EXISTS xile_presidential_cast_count INSTEAD OF INSERT ON xile_presidential_cast
BEGIN
 SELECT RAISE(ABORT,'presidential_vote_ineligible') WHERE NOT EXISTS(
  SELECT 1 FROM xile_presidential_ballot_pin p
  JOIN xile_presidential_candidate c ON c.contest_id=p.contest_id AND c.candidate_id=NEW.candidate_id
  CROSS JOIN xile_world_now w WHERE p.contest_id=NEW.contest_id AND
   p.opens_utc_ms<=w.server_ms AND w.server_ms<p.closes_utc_ms AND
   NOT EXISTS(SELECT 1 FROM xile_presidential_ballot_revocation z WHERE z.contest_id=p.contest_id) AND
   NOT EXISTS(SELECT 1 FROM xile_presidential_receipt r WHERE r.contest_id=p.contest_id AND r.voter_tag=NEW.voter_tag)
 );
 INSERT INTO xile_presidential_receipt(contest_id,voter_tag,fingerprint) VALUES(NEW.contest_id,NEW.voter_tag,NEW.fingerprint);
 INSERT INTO xile_presidential_anonymous_ballot(contest_id,ballot_nonce,candidate_id) VALUES(NEW.contest_id,NEW.ballot_nonce,NEW.candidate_id);
END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_receipt_insert_guard BEFORE INSERT ON xile_presidential_receipt
 WHEN EXISTS(SELECT 1 FROM xile_presidential_receipt WHERE contest_id=NEW.contest_id AND voter_tag=NEW.voter_tag)
 BEGIN SELECT RAISE(ABORT,'presidential_vote_ineligible'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_ballot_insert_guard BEFORE INSERT ON xile_presidential_anonymous_ballot
 WHEN EXISTS(SELECT 1 FROM xile_presidential_anonymous_ballot WHERE contest_id=NEW.contest_id AND ballot_nonce=NEW.ballot_nonce)
 BEGIN SELECT RAISE(ABORT,'presidential_vote_ineligible'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_candidate_no_update BEFORE UPDATE ON xile_presidential_candidate
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_candidate_no_delete BEFORE DELETE ON xile_presidential_candidate
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_ballot_pin_no_update BEFORE UPDATE ON xile_presidential_ballot_pin
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_ballot_pin_no_delete BEFORE DELETE ON xile_presidential_ballot_pin
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_ballot_revocation_no_update BEFORE UPDATE ON xile_presidential_ballot_revocation
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_ballot_revocation_no_delete BEFORE DELETE ON xile_presidential_ballot_revocation
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_receipt_no_update BEFORE UPDATE ON xile_presidential_receipt
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_receipt_no_delete BEFORE DELETE ON xile_presidential_receipt
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_anonymous_ballot_no_update BEFORE UPDATE ON xile_presidential_anonymous_ballot
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_presidential_anonymous_ballot_no_delete BEFORE DELETE ON xile_presidential_anonymous_ballot
 BEGIN SELECT RAISE(ABORT,'presidential_record_immutable'); END;

-- Install after official-npc-party-policy.sql and before binding an NPC scorer.
CREATE TRIGGER IF NOT EXISTS xile_presidential_npc_policy_before_open BEFORE INSERT ON xile_npc_party_policy_pin
 WHEN NEW.kind='presidential' AND NOT EXISTS(
  SELECT 1 FROM xile_presidential_ballot_pin p CROSS JOIN xile_world_now w WHERE p.contest_id=NEW.contest_id AND
   p.frozen_world_ms=NEW.frozen_world_ms AND p.roster_digest=NEW.roster_digest AND p.package_digest=NEW.ballot_digest AND
   w.server_ms<p.opens_utc_ms AND NEW.expires_utc_ms>w.server_ms AND
   NOT EXISTS(SELECT 1 FROM xile_presidential_ballot_revocation z WHERE z.contest_id=p.contest_id))
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_needs_unopened_presidential_ballot'); END;
