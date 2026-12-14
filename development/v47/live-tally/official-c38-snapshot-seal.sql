-- Election D1 only: immutable approved input and bounded aggregate directory staging.
-- Existing authority, manifest, and sealed-directory tables are unchanged.
CREATE TABLE IF NOT EXISTS xile_c38_snapshot_plan(
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_fences(election_id),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 input_json TEXT NOT NULL CHECK(length(input_json)<=16384 AND json_valid(input_json)),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_c38_snapshot_pending_directory(
 election_id TEXT NOT NULL REFERENCES xile_c38_snapshot_plan(election_id),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 directory_digest TEXT NOT NULL CHECK(length(directory_digest)=64 AND directory_digest NOT GLOB '*[^a-f0-9]*'),
 directory_json TEXT NOT NULL CHECK(length(directory_json)<=16384 AND json_valid(directory_json)),
 PRIMARY KEY(election_id,part), UNIQUE(election_id,directory_digest)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_snapshot_plan_guard BEFORE INSERT ON xile_c38_snapshot_plan BEGIN
 SELECT RAISE(ABORT,'not a live frozen draft') WHERE
  EXISTS(SELECT 1 FROM xile_c38_snapshot_plan WHERE election_id=NEW.election_id)
  OR EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id)
  OR EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority WHERE contest_id=NEW.election_id)
  OR NOT EXISTS(SELECT 1 FROM xile_ref_national_fences f
    JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
    JOIN civic_elections c ON c.id=f.election_id
    WHERE f.election_id=NEW.election_id AND f.basis_digest=NEW.basis_digest AND c.kind='referendum'
    AND c.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND c.title=json_extract(NEW.input_json,'$.title')
    AND json_extract(NEW.input_json,'$.id')=f.election_id AND json_extract(NEW.input_json,'$.basisDigest')=f.basis_digest
    AND json_extract(NEW.input_json,'$.clockRevision')=json_extract(f.fence_json,'$.clockRevision')
    AND json_extract(NEW.input_json,'$.worldMs')=json_extract(f.fence_json,'$.cutoffWorldMs')
    AND json_extract(NEW.input_json,'$.population')=json_extract(f.fence_json,'$.population'));
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_snapshot_dir_guard BEFORE INSERT ON xile_c38_snapshot_pending_directory BEGIN
 SELECT RAISE(ABORT,'invalid or stale profile directory') WHERE
  EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id)
  OR EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority WHERE contest_id=NEW.election_id)
  OR EXISTS(SELECT 1 FROM xile_c38_snapshot_pending_directory WHERE election_id=NEW.election_id AND (part=NEW.part OR directory_digest=NEW.directory_digest))
  OR NEW.part<>coalesce((SELECT max(part)+1 FROM xile_c38_snapshot_pending_directory WHERE election_id=NEW.election_id),0)
  OR NOT EXISTS(SELECT 1 FROM xile_c38_snapshot_plan t JOIN civic_elections c ON c.id=t.election_id
    WHERE t.election_id=NEW.election_id AND c.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND json_extract(NEW.directory_json,'$.format')='xile-npc-v2-profile-directory/1'
    AND json_extract(NEW.directory_json,'$.contestId')=NEW.election_id
    AND json_extract(NEW.directory_json,'$.identityRoot')=json_extract(t.input_json,'$.identityRoot')
    AND json_extract(NEW.directory_json,'$.frozenWorldMs')=json_extract(t.input_json,'$.worldMs')
    AND json_extract(NEW.directory_json,'$.part')=NEW.part
    AND json_extract(NEW.directory_json,'$.first')=NEW.part*50000+1
    AND NEW.part*50000<json_extract(t.input_json,'$.population')
    AND json_extract(NEW.directory_json,'$.count')=min(50000,json_extract(t.input_json,'$.population')-NEW.part*50000));
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_snapshot_plan_no_update BEFORE UPDATE ON xile_c38_snapshot_plan BEGIN SELECT RAISE(ABORT,'immutable snapshot input'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_snapshot_plan_no_delete BEFORE DELETE ON xile_c38_snapshot_plan BEGIN SELECT RAISE(ABORT,'immutable snapshot input'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_snapshot_dir_no_update BEFORE UPDATE ON xile_c38_snapshot_pending_directory BEGIN SELECT RAISE(ABORT,'immutable snapshot directory'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_snapshot_dir_no_delete BEFORE DELETE ON xile_c38_snapshot_pending_directory BEGIN SELECT RAISE(ABORT,'immutable snapshot directory'); END;
