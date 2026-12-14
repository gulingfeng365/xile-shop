CREATE TABLE xile_legacy_ref_owner_deletion_v1(
 election_id TEXT PRIMARY KEY REFERENCES civic_publications(election_id),
 owner_uid TEXT NOT NULL,
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 acted_utc_ms INTEGER NOT NULL,
 UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER xile_legacy_ref_delete_scope BEFORE INSERT ON xile_legacy_ref_owner_deletion_v1
WHEN NEW.acted_utc_ms<>CAST(unixepoch('subsec')*1000 AS INTEGER)
 OR NOT EXISTS(SELECT 1 FROM civic_elections e WHERE e.id=NEW.election_id AND e.kind='referendum')
 OR EXISTS(SELECT 1 FROM xile_ref_station_v3_online_release m WHERE m.election_id=NEW.election_id)
BEGIN SELECT RAISE(ABORT,'legacy_referendum_deletion_not_applicable'); END;
CREATE TRIGGER xile_legacy_ref_delete_immutable_u BEFORE UPDATE ON xile_legacy_ref_owner_deletion_v1
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER xile_legacy_ref_delete_immutable_d BEFORE DELETE ON xile_legacy_ref_owner_deletion_v1
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER xile_legacy_ref_block_deleted_receipt BEFORE INSERT ON civic_receipts
WHEN EXISTS(SELECT 1 FROM xile_legacy_ref_owner_deletion_v1 d WHERE d.election_id=NEW.election_id)
BEGIN SELECT RAISE(ABORT,'referendum_no_longer_accepts_ballots'); END;
CREATE TABLE xile_owner_referendum_draft_deletion_v1(
 owner_uid TEXT NOT NULL,
 draft_id TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>=1),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 acted_utc_ms INTEGER NOT NULL,
 PRIMARY KEY(owner_uid,draft_id),UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER xile_ref_draft_delete_scope BEFORE INSERT ON xile_owner_referendum_draft_deletion_v1
WHEN NEW.acted_utc_ms<>CAST(unixepoch('subsec')*1000 AS INTEGER)
 OR NEW.revision IS NOT (SELECT MAX(d.revision) FROM xile_c38_v3_owner_unsigned_draft d WHERE d.owner_uid=NEW.owner_uid AND d.draft_id=NEW.draft_id)
BEGIN SELECT RAISE(ABORT,'referendum_draft_deletion_not_applicable'); END;
CREATE TRIGGER xile_ref_draft_delete_immutable_u BEFORE UPDATE ON xile_owner_referendum_draft_deletion_v1
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER xile_ref_draft_delete_immutable_d BEFORE DELETE ON xile_owner_referendum_draft_deletion_v1
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER xile_ref_deleted_draft_no_append BEFORE INSERT ON xile_c38_v3_owner_unsigned_draft
WHEN EXISTS(SELECT 1 FROM xile_owner_referendum_draft_deletion_v1 z WHERE z.owner_uid=NEW.owner_uid AND z.draft_id=NEW.draft_id)
BEGIN SELECT RAISE(ABORT,'referendum_draft_deletion_not_applicable'); END;
CREATE TABLE xile_ref_unpublished_submission_deletion_v1 (
 election_id TEXT PRIMARY KEY REFERENCES civic_elections(id),
 owner_uid TEXT NOT NULL,
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 acted_utc_ms INTEGER NOT NULL,
 UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER xile_ref_unpublished_submission_delete_scope BEFORE INSERT ON xile_ref_unpublished_submission_deletion_v1
WHEN NEW.acted_utc_ms<>CAST(unixepoch('subsec')*1000 AS INTEGER)
 OR NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i JOIN civic_elections e ON e.id=i.election_id WHERE e.id=NEW.election_id AND e.kind='referendum')
 OR EXISTS(SELECT 1 FROM xile_ref_publication_seal t WHERE t.election_id=NEW.election_id)
BEGIN SELECT RAISE(ABORT,'unpublished_submission_deletion_not_applicable'); END;
CREATE TRIGGER xile_ref_unpublished_submission_immutable_u BEFORE UPDATE ON xile_ref_unpublished_submission_deletion_v1
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER xile_ref_unpublished_submission_immutable_d BEFORE DELETE ON xile_ref_unpublished_submission_deletion_v1
BEGIN SELECT RAISE(ABORT,'referendum_deletion_immutable'); END;
CREATE TRIGGER xile_ref_removed_submission_no_seal BEFORE INSERT ON xile_ref_publication_seal
WHEN EXISTS(SELECT 1 FROM xile_ref_unpublished_submission_deletion_v1 z WHERE z.election_id=NEW.election_id)
BEGIN SELECT RAISE(ABORT,'referendum_submission_was_deleted'); END;
