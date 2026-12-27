-- Synthetic region storage only. Create in two distinct physical fixture D1 databases.
CREATE TABLE prototype_region_binding(singleton INTEGER PRIMARY KEY CHECK(singleton=1),region_id TEXT NOT NULL UNIQUE,physical_db_id TEXT NOT NULL UNIQUE);
CREATE TABLE prototype_region_job(job_id TEXT PRIMARY KEY,scope_id TEXT NOT NULL,scope_digest TEXT NOT NULL,region_id TEXT NOT NULL REFERENCES prototype_region_binding(region_id),approval_count INTEGER NOT NULL CHECK(approval_count>0),expires_ms INTEGER NOT NULL,UNIQUE(scope_id,region_id));
CREATE TABLE prototype_region_lease(receipt_id TEXT PRIMARY KEY,job_id TEXT NOT NULL REFERENCES prototype_region_job(job_id),region_id TEXT NOT NULL REFERENCES prototype_region_binding(region_id),scope_digest TEXT NOT NULL,lease_id TEXT NOT NULL UNIQUE,first_ordinal INTEGER NOT NULL,n INTEGER NOT NULL CHECK(n BETWEEN 1 AND 512),source_digest TEXT NOT NULL,adult_hex TEXT NOT NULL,issued_ms INTEGER NOT NULL,expires_ms INTEGER NOT NULL CHECK(expires_ms>issued_ms));
CREATE TABLE prototype_region_stage(receipt_id TEXT PRIMARY KEY REFERENCES prototype_region_lease(receipt_id),job_id TEXT NOT NULL,region_id TEXT NOT NULL,scope_digest TEXT NOT NULL,lease_id TEXT NOT NULL,source_digest TEXT NOT NULL,first_ordinal INTEGER NOT NULL,n INTEGER NOT NULL,adult_hex TEXT NOT NULL,source_attestation TEXT NOT NULL CHECK(length(source_attestation)=128),state_digest TEXT NOT NULL UNIQUE,staged_ms INTEGER NOT NULL);
CREATE TABLE prototype_region_outcome(receipt_id TEXT PRIMARY KEY REFERENCES prototype_region_stage(receipt_id),job_id TEXT NOT NULL,region_id TEXT NOT NULL,scope_digest TEXT NOT NULL,state_digest TEXT NOT NULL,n INTEGER NOT NULL,observed_ms INTEGER NOT NULL);
CREATE TRIGGER prototype_lease_guard BEFORE INSERT ON prototype_region_lease BEGIN
 SELECT RAISE(ABORT,'wrong job or region lease') WHERE NOT EXISTS(SELECT 1 FROM prototype_region_job j JOIN prototype_region_binding b ON b.region_id=j.region_id WHERE j.job_id=NEW.job_id AND j.region_id=NEW.region_id AND j.scope_digest=NEW.scope_digest AND NEW.expires_ms<=j.expires_ms AND NEW.issued_ms<j.expires_ms);
 SELECT RAISE(ABORT,'overlapping regional lease') WHERE EXISTS(SELECT 1 FROM prototype_region_lease l WHERE l.first_ordinal<=NEW.first_ordinal+NEW.n-1 AND NEW.first_ordinal<=l.first_ordinal+l.n-1 AND l.scope_digest=NEW.scope_digest);
END;
CREATE TRIGGER prototype_stage_guard BEFORE INSERT ON prototype_region_stage BEGIN
 SELECT RAISE(ABORT,'unfenced regional stage') WHERE NOT EXISTS(SELECT 1 FROM prototype_region_lease l WHERE l.receipt_id=NEW.receipt_id AND l.job_id=NEW.job_id AND l.region_id=NEW.region_id AND l.scope_digest=NEW.scope_digest AND l.lease_id=NEW.lease_id AND l.source_digest=NEW.source_digest AND l.first_ordinal=NEW.first_ordinal AND l.n=NEW.n AND l.adult_hex=NEW.adult_hex AND NEW.staged_ms>=l.issued_ms AND NEW.staged_ms<l.expires_ms);
END;
CREATE TRIGGER prototype_outcome_guard BEFORE INSERT ON prototype_region_outcome BEGIN
 SELECT RAISE(ABORT,'regional outcome receipt mismatch or expired') WHERE NOT EXISTS(SELECT 1 FROM prototype_region_stage s JOIN prototype_region_lease l ON l.receipt_id=s.receipt_id WHERE s.receipt_id=NEW.receipt_id AND s.job_id=NEW.job_id AND s.region_id=NEW.region_id AND s.scope_digest=NEW.scope_digest AND s.state_digest=NEW.state_digest AND s.n=NEW.n AND NEW.observed_ms>=s.staged_ms AND NEW.observed_ms<l.expires_ms);
END;
CREATE TRIGGER prototype_region_binding_no_update BEFORE UPDATE ON prototype_region_binding BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_binding_no_delete BEFORE DELETE ON prototype_region_binding BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_job_no_update BEFORE UPDATE ON prototype_region_job BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_job_no_delete BEFORE DELETE ON prototype_region_job BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_lease_no_update BEFORE UPDATE ON prototype_region_lease BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_lease_no_delete BEFORE DELETE ON prototype_region_lease BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_stage_no_update BEFORE UPDATE ON prototype_region_stage BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_stage_no_delete BEFORE DELETE ON prototype_region_stage BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_outcome_no_update BEFORE UPDATE ON prototype_region_outcome BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
CREATE TRIGGER prototype_region_outcome_no_delete BEFORE DELETE ON prototype_region_outcome BEGIN SELECT RAISE(ABORT,'regional immutable'); END;
