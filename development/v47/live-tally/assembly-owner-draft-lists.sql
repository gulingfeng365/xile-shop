-- Private, non-operational candidate/list preparation. Requires assembly-owner-draft.sql.
CREATE TABLE IF NOT EXISTS xile_chamber_owner_list_revision (
 owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 128),
 draft_id TEXT NOT NULL CHECK(length(draft_id)=50 AND draft_id GLOB 'chamber-draft-*'),
 tier TEXT NOT NULL CHECK(tier IN('federal','state','city','district')),
 territory_id TEXT NOT NULL CHECK(length(territory_id) BETWEEN 1 AND 64),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 1000000),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 intent_sha256 TEXT NOT NULL CHECK(length(intent_sha256)=64 AND intent_sha256 NOT GLOB '*[^0-9a-f]*'),
 plan_version TEXT NOT NULL CHECK(length(plan_version) BETWEEN 1 AND 24),
 territory_label TEXT NOT NULL CHECK(length(territory_label) BETWEEN 1 AND 100),
 party_lists TEXT NOT NULL CHECK(json_valid(party_lists) AND json_type(party_lists)='array'),
 independents TEXT NOT NULL CHECK(json_valid(independents) AND json_type(independents)='array'),
 saved_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(owner_uid,draft_id,tier,territory_id,revision),
 UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_chamber_owner_list_by_draft_recent
 ON xile_chamber_owner_list_revision(owner_uid,draft_id,saved_utc DESC,tier,territory_id,revision);
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_list_validate BEFORE INSERT ON xile_chamber_owner_list_revision
BEGIN
 SELECT RAISE(ABORT,'list_draft_not_found') WHERE NOT EXISTS(
  SELECT 1 FROM xile_chamber_owner_draft_revision p WHERE p.owner_uid=NEW.owner_uid AND p.draft_id=NEW.draft_id);
 SELECT RAISE(ABORT,'list_revision_stale') WHERE NEW.revision<>(
  SELECT COALESCE(MAX(p.revision),0)+1 FROM xile_chamber_owner_list_revision p
  WHERE p.owner_uid=NEW.owner_uid AND p.draft_id=NEW.draft_id AND p.tier=NEW.tier AND p.territory_id=NEW.territory_id);
 SELECT RAISE(ABORT,'list_unknown_party')
 WHERE EXISTS(SELECT 1 FROM json_each(NEW.party_lists) p WHERE
  json_type(p.value,'$.partyId') IS NOT 'text' OR
  json_extract(p.value,'$.partyId') NOT IN ('democratic-alliance','social-democratic','conservative') OR
  json_type(p.value,'$.candidates') IS NOT 'array')
 OR EXISTS(SELECT 1 FROM json_each(NEW.party_lists) p GROUP BY json_extract(p.value,'$.partyId') HAVING count(*)>1);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_list_no_update BEFORE UPDATE ON xile_chamber_owner_list_revision
BEGIN SELECT RAISE(ABORT,'list_revision_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_list_no_delete BEFORE DELETE ON xile_chamber_owner_list_revision
BEGIN SELECT RAISE(ABORT,'list_revision_immutable'); END;
