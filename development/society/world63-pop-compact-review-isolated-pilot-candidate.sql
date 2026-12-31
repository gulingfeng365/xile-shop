-- ISOLATED NEW D1 ONLY, separately approved. Never apply to XILE_DB.
-- First three ledger table names/columns intentionally identical to #891;
-- no duplicate formal person model, and no official/live cross-DB SQL guard.
CREATE TABLE world63_compact_review_isolated_marker_v1 (
 pilot_id TEXT PRIMARY KEY,purpose TEXT NOT NULL CHECK(purpose='isolated-c38-review-only'),
 scope_digest TEXT NOT NULL CHECK(length(scope_digest)=64),
 isolated_db_hash TEXT NOT NULL CHECK(length(isolated_db_hash)=64),
 official_db_hash TEXT NOT NULL CHECK(length(official_db_hash)=64 AND official_db_hash<>isolated_db_hash),
 marker_nonce_hash TEXT NOT NULL CHECK(length(marker_nonce_hash)=64),
 issued_real_ms INTEGER NOT NULL CHECK(issued_real_ms>=0),
 expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms AND expires_real_ms-issued_real_ms<=1800000)
);
CREATE TABLE world63_pop_compact_review_campaign_v1 (
 campaign_id TEXT NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,
 manifest_id TEXT NOT NULL CHECK(length(manifest_id)=64),source_identity_root TEXT NOT NULL CHECK(length(source_identity_root)=64),
 allocation_hash TEXT NOT NULL CHECK(length(allocation_hash)=64),base_range_plan_hash TEXT NOT NULL CHECK(length(base_range_plan_hash)=64),append_tranche_id TEXT NOT NULL CHECK(length(append_tranche_id)=64),
 origin_district TEXT NOT NULL,first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1),last_ordinal INTEGER NOT NULL CHECK(last_ordinal BETWEEN first_ordinal AND 25000000),
 approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128),campaign_hash TEXT NOT NULL UNIQUE CHECK(length(campaign_hash)=64),PRIMARY KEY(campaign_id,origin_district)
);
CREATE TABLE world63_pop_compact_review_revocation_v1 (
 campaign_id TEXT PRIMARY KEY,approval_receipt TEXT NOT NULL CHECK(length(approval_receipt) BETWEEN 1 AND 128),revoked_at INTEGER NOT NULL CHECK(revoked_at>0)
);
CREATE TABLE world63_pop_compact_identity_review_v1 (
 receipt_id TEXT PRIMARY KEY CHECK(length(receipt_id)=64),campaign_id TEXT NOT NULL,campaign_hash TEXT NOT NULL CHECK(length(campaign_hash)=64),
 identity_scope_hash TEXT NOT NULL CHECK(length(identity_scope_hash)=64),epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,manifest_id TEXT NOT NULL CHECK(length(manifest_id)=64),
 source_identity_root TEXT NOT NULL CHECK(length(source_identity_root)=64),allocation_hash TEXT NOT NULL CHECK(length(allocation_hash)=64),base_range_plan_hash TEXT NOT NULL CHECK(length(base_range_plan_hash)=64),append_tranche_id TEXT NOT NULL CHECK(length(append_tranche_id)=64),
 origin_district TEXT NOT NULL,first_ordinal INTEGER NOT NULL CHECK(first_ordinal>=1),last_ordinal INTEGER NOT NULL CHECK(last_ordinal BETWEEN first_ordinal AND 25000000),
 reviewed_count INTEGER NOT NULL CHECK(reviewed_count BETWEEN 1 AND 512 AND reviewed_count=last_ordinal-first_ordinal+1),
 reviewed_bitmap BLOB NOT NULL CHECK(typeof(reviewed_bitmap)='blob' AND length(reviewed_bitmap)=(reviewed_count+7)/8),
 observed_world_version INTEGER NOT NULL CHECK(observed_world_version>=1),observed_world_ms INTEGER NOT NULL CHECK(observed_world_ms>=epoch_at),
 source_batch_receipt TEXT NOT NULL CHECK(length(source_batch_receipt)=64),merkle_root TEXT NOT NULL CHECK(length(merkle_root)=64),
 UNIQUE(epoch_id,epoch_at,manifest_id,append_tranche_id,origin_district,first_ordinal),
 FOREIGN KEY(campaign_id,origin_district) REFERENCES world63_pop_compact_review_campaign_v1(campaign_id,origin_district)
);
CREATE INDEX world63_pop_compact_identity_review_lookup_v1 ON world63_pop_compact_identity_review_v1(epoch_id,epoch_at,manifest_id,append_tranche_id,origin_district,first_ordinal DESC,last_ordinal);
CREATE TRIGGER world63_isolated_compact_marker_immutable_update_v1 BEFORE UPDATE ON world63_compact_review_isolated_marker_v1 BEGIN SELECT RAISE(ABORT,'marker immutable'); END;
CREATE TRIGGER world63_isolated_compact_marker_immutable_delete_v1 BEFORE DELETE ON world63_compact_review_isolated_marker_v1 BEGIN SELECT RAISE(ABORT,'marker immutable'); END;
CREATE TRIGGER world63_isolated_compact_campaign_guard_v1 BEFORE INSERT ON world63_pop_compact_review_campaign_v1 BEGIN
 SELECT RAISE(ABORT,'isolated_exact_scope_required') WHERE NOT EXISTS(SELECT 1 FROM world63_compact_review_isolated_marker_v1 m WHERE m.pilot_id=NEW.campaign_id AND m.purpose='isolated-c38-review-only' AND CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) BETWEEN m.issued_real_ms AND m.expires_real_ms-1)
 OR NOT ((NEW.origin_district='YD-BC-01-D01' AND NEW.first_ordinal=1 AND NEW.last_ordinal=512) OR (NEW.origin_district='YD-XL-XLC-D05' AND NEW.first_ordinal=17630001 AND NEW.last_ordinal=17630512) OR (NEW.origin_district='YD-YL-05-D04' AND NEW.first_ordinal=24990237 AND NEW.last_ordinal=24990748))
 OR EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=NEW.campaign_id);
END;
CREATE TRIGGER world63_isolated_compact_receipt_guard_v1 BEFORE INSERT ON world63_pop_compact_identity_review_v1 BEGIN
 SELECT RAISE(ABORT,'isolated_exact_scope_required') WHERE NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_campaign_v1 c JOIN world63_compact_review_isolated_marker_v1 m ON m.pilot_id=c.campaign_id WHERE c.campaign_id=NEW.campaign_id AND c.campaign_hash=NEW.campaign_hash AND c.epoch_id=NEW.epoch_id AND c.epoch_at=NEW.epoch_at AND c.manifest_id=NEW.manifest_id AND c.source_identity_root=NEW.source_identity_root AND c.allocation_hash=NEW.allocation_hash AND c.base_range_plan_hash=NEW.base_range_plan_hash AND c.append_tranche_id=NEW.append_tranche_id AND c.origin_district=NEW.origin_district AND c.first_ordinal=NEW.first_ordinal AND c.last_ordinal=NEW.last_ordinal AND CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) BETWEEN m.issued_real_ms AND m.expires_real_ms-1 AND m.purpose='isolated-c38-review-only') OR EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=NEW.campaign_id);
 SELECT RAISE(ABORT,'isolated_checked_bitmap_required') WHERE NEW.reviewed_count<>512 OR hex(NEW.reviewed_bitmap)<>replace(hex(zeroblob(64)),'00','FF');
 SELECT RAISE(ABORT,'isolated_receipt_overlap') WHERE EXISTS(SELECT 1 FROM world63_pop_compact_identity_review_v1 r WHERE r.campaign_id=NEW.campaign_id AND r.origin_district=NEW.origin_district AND r.first_ordinal<=NEW.last_ordinal AND r.last_ordinal>=NEW.first_ordinal);
END;
CREATE TRIGGER world63_isolated_compact_campaign_immutable_update_v1 BEFORE UPDATE ON world63_pop_compact_review_campaign_v1 BEGIN SELECT RAISE(ABORT,'campaign immutable'); END;
CREATE TRIGGER world63_isolated_compact_campaign_immutable_delete_v1 BEFORE DELETE ON world63_pop_compact_review_campaign_v1 BEGIN SELECT RAISE(ABORT,'campaign immutable'); END;
CREATE TRIGGER world63_isolated_compact_revocation_immutable_update_v1 BEFORE UPDATE ON world63_pop_compact_review_revocation_v1 BEGIN SELECT RAISE(ABORT,'revocation immutable'); END;
CREATE TRIGGER world63_isolated_compact_revocation_immutable_delete_v1 BEFORE DELETE ON world63_pop_compact_review_revocation_v1 BEGIN SELECT RAISE(ABORT,'revocation immutable'); END;
CREATE TRIGGER world63_isolated_compact_receipt_immutable_update_v1 BEFORE UPDATE ON world63_pop_compact_identity_review_v1 BEGIN SELECT RAISE(ABORT,'receipt immutable'); END;
CREATE TRIGGER world63_isolated_compact_receipt_immutable_delete_v1 BEFORE DELETE ON world63_pop_compact_identity_review_v1 BEGIN SELECT RAISE(ABORT,'receipt immutable'); END;

