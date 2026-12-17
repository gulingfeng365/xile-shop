-- Isolated candidate. Do not apply to production or auto-import people, cars, or bays.
-- All *_proof tables are private inputs supplied by authoritative server integrations.
PRAGMA foreign_keys = ON;

CREATE TABLE npc_garage_world (
 epoch TEXT PRIMARY KEY NOT NULL,
 map_rev TEXT NOT NULL,
 UNIQUE (epoch,map_rev)
) STRICT;
CREATE TABLE npc_garage_identity_proof (
 epoch TEXT NOT NULL,
 npc_id TEXT NOT NULL,
 identity_ref TEXT NOT NULL,
 active INTEGER NOT NULL CHECK (active IN (0,1)),
 PRIMARY KEY (epoch,npc_id),
 UNIQUE (epoch,identity_ref),
 FOREIGN KEY (epoch) REFERENCES npc_garage_world(epoch)
) STRICT;
CREATE TABLE npc_garage_title_proof (
 epoch TEXT NOT NULL,
 vehicle_id TEXT NOT NULL,
 npc_id TEXT NOT NULL,
 title_ref TEXT NOT NULL,
 city INTEGER NOT NULL CHECK (city BETWEEN 0 AND 62),
 model INTEGER NOT NULL CHECK (model >= 0),
 active INTEGER NOT NULL CHECK (active IN (0,1)),
 PRIMARY KEY (epoch,vehicle_id),
 UNIQUE (epoch,title_ref),
 UNIQUE (epoch,vehicle_id,npc_id),
 FOREIGN KEY (epoch,npc_id) REFERENCES npc_garage_identity_proof(epoch,npc_id)
) STRICT;
CREATE TABLE npc_garage_bay_proof (
 epoch TEXT NOT NULL,
 bay_id TEXT NOT NULL,
 npc_id TEXT NOT NULL,
 map_rev TEXT NOT NULL,
 geometry_ref TEXT NOT NULL,
 physical_slot TEXT NOT NULL,
 city INTEGER NOT NULL CHECK (city BETWEEN 0 AND 62),
 model INTEGER NOT NULL CHECK (model >= 0),
 active INTEGER NOT NULL CHECK (active IN (0,1)),
 PRIMARY KEY (epoch,bay_id),
 UNIQUE (epoch,physical_slot),
 UNIQUE (epoch,bay_id,npc_id),
 FOREIGN KEY (epoch,map_rev) REFERENCES npc_garage_world(epoch,map_rev),
 FOREIGN KEY (epoch,npc_id) REFERENCES npc_garage_identity_proof(epoch,npc_id)
) STRICT;
CREATE TABLE npc_garage_assignment (
 epoch TEXT NOT NULL,
 vehicle_id TEXT NOT NULL,
 npc_id TEXT NOT NULL,
 bay_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK (status IN ('parked','out')),
 trip_id TEXT,
 revision INTEGER NOT NULL CHECK (revision > 0),
 updated_at INTEGER NOT NULL CHECK (updated_at >= 0),
 PRIMARY KEY (epoch,vehicle_id),
 UNIQUE (epoch,bay_id),
 CHECK ((status='out' AND trip_id IS NOT NULL) OR (status='parked' AND trip_id IS NULL)),
 FOREIGN KEY (epoch,vehicle_id,npc_id) REFERENCES npc_garage_title_proof(epoch,vehicle_id,npc_id),
 FOREIGN KEY (epoch,bay_id,npc_id) REFERENCES npc_garage_bay_proof(epoch,bay_id,npc_id)
) STRICT;
-- Issued only from a trusted NPC scheduler plus a physical verification provider:
-- bind=vehicle already at bay, depart=departure verified, return=same trip at bay.
-- These are not client geolocation reports and may not be minted from presence.
CREATE TABLE npc_garage_motion_proof (
 epoch TEXT NOT NULL,
 proof_id TEXT NOT NULL,
 npc_id TEXT NOT NULL,
 vehicle_id TEXT NOT NULL,
 bay_id TEXT NOT NULL,
 map_rev TEXT NOT NULL,
 action TEXT NOT NULL CHECK (action IN ('bind','depart','return')),
 trip_id TEXT,
 prior_rev INTEGER NOT NULL CHECK (prior_rev >= 0 AND prior_rev < 9007199254740991),
 verified_from INTEGER NOT NULL CHECK (verified_from >= 0),
 expires_at INTEGER NOT NULL CHECK (expires_at > verified_from),
 PRIMARY KEY (epoch,proof_id),
 CHECK ((action='bind' AND trip_id IS NULL AND prior_rev=0)
     OR (action IN ('depart','return') AND trip_id IS NOT NULL AND prior_rev>0)),
 FOREIGN KEY (epoch,map_rev) REFERENCES npc_garage_world(epoch,map_rev),
 FOREIGN KEY (epoch,vehicle_id,npc_id) REFERENCES npc_garage_title_proof(epoch,vehicle_id,npc_id),
 FOREIGN KEY (epoch,bay_id,npc_id) REFERENCES npc_garage_bay_proof(epoch,bay_id,npc_id)
) STRICT;
CREATE TABLE npc_garage_receipt (
 epoch TEXT NOT NULL,
 proof_id TEXT NOT NULL,
 npc_id TEXT NOT NULL,
 action TEXT NOT NULL,
 revision INTEGER NOT NULL,
 occurred_at INTEGER NOT NULL,
 PRIMARY KEY (epoch,proof_id),
 FOREIGN KEY (epoch,proof_id) REFERENCES npc_garage_motion_proof(epoch,proof_id)
) STRICT;

-- The receipt and state mutation are one SQLite statement, also under concurrent writers.
CREATE TRIGGER npc_garage_apply BEFORE INSERT ON npc_garage_receipt
BEGIN
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM npc_garage_motion_proof p
  JOIN npc_garage_identity_proof n ON n.epoch=p.epoch AND n.npc_id=p.npc_id AND n.active=1
  JOIN npc_garage_title_proof t ON t.epoch=p.epoch AND t.vehicle_id=p.vehicle_id AND t.npc_id=p.npc_id AND t.active=1
  JOIN npc_garage_bay_proof b ON b.epoch=p.epoch AND b.bay_id=p.bay_id AND b.npc_id=p.npc_id
   AND b.city=t.city AND b.model=t.model AND b.map_rev=p.map_rev AND b.active=1
  JOIN npc_garage_world w ON w.epoch=p.epoch AND w.map_rev=p.map_rev
  WHERE p.epoch=NEW.epoch AND p.proof_id=NEW.proof_id AND p.npc_id=NEW.npc_id
   AND p.action=NEW.action AND p.prior_rev+1=NEW.revision
   AND NEW.occurred_at>=p.verified_from AND NEW.occurred_at<p.expires_at
 ) THEN RAISE(ABORT,'npc garage: missing or inactive authority') END;
 INSERT INTO npc_garage_assignment (epoch,vehicle_id,npc_id,bay_id,status,trip_id,revision,updated_at)
 SELECT p.epoch,p.vehicle_id,p.npc_id,p.bay_id,'parked',NULL,NEW.revision,NEW.occurred_at
 FROM npc_garage_motion_proof p
 WHERE p.epoch=NEW.epoch AND p.proof_id=NEW.proof_id AND NEW.action='bind';
 UPDATE npc_garage_assignment SET
  status=CASE NEW.action WHEN 'depart' THEN 'out' ELSE 'parked' END,
  revision=NEW.revision,
  updated_at=NEW.occurred_at,
  trip_id=CASE NEW.action WHEN 'depart'
   THEN (SELECT trip_id FROM npc_garage_motion_proof WHERE epoch=NEW.epoch AND proof_id=NEW.proof_id)
   ELSE NULL END
 WHERE NEW.action IN ('depart','return')
  AND epoch=NEW.epoch AND npc_id=NEW.npc_id AND revision=NEW.revision-1
  AND updated_at<=NEW.occurred_at
  AND EXISTS (
   SELECT 1 FROM npc_garage_motion_proof p WHERE p.epoch=NEW.epoch AND p.proof_id=NEW.proof_id
    AND p.vehicle_id=npc_garage_assignment.vehicle_id AND p.bay_id=npc_garage_assignment.bay_id
    AND ((NEW.action='depart' AND status='parked') OR
     (NEW.action='return' AND status='out' AND p.trip_id=npc_garage_assignment.trip_id))
  );
 SELECT CASE WHEN NEW.action IN ('depart','return') AND changes()<>1
 THEN RAISE(ABORT,'npc garage: stale vehicle or wrong trip') END;
END;
