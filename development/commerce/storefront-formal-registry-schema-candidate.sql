-- DRAFT ONLY: future original COMMERCIAL legal source. Do not migrate,
-- seed, write or mount. Existing residential title/leases and address
-- approvals are NOT commercial rights. This is not a finance ledger.
-- Companion to #2426's projection tables, not a second grant authority.
-- A true separately authorized original property registrar and original
-- financial/enterprise owners must commit all affected records together.
CREATE TABLE world63_commercial_legal_event_v1 (
  legal_namespace TEXT NOT NULL,
  sequence INTEGER NOT NULL CHECK(typeof(sequence)='integer' AND sequence>0),
  revision TEXT NOT NULL UNIQUE CHECK(length(revision)=64 AND revision NOT GLOB '*[^0-9a-f]*'),
  head_digest TEXT NOT NULL UNIQUE CHECK(length(head_digest)=64 AND head_digest NOT GLOB '*[^0-9a-f]*'),
  previous_sequence INTEGER,
  previous_revision TEXT,
  previous_head_digest TEXT,
  -- Permanent original legal building identity across map revisions/epochs.
  -- This is NEVER a generated new map lot or a business registration ID.
  legal_building_id TEXT NOT NULL,
  legal_land_id TEXT NOT NULL,
  current_building_id TEXT NOT NULL,
  title_right_id TEXT NOT NULL,
  title_state TEXT NOT NULL CHECK(title_state IN ('active','revoked')),
  decision_ref TEXT NOT NULL,
  decision_digest TEXT NOT NULL CHECK(length(decision_digest)=64 AND decision_digest NOT GLOB '*[^0-9a-f]*'),
  district TEXT NOT NULL,
  event_kind TEXT NOT NULL CHECK(event_kind IN ('register-title','transition-title','transition-unit','transition-vacancy',
    'transition-offer','transition-lease','revoke-right','attest-epoch-continuity','register-public-key','register-map-alias')),
  -- These four lookup aliases are null unless the independently signed
  -- original event actually includes a current verified vacancy offer.
  -- The signed decision separately retains original title and principal.
  right_id TEXT,
  unit_id TEXT,
  offer_id TEXT,
  occupancy_revision TEXT,
  -- Every original state event records what is known of exclusive tenure.
  -- A historical active lease is released only by a later matching actual
  -- legal end event with the original approved finance-owner end receipt.
  lease_state TEXT NOT NULL CHECK(lease_state IN ('unknown','none','active','ended')),
  lease_id TEXT,
  lease_contract_digest TEXT CHECK(lease_contract_digest IS NULL OR (length(lease_contract_digest)=64 AND lease_contract_digest NOT GLOB '*[^0-9a-f]*')),
  lease_receipt_actor TEXT,
  lease_receipt_request_id TEXT,
  lease_receipt_hash TEXT CHECK(lease_receipt_hash IS NULL OR (length(lease_receipt_hash)=64 AND lease_receipt_hash NOT GLOB '*[^0-9a-f]*')),
  lease_receipt_delta INTEGER CHECK(lease_receipt_delta IS NULL OR typeof(lease_receipt_delta)='integer'),
  lease_accept_actor TEXT,
  lease_accept_request_id TEXT,
  lease_accept_hash TEXT CHECK(lease_accept_hash IS NULL OR (length(lease_accept_hash)=64 AND lease_accept_hash NOT GLOB '*[^0-9a-f]*')),
  epoch_id TEXT NOT NULL,
  epoch_at INTEGER NOT NULL CHECK(typeof(epoch_at)='integer' AND epoch_at>=0),
  committed_world_version INTEGER NOT NULL CHECK(typeof(committed_world_version)='integer' AND committed_world_version>0),
  committed_world_ms INTEGER NOT NULL CHECK(typeof(committed_world_ms)='integer' AND committed_world_ms>=0),
  committed_elapsed_ms INTEGER NOT NULL CHECK(typeof(committed_elapsed_ms)='integer' AND committed_elapsed_ms>=0),
  world_body_digest TEXT NOT NULL CHECK(length(world_body_digest)=64 AND world_body_digest NOT GLOB '*[^0-9a-f]*'),
  elapsed_authority_anchor TEXT NOT NULL CHECK(length(elapsed_authority_anchor)=64 AND elapsed_authority_anchor NOT GLOB '*[^0-9a-f]*'),
  map_revision TEXT NOT NULL,
  map_manifest_digest TEXT NOT NULL CHECK(length(map_manifest_digest)=64 AND map_manifest_digest NOT GLOB '*[^0-9a-f]*'),
  -- ONLY the separately approved original commercial-publisher scope;
  -- never the existing restricted address/housing issuer permission.
  issuer_key_id TEXT NOT NULL,
  issuer_grant_id TEXT NOT NULL,
  issuer_grant_hash TEXT NOT NULL CHECK(length(issuer_grant_hash)=64 AND issuer_grant_hash NOT GLOB '*[^0-9a-f]*'),
  signed_json TEXT NOT NULL CHECK(json_valid(signed_json)=1 AND length(CAST(signed_json AS BLOB))<=32768),
  signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128 AND signature_hex NOT GLOB '*[^0-9a-f]*'),
  receipt_actor TEXT NOT NULL CHECK(length(receipt_actor)>0),
  receipt_request_id TEXT NOT NULL,
  CHECK((right_id IS NULL AND unit_id IS NULL AND offer_id IS NULL AND occupancy_revision IS NULL) OR
        (right_id IS NOT NULL AND unit_id IS NOT NULL AND offer_id IS NOT NULL AND occupancy_revision IS NOT NULL)),
  CHECK(offer_id IS NULL OR (title_state='active' AND right_id=title_right_id AND lease_state IN ('none','ended'))),
  CHECK((lease_state IN ('unknown','none') AND lease_id IS NULL AND lease_contract_digest IS NULL AND lease_receipt_actor IS NULL AND lease_receipt_request_id IS NULL
          AND lease_receipt_hash IS NULL AND lease_receipt_delta IS NULL AND lease_accept_actor IS NULL AND lease_accept_request_id IS NULL AND lease_accept_hash IS NULL) OR
        (lease_state IN ('active','ended') AND lease_id IS NOT NULL AND lease_contract_digest IS NOT NULL AND lease_receipt_actor IS NOT NULL AND lease_receipt_request_id IS NOT NULL
          AND lease_receipt_hash IS NOT NULL AND lease_receipt_delta IS NOT NULL AND lease_accept_actor IS NOT NULL AND lease_accept_request_id IS NOT NULL AND lease_accept_hash IS NOT NULL)),
  CHECK(lease_state<>'active' OR (lease_receipt_actor=lease_accept_actor AND lease_receipt_request_id=lease_accept_request_id AND lease_receipt_hash=lease_accept_hash)),
  CHECK(lease_state<>'ended' OR ((lease_receipt_actor<>lease_accept_actor OR lease_receipt_request_id<>lease_accept_request_id) AND lease_receipt_hash<>lease_accept_hash)),
  PRIMARY KEY(legal_namespace,sequence),
  UNIQUE(legal_namespace,sequence,revision,head_digest),
  UNIQUE(receipt_actor,receipt_request_id),
  CHECK((sequence=1 AND previous_sequence IS NULL AND previous_revision IS NULL AND previous_head_digest IS NULL) OR
        (sequence>1 AND previous_sequence=sequence-1 AND previous_revision IS NOT NULL AND previous_head_digest IS NOT NULL)),
  FOREIGN KEY(legal_namespace,previous_sequence,previous_revision,previous_head_digest)
    REFERENCES world63_commercial_legal_event_v1(legal_namespace,sequence,revision,head_digest),
  FOREIGN KEY(receipt_actor,receipt_request_id) REFERENCES society_receipts(actor,request_id),
  FOREIGN KEY(lease_receipt_actor,lease_receipt_request_id) REFERENCES society_receipts(actor,request_id),
  FOREIGN KEY(lease_accept_actor,lease_accept_request_id) REFERENCES society_receipts(actor,request_id)
);
CREATE INDEX world63_commercial_legal_event_property_v1 ON world63_commercial_legal_event_v1(legal_namespace,legal_building_id,sequence);
CREATE INDEX world63_commercial_legal_event_offer_v1 ON world63_commercial_legal_event_v1(legal_namespace,offer_id,unit_id,right_id,occupancy_revision,sequence);
CREATE INDEX world63_commercial_legal_event_land_v1 ON world63_commercial_legal_event_v1(legal_namespace,legal_land_id,sequence);
CREATE INDEX world63_commercial_legal_event_map_v1 ON world63_commercial_legal_event_v1(legal_namespace,current_building_id,sequence);

-- One original already-approved canonical namespace. The authorized owner
-- MUST maintain this exact pointer in the original world CAS transaction.
-- Ordinary world changes need not change legal head, and changing a calendar
-- label never creates a legal event or releases an old active lease.
CREATE TABLE world63_commercial_legal_head_v1 (
  legal_namespace TEXT PRIMARY KEY,
  sequence INTEGER NOT NULL CHECK(typeof(sequence)='integer' AND sequence>0),
  revision TEXT NOT NULL UNIQUE,
  head_digest TEXT NOT NULL UNIQUE,
  FOREIGN KEY(legal_namespace,sequence,revision,head_digest)
    REFERENCES world63_commercial_legal_event_v1(legal_namespace,sequence,revision,head_digest)
);

-- The private original registrar allocates an independent public key only
-- once, in THIS namespace and its precise type/subject. Global uniqueness
-- across all three key types and historic epochs is actual DB uniqueness,
-- not per-column coincidence. No current code allocates any key.
CREATE TABLE world63_commercial_public_key_v1 (
  public_key TEXT PRIMARY KEY CHECK(length(public_key) BETWEEN 32 AND 128 AND public_key NOT GLOB '*[^A-Za-z0-9_-]*'),
  legal_namespace TEXT NOT NULL,
  key_kind TEXT NOT NULL CHECK(key_kind IN ('unit','offer','offer-revision')),
  subject_id TEXT NOT NULL,
  subject_revision TEXT NOT NULL,
  allocated_sequence INTEGER NOT NULL CHECK(typeof(allocated_sequence)='integer' AND allocated_sequence>0),
  CHECK((key_kind='offer-revision' AND length(subject_revision)>0) OR (key_kind<>'offer-revision' AND subject_revision='')),
  UNIQUE(legal_namespace,key_kind,subject_id,subject_revision),
  FOREIGN KEY(legal_namespace,allocated_sequence) REFERENCES world63_commercial_legal_event_v1(legal_namespace,sequence)
);

-- Permanent original map alias allocation: a new map revision/ID cannot
-- create a different legal building or evade the historical legal land.
-- ONLY a true signed register-map-alias original event may allocate it.
CREATE TABLE world63_commercial_legal_map_alias_v1 (
  map_building_id TEXT PRIMARY KEY,
  legal_namespace TEXT NOT NULL,
  legal_building_id TEXT NOT NULL,
  legal_land_id TEXT NOT NULL,
  first_map_revision TEXT NOT NULL,
  first_map_manifest_digest TEXT NOT NULL CHECK(length(first_map_manifest_digest)=64 AND first_map_manifest_digest NOT GLOB '*[^0-9a-f]*'),
  alias_source_ref TEXT NOT NULL,
  alias_source_digest TEXT NOT NULL CHECK(length(alias_source_digest)=64 AND alias_source_digest NOT GLOB '*[^0-9a-f]*'),
  allocated_sequence INTEGER NOT NULL CHECK(typeof(allocated_sequence)='integer' AND allocated_sequence>0),
  FOREIGN KEY(legal_namespace,allocated_sequence) REFERENCES world63_commercial_legal_event_v1(legal_namespace,sequence)
);
CREATE INDEX world63_commercial_legal_alias_property_v1 ON world63_commercial_legal_map_alias_v1(legal_namespace,legal_building_id,map_building_id);
CREATE INDEX world63_commercial_legal_alias_land_v1 ON world63_commercial_legal_map_alias_v1(legal_namespace,legal_land_id,map_building_id);

-- Legal history and public-key allocation are immutable, including attempted
-- INSERT OR REPLACE (SQLite replacement can otherwise skip delete triggers).
-- An append must already follow the one published predecessor at insertion.
CREATE TRIGGER world63_commercial_legal_event_insert_guard_v1 BEFORE INSERT ON world63_commercial_legal_event_v1
 WHEN EXISTS(SELECT 1 FROM world63_commercial_legal_event_v1 e WHERE
    (e.legal_namespace=NEW.legal_namespace AND e.sequence=NEW.sequence) OR e.revision=NEW.revision OR e.head_digest=NEW.head_digest OR
    (e.receipt_actor=NEW.receipt_actor AND e.receipt_request_id=NEW.receipt_request_id)) OR
    (NEW.sequence=1 AND (EXISTS(SELECT 1 FROM world63_commercial_legal_event_v1) OR EXISTS(SELECT 1 FROM world63_commercial_legal_head_v1))) OR
    (NEW.sequence>1 AND NOT EXISTS(SELECT 1 FROM world63_commercial_legal_head_v1 h WHERE h.legal_namespace=NEW.legal_namespace
       AND h.sequence=NEW.previous_sequence AND h.revision=NEW.previous_revision AND h.head_digest=NEW.previous_head_digest))
 BEGIN SELECT RAISE(ABORT,'commercial legal event must append exact original head'); END;
CREATE TRIGGER world63_commercial_public_key_insert_guard_v1 BEFORE INSERT ON world63_commercial_public_key_v1
 WHEN EXISTS(SELECT 1 FROM world63_commercial_public_key_v1 k WHERE k.public_key=NEW.public_key OR
  (k.legal_namespace=NEW.legal_namespace AND k.key_kind=NEW.key_kind AND k.subject_id=NEW.subject_id AND k.subject_revision=NEW.subject_revision))
 BEGIN SELECT RAISE(ABORT,'commercial public identity cannot be replaced'); END;
CREATE TRIGGER world63_commercial_legal_alias_insert_guard_v1 BEFORE INSERT ON world63_commercial_legal_map_alias_v1
 WHEN EXISTS(SELECT 1 FROM world63_commercial_legal_map_alias_v1 a WHERE a.map_building_id=NEW.map_building_id)
 BEGIN SELECT RAISE(ABORT,'commercial map alias cannot be reassigned'); END;
CREATE TRIGGER world63_commercial_legal_alias_no_update_v1 BEFORE UPDATE ON world63_commercial_legal_map_alias_v1
 BEGIN SELECT RAISE(ABORT,'commercial map alias is immutable'); END;
CREATE TRIGGER world63_commercial_legal_alias_no_delete_v1 BEFORE DELETE ON world63_commercial_legal_map_alias_v1
 BEGIN SELECT RAISE(ABORT,'commercial map alias is immutable'); END;
-- No calendar reset
-- or future normal legal owner transition deletes old exclusive rights.
-- Authorized remediation must be another properly signed compensating
-- event, retaining the original receipt; a backup/migration is separate.
CREATE TRIGGER world63_commercial_legal_event_no_update_v1 BEFORE UPDATE ON world63_commercial_legal_event_v1
 BEGIN SELECT RAISE(ABORT,'commercial legal history is append-only'); END;
CREATE TRIGGER world63_commercial_legal_event_no_delete_v1 BEFORE DELETE ON world63_commercial_legal_event_v1
 BEGIN SELECT RAISE(ABORT,'commercial legal history is append-only'); END;
CREATE TRIGGER world63_commercial_public_key_no_update_v1 BEFORE UPDATE ON world63_commercial_public_key_v1
 BEGIN SELECT RAISE(ABORT,'commercial public identity is immutable'); END;
CREATE TRIGGER world63_commercial_public_key_no_delete_v1 BEFORE DELETE ON world63_commercial_public_key_v1
 BEGIN SELECT RAISE(ABORT,'commercial public identity is immutable'); END;
CREATE TRIGGER world63_commercial_legal_head_insert_guard_v1 BEFORE INSERT ON world63_commercial_legal_head_v1
 WHEN NEW.sequence<>1 OR EXISTS(SELECT 1 FROM world63_commercial_legal_head_v1)
 BEGIN SELECT RAISE(ABORT,'commercial legal head requires its one original namespace'); END;
CREATE TRIGGER world63_commercial_legal_head_no_delete_v1 BEFORE DELETE ON world63_commercial_legal_head_v1
 BEGIN SELECT RAISE(ABORT,'commercial legal head cannot reset'); END;
CREATE TRIGGER world63_commercial_legal_head_advance_v1 BEFORE UPDATE ON world63_commercial_legal_head_v1
 WHEN NEW.legal_namespace<>OLD.legal_namespace OR NEW.sequence<>OLD.sequence+1 OR
 NOT EXISTS(SELECT 1 FROM world63_commercial_legal_event_v1 e
   WHERE e.legal_namespace=OLD.legal_namespace AND e.sequence=NEW.sequence AND e.revision=NEW.revision
     AND e.head_digest=NEW.head_digest AND e.previous_sequence=OLD.sequence
     AND e.previous_revision=OLD.revision AND e.previous_head_digest=OLD.head_digest)
 BEGIN SELECT RAISE(ABORT,'commercial legal head must follow exact original predecessor'); END;

-- Future authorized writers must enforce original world version/CAS, issuer
-- scopes/revocation, same actual legal map/address, one real stable legal
-- title across epochs, all existing rights and active leases, actual vacancy
-- and advertisement approval, public keys independent of every private ID,
-- and original finance/enterprise receipt/idempotency in one transaction.
-- No such writer or permission is introduced by this draft.
