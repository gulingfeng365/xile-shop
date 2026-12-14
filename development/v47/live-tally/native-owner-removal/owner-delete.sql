CREATE TABLE IF NOT EXISTS xile_c38_v3_owner_deletion (
 election_id TEXT PRIMARY KEY REFERENCES civic_elections(id),
 owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 128),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 signed_plan_digest TEXT NOT NULL CHECK(length(signed_plan_digest)=64 AND signed_plan_digest NOT GLOB '*[^0-9a-f]*'),
 acted_utc_ms INTEGER NOT NULL CHECK(acted_utc_ms>=0),
 UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_deletion_exact BEFORE INSERT ON xile_c38_v3_owner_deletion
BEGIN
 SELECT RAISE(ABORT,'referendum_deletion_not_applicable') WHERE NEW.acted_utc_ms<>CAST(unixepoch('subsec')*1000 AS INTEGER) OR NOT EXISTS(
 SELECT 1 FROM civic_elections e JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_station_v3_online_release m ON m.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=m.plan_digest
 JOIN xile_ref_station_v3_owner_extension x ON x.election_id=e.id AND x.plan_digest=s.plan_digest AND x.issue_policy_digest=m.issue_digest
 JOIN xile_new_referendum v ON v.id=e.id
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND s.plan_digest=NEW.signed_plan_digest
 );
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_deletion_no_update BEFORE UPDATE ON xile_c38_v3_owner_deletion
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_deletion_no_delete BEFORE DELETE ON xile_c38_v3_owner_deletion
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_deleted_no_receipt BEFORE INSERT ON civic_receipts
WHEN EXISTS(SELECT 1 FROM xile_c38_v3_owner_deletion d WHERE d.election_id=NEW.election_id)
 OR EXISTS(SELECT 1 FROM xile_c38_v3_owner_lifecycle d WHERE d.election_id=NEW.election_id AND d.action='cancel')
BEGIN SELECT RAISE(ABORT,'referendum_no_longer_accepts_ballots'); END;
