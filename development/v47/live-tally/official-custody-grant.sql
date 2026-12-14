-- Optional production D1 control-plane contract. No seed, writer, or active release.
-- Two officers sign the custody set before gate.check() can compute its plan.
-- Both sign the exact plan/authority/build after that check. Proofs only.
CREATE TABLE IF NOT EXISTS xile_ref_custody_grant (
 election_id TEXT PRIMARY KEY NOT NULL CHECK(length(election_id) BETWEEN 9 AND 62 AND substr(election_id,1,8)='c38-ref-' AND election_id NOT GLOB '*[^0-9A-Za-z_-]*'),
 trust_root TEXT NOT NULL CHECK(length(trust_root)=64 AND trust_root NOT GLOB '*[^a-f0-9]*'),
 approval_epoch TEXT NOT NULL UNIQUE CHECK(length(approval_epoch)=64 AND approval_epoch NOT GLOB '*[^a-f0-9]*'),
 commitment TEXT NOT NULL CHECK(length(commitment)=64 AND commitment NOT GLOB '*[^a-f0-9]*'),
 auditor_at INTEGER NOT NULL CHECK(auditor_at>0),
 custodian_at INTEGER NOT NULL CHECK(custodian_at>0),
 expires_utc_ms INTEGER NOT NULL CHECK(expires_utc_ms>auditor_at AND expires_utc_ms>custodian_at AND expires_utc_ms<=253402271999999),
 auditor_proof TEXT NOT NULL CHECK(length(auditor_proof)=128 AND auditor_proof NOT GLOB '*[^a-f0-9]*'),
 custodian_proof TEXT NOT NULL CHECK(length(custodian_proof)=128 AND custodian_proof NOT GLOB '*[^a-f0-9]*' AND custodian_proof<>auditor_proof)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_custody_release (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_custody_grant(election_id),
 build_digest TEXT NOT NULL CHECK(length(build_digest)=64 AND build_digest NOT GLOB '*[^a-f0-9]*'),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 npc_authority_digest TEXT NOT NULL CHECK(length(npc_authority_digest)=64 AND npc_authority_digest NOT GLOB '*[^a-f0-9]*'),
 auditor_confirmation TEXT NOT NULL CHECK(length(auditor_confirmation)=128 AND auditor_confirmation NOT GLOB '*[^a-f0-9]*'),
 custodian_confirmation TEXT NOT NULL CHECK(length(custodian_confirmation)=128 AND custodian_confirmation NOT GLOB '*[^a-f0-9]*' AND custodian_confirmation<>auditor_confirmation)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_custody_retired (
 target TEXT NOT NULL CHECK(target IN ('trust-root','approval-epoch')),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 retired_utc_ms INTEGER NOT NULL CHECK(retired_utc_ms>0),
 PRIMARY KEY(target,digest)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_grant_insert BEFORE INSERT ON xile_ref_custody_grant
WHEN EXISTS(SELECT 1 FROM xile_ref_custody_grant WHERE election_id=NEW.election_id OR approval_epoch=NEW.approval_epoch)
BEGIN SELECT RAISE(ABORT,'immutable custody approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_release_insert BEFORE INSERT ON xile_ref_custody_release
WHEN EXISTS(SELECT 1 FROM xile_ref_custody_release WHERE election_id=NEW.election_id)
 OR NOT EXISTS(SELECT 1 FROM xile_ref_custody_grant g JOIN xile_ref_publication_approval a ON a.election_id=g.election_id
 JOIN xile_ref_npc_v2_authority n ON n.contest_id=g.election_id
 WHERE g.election_id=NEW.election_id AND g.commitment=a.commitment AND a.plan_digest=NEW.plan_digest
 AND n.manifest_digest=NEW.npc_authority_digest AND g.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_custody_retired WHERE target='trust-root' AND digest=g.trust_root)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_custody_retired WHERE target='approval-epoch' AND digest=g.approval_epoch))
BEGIN SELECT RAISE(ABORT,'mismatched, duplicate or inactive release'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_retired_insert BEFORE INSERT ON xile_ref_custody_retired
WHEN EXISTS(SELECT 1 FROM xile_ref_custody_retired WHERE target=NEW.target AND digest=NEW.digest)
BEGIN SELECT RAISE(ABORT,'retirement already recorded'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_grant_update BEFORE UPDATE ON xile_ref_custody_grant
BEGIN SELECT RAISE(ABORT,'immutable custody journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_grant_delete BEFORE DELETE ON xile_ref_custody_grant
BEGIN SELECT RAISE(ABORT,'immutable custody journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_release_update BEFORE UPDATE ON xile_ref_custody_release
BEGIN SELECT RAISE(ABORT,'immutable custody journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_release_delete BEFORE DELETE ON xile_ref_custody_release
BEGIN SELECT RAISE(ABORT,'immutable custody journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_retired_update BEFORE UPDATE ON xile_ref_custody_retired
BEGIN SELECT RAISE(ABORT,'immutable custody journal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_custody_retired_delete BEFORE DELETE ON xile_ref_custody_retired
BEGIN SELECT RAISE(ABORT,'immutable custody journal'); END;
