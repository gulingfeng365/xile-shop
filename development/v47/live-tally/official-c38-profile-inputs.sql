-- Content addressed policy and sparse world overrides, never raw player data.
CREATE TABLE IF NOT EXISTS xile_c38_profile_inputs(
 kind TEXT NOT NULL CHECK(kind IN('trait-policy','trait-overrides','life-policy','life-overrides')),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 document TEXT NOT NULL CHECK(length(document) BETWEEN 1 AND 524288 AND json_valid(document)),
 PRIMARY KEY(kind,digest)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_profile_inputs_no_replace BEFORE INSERT ON xile_c38_profile_inputs
 WHEN EXISTS(SELECT 1 FROM xile_c38_profile_inputs t WHERE t.kind=NEW.kind AND t.digest=NEW.digest)
 BEGIN SELECT RAISE(ABORT,'profile input already exists'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_profile_inputs_no_update BEFORE UPDATE ON xile_c38_profile_inputs
 BEGIN SELECT RAISE(ABORT,'immutable profile input'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_profile_inputs_no_delete BEFORE DELETE ON xile_c38_profile_inputs
 BEGIN SELECT RAISE(ABORT,'immutable profile input'); END;
-- Detached, externally verified signed proof; no implicit empty history.
CREATE TABLE IF NOT EXISTS xile_c38_signed_political_memory(
 memory_root TEXT PRIMARY KEY NOT NULL CHECK(length(memory_root)=64 AND memory_root NOT GLOB '*[^a-f0-9]*'),
 cutoff_world_ms INTEGER NOT NULL CHECK(cutoff_world_ms BETWEEN 1767225600000 AND 253402271999999),
 clock_revision INTEGER NOT NULL CHECK(clock_revision>0),
 key_id TEXT NOT NULL CHECK(length(key_id) BETWEEN 1 AND 64),
 public_key TEXT NOT NULL CHECK(length(public_key)=64 AND public_key NOT GLOB '*[^a-f0-9]*'),
 bundle_json TEXT NOT NULL CHECK(length(bundle_json) BETWEEN 1 AND 1000000 AND json_valid(bundle_json))
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_signed_memory_no_replace BEFORE INSERT ON xile_c38_signed_political_memory
 WHEN EXISTS(SELECT 1 FROM xile_c38_signed_political_memory m WHERE m.memory_root=NEW.memory_root)
 BEGIN SELECT RAISE(ABORT,'memory root already exists'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_signed_memory_no_update BEFORE UPDATE ON xile_c38_signed_political_memory
 BEGIN SELECT RAISE(ABORT,'immutable signed memory'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_signed_memory_no_delete BEFORE DELETE ON xile_c38_signed_political_memory
 BEGIN SELECT RAISE(ABORT,'immutable signed memory'); END;
