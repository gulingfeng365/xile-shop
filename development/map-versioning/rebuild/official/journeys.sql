-- Additive storage for the new national game. No player, housing, asset or
-- legacy position table is altered. A switch back leaves this table inert.
CREATE TABLE IF NOT EXISTS world63_map_journeys_v1 (
  scope TEXT PRIMARY KEY NOT NULL CHECK(length(scope)=64 AND scope NOT GLOB '*[^0-9a-f]*'),
  revision TEXT NOT NULL CHECK(length(revision) BETWEEN 1 AND 96),
  seq INTEGER NOT NULL CHECK(seq>0),
  state_json TEXT NOT NULL CHECK(length(state_json) BETWEEN 2 AND 65536 AND json_valid(state_json)),
  CHECK(json_extract(state_json,'$.format') IS 'xl-owner-scene-v1'),
  CHECK(json_extract(state_json,'$.pin.revision') IS revision),
  CHECK(json_extract(state_json,'$.scope') IS scope)
) WITHOUT ROWID;
