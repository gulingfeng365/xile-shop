-- XILE_ELECTION_DB only; after existing approved plan and owner-grant schemas.
CREATE TABLE IF NOT EXISTS xile_ref_crosswalk_v2_journal (
 election_id TEXT NOT NULL REFERENCES xile_ref_publication_approval(election_id),
 kind TEXT NOT NULL CHECK(kind IN('crosswalk','partitions')),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 approval_json TEXT NOT NULL CHECK(json_valid(approval_json) AND length(approval_json)<=12000),
 proofs_json TEXT NOT NULL CHECK(json_valid(proofs_json) AND length(proofs_json)<=1600 AND json_array_length(proofs_json)=2),
 PRIMARY KEY(election_id,kind)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_crosswalk_v2_revoked_keys (
 key_id TEXT PRIMARY KEY NOT NULL, revoked_utc_ms INTEGER NOT NULL CHECK(revoked_utc_ms>0)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_crosswalk_v2_require_owner BEFORE INSERT ON xile_ref_crosswalk_v2_journal
WHEN EXISTS(SELECT 1 FROM xile_ref_crosswalk_v2_journal WHERE election_id=NEW.election_id AND kind=NEW.kind)
 OR NOT EXISTS(SELECT 1 FROM xile_ref_publication_approval a JOIN xile_ref_owner_plan o ON o.election_id=a.election_id
  AND o.plan_digest=a.plan_digest WHERE a.election_id=NEW.election_id AND a.plan_digest=NEW.plan_digest
  AND a.registry=json_extract(NEW.approval_json,'$.registry')
  AND a.commitment=json_extract(NEW.approval_json,'$.commitment')
  AND a.npc_manifest=json_extract(NEW.approval_json,'$.npcManifest')
  AND EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority n WHERE n.contest_id=a.election_id
    AND n.manifest_digest=json_extract(NEW.approval_json,'$.authorityPin'))
  AND a.player_roll_root=json_extract(NEW.approval_json,'$.playerRollRoot')
  AND a.clock_revision=CAST(json_extract(NEW.approval_json,'$.clockRevision') AS TEXT)
  AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=a.election_id)
  AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=a.election_id))
 OR (NEW.kind='partitions' AND NOT EXISTS(SELECT 1 FROM xile_ref_crosswalk_v2_journal
   WHERE election_id=NEW.election_id AND kind='crosswalk' AND plan_digest=NEW.plan_digest))
BEGIN SELECT RAISE(ABORT,'invalid signed station mapping'); END;
CREATE TRIGGER IF NOT EXISTS xile_crosswalk_v2_no_update BEFORE UPDATE ON xile_ref_crosswalk_v2_journal
BEGIN SELECT RAISE(ABORT,'immutable mapping'); END;
CREATE TRIGGER IF NOT EXISTS xile_crosswalk_v2_no_delete BEFORE DELETE ON xile_ref_crosswalk_v2_journal
BEGIN SELECT RAISE(ABORT,'immutable mapping'); END;
CREATE TRIGGER IF NOT EXISTS xile_crosswalk_v2_revoked_once BEFORE INSERT ON xile_ref_crosswalk_v2_revoked_keys
WHEN EXISTS(SELECT 1 FROM xile_ref_crosswalk_v2_revoked_keys WHERE key_id=NEW.key_id)
BEGIN SELECT RAISE(ABORT,'already retired'); END;
CREATE TRIGGER IF NOT EXISTS xile_crosswalk_v2_revoked_no_update BEFORE UPDATE ON xile_ref_crosswalk_v2_revoked_keys
BEGIN SELECT RAISE(ABORT,'immutable revocation'); END;
CREATE TRIGGER IF NOT EXISTS xile_crosswalk_v2_revoked_no_delete BEFORE DELETE ON xile_ref_crosswalk_v2_revoked_keys
BEGIN SELECT RAISE(ABORT,'immutable revocation'); END;
