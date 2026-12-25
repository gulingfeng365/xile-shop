-- Dedicated nonplayer POP-pilot D1 only. Not an ordinary application migration.
-- The separately approved bootstrap must provide the shared, single
-- pop_pilot_meta(pilot_id,epoch,mode) marker before any operation.
CREATE TABLE IF NOT EXISTS pop_pilot_economy_head(
 pilot_id TEXT PRIMARY KEY REFERENCES pop_pilot_meta(pilot_id),
 epoch TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>=1),
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<=192000)
) STRICT;
CREATE TABLE IF NOT EXISTS pop_pilot_economy_receipts(
 pilot_id TEXT NOT NULL REFERENCES pop_pilot_economy_head(pilot_id),epoch TEXT NOT NULL,
 principal TEXT NOT NULL,request_id TEXT NOT NULL,authority_id TEXT NOT NULL,
 expected_revision INTEGER NOT NULL,kind TEXT NOT NULL,
 intent TEXT NOT NULL CHECK(json_valid(intent)),result TEXT NOT NULL CHECK(json_valid(result)),
 PRIMARY KEY(pilot_id,epoch,principal,request_id),
 UNIQUE(pilot_id,epoch,authority_id)
) STRICT;
CREATE TRIGGER IF NOT EXISTS pop_pilot_economy_begin BEFORE INSERT ON pop_pilot_economy_receipts
BEGIN
 SELECT RAISE(ABORT,'pop_economy_scope') WHERE
  (SELECT count(*) FROM pop_pilot_meta)!=1 OR NOT EXISTS(
   SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
  OR EXISTS(SELECT 1 FROM sqlite_master WHERE type='table'
   AND lower(name) IN('users','bank_accounts','society_world','society_entities','society_receipts','sessions'));
 SELECT RAISE(ABORT,'pop_economy_revision') WHERE NOT EXISTS(
  SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND revision=NEW.expected_revision);
END;

-- SQLite accepts no-op UPDATE with zero matched rows. The final statement
-- explicitly verifies that a newly inserted receipt and its exact next head
-- both exist, or aborts the entire D1 batch. This table never retains a row.
CREATE TABLE IF NOT EXISTS pop_pilot_economy_assert(
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,principal TEXT NOT NULL,request_id TEXT NOT NULL,
 authority_id TEXT NOT NULL,expected_revision INTEGER NOT NULL,expected_body TEXT NOT NULL
) STRICT;
CREATE TRIGGER IF NOT EXISTS pop_pilot_economy_finish BEFORE INSERT ON pop_pilot_economy_assert
BEGIN
 SELECT RAISE(ABORT,'pop_economy_unconfirmed') WHERE EXISTS(
  SELECT 1 FROM pop_pilot_economy_receipts WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch
   AND principal=NEW.principal AND request_id=NEW.request_id AND authority_id=NEW.authority_id
   AND expected_revision=NEW.expected_revision)
 AND NOT EXISTS(
  SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch
   AND revision=NEW.expected_revision+1 AND body=NEW.expected_body);
 SELECT RAISE(IGNORE);
END;
