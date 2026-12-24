-- Separate isolated-only database. DO NOT apply to formal society database.
-- Reviewed private owner creates exactly one manifest and empty head before
-- accepting any traffic. The service has no HTTP enrollment or mutation API.
CREATE TABLE isolated_scene_manifest(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 domain TEXT NOT NULL CHECK(length(domain)>0),
 owner_id TEXT NOT NULL CHECK(owner_id='apricot-north-exclusive-v1'),
 roster TEXT NOT NULL CHECK(json_valid(roster) AND json_type(roster)='array')
) STRICT;
CREATE TABLE isolated_scene_head(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 version INTEGER NOT NULL CHECK(version>=0),
 frame TEXT CHECK(frame IS NULL OR json_valid(frame))
) STRICT;
-- Enrollment is immutable for the lifetime of this isolated scene. Changes
-- require a newly provisioned domain; no hidden deletion or "clear all".
CREATE TRIGGER isolated_scene_manifest_update BEFORE UPDATE ON isolated_scene_manifest
 BEGIN SELECT RAISE(ABORT,'immutable scene enrollment'); END;
CREATE TRIGGER isolated_scene_manifest_delete BEFORE DELETE ON isolated_scene_manifest
 BEGIN SELECT RAISE(ABORT,'immutable scene enrollment'); END;
