
-- World D1 only, no signable policy is seeded. Private approvers insert a pin,
-- then an independent custodian/auditor signature is checked before scoring.
CREATE TABLE IF NOT EXISTS xile_npc_party_policy_pin (
 contest_id TEXT NOT NULL CHECK(length(contest_id) BETWEEN 1 AND 96),
 kind TEXT NOT NULL CHECK(kind IN('parliamentary','presidential')),
 frozen_world_ms INTEGER NOT NULL CHECK(frozen_world_ms>=0),
 roster_digest TEXT NOT NULL CHECK(length(roster_digest)=64 AND roster_digest NOT GLOB '*[^0-9a-f]*'),
 ballot_digest TEXT NOT NULL CHECK(length(ballot_digest)=64 AND ballot_digest NOT GLOB '*[^0-9a-f]*'),
 policy_digest TEXT NOT NULL CHECK(length(policy_digest)=64 AND policy_digest NOT GLOB '*[^0-9a-f]*'),
 expires_utc_ms INTEGER NOT NULL CHECK(expires_utc_ms>0),
 CHECK(roster_digest<>ballot_digest),
 PRIMARY KEY(contest_id,kind)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_npc_party_policy_revocation (
 contest_id TEXT NOT NULL, kind TEXT NOT NULL,
 revoked_utc_ms INTEGER NOT NULL CHECK(revoked_utc_ms>0),
 PRIMARY KEY(contest_id,kind),
 FOREIGN KEY(contest_id,kind) REFERENCES xile_npc_party_policy_pin(contest_id,kind)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_npc_party_policy_sealed_chamber BEFORE INSERT ON xile_npc_party_policy_pin
 WHEN NEW.kind='parliamentary' AND NOT EXISTS(
  SELECT 1 FROM xile_chamber_contest c JOIN xile_chamber_ballot_seal s ON s.contest_id=c.contest_id
  JOIN xile_chamber_release_pin e ON e.contest_id=c.contest_id AND e.kind='eligibility'
  JOIN xile_chamber_release_pin a ON a.contest_id=c.contest_id AND a.kind='slate'
  LEFT JOIN xile_chamber_national_release n ON n.contest_id=c.contest_id
  CROSS JOIN xile_world_now w
  WHERE c.contest_id=NEW.contest_id AND c.frozen_world_ms=NEW.frozen_world_ms AND
  e.digest=NEW.roster_digest AND a.digest=NEW.ballot_digest AND
  (CASE WHEN n.poll_clock='server' THEN w.server_ms<n.poll_open_ms
      WHEN n.poll_clock='game' THEN w.world_ms<n.poll_open_ms ELSE w.world_ms<c.polls_open_ms END)
  AND NEW.expires_utc_ms>w.server_ms
  AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop z WHERE z.contest_id=c.contest_id))
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_needs_unopened_signed_chamber'); END;
CREATE TRIGGER IF NOT EXISTS xile_npc_party_policy_pin_before_replace BEFORE INSERT ON xile_npc_party_policy_pin
 WHEN EXISTS(SELECT 1 FROM xile_npc_party_policy_pin p WHERE p.contest_id=NEW.contest_id AND p.kind=NEW.kind)
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_npc_party_policy_pin_no_update BEFORE UPDATE ON xile_npc_party_policy_pin
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_npc_party_policy_pin_no_delete BEFORE DELETE ON xile_npc_party_policy_pin
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_npc_party_policy_revoke_before_replace BEFORE INSERT ON xile_npc_party_policy_revocation
 WHEN EXISTS(SELECT 1 FROM xile_npc_party_policy_revocation p WHERE p.contest_id=NEW.contest_id AND p.kind=NEW.kind)
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_revocation_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_npc_party_policy_revoke_no_update BEFORE UPDATE ON xile_npc_party_policy_revocation
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_revocation_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_npc_party_policy_revoke_no_delete BEFORE DELETE ON xile_npc_party_policy_revocation
 BEGIN SELECT RAISE(ABORT,'npc_party_policy_revocation_immutable'); END;
