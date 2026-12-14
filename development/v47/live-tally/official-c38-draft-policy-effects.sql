-- Immutable, separately signed interpretation of a real frozen draft.
-- Never use a guess or language-model-only score as a policy change record.
CREATE TABLE IF NOT EXISTS xile_c38_confirmed_policy_effect (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_fences(election_id),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 effect_json TEXT NOT NULL CHECK(length(effect_json) BETWEEN 1 AND 4096 AND json_valid(effect_json)),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_policy_effect_require_live BEFORE INSERT ON xile_c38_confirmed_policy_effect
 BEGIN SELECT RAISE(ABORT,'not a live frozen policy') WHERE EXISTS(SELECT 1 FROM xile_c38_confirmed_policy_effect e WHERE e.election_id=NEW.election_id)
 OR NOT EXISTS(SELECT 1 FROM xile_ref_national_fences f JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
  JOIN civic_elections e ON e.id=f.election_id WHERE f.election_id=NEW.election_id AND f.basis_digest=NEW.basis_digest
  AND e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND e.title=json_extract(NEW.effect_json,'$.title')
  AND e.id=json_extract(NEW.effect_json,'$.id') AND f.basis_digest=json_extract(NEW.effect_json,'$.basisDigest')
  AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=f.election_id)
  ); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_policy_effect_no_update BEFORE UPDATE ON xile_c38_confirmed_policy_effect
 BEGIN SELECT RAISE(ABORT,'immutable policy proof'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_policy_effect_no_delete BEFORE DELETE ON xile_c38_confirmed_policy_effect
 BEGIN SELECT RAISE(ABORT,'immutable policy proof'); END;
