-- Non-operational election drafts; add only to the World D1 binding.
-- Do NOT add a foreign key or trigger into official chamber/ballot tables.
CREATE TABLE IF NOT EXISTS xile_chamber_owner_draft_revision (
  owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 128),
  draft_id TEXT NOT NULL CHECK(length(draft_id)=50 AND draft_id GLOB 'chamber-draft-*'),
  revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 1000000),
  request_id TEXT NOT NULL CHECK(length(request_id)=36),
  intent_sha256 TEXT NOT NULL CHECK(length(intent_sha256)=64 AND intent_sha256 NOT GLOB '*[^0-9a-f]*'),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 150 AND title=trim(title)),
  opens_utc_ms INTEGER, closes_utc_ms INTEGER,
  saved_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((opens_utc_ms IS NULL AND closes_utc_ms IS NULL)
    OR (opens_utc_ms IS NOT NULL AND closes_utc_ms IS NOT NULL
     AND opens_utc_ms BETWEEN 946656000000 AND 7258118399999
     AND closes_utc_ms BETWEEN 946656000000 AND 7258118399999
     AND opens_utc_ms < closes_utc_ms)),
  PRIMARY KEY(owner_uid,draft_id,revision),
  UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_chamber_owner_draft_recent
 ON xile_chamber_owner_draft_revision(owner_uid,saved_utc DESC,draft_id,revision);
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_draft_sequence
 BEFORE INSERT ON xile_chamber_owner_draft_revision
 BEGIN
 SELECT RAISE(ABORT,'draft_revision_stale') WHERE
   NEW.revision <> (
    SELECT COALESCE(MAX(revision),0)+1 FROM xile_chamber_owner_draft_revision
    WHERE owner_uid=NEW.owner_uid AND draft_id=NEW.draft_id
   );
 END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_draft_no_update
 BEFORE UPDATE ON xile_chamber_owner_draft_revision BEGIN SELECT RAISE(ABORT,'draft_revision_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_owner_draft_no_delete
 BEFORE DELETE ON xile_chamber_owner_draft_revision BEGIN SELECT RAISE(ABORT,'draft_revision_immutable'); END;
