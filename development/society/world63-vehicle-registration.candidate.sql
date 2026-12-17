-- Isolated issuer-side contract. No migration is authorized.
-- Case-normalized opaque country/provider plate key, never a display label guessed
-- from an old title. A unit and plate cannot be reused by another owner or reset.
CREATE TABLE formal_vehicle_registration_candidate (
 vehicle_id TEXT PRIMARY KEY NOT NULL CHECK(length(vehicle_id) BETWEEN 1 AND 128),
 plate_key TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(plate_key) BETWEEN 1 AND 128 AND plate_key NOT GLOB '*[^-A-Za-z0-9:_]*'),
 issuance_ref TEXT NOT NULL UNIQUE CHECK(length(issuance_ref) BETWEEN 1 AND 128),
 issued_epoch TEXT NOT NULL,
 issuer_ref TEXT NOT NULL,
 issued_at INTEGER NOT NULL CHECK(issued_at>=0)
) STRICT;
-- SQLite REPLACE can otherwise erase the original row without a DELETE
-- trigger if recursive_triggers is off. Reject insert collisions explicitly.
CREATE TRIGGER formal_vehicle_registration_candidate_no_replace
 BEFORE INSERT ON formal_vehicle_registration_candidate
 WHEN EXISTS (SELECT 1 FROM formal_vehicle_registration_candidate
    WHERE vehicle_id=NEW.vehicle_id OR plate_key=NEW.plate_key OR issuance_ref=NEW.issuance_ref)
 BEGIN SELECT RAISE(ABORT,'registration UNIQUE identity already issued'); END;
CREATE TRIGGER formal_vehicle_registration_candidate_no_update
 BEFORE UPDATE ON formal_vehicle_registration_candidate
 BEGIN SELECT RAISE(ABORT,'issued plate is immutable'); END;
CREATE TRIGGER formal_vehicle_registration_candidate_no_reuse
 BEFORE DELETE ON formal_vehicle_registration_candidate
 BEGIN SELECT RAISE(ABORT,'issued identifiers cannot be reissued'); END;
-- An ownership change must alter the private legal title, never this plate row.
-- The runtime provider must read by authoritative inventory vehicle ID, not
-- by a caller's claimed plate, and confirm same-world title/stock references.
