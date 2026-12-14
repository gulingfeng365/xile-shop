-- Private work choice; formal publication/app never reads this table.
CREATE TABLE IF NOT EXISTS xile_ref_v3_source_station_projection_choice(
 election_id TEXT PRIMARY KEY REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64),
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64),
 crosswalk_root TEXT NOT NULL CHECK(length(crosswalk_root)=64),
 directory_root TEXT NOT NULL CHECK(length(directory_root)=64),
 mode TEXT NOT NULL CHECK(mode IN ('legacy','sealed')),
 seal_root TEXT,
 CHECK((mode='legacy' AND seal_root IS NULL) OR (mode='sealed' AND seal_root IS NOT NULL AND length(seal_root)=64))
) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_projection_choice_insert
 BEFORE INSERT ON xile_ref_v3_source_station_projection_choice WHEN NOT EXISTS(
  SELECT 1 FROM civic_elections e JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id AND i.npc_manifest=NEW.npc_manifest
  WHERE e.id=NEW.election_id AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id))
 BEGIN SELECT RAISE(ABORT,'only an unrevoked unpublished target can pin source projection'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_projection_choice_update
 BEFORE UPDATE ON xile_ref_v3_source_station_projection_choice BEGIN SELECT RAISE(ABORT,'immutable source projection choice'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_projection_choice_delete
 BEFORE DELETE ON xile_ref_v3_source_station_projection_choice BEGIN SELECT RAISE(ABORT,'immutable source projection choice'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_projection_choice_replace
 BEFORE INSERT ON xile_ref_v3_source_station_projection_choice
 WHEN EXISTS(SELECT 1 FROM xile_ref_v3_source_station_projection_choice x WHERE x.election_id=NEW.election_id)
 BEGIN SELECT RAISE(IGNORE); END;
