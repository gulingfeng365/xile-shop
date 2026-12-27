-- Synthetic canonical qualification authority fixture. Never production DDL.
CREATE TABLE prototype_scope(scope_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL UNIQUE,approved_count INTEGER NOT NULL CHECK(approved_count>0),authority_public_key_hex TEXT NOT NULL CHECK(length(authority_public_key_hex)=64),issued_ms INTEGER NOT NULL,expires_ms INTEGER NOT NULL CHECK(expires_ms>issued_ms));
CREATE TABLE prototype_region(region_id TEXT PRIMARY KEY,scope_id TEXT NOT NULL REFERENCES prototype_scope(scope_id),first_ordinal INTEGER NOT NULL,last_ordinal INTEGER NOT NULL CHECK(last_ordinal>=first_ordinal));
CREATE TABLE prototype_source_receipt(receipt_id TEXT PRIMARY KEY,scope_id TEXT NOT NULL REFERENCES prototype_scope(scope_id),region_id TEXT NOT NULL REFERENCES prototype_region(region_id),first_ordinal INTEGER NOT NULL,n INTEGER NOT NULL CHECK(n BETWEEN 1 AND 512),source_digest TEXT NOT NULL,adult_hex TEXT NOT NULL,UNIQUE(region_id,first_ordinal));
CREATE TABLE prototype_qualified_actor(ordinal INTEGER PRIMARY KEY,cid TEXT NOT NULL UNIQUE,receipt_id TEXT NOT NULL REFERENCES prototype_source_receipt(receipt_id),region_id TEXT NOT NULL REFERENCES prototype_region(region_id),adult INTEGER NOT NULL CHECK(adult IN(0,1)));
CREATE INDEX prototype_actor_receipt ON prototype_qualified_actor(receipt_id,ordinal);
CREATE TABLE prototype_revocation(kind TEXT NOT NULL CHECK(kind IN('scope','region','receipt')),target TEXT NOT NULL,revoked_ms INTEGER NOT NULL,PRIMARY KEY(kind,target));
CREATE TRIGGER prototype_region_scope_guard BEFORE INSERT ON prototype_region BEGIN
 SELECT RAISE(ABORT,'overlapping canonical regions') WHERE EXISTS(SELECT 1 FROM prototype_region r WHERE r.scope_id=NEW.scope_id AND r.first_ordinal<=NEW.last_ordinal AND NEW.first_ordinal<=r.last_ordinal);
END;
CREATE TRIGGER prototype_source_range_guard BEFORE INSERT ON prototype_source_receipt BEGIN
 SELECT RAISE(ABORT,'receipt outside canonical region') WHERE NOT EXISTS(SELECT 1 FROM prototype_region r WHERE r.scope_id=NEW.scope_id AND r.region_id=NEW.region_id AND NEW.first_ordinal>=r.first_ordinal AND NEW.first_ordinal+NEW.n-1<=r.last_ordinal);
 SELECT RAISE(ABORT,'overlapping source receipts') WHERE EXISTS(SELECT 1 FROM prototype_source_receipt x WHERE x.scope_id=NEW.scope_id AND x.first_ordinal<=NEW.first_ordinal+NEW.n-1 AND NEW.first_ordinal<=x.first_ordinal+x.n-1);
END;
CREATE TRIGGER prototype_actor_scope_guard BEFORE INSERT ON prototype_qualified_actor BEGIN
 SELECT RAISE(ABORT,'actor outside receipt or region') WHERE NOT EXISTS(SELECT 1 FROM prototype_source_receipt r WHERE r.receipt_id=NEW.receipt_id AND r.region_id=NEW.region_id AND NEW.ordinal BETWEEN r.first_ordinal AND r.first_ordinal+r.n-1);
END;
CREATE TRIGGER prototype_scope_no_update BEFORE UPDATE ON prototype_scope BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_scope_no_delete BEFORE DELETE ON prototype_scope BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_region_no_update BEFORE UPDATE ON prototype_region BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_region_no_delete BEFORE DELETE ON prototype_region BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_source_receipt_no_update BEFORE UPDATE ON prototype_source_receipt BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_source_receipt_no_delete BEFORE DELETE ON prototype_source_receipt BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_qualified_actor_no_update BEFORE UPDATE ON prototype_qualified_actor BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_qualified_actor_no_delete BEFORE DELETE ON prototype_qualified_actor BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_revocation_no_update BEFORE UPDATE ON prototype_revocation BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
CREATE TRIGGER prototype_revocation_no_delete BEFORE DELETE ON prototype_revocation BEGIN SELECT RAISE(ABORT,'canonical immutable'); END;
