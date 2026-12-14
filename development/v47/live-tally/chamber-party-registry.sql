-- World D1 only; apply after chamber-national-station.sql and before enabling registration.
-- The historical three-party table stays intact. Every new registration is immutable
-- and is eligible only before a new contest's independently approved freeze time.
CREATE TABLE IF NOT EXISTS xile_chamber_party_registration (
 party_id TEXT PRIMARY KEY CHECK(length(party_id)=42 AND substr(party_id,1,6)='party-' AND
  substr(party_id,7) NOT GLOB '*[^0-9a-f-]*'),
 display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 2 AND 40),
 name_key TEXT NOT NULL UNIQUE CHECK(length(name_key) BETWEEN 2 AND 40),
 manifesto TEXT NOT NULL CHECK(length(manifesto) BETWEEN 0 AND 600),
 founder_uid TEXT NOT NULL CHECK(length(founder_uid) BETWEEN 1 AND 128),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 registered_world_ms INTEGER NOT NULL CHECK(registered_world_ms>=0),
 UNIQUE(founder_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_chamber_party_registration_insert BEFORE INSERT ON xile_chamber_party_registration
BEGIN
 SELECT RAISE(ABORT,'party_registration_immutable') WHERE EXISTS(
  SELECT 1 FROM xile_chamber_party_registration x WHERE x.party_id=NEW.party_id OR
   (x.founder_uid=NEW.founder_uid AND x.request_id=NEW.request_id));
 SELECT RAISE(ABORT,'party_name_in_use') WHERE EXISTS(
  SELECT 1 FROM xile_chamber_party_registration x WHERE x.name_key=NEW.name_key);
 SELECT RAISE(ABORT,'party_name_in_use') WHERE EXISTS(
  SELECT 1 FROM xile_chamber_national_party WHERE display_name=NEW.name_key);
 SELECT RAISE(ABORT,'party_registration_clock') WHERE NOT EXISTS(
  SELECT 1 FROM xile_world_now w WHERE w.world_ms=NEW.registered_world_ms);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_party_registration_update BEFORE UPDATE ON xile_chamber_party_registration
BEGIN SELECT RAISE(ABORT,'party_registration_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_party_registration_delete BEFORE DELETE ON xile_chamber_party_registration
BEGIN SELECT RAISE(ABORT,'party_registration_immutable'); END;
CREATE VIEW IF NOT EXISTS xile_chamber_active_party_registry AS
 SELECT party_id, display_name, '' manifesto, NULL registered_world_ms FROM xile_chamber_national_party
 UNION ALL SELECT party_id, display_name, manifesto, registered_world_ms FROM xile_chamber_party_registration;
CREATE TABLE IF NOT EXISTS xile_chamber_party_registry_epoch (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), start_world_ms INTEGER NOT NULL CHECK(start_world_ms>=0)
) STRICT;
INSERT INTO xile_chamber_party_registry_epoch
 SELECT 1,w.world_ms FROM xile_world_now w WHERE NOT EXISTS(SELECT 1 FROM xile_chamber_party_registry_epoch);
CREATE TRIGGER IF NOT EXISTS xile_chamber_party_registry_epoch_update BEFORE UPDATE ON xile_chamber_party_registry_epoch
BEGIN SELECT RAISE(ABORT,'party_registry_epoch_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_party_registry_epoch_delete BEFORE DELETE ON xile_chamber_party_registry_epoch
BEGIN SELECT RAISE(ABORT,'party_registry_epoch_immutable'); END;
DROP TRIGGER IF EXISTS xile_chamber_national_party_nomination;
CREATE TRIGGER xile_chamber_national_party_nomination BEFORE INSERT ON xile_chamber_nomination
WHEN NEW.lane='party-list' AND (EXISTS(SELECT 1 FROM xile_chamber_national_release WHERE contest_id=NEW.contest_id) OR EXISTS(
 SELECT 1 FROM xile_chamber_contest c CROSS JOIN xile_chamber_party_registry_epoch a
 WHERE c.contest_id=NEW.contest_id AND c.frozen_world_ms>a.start_world_ms))
BEGIN
 SELECT RAISE(ABORT,'national_unknown_or_late_party') WHERE NOT EXISTS(
  SELECT 1 FROM xile_chamber_contest c JOIN xile_chamber_active_party_registry p ON p.party_id=NEW.slate_id
  WHERE c.contest_id=NEW.contest_id AND (p.registered_world_ms IS NULL OR p.registered_world_ms<c.frozen_world_ms));
END;
DROP TRIGGER IF EXISTS xile_chamber_national_party_choice;
CREATE TRIGGER xile_chamber_national_party_choice BEFORE INSERT ON xile_chamber_ballot_party
WHEN (EXISTS(SELECT 1 FROM xile_chamber_national_release WHERE contest_id=NEW.contest_id) OR EXISTS(
 SELECT 1 FROM xile_chamber_contest c CROSS JOIN xile_chamber_party_registry_epoch a
 WHERE c.contest_id=NEW.contest_id AND c.frozen_world_ms>a.start_world_ms))
BEGIN
 SELECT RAISE(ABORT,'national_unknown_or_late_party') WHERE NOT EXISTS(
  SELECT 1 FROM xile_chamber_contest c JOIN xile_chamber_active_party_registry p ON p.party_id=NEW.slate_id
  WHERE c.contest_id=NEW.contest_id AND (p.registered_world_ms IS NULL OR p.registered_world_ms<c.frozen_world_ms));
END;
