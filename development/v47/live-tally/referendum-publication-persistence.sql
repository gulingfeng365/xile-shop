-- Additive election-store publication barrier. Register approved, signed plans
-- from the trusted control plane only. No election is seeded by this migration.
CREATE TABLE IF NOT EXISTS xile_ref_publication_approval (
 election_id TEXT PRIMARY KEY NOT NULL,
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 clock_revision TEXT NOT NULL,
 world_at_anchor INTEGER NOT NULL CHECK(world_at_anchor>=0),
 utc_at_anchor INTEGER NOT NULL CHECK(utc_at_anchor>=0),
 opens_at_game_ms INTEGER NOT NULL CHECK(opens_at_game_ms>world_at_anchor),
 closes_at_game_ms INTEGER NOT NULL CHECK(closes_at_game_ms>opens_at_game_ms),
 registry TEXT NOT NULL CHECK(length(registry)=64),
 commitment TEXT NOT NULL CHECK(length(commitment)=64),
 player_roll_root TEXT NOT NULL CHECK(length(player_roll_root)=64),
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64),
 player_registered INTEGER NOT NULL CHECK(player_registered BETWEEN 0 AND 100000000),
 npc_registered INTEGER NOT NULL CHECK(npc_registered BETWEEN 0 AND 100000000),
 political_population INTEGER NOT NULL CHECK(political_population BETWEEN 25000000 AND 100000000),
 npc_plan_json TEXT NOT NULL CHECK(length(npc_plan_json)<=600000 AND json_valid(npc_plan_json) AND json_type(npc_plan_json)='array'),
 vault_ref TEXT NOT NULL CHECK(length(vault_ref) BETWEEN 6 AND 120)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_publication_revoked (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_publication_approval(election_id),
 revoked_by_utc_ms INTEGER NOT NULL CHECK(revoked_by_utc_ms>=0)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_publication_seal (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_publication_approval(election_id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 clock_revision TEXT NOT NULL,
 published_at_game_ms INTEGER NOT NULL CHECK(published_at_game_ms>=0)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_ref_publication_approval_insert BEFORE INSERT ON xile_ref_publication_approval
WHEN EXISTS(SELECT 1 FROM xile_ref_publication_approval WHERE election_id=NEW.election_id)
BEGIN SELECT RAISE(ABORT,'immutable publication approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_approval_update BEFORE UPDATE ON xile_ref_publication_approval
BEGIN SELECT RAISE(ABORT,'immutable publication approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_approval_delete BEFORE DELETE ON xile_ref_publication_approval
BEGIN SELECT RAISE(ABORT,'immutable publication approval'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_revoked_insert BEFORE INSERT ON xile_ref_publication_revoked
WHEN EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id)
BEGIN SELECT RAISE(ABORT,'immutable publication revocation'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_revoked_update BEFORE UPDATE ON xile_ref_publication_revoked
BEGIN SELECT RAISE(ABORT,'immutable publication revocation'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_revoked_delete BEFORE DELETE ON xile_ref_publication_revoked
BEGIN SELECT RAISE(ABORT,'immutable publication revocation'); END;

CREATE TRIGGER IF NOT EXISTS xile_ref_publication_seal_insert BEFORE INSERT ON xile_ref_publication_seal BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=NEW.election_id
   AND s.plan_digest=NEW.plan_digest AND s.clock_revision=NEW.clock_revision) THEN RAISE(IGNORE) END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=NEW.election_id)
   THEN RAISE(ABORT,'publication already sealed under different evidence') END;
 SELECT CASE WHEN NOT EXISTS(
   SELECT 1 FROM xile_ref_publication_approval a WHERE a.election_id=NEW.election_id
     AND a.plan_digest=NEW.plan_digest AND a.clock_revision=NEW.clock_revision
     AND NEW.published_at_game_ms>=a.world_at_anchor AND NEW.published_at_game_ms<a.opens_at_game_ms
     AND a.opens_at_game_ms>a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50
     AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=a.election_id)
 ) THEN RAISE(ABORT,'publication is stale, revoked, or unapproved') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_seal_materialize AFTER INSERT ON xile_ref_publication_seal BEGIN
 INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll)
   SELECT a.election_id,'xile-next-referendum-equal-v1',a.registry,a.commitment,a.opens_at_game_ms,
     a.closes_at_game_ms,json_array_length(a.npc_plan_json),a.player_registered,a.npc_registered
   FROM xile_ref_publication_approval a WHERE a.election_id=NEW.election_id;
 INSERT INTO xile_ref_basis(election_id,player_roll_root,npc_manifest,political_population,npc_plan_json,frozen_at_game_ms)
   SELECT a.election_id,a.player_roll_root,a.npc_manifest,a.political_population,a.npc_plan_json,NEW.published_at_game_ms
   FROM xile_ref_publication_approval a WHERE a.election_id=NEW.election_id;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_seal_update BEFORE UPDATE ON xile_ref_publication_seal
BEGIN SELECT RAISE(ABORT,'immutable publication seal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_publication_seal_delete BEFORE DELETE ON xile_ref_publication_seal
BEGIN SELECT RAISE(ABORT,'immutable publication seal'); END;
