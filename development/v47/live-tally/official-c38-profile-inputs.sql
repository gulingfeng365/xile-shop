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
