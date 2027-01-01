-- Dedicated ephemeral test database only. Never apply to XILE_DB.
-- The currently mounted World63 entry does not import these definitions.
CREATE TABLE g10_social_isolated_head_v1(
 slot TEXT PRIMARY KEY,offer TEXT NOT NULL,revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 4),
 payload TEXT NOT NULL CHECK(json_valid(payload)),digest TEXT NOT NULL CHECK(length(digest)=64)
);
CREATE TABLE g10_social_isolated_receipt_v1(
 slot TEXT NOT NULL,actor_key TEXT NOT NULL,request_id TEXT NOT NULL,operation TEXT NOT NULL CHECK(operation IN ('offer','accept','decline','withdraw','confirm','stop')),
 prev_offer TEXT,prev_revision INTEGER,prev_digest TEXT,
 next_offer TEXT NOT NULL,next_revision INTEGER NOT NULL CHECK(next_revision BETWEEN 1 AND 4),
 payload TEXT NOT NULL CHECK(json_valid(payload)),digest TEXT NOT NULL CHECK(length(digest)=64),
 PRIMARY KEY(slot,actor_key,request_id),
 CHECK((prev_offer IS NULL AND prev_revision IS NULL AND prev_digest IS NULL) OR
       (prev_offer IS NOT NULL AND prev_revision BETWEEN 1 AND 4 AND length(prev_digest)=64)),
 CHECK(json_type(payload,'$.offer') IS 'text' AND json_type(payload,'$.revision') IS 'integer' AND json_extract(payload,'$.offer')=next_offer AND json_extract(payload,'$.revision')=next_revision),
 CHECK((operation='offer' AND next_revision=1 AND (prev_offer IS NULL OR next_offer<>prev_offer))
   OR (operation<>'offer' AND next_offer=prev_offer AND next_revision=prev_revision+1))
);
CREATE TRIGGER g10_social_isolated_guard_v1 BEFORE INSERT ON g10_social_isolated_receipt_v1 BEGIN
 SELECT RAISE(ABORT,'isolated-social-CAS-conflict') WHERE
 (NEW.prev_offer IS NULL AND EXISTS(SELECT 1 FROM g10_social_isolated_head_v1 WHERE slot=NEW.slot))
 OR (NEW.prev_offer IS NOT NULL AND NOT EXISTS(SELECT 1 FROM g10_social_isolated_head_v1 WHERE slot=NEW.slot AND offer=NEW.prev_offer AND revision=NEW.prev_revision AND digest=NEW.prev_digest));
END;
CREATE TRIGGER g10_social_isolated_apply_v1 AFTER INSERT ON g10_social_isolated_receipt_v1 BEGIN
 INSERT INTO g10_social_isolated_head_v1 VALUES(NEW.slot,NEW.next_offer,NEW.next_revision,NEW.payload,NEW.digest)
 ON CONFLICT(slot) DO UPDATE SET offer=excluded.offer,revision=excluded.revision,payload=excluded.payload,digest=excluded.digest;
END;
CREATE TRIGGER g10_social_isolated_receipt_no_update BEFORE UPDATE ON g10_social_isolated_receipt_v1 BEGIN SELECT RAISE(ABORT,'receipt-immutable'); END;
CREATE TRIGGER g10_social_isolated_receipt_no_delete BEFORE DELETE ON g10_social_isolated_receipt_v1 BEGIN SELECT RAISE(ABORT,'receipt-immutable'); END;
-- The mutable projection itself may only follow the newest immutable receipt.
CREATE TRIGGER g10_social_isolated_head_insert_guard_v1 BEFORE INSERT ON g10_social_isolated_head_v1 BEGIN
 SELECT RAISE(ABORT,'head-without-current-receipt') WHERE NOT EXISTS(
  SELECT 1 FROM (SELECT next_offer,next_revision,payload,digest FROM g10_social_isolated_receipt_v1 WHERE slot=NEW.slot ORDER BY rowid DESC LIMIT 1) r
  WHERE r.next_offer=NEW.offer AND r.next_revision=NEW.revision AND r.payload=NEW.payload AND r.digest=NEW.digest);
END;
CREATE TRIGGER g10_social_isolated_head_update_guard_v1 BEFORE UPDATE ON g10_social_isolated_head_v1 BEGIN
 SELECT RAISE(ABORT,'head-without-current-receipt') WHERE OLD.slot<>NEW.slot OR NOT EXISTS(
  SELECT 1 FROM (SELECT next_offer,next_revision,payload,digest FROM g10_social_isolated_receipt_v1 WHERE slot=NEW.slot ORDER BY rowid DESC LIMIT 1) r
  WHERE r.next_offer=NEW.offer AND r.next_revision=NEW.revision AND r.payload=NEW.payload AND r.digest=NEW.digest);
END;
CREATE TRIGGER g10_social_isolated_head_no_delete_v1 BEFORE DELETE ON g10_social_isolated_head_v1 BEGIN SELECT RAISE(ABORT,'head-immutable'); END;
