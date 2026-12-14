CREATE TABLE IF NOT EXISTS xile_federal_owner_review_v1 (
 owner_uid TEXT NOT NULL CHECK(length(owner_uid) BETWEEN 1 AND 128),
 subject TEXT NOT NULL CHECK(subject IN ('territory','candidate-slate','voter-eligibility')),
 subject_digest TEXT NOT NULL CHECK(length(subject_digest)=64 AND subject_digest NOT GLOB '*[^0-9a-f]*'),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 1000000),
 decision TEXT NOT NULL CHECK(decision IN ('approve','return')),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 decided_utc_ms INTEGER NOT NULL CHECK(decided_utc_ms>=0),
 PRIMARY KEY(owner_uid,subject,subject_digest,revision), UNIQUE(owner_uid,request_id)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_federal_owner_review_v1_append BEFORE INSERT ON xile_federal_owner_review_v1 BEGIN
 SELECT RAISE(ABORT,'election_owner_review_stale') WHERE NEW.revision<>(SELECT COALESCE(MAX(revision),0)+1 FROM xile_federal_owner_review_v1 WHERE owner_uid=NEW.owner_uid AND subject=NEW.subject AND subject_digest=NEW.subject_digest);
 SELECT RAISE(ABORT,'election_owner_review_duplicate') WHERE EXISTS(SELECT 1 FROM xile_federal_owner_review_v1 WHERE owner_uid=NEW.owner_uid AND request_id=NEW.request_id);
END;

CREATE TRIGGER IF NOT EXISTS xile_federal_owner_review_v1_no_update BEFORE UPDATE ON xile_federal_owner_review_v1 BEGIN SELECT RAISE(ABORT,'election_owner_review_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_federal_owner_review_v1_no_delete BEFORE DELETE ON xile_federal_owner_review_v1 BEGIN SELECT RAISE(ABORT,'election_owner_review_immutable'); END;
