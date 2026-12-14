-- Candidate migration, WORLD DB only. Not used until the project has authorized tariff
-- inputs and, for paid tickets, an atomic wallet/ticket settlement authority.
-- These records are written only through the private verifier/authority service.
CREATE TABLE xile_transit_fare_tariff_v1 (
 scope TEXT NOT NULL CHECK(scope = 'xile-local'),
 id TEXT NOT NULL, revision TEXT NOT NULL, approval_digest TEXT NOT NULL CHECK(length(approval_digest)=64 AND approval_digest NOT GLOB '*[^0-9a-f]*'),
 effective_ms INTEGER NOT NULL CHECK(effective_ms>=0), ends_ms INTEGER NOT NULL CHECK(ends_ms>effective_ms),
 minor_per_line TEXT NOT NULL CHECK(json_valid(minor_per_line) AND json_type(minor_per_line)='object'),
 PRIMARY KEY(scope,id,revision), UNIQUE(approval_digest)
) STRICT, WITHOUT ROWID;

CREATE TABLE xile_verified_site_effect_v1 (
 execution_id TEXT PRIMARY KEY, execution_digest TEXT NOT NULL UNIQUE CHECK(length(execution_digest)=64 AND execution_digest NOT GLOB '*[^0-9a-f]*'),
 adoption_digest TEXT NOT NULL CHECK(length(adoption_digest)=64 AND adoption_digest NOT GLOB '*[^0-9a-f]*'),
 motion_digest TEXT NOT NULL CHECK(length(motion_digest)=64 AND motion_digest NOT GLOB '*[^0-9a-f]*'),
 scope TEXT NOT NULL CHECK(scope='xile-local'),
 kind TEXT NOT NULL CHECK(kind='transit.fare.multiplier.v1'), multiplier_bp INTEGER NOT NULL CHECK(multiplier_bp BETWEEN 1 AND 10000),
 effective_ms INTEGER NOT NULL CHECK(effective_ms>=0), ends_ms INTEGER NOT NULL CHECK(ends_ms>effective_ms),
 confirmed_ms INTEGER NOT NULL CHECK(confirmed_ms>=0 AND confirmed_ms<=effective_ms),
 funding_mode TEXT NOT NULL CHECK(funding_mode='operator-revenue-waiver'), budget_minor INTEGER NOT NULL CHECK(budget_minor=0),
 budget_record_digest TEXT NOT NULL CHECK(length(budget_record_digest)=64 AND budget_record_digest NOT GLOB '*[^0-9a-f]*')
) STRICT, WITHOUT ROWID;

CREATE TRIGGER xile_transit_fare_tariff_insert_v1 BEFORE INSERT ON xile_transit_fare_tariff_v1
WHEN EXISTS(SELECT 1 FROM xile_transit_fare_tariff_v1 p WHERE
 p.approval_digest=NEW.approval_digest OR (p.scope=NEW.scope AND
 ((p.id=NEW.id AND p.revision=NEW.revision) OR (p.effective_ms<NEW.ends_ms AND NEW.effective_ms<p.ends_ms))))
BEGIN SELECT RAISE(ABORT,'immutable or overlapping fare tariff'); END;
CREATE TRIGGER xile_transit_fare_tariff_update_v1 BEFORE UPDATE ON xile_transit_fare_tariff_v1
BEGIN SELECT RAISE(ABORT,'immutable fare tariff'); END;
CREATE TRIGGER xile_transit_fare_tariff_delete_v1 BEFORE DELETE ON xile_transit_fare_tariff_v1
BEGIN SELECT RAISE(ABORT,'immutable fare tariff'); END;

CREATE TRIGGER xile_verified_site_effect_insert_v1 BEFORE INSERT ON xile_verified_site_effect_v1
WHEN EXISTS(SELECT 1 FROM xile_verified_site_effect_v1 p WHERE p.execution_id=NEW.execution_id OR
 p.execution_digest=NEW.execution_digest OR (p.scope=NEW.scope AND p.kind=NEW.kind AND
 p.effective_ms<NEW.ends_ms AND NEW.effective_ms<p.ends_ms))
BEGIN SELECT RAISE(ABORT,'immutable or overlapping site effect'); END;
CREATE TRIGGER xile_verified_site_effect_update_v1 BEFORE UPDATE ON xile_verified_site_effect_v1
BEGIN SELECT RAISE(ABORT,'immutable site effect'); END;
CREATE TRIGGER xile_verified_site_effect_delete_v1 BEFORE DELETE ON xile_verified_site_effect_v1
BEGIN SELECT RAISE(ABORT,'immutable site effect'); END;

-- Write this only after the unchanged route+seat+settlement admission in the same transaction.
-- The existence of this receipt does not operate an account wallet.
CREATE TABLE xile_transit_fare_receipt_v1 (
 ticket TEXT PRIMARY KEY REFERENCES xile_transit_ticket(id),
 quote_id TEXT NOT NULL CHECK(length(quote_id)=64 AND quote_id NOT GLOB '*[^0-9a-f]*'),
 tariff_id TEXT NOT NULL, tariff_revision TEXT NOT NULL,
 execution_digest TEXT CHECK(execution_digest IS NULL OR (length(execution_digest)=64 AND execution_digest NOT GLOB '*[^0-9a-f]*')),
 base_minor INTEGER NOT NULL CHECK(base_minor BETWEEN 0 AND 100000000),
 multiplier_bp INTEGER NOT NULL CHECK(multiplier_bp BETWEEN 1 AND 10000),
 total_minor INTEGER NOT NULL CHECK(total_minor = (base_minor * multiplier_bp + 5000) / 10000),
 confirmed_world_ms INTEGER NOT NULL CHECK(confirmed_world_ms>=0)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER xile_transit_fare_receipt_insert_v1 BEFORE INSERT ON xile_transit_fare_receipt_v1
WHEN EXISTS(SELECT 1 FROM xile_transit_fare_receipt_v1 p WHERE p.ticket=NEW.ticket)
BEGIN SELECT RAISE(ABORT,'immutable fare receipt'); END;
CREATE TRIGGER xile_transit_fare_receipt_update_v1 BEFORE UPDATE ON xile_transit_fare_receipt_v1
BEGIN SELECT RAISE(ABORT,'immutable fare receipt'); END;
CREATE TRIGGER xile_transit_fare_receipt_delete_v1 BEFORE DELETE ON xile_transit_fare_receipt_v1
BEGIN SELECT RAISE(ABORT,'immutable fare receipt'); END;
