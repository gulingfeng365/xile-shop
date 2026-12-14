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
CREATE TABLE civic_receipts (
  election_id TEXT NOT NULL REFERENCES civic_publications(election_id),
  user_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64 AND fingerprint NOT GLOB '*[^0-9a-f]*'),
  PRIMARY KEY(election_id,user_id),
  FOREIGN KEY(election_id,user_id) REFERENCES civic_roll(election_id,user_id)
) WITHOUT ROWID;
CREATE TABLE civic_ballots (
  election_id TEXT NOT NULL REFERENCES civic_publications(election_id),
  nonce TEXT NOT NULL CHECK(length(nonce)=32 AND nonce NOT GLOB '*[^0-9a-f]*'),
  option_id TEXT NOT NULL,
  PRIMARY KEY(election_id,nonce),
  FOREIGN KEY(election_id,option_id) REFERENCES civic_options(election_id,id)
) WITHOUT ROWID;
CREATE TABLE xile_new_referendum (
  id TEXT PRIMARY KEY,
  rule TEXT NOT NULL CHECK(rule='xile-next-referendum-equal-v1'),
  registry TEXT NOT NULL CHECK(length(registry)=64),
  commitment TEXT NOT NULL CHECK(length(commitment)=64),
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL CHECK(end_ms>start_ms),
  chunks INTEGER NOT NULL CHECK(chunks BETWEEN 1 AND 10000),
  player_roll INTEGER NOT NULL CHECK(player_roll>=0),
  npc_roll INTEGER NOT NULL CHECK(npc_roll>=0),
  closed_by_ms INTEGER CHECK(closed_by_ms>=end_ms)
);
CREATE TABLE xile_ref_basis (
  election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_new_referendum(id),
  player_roll_root TEXT NOT NULL CHECK(length(player_roll_root)=64 AND player_roll_root NOT GLOB '*[^a-f0-9]*'),
  npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
  political_population INTEGER NOT NULL CHECK(typeof(political_population)='integer' AND political_population BETWEEN 1 AND 100000000),
  npc_plan_json TEXT NOT NULL CHECK(length(npc_plan_json)<=600000 AND json_valid(npc_plan_json) AND json_type(npc_plan_json)='array'),
  frozen_at_game_ms INTEGER NOT NULL CHECK(typeof(frozen_at_game_ms)='integer' AND frozen_at_game_ms>=0)
);
CREATE TABLE xile_ref_publication_approval (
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
CREATE TABLE xile_ref_npc_v2_authority (
 contest_id TEXT PRIMARY KEY NOT NULL,
 manifest_json TEXT NOT NULL CHECK(length(manifest_json)<=16000 AND json_valid(manifest_json) AND json_type(manifest_json)='object'),
 manifest_digest TEXT NOT NULL CHECK(length(manifest_digest)=64 AND manifest_digest NOT GLOB '*[^a-f0-9]*'),
 curator_key_id TEXT NOT NULL,
 curator_signature TEXT NOT NULL CHECK(length(curator_signature)=128 AND curator_signature NOT GLOB '*[^a-f0-9]*'),
 auditor_key_id TEXT NOT NULL CHECK(auditor_key_id<>curator_key_id),
 auditor_signature TEXT NOT NULL CHECK(length(auditor_signature)=128 AND auditor_signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_npc_v2_authority_revoked (
 contest_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_npc_v2_authority(contest_id),
 revoked_at_utc_ms INTEGER NOT NULL CHECK(revoked_at_utc_ms>0)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_owner_custody (
 election_id TEXT PRIMARY KEY NOT NULL CHECK(length(election_id) BETWEEN 9 AND 62 AND substr(election_id,1,8)='c38-ref-' AND election_id NOT GLOB '*[^0-9A-Za-z_-]*'),
 trust_root TEXT NOT NULL CHECK(length(trust_root)=64 AND trust_root NOT GLOB '*[^a-f0-9]*'),
 approval_epoch TEXT NOT NULL UNIQUE CHECK(length(approval_epoch)=64 AND approval_epoch NOT GLOB '*[^a-f0-9]*'),
 registry TEXT NOT NULL CHECK(length(registry)=64 AND registry NOT GLOB '*[^a-f0-9]*'),
 commitment TEXT NOT NULL CHECK(length(commitment)=64 AND commitment NOT GLOB '*[^a-f0-9]*'),
 build_digest TEXT NOT NULL CHECK(length(build_digest)=64 AND build_digest NOT GLOB '*[^a-f0-9]*'),
 npc_authority_digest TEXT NOT NULL CHECK(length(npc_authority_digest)=64 AND npc_authority_digest NOT GLOB '*[^a-f0-9]*'),
 approved_at INTEGER NOT NULL CHECK(approved_at>0),
 expires_utc_ms INTEGER NOT NULL CHECK(expires_utc_ms>approved_at AND expires_utc_ms<=253402271999999),
 owner_signature TEXT NOT NULL CHECK(length(owner_signature)=128 AND owner_signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_owner_plan (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_owner_custody(election_id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 owner_confirmation TEXT NOT NULL CHECK(length(owner_confirmation)=128 AND owner_confirmation NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_owner_retired (
 target TEXT NOT NULL CHECK(target IN ('trust-root','approval-epoch')),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 retired_utc_ms INTEGER NOT NULL CHECK(retired_utc_ms>0),
 PRIMARY KEY(target,digest)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_national_packages (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_fences(election_id),
 manifest TEXT NOT NULL UNIQUE CHECK(length(manifest)=64 AND manifest NOT GLOB '*[^a-f0-9]*'),
 package_json TEXT NOT NULL CHECK(length(package_json)<=524288 AND json_valid(package_json) AND json_type(package_json)='object'),
 audit_signature TEXT NOT NULL CHECK(length(audit_signature)=128 AND audit_signature NOT GLOB '*[^a-f0-9]*'),
 vault_ref TEXT NOT NULL CHECK(length(vault_ref) BETWEEN 6 AND 120 AND vault_ref NOT GLOB '*[^A-Za-z0-9._:-]*'),
 expires_utc_ms INTEGER NOT NULL CHECK(expires_utc_ms BETWEEN 1 AND 253402271999999)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_c38_v3_national_timeline(
 election_id TEXT NOT NULL,plan_digest TEXT NOT NULL,npc_manifest TEXT NOT NULL,
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_c38_v3_cutoff(
 election_id TEXT NOT NULL,plan_digest TEXT NOT NULL,npc_manifest TEXT NOT NULL,
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_c38_v3_public_station(
 election_id TEXT NOT NULL,plan_digest TEXT NOT NULL,npc_manifest TEXT NOT NULL,
 station TEXT NOT NULL,receipt TEXT NOT NULL CHECK(length(receipt)=64),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest,station)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_c38_v3_wall_close(
 election_id TEXT PRIMARY KEY NOT NULL,
 key_id TEXT NOT NULL,
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64),
 closed_at_utc_ms INTEGER NOT NULL CHECK(closed_at_utc_ms>=1767225600000),
 online_seal_root TEXT NOT NULL CHECK(length(online_seal_root)=64),
 attendance_root TEXT NOT NULL CHECK(length(attendance_root)=64),
 signature TEXT NOT NULL CHECK(length(signature)=128),
 closure_seal_root TEXT NOT NULL UNIQUE CHECK(length(closure_seal_root)=64)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_station_v3_owner_extension(
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 owner_key_id TEXT NOT NULL CHECK(length(owner_key_id) BETWEEN 1 AND 64 AND owner_key_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 owner_release_digest TEXT NOT NULL CHECK(length(owner_release_digest)=64 AND owner_release_digest NOT GLOB '*[^a-f0-9]*'),
 role_scope_digest TEXT NOT NULL CHECK(length(role_scope_digest)=64 AND role_scope_digest NOT GLOB '*[^a-f0-9]*'),
 issue_policy_digest TEXT NOT NULL CHECK(length(issue_policy_digest)=64 AND issue_policy_digest NOT GLOB '*[^a-f0-9]*'),
 approved_at_utc_ms INTEGER NOT NULL CHECK(approved_at_utc_ms BETWEEN 0 AND 253402271999999),
 expires_at_utc_ms INTEGER NOT NULL CHECK(expires_at_utc_ms BETWEEN 1 AND 253402271999999 AND expires_at_utc_ms>approved_at_utc_ms),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_station_v3_evidence(
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 kind TEXT NOT NULL CHECK(kind IN ('crosswalk','station-plan','partitions')),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'
   AND length(CAST(body AS BLOB))<=2000000
   AND json_extract(body,'$.binding.id')=election_id AND json_extract(body,'$.binding.planDigest')=plan_digest
   AND json_extract(body,'$.binding.mappingVersion')='xile-national-station-policy-v3'
   AND json_extract(body,'$.binding.rollKind')='new-contest-signed-roll-v1'),
 PRIMARY KEY(election_id,kind)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_station_v3_issue_policy(
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
 authority_pin TEXT NOT NULL CHECK(length(authority_pin)=64 AND authority_pin NOT GLOB '*[^a-f0-9]*'),
 issue_digest TEXT NOT NULL UNIQUE CHECK(length(issue_digest)=64 AND issue_digest NOT GLOB '*[^a-f0-9]*'),
 option_ids_json TEXT NOT NULL CHECK(json_valid(option_ids_json) AND json_type(option_ids_json)='array' AND json_array_length(option_ids_json) BETWEEN 2 AND 20),
 private_seed TEXT NOT NULL CHECK(length(private_seed)=64 AND private_seed NOT GLOB '*[^a-f0-9]*'),
 policy_json TEXT NOT NULL CHECK(json_valid(policy_json) AND json_type(policy_json)='object' AND length(CAST(policy_json AS BLOB))<=64000 AND json_extract(policy_json,'$.options')=json_array_length(option_ids_json))
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_c38_v3_owner_form_intent (
 election_id TEXT PRIMARY KEY REFERENCES civic_elections(id),
 roster_id TEXT NOT NULL,
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
 authority_pin TEXT NOT NULL CHECK(length(authority_pin)=64 AND authority_pin NOT GLOB '*[^a-f0-9]*'),
 request_digest TEXT NOT NULL CHECK(length(request_digest)=64 AND request_digest NOT GLOB '*[^a-f0-9]*'),
 private_seed TEXT NOT NULL CHECK(length(private_seed)=64 AND private_seed NOT GLOB '*[^a-f0-9]*'),
 options_json TEXT NOT NULL CHECK(json_valid(options_json) AND json_type(options_json)='array'),
 binding_mac TEXT NOT NULL CHECK(length(binding_mac)=64 AND binding_mac NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE VIEW civic_cast AS
  SELECT NULL AS election_id,NULL AS user_id,NULL AS fingerprint,NULL AS option_id WHERE 0;
CREATE TRIGGER civic_receipt_guard BEFORE INSERT ON civic_receipts
BEGIN
  SELECT RAISE(ABORT,'invalid receipt') WHERE
    NOT EXISTS(SELECT 1 FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
      JOIN civic_roll r ON r.election_id=e.id WHERE e.id=NEW.election_id AND r.user_id=NEW.user_id
      AND e.opens_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND strftime('%Y-%m-%dT%H:%M:%fZ','now')<e.closes_at)
    OR EXISTS(SELECT 1 FROM civic_receipts WHERE election_id=NEW.election_id AND user_id=NEW.user_id);
END;
CREATE TRIGGER civic_ballot_guard BEFORE INSERT ON civic_ballots
BEGIN
  SELECT RAISE(ABORT,'invalid ballot') WHERE
    NOT EXISTS(SELECT 1 FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
      JOIN civic_options o ON o.election_id=e.id WHERE e.id=NEW.election_id AND o.id=NEW.option_id
      AND e.opens_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND strftime('%Y-%m-%dT%H:%M:%fZ','now')<e.closes_at)
    OR EXISTS(SELECT 1 FROM civic_ballots WHERE election_id=NEW.election_id AND nonce=NEW.nonce);
END;
CREATE TRIGGER civic_cast_once INSTEAD OF INSERT ON civic_cast
BEGIN
  INSERT INTO civic_receipts(election_id,user_id,fingerprint)
    VALUES(NEW.election_id,NEW.user_id,NEW.fingerprint);
  INSERT INTO civic_ballots(election_id,nonce,option_id)
    VALUES(NEW.election_id,lower(hex(randomblob(16))),NEW.option_id);
END;
CREATE TRIGGER xile_ref_publication_seal_insert BEFORE INSERT ON xile_ref_publication_seal BEGIN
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
CREATE TRIGGER xile_ref_publication_seal_materialize AFTER INSERT ON xile_ref_publication_seal BEGIN
 INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll)
   SELECT a.election_id,'xile-next-referendum-equal-v1',a.registry,a.commitment,a.opens_at_game_ms,
     a.closes_at_game_ms,json_array_length(a.npc_plan_json),a.player_registered,a.npc_registered
   FROM xile_ref_publication_approval a WHERE a.election_id=NEW.election_id;
 INSERT INTO xile_ref_basis(election_id,player_roll_root,npc_manifest,political_population,npc_plan_json,frozen_at_game_ms)
   SELECT a.election_id,a.player_roll_root,a.npc_manifest,a.political_population,a.npc_plan_json,NEW.published_at_game_ms
   FROM xile_ref_publication_approval a WHERE a.election_id=NEW.election_id;
END;
CREATE TRIGGER xile_ref_publication_seal_update BEFORE UPDATE ON xile_ref_publication_seal
BEGIN SELECT RAISE(ABORT,'immutable publication seal'); END;
CREATE TRIGGER xile_ref_publication_seal_delete BEFORE DELETE ON xile_ref_publication_seal
BEGIN SELECT RAISE(ABORT,'immutable publication seal'); END;
CREATE TRIGGER xile_c38_civic_receipt_seal_guard
BEFORE INSERT ON civic_receipts
WHEN NEW.election_id GLOB 'c38-ref-*' AND NOT EXISTS(
  SELECT 1 FROM xile_new_referendum e
  JOIN xile_ref_publication_seal s ON s.election_id=e.id
  JOIN xile_ref_publication_approval a ON a.election_id=e.id
  LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
  WHERE e.id=NEW.election_id AND e.rule='xile-next-referendum-equal-v1'
    AND r.election_id IS NULL AND e.closed_by_ms IS NULL
    AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision
    AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms
    AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=a.utc_at_anchor
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50>=e.start_ms
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50<e.end_ms
)
BEGIN SELECT RAISE(ABORT,'official C38 vote requires a sealed active game window'); END;
CREATE TRIGGER xile_c38_civic_ballot_seal_guard
BEFORE INSERT ON civic_ballots
WHEN NEW.election_id GLOB 'c38-ref-*' AND NOT EXISTS(
  SELECT 1 FROM xile_new_referendum e
  JOIN xile_ref_publication_seal s ON s.election_id=e.id
  JOIN xile_ref_publication_approval a ON a.election_id=e.id
  LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
  WHERE e.id=NEW.election_id AND e.rule='xile-next-referendum-equal-v1'
    AND r.election_id IS NULL AND e.closed_by_ms IS NULL
    AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision
    AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms
    AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=a.utc_at_anchor
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50>=e.start_ms
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50<e.end_ms
)
BEGIN SELECT RAISE(ABORT,'official C38 vote requires a sealed active game window'); END;
CREATE TRIGGER xile_ref_station_v3_extension_preopen BEFORE INSERT ON xile_ref_station_v3_owner_extension
WHEN NOT EXISTS(
 SELECT 1 FROM civic_elections e
 JOIN civic_publications draft_quarantine ON draft_quarantine.election_id=e.id
 JOIN xile_ref_national_drafts d ON d.election_id=e.id
 JOIN xile_ref_owner_plan o ON o.election_id=e.id AND o.plan_digest=NEW.plan_digest
 JOIN xile_ref_publication_approval a ON a.election_id=o.election_id AND a.plan_digest=o.plan_digest
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND strftime('%Y-%m-%dT%H:%M:%fZ',NEW.approved_at_utc_ms/1000.0,'unixepoch')<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND strftime('%Y-%m-%dT%H:%M:%fZ',NEW.expires_at_utc_ms/1000.0,'unixepoch')>e.closes_at
 AND (NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i WHERE i.election_id=e.id)
  OR EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i JOIN xile_ref_station_v3_issue_policy v ON v.election_id=e.id
    WHERE i.election_id=e.id AND v.plan_digest=NEW.plan_digest AND v.issue_digest=NEW.issue_policy_digest
     AND v.npc_manifest=i.npc_manifest AND v.authority_pin=i.authority_pin AND v.private_seed=i.private_seed
     AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id=i.roster_id)
     AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id=i.roster_id)))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
)
BEGIN SELECT RAISE(ABORT,'exact owner-approved unopened V3 extension required'); END;
CREATE TRIGGER xile_ref_station_v3_issue_preopen BEFORE INSERT ON xile_ref_station_v3_issue_policy
WHEN NOT EXISTS(
 SELECT 1 FROM civic_elections e JOIN xile_ref_owner_plan o ON o.election_id=e.id JOIN civic_publications draft ON draft.election_id=e.id
 LEFT JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_national_packages k ON k.election_id=COALESCE(i.roster_id,e.id)
 JOIN xile_ref_npc_v2_authority a ON a.contest_id=k.election_id
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND o.plan_digest=NEW.plan_digest AND k.manifest=NEW.npc_manifest AND a.manifest_digest=NEW.authority_pin
 AND (i.election_id IS NULL OR
  (i.npc_manifest=NEW.npc_manifest AND i.authority_pin=NEW.authority_pin AND i.private_seed=NEW.private_seed
   AND json_array_length(i.options_json)=json_array_length(NEW.option_ids_json)
   AND NOT EXISTS(SELECT 1 FROM civic_options o WHERE o.election_id=e.id AND o.id IS NOT json_extract(NEW.option_ids_json,'$['||CAST(o.position-1 AS INTEGER)||']'))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked v WHERE v.election_id=i.roster_id)))
 AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked p WHERE p.contest_id IN (e.id,k.election_id)))
BEGIN SELECT RAISE(ABORT,'signed future issue policy required'); END;-- Online-first V3 publication marker, written atomically with the real seal.
CREATE TABLE xile_ref_station_v3_online_release(
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 issue_digest TEXT NOT NULL CHECK(length(issue_digest)=64 AND issue_digest NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER xile_ref_station_v3_online_release_insert BEFORE INSERT ON xile_ref_station_v3_online_release
WHEN NOT EXISTS(
 SELECT 1 FROM civic_elections e
 JOIN civic_publications d ON d.election_id=e.id
 JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=NEW.plan_digest
 JOIN xile_ref_owner_plan op ON op.election_id=e.id AND op.plan_digest=a.plan_digest
 JOIN xile_ref_owner_custody g ON g.election_id=e.id AND g.npc_authority_digest=i.authority_pin
 JOIN xile_ref_station_v3_owner_extension x ON x.election_id=e.id AND x.plan_digest=a.plan_digest AND x.issue_policy_digest=NEW.issue_digest
 JOIN xile_ref_station_v3_issue_policy p ON p.election_id=e.id AND p.plan_digest=a.plan_digest AND p.issue_digest=NEW.issue_digest
 JOIN xile_ref_national_packages rp ON rp.election_id=i.roster_id AND rp.manifest=i.npc_manifest
 JOIN xile_ref_npc_v2_authority ra ON ra.contest_id=i.roster_id AND ra.manifest_digest=i.authority_pin
 WHERE e.id=NEW.election_id AND e.kind='referendum'
   AND a.npc_manifest=i.npc_manifest AND rp.vault_ref=a.vault_ref
   AND p.npc_manifest=i.npc_manifest AND p.authority_pin=i.authority_pin AND p.private_seed=i.private_seed
   AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
   AND x.expires_at_utc_ms>CAST(unixepoch(e.closes_at,'subsec')*1000 AS INTEGER)
   AND rp.expires_utc_ms>=x.expires_at_utc_ms
   AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired r WHERE (r.target='trust-root' AND r.digest=g.trust_root)
      OR (r.target='approval-epoch' AND r.digest=g.approval_epoch))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(e.id,i.roster_id))
)
BEGIN SELECT RAISE(ABORT,'exact current signed V3 online release required'); END;
CREATE TRIGGER xile_ref_station_v3_online_release_update BEFORE UPDATE ON xile_ref_station_v3_online_release
BEGIN SELECT RAISE(ABORT,'online release immutable'); END;
CREATE TRIGGER xile_ref_station_v3_online_release_delete BEFORE DELETE ON xile_ref_station_v3_online_release
BEGIN SELECT RAISE(ABORT,'online release immutable'); END;


CREATE TABLE xile_ref_national_fences (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_drafts(election_id),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 fence_json TEXT NOT NULL CHECK(length(fence_json)<=4096 AND json_valid(fence_json) AND json_type(fence_json)='object')
) STRICT, WITHOUT ROWID;
