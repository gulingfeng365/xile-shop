-- M42 additive migration; XILE_ELECTION_DB only. No data changes.
CREATE TABLE civic_npc_pools (
  election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot))
    CHECK(json_type(snapshot,'$.rows')='array' AND json_array_length(snapshot,'$.rows')=150),
  CHECK(json_extract(snapshot,'$.input.id')=election_id)
) WITHOUT ROWID;
CREATE TRIGGER civic_npc_pool_insert BEFORE INSERT ON civic_npc_pools
WHEN EXISTS(SELECT 1 FROM civic_publications WHERE election_id=NEW.election_id)
  OR NOT EXISTS(SELECT 1 FROM civic_elections WHERE id=NEW.election_id AND kind='referendum')
BEGIN SELECT RAISE(ABORT,'invalid NPC pool'); END;
CREATE TRIGGER civic_npc_pool_update BEFORE UPDATE ON civic_npc_pools
BEGIN SELECT RAISE(ABORT,'immutable NPC pool'); END;
CREATE TRIGGER civic_npc_pool_delete BEFORE DELETE ON civic_npc_pools
BEGIN SELECT RAISE(ABORT,'immutable NPC pool'); END;
