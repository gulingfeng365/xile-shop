
-- Election D1 only. Does not create, publish, cancel, archive, edit or cast anything by migration.
CREATE TABLE IF NOT EXISTS xile_c38_v3_owner_lifecycle (
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 action TEXT NOT NULL CHECK(action IN('cancel','archive')),
 owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 128),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 signed_plan_digest TEXT NOT NULL CHECK(length(signed_plan_digest)=64 AND signed_plan_digest NOT GLOB '*[^0-9a-f]*'),
 acted_utc_ms INTEGER NOT NULL CHECK(acted_utc_ms>=0),
 PRIMARY KEY(election_id,action), UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_lifecycle_exact BEFORE INSERT ON xile_c38_v3_owner_lifecycle
BEGIN
 SELECT RAISE(ABORT,'referendum_lifecycle_immutable') WHERE EXISTS(
   SELECT 1 FROM xile_c38_v3_owner_lifecycle x WHERE (x.election_id=NEW.election_id AND x.action=NEW.action)
    OR (x.owner_uid=NEW.owner_uid AND x.request_id=NEW.request_id));
 SELECT RAISE(ABORT,'referendum_owner_action_not_applicable') WHERE NEW.acted_utc_ms<>CAST(unixepoch('subsec')*1000 AS INTEGER) OR NOT EXISTS(
   SELECT 1 FROM civic_elections e JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
   JOIN xile_ref_station_v3_online_release m ON m.election_id=e.id
   JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=m.plan_digest
   JOIN xile_ref_station_v3_owner_extension x ON x.election_id=e.id AND x.plan_digest=s.plan_digest AND x.issue_policy_digest=m.issue_digest
   JOIN xile_new_referendum v ON v.id=e.id
   WHERE e.id=NEW.election_id AND e.kind='referendum' AND s.plan_digest=NEW.signed_plan_digest AND (
    (NEW.action='cancel' AND e.closes_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND v.closed_by_ms IS NULL AND
      NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id=e.id) AND
      NOT EXISTS(SELECT 1 FROM xile_ref_certificate q WHERE q.election_id=e.id))
    OR (NEW.action='archive' AND (e.closes_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') OR
      EXISTS(SELECT 1 FROM xile_c38_v3_owner_lifecycle c WHERE c.election_id=e.id AND c.action='cancel')))
   ));
END;
-- Use the already enforced native seal revocation. The action log and vote
-- cutoff share one D1 commit; existing ballot history is not deleted/updated.
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_lifecycle_cancel AFTER INSERT ON xile_c38_v3_owner_lifecycle
WHEN NEW.action='cancel'
BEGIN
 INSERT INTO xile_ref_publication_revoked(election_id,revoked_by_utc_ms)
 VALUES(NEW.election_id,NEW.acted_utc_ms);
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_lifecycle_no_update BEFORE UPDATE ON xile_c38_v3_owner_lifecycle
 BEGIN SELECT RAISE(ABORT,'referendum_lifecycle_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_lifecycle_no_delete BEFORE DELETE ON xile_c38_v3_owner_lifecycle
 BEGIN SELECT RAISE(ABORT,'referendum_lifecycle_immutable'); END;
CREATE TABLE IF NOT EXISTS xile_c38_v3_owner_unsigned_draft (
 owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 128),
 draft_id TEXT NOT NULL CHECK(length(draft_id)=36),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 1000000),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 content_digest TEXT NOT NULL CHECK(length(content_digest)=64 AND content_digest NOT GLOB '*[^0-9a-f]*'),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 150),
 options_json TEXT NOT NULL CHECK(json_valid(options_json) AND json_type(options_json)='array' AND json_array_length(options_json) BETWEEN 2 AND 20),
 opens_at TEXT NOT NULL CHECK(length(opens_at)=24 AND opens_at IS strftime('%Y-%m-%dT%H:%M:%fZ',opens_at,'+0 days')),
 closes_at TEXT NOT NULL CHECK(length(closes_at)=24 AND closes_at IS strftime('%Y-%m-%dT%H:%M:%fZ',closes_at,'+0 days')),
 roster_id TEXT NOT NULL CHECK(length(roster_id)=44 AND roster_id GLOB 'c38-ref-*'),
 edited_utc_ms INTEGER NOT NULL CHECK(edited_utc_ms>=0),
 PRIMARY KEY(owner_uid,draft_id,revision),UNIQUE(owner_uid,request_id),CHECK(opens_at<closes_at)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_draft_append BEFORE INSERT ON xile_c38_v3_owner_unsigned_draft
BEGIN
 SELECT RAISE(ABORT,'unsigned_draft_revision_conflict') WHERE NEW.revision<>(
  SELECT COALESCE(MAX(d.revision),0)+1 FROM xile_c38_v3_owner_unsigned_draft d WHERE d.owner_uid=NEW.owner_uid AND d.draft_id=NEW.draft_id) OR
  EXISTS(SELECT 1 FROM xile_c38_v3_owner_unsigned_draft d WHERE d.owner_uid=NEW.owner_uid AND d.request_id=NEW.request_id);
 SELECT RAISE(ABORT,'unsigned_draft_roster_unavailable') WHERE NOT EXISTS(
   SELECT 1 FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id
   WHERE p.election_id=NEW.roster_id AND
    (p.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER) OR EXISTS(
     SELECT 1 FROM xile_ref_v3_live_permanent_archive o WHERE o.source_id=p.election_id AND o.source_manifest=p.manifest AND o.authority_pin=a.manifest_digest))
    AND EXISTS(SELECT 1 FROM civic_roll r WHERE r.election_id=p.election_id)
    AND EXISTS(SELECT 1 FROM xile_ref_national_roll_parts r WHERE r.election_id=p.election_id AND r.registered>0)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id=p.election_id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id=p.election_id)
 );
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_draft_no_update BEFORE UPDATE ON xile_c38_v3_owner_unsigned_draft
 BEGIN SELECT RAISE(ABORT,'unsigned_draft_revision_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_draft_no_delete BEFORE DELETE ON xile_c38_v3_owner_unsigned_draft
 BEGIN SELECT RAISE(ABORT,'unsigned_draft_revision_immutable'); END;
