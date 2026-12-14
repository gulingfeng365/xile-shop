-- Single-owner C38 approval; independent of historical dual approval rows.
-- No plaintext account ID, session, owner private key, appointment, or seed data.
-- The trust root binds the authorized UID, owner verification key and three
-- non-human role service keys. The human decision is not duplicated.
CREATE TABLE IF NOT EXISTS xile_ref_owner_custody (
 election_id TEXT PRIMARY KEY NOT NULL CHECK(length(election_id) BETWEEN 9 AND 62 AND substr(election_id,1,8)='c38-ref-' AND election_id NOT GLOB '*[^0-9A-Za-z_-]*'),
 trust_root TEXT NOT NULL CHECK(length(trust_root)=64 AND trust_root NOT GLOB '*[^a-f0-9]*'),
 approval_epoch TEXT NOT NULL UNIQUE CHECK(length(approval_epoch)=64 AND approval_epoch NOT GLOB '*[^a-f0-9]*'),
 registry TEXT NOT NULL CHECK(length(registry)=64 AND registry NOT GLOB '*[^a-f0-9]*'),
 commitment TEXT NOT NULL CHECK(length(commitment)=64 AND commitment NOT GLOB '*[^a-f0-9]*'),
 build_digest TEXT NOT NULL CHECK(length(build_digest)=64 AND build_digest NOT GLOB '*[^a-f0-9]*'),
 npc_authority_digest TEXT NOT NULL CHECK(length(npc_authority_digest)=64 AND npc_authority_digest NOT GLOB '*[^a-f0-9]*'),
 approved_at INTEGER NOT NULL CHECK(approved_at>0),
 expires_utc_ms INTEGER NOT NULL CHECK(expires_utc_ms>approved_at AND expires_utc_ms<=253402271999999),
 owner_signature TEXT NOT NULL CHECK(length(owner_signature)=128 AND owner_signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_owner_plan (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_owner_custody(election_id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 owner_confirmation TEXT NOT NULL CHECK(length(owner_confirmation)=128 AND owner_confirmation NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_owner_retired (
 target TEXT NOT NULL CHECK(target IN ('trust-root','approval-epoch')),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 retired_utc_ms INTEGER NOT NULL CHECK(retired_utc_ms>0),
 PRIMARY KEY(target,digest)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_custody_insert BEFORE INSERT ON xile_ref_owner_custody
WHEN EXISTS(SELECT 1 FROM xile_ref_owner_custody WHERE election_id=NEW.election_id OR approval_epoch=NEW.approval_epoch)
BEGIN SELECT RAISE(ABORT,'immutable custody approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_plan_insert BEFORE INSERT ON xile_ref_owner_plan
WHEN EXISTS(SELECT 1 FROM xile_ref_owner_plan WHERE election_id=NEW.election_id)
 OR NOT EXISTS(SELECT 1 FROM xile_ref_owner_custody g JOIN xile_ref_publication_approval a ON a.election_id=g.election_id
 JOIN xile_ref_npc_v2_authority n ON n.contest_id=g.election_id
 WHERE g.election_id=NEW.election_id AND a.registry=g.registry AND g.commitment=a.commitment AND a.plan_digest=NEW.plan_digest
 AND n.manifest_digest=g.npc_authority_digest AND g.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='trust-root' AND digest=g.trust_root)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='approval-epoch' AND digest=g.approval_epoch)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=g.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=g.election_id))
BEGIN SELECT RAISE(ABORT,'mismatched, duplicate or inactive release'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_retired_insert BEFORE INSERT ON xile_ref_owner_retired
WHEN EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target=NEW.target AND digest=NEW.digest)
BEGIN SELECT RAISE(ABORT,'retirement already recorded'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_custody_update BEFORE UPDATE ON xile_ref_owner_custody
BEGIN SELECT RAISE(ABORT,'immutable owner journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_custody_delete BEFORE DELETE ON xile_ref_owner_custody
BEGIN SELECT RAISE(ABORT,'immutable owner journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_plan_update BEFORE UPDATE ON xile_ref_owner_plan
BEGIN SELECT RAISE(ABORT,'immutable owner journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_plan_delete BEFORE DELETE ON xile_ref_owner_plan
BEGIN SELECT RAISE(ABORT,'immutable owner journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_retired_update BEFORE UPDATE ON xile_ref_owner_retired
BEGIN SELECT RAISE(ABORT,'immutable owner journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_owner_retired_delete BEFORE DELETE ON xile_ref_owner_retired
BEGIN SELECT RAISE(ABORT,'immutable owner journal'); END;
