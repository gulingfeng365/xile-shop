-- Dedicated isolated-nonplayer-v1 D1 only. The owner bootstrap creates and
-- verifies the existing shared pop_pilot_meta marker before applying this
-- schema. No official society, account, player, save, or ledger tables.
CREATE TABLE IF NOT EXISTS pop_pilot_identity_proofs (
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,
 proof_id TEXT NOT NULL,proof_revision INTEGER NOT NULL CHECK(proof_revision>0),
 actor_index INTEGER NOT NULL CHECK(actor_index>=3780),generation INTEGER NOT NULL CHECK(generation>0),
 city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),district_id TEXT NOT NULL,home_plot_id TEXT NOT NULL,
 origin_district_id TEXT,qualification_json TEXT NOT NULL CHECK(json_valid(qualification_json)),
 employment_status TEXT NOT NULL CHECK(employment_status IN ('unemployed','employed','retired','otherInactive')),
 source TEXT NOT NULL CHECK(source='synthetic-independent-civil-register'),
 PRIMARY KEY(pilot_id,epoch,local_id),UNIQUE(pilot_id,epoch,proof_id),UNIQUE(pilot_id,epoch,actor_index)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS pop_pilot_identity_records (
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,local_id TEXT NOT NULL,cid TEXT NOT NULL CHECK(cid LIKE 'npc-pilot:%'),
 generation INTEGER NOT NULL CHECK(generation>0),revision INTEGER NOT NULL CHECK(revision>0),
 actor_index INTEGER NOT NULL CHECK(actor_index>=3780),city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),
 district_id TEXT NOT NULL,home_plot_id TEXT NOT NULL,origin_district_id TEXT,
 proof_id TEXT NOT NULL,proof_revision INTEGER NOT NULL CHECK(proof_revision>0),
 qualification_json TEXT NOT NULL CHECK(json_valid(qualification_json)),
 employment_status TEXT NOT NULL CHECK(employment_status IN ('unemployed','employed','retired','otherInactive')),
 active INTEGER NOT NULL CHECK(active IN(0,1)),formal INTEGER NOT NULL CHECK(formal=0),created_request TEXT NOT NULL,
 PRIMARY KEY(pilot_id,epoch,local_id),UNIQUE(cid),UNIQUE(pilot_id,epoch,actor_index),UNIQUE(pilot_id,epoch,created_request),
 FOREIGN KEY(pilot_id,epoch,local_id) REFERENCES pop_pilot_identity_proofs(pilot_id,epoch,local_id)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS pop_pilot_identity_receipts (
 pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,request_id TEXT NOT NULL,local_id TEXT NOT NULL,cid TEXT NOT NULL,
 expected_revision INTEGER NOT NULL CHECK(expected_revision=0),result_revision INTEGER NOT NULL CHECK(result_revision=1),
 proof_id TEXT NOT NULL,proof_revision INTEGER NOT NULL,
 PRIMARY KEY(pilot_id,epoch,request_id),
 FOREIGN KEY(pilot_id,epoch,local_id) REFERENCES pop_pilot_identity_records(pilot_id,epoch,local_id)
) WITHOUT ROWID;
-- Reapplying this isolated schema refreshes two derived, non-data views.
DROP VIEW IF EXISTS pop_pilot_identity_employable;
DROP VIEW IF EXISTS pop_pilot_identity_attested;
CREATE VIEW pop_pilot_identity_attested AS
 SELECT r.*
 FROM pop_pilot_identity_records r
 JOIN pop_pilot_identity_proofs p ON p.pilot_id=r.pilot_id AND p.epoch=r.epoch AND p.local_id=r.local_id
 AND p.proof_id=r.proof_id AND p.proof_revision=r.proof_revision AND p.actor_index=r.actor_index AND p.generation=r.generation
 AND p.city=r.city AND p.district_id=r.district_id AND p.home_plot_id=r.home_plot_id AND p.origin_district_id IS r.origin_district_id
 AND p.qualification_json=r.qualification_json AND p.employment_status=r.employment_status
 JOIN pop_pilot_meta m ON m.pilot_id=r.pilot_id AND m.epoch=r.epoch AND m.mode='isolated-nonplayer-v1'
 WHERE r.active=1 AND r.formal=0 AND (SELECT count(*) FROM pop_pilot_meta)=1
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'));
-- Eligibility is the separately approved INITIAL synthetic qualification.
-- Economy owns current cohort/employment + unique assignment in its own CAS.
CREATE VIEW pop_pilot_identity_employable AS
 SELECT * FROM pop_pilot_identity_attested WHERE employment_status='unemployed';

-- Defense in depth: the protected gateway and SQL statements independently
-- check the marker and official-table exclusion; direct pilot-table writes
-- cannot bypass either gate. All triggers affect only this pilot namespace.
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_proofs_insert_guard
 BEFORE INSERT ON pop_pilot_identity_proofs
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_proofs_update_guard
 BEFORE UPDATE ON pop_pilot_identity_proofs
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=OLD.pilot_id AND epoch=OLD.epoch AND mode='isolated-nonplayer-v1')
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_proofs_delete_guard
 BEFORE DELETE ON pop_pilot_identity_proofs
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=OLD.pilot_id AND epoch=OLD.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_records_insert_guard
 BEFORE INSERT ON pop_pilot_identity_records
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_records_update_guard
 BEFORE UPDATE ON pop_pilot_identity_records
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=OLD.pilot_id AND epoch=OLD.epoch AND mode='isolated-nonplayer-v1')
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_records_delete_guard
 BEFORE DELETE ON pop_pilot_identity_records
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=OLD.pilot_id AND epoch=OLD.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_receipts_insert_guard
 BEFORE INSERT ON pop_pilot_identity_receipts
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_receipts_update_guard
 BEFORE UPDATE ON pop_pilot_identity_receipts
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=OLD.pilot_id AND epoch=OLD.epoch AND mode='isolated-nonplayer-v1')
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=NEW.pilot_id AND epoch=NEW.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
CREATE TRIGGER IF NOT EXISTS pop_pilot_identity_receipts_delete_guard
 BEFORE DELETE ON pop_pilot_identity_receipts
 WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))
 OR (SELECT count(*) FROM pop_pilot_meta)<>1
 OR NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=OLD.pilot_id AND epoch=OLD.epoch AND mode='isolated-nonplayer-v1')
 BEGIN SELECT RAISE(ABORT,'isolated-identity-store-required'); END;
