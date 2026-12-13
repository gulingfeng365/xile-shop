-- Candidate publication metadata: two independently signed roles and immutable
-- source roots. No person rows, real-world data, seeds or private signing keys.
CREATE TABLE IF NOT EXISTS xile_ref_npc_v2_authority (
 contest_id TEXT PRIMARY KEY NOT NULL,
 manifest_json TEXT NOT NULL CHECK(length(manifest_json)<=16000 AND json_valid(manifest_json) AND json_type(manifest_json)='object'),
 manifest_digest TEXT NOT NULL CHECK(length(manifest_digest)=64 AND manifest_digest NOT GLOB '*[^a-f0-9]*'),
 curator_key_id TEXT NOT NULL,
 curator_signature TEXT NOT NULL CHECK(length(curator_signature)=128 AND curator_signature NOT GLOB '*[^a-f0-9]*'),
 auditor_key_id TEXT NOT NULL CHECK(auditor_key_id<>curator_key_id),
 auditor_signature TEXT NOT NULL CHECK(length(auditor_signature)=128 AND auditor_signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_npc_v2_authority_revoked (
 contest_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_npc_v2_authority(contest_id),
 revoked_at_utc_ms INTEGER NOT NULL CHECK(revoked_at_utc_ms>0)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_v2_authority_no_replace BEFORE INSERT ON xile_ref_npc_v2_authority
WHEN EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority old WHERE old.contest_id=NEW.contest_id)
BEGIN SELECT RAISE(ABORT,'immutable NPC snapshot approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_v2_authority_no_update BEFORE UPDATE ON xile_ref_npc_v2_authority
BEGIN SELECT RAISE(ABORT,'immutable NPC snapshot approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_v2_authority_no_delete BEFORE DELETE ON xile_ref_npc_v2_authority
BEGIN SELECT RAISE(ABORT,'immutable NPC snapshot approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_v2_authority_revoked_no_replace BEFORE INSERT ON xile_ref_npc_v2_authority_revoked
WHEN EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked old WHERE old.contest_id=NEW.contest_id)
BEGIN SELECT RAISE(ABORT,'immutable NPC snapshot revocation'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_v2_authority_revoked_no_update BEFORE UPDATE ON xile_ref_npc_v2_authority_revoked
BEGIN SELECT RAISE(ABORT,'immutable NPC snapshot revocation'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_v2_authority_revoked_no_delete BEFORE DELETE ON xile_ref_npc_v2_authority_revoked
BEGIN SELECT RAISE(ABORT,'immutable NPC snapshot revocation'); END;
