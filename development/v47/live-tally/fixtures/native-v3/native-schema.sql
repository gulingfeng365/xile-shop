CREATE TABLE xile_ref_publication_approval(election_id TEXT PRIMARY KEY);CREATE TABLE xile_ref_npc_v2_authority(contest_id TEXT PRIMARY KEY);
CREATE TABLE civic_elections (
  id TEXT PRIMARY KEY NOT NULL
    CHECK(length(id) BETWEEN 1 AND 64 AND id NOT GLOB '*[^a-zA-Z0-9_-]*'),
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 150),
  kind TEXT NOT NULL CHECK(kind IN ('election','referendum')),
  opens_at TEXT NOT NULL CHECK(length(opens_at)=24 AND opens_at IS strftime('%Y-%m-%dT%H:%M:%fZ', opens_at, '+0 days')),
  closes_at TEXT NOT NULL CHECK(length(closes_at)=24 AND closes_at IS strftime('%Y-%m-%dT%H:%M:%fZ', closes_at, '+0 days')),
  CHECK(opens_at < closes_at)
) WITHOUT ROWID;
CREATE TABLE civic_options (
  election_id TEXT NOT NULL REFERENCES civic_elections(id),
  id TEXT NOT NULL CHECK(length(id) BETWEEN 1 AND 64 AND id NOT GLOB '*[^a-zA-Z0-9_-]*'),
  label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 100 AND label=trim(label)),
  position INTEGER NOT NULL CHECK(typeof(position)='integer' AND position BETWEEN 1 AND 20),
  PRIMARY KEY(election_id,id),
  UNIQUE(election_id,position),
  UNIQUE(election_id,label)
) WITHOUT ROWID;
CREATE TABLE civic_roll (
  election_id TEXT NOT NULL REFERENCES civic_elections(id),
  user_id TEXT NOT NULL CHECK(length(user_id) BETWEEN 1 AND 128 AND user_id=trim(user_id)),
  PRIMARY KEY(election_id,user_id)
) WITHOUT ROWID;
CREATE TABLE civic_publications (
  election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
  published_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) WITHOUT ROWID;
CREATE TABLE xile_ref_publication_revoked (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_publication_approval(election_id),
 revoked_by_utc_ms INTEGER NOT NULL CHECK(revoked_by_utc_ms>=0)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_publication_seal (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_publication_approval(election_id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 clock_revision TEXT NOT NULL,
 published_at_game_ms INTEGER NOT NULL CHECK(published_at_game_ms>=0)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_npc_v2_authority_revoked (
 contest_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_npc_v2_authority(contest_id),
 revoked_at_utc_ms INTEGER NOT NULL CHECK(revoked_at_utc_ms>0)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_national_drafts (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_publications(election_id)
   CHECK(length(election_id)=44 AND election_id GLOB 'c38-ref-*'),
 clock_revision INTEGER NOT NULL CHECK(typeof(clock_revision)='integer' AND clock_revision>=1),
 utc_at_anchor INTEGER NOT NULL CHECK(typeof(utc_at_anchor)='integer' AND utc_at_anchor BETWEEN 0 AND 253402271999999),
 world_at_anchor INTEGER NOT NULL CHECK(typeof(world_at_anchor)='integer' AND world_at_anchor BETWEEN 0 AND 253402271999999),
 opens_at_game_ms INTEGER NOT NULL CHECK(typeof(opens_at_game_ms)='integer' AND opens_at_game_ms>world_at_anchor),
 closes_at_game_ms INTEGER NOT NULL CHECK(typeof(closes_at_game_ms)='integer' AND closes_at_game_ms>opens_at_game_ms AND closes_at_game_ms<=253402271999999),
 registered INTEGER NOT NULL CHECK(typeof(registered)='integer' AND registered BETWEEN 1 AND 1000),
 draft_auth TEXT NOT NULL CHECK(length(draft_auth)=64 AND draft_auth NOT GLOB '*[^0-9a-f]*')
) WITHOUT ROWID;
CREATE TABLE xile_c38_v3_owner_form_intent (
 election_id TEXT PRIMARY KEY REFERENCES xile_ref_national_drafts(election_id),
 roster_id TEXT NOT NULL,
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
 authority_pin TEXT NOT NULL CHECK(length(authority_pin)=64 AND authority_pin NOT GLOB '*[^a-f0-9]*'),
 request_digest TEXT NOT NULL CHECK(length(request_digest)=64 AND request_digest NOT GLOB '*[^a-f0-9]*'),
 private_seed TEXT NOT NULL CHECK(length(private_seed)=64 AND private_seed NOT GLOB '*[^a-f0-9]*'),
 options_json TEXT NOT NULL CHECK(json_valid(options_json) AND json_type(options_json)='array'),
 binding_mac TEXT NOT NULL CHECK(length(binding_mac)=64 AND binding_mac NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER civic_publish_guard BEFORE INSERT ON civic_publications
BEGIN
  SELECT RAISE(ABORT,'invalid or late publication')
  WHERE EXISTS(SELECT 1 FROM civic_publications WHERE election_id=NEW.election_id)
     OR NEW.published_at<>strftime('%Y-%m-%dT%H:%M:%fZ','now')
     OR NOT EXISTS(SELECT 1 FROM civic_elections WHERE id=NEW.election_id AND opens_at>NEW.published_at)
     OR NOT EXISTS(SELECT 1 FROM civic_options WHERE election_id=NEW.election_id GROUP BY election_id HAVING count(*) BETWEEN 2 AND 20 AND max(position)=count(*))
     OR NOT EXISTS(SELECT 1 FROM civic_roll WHERE election_id=NEW.election_id);
END;
CREATE TABLE civic_receipts(election_id TEXT,user_id TEXT,fingerprint TEXT);CREATE TABLE civic_ballots(election_id TEXT,nonce TEXT,option_id TEXT);
