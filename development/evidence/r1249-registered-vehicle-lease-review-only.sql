-- REVIEW CANDIDATE ONLY / NOT AN APPROVED MIGRATION.
-- Existing #1311 lease cell mutex and six-source check remain mandatory.
-- This file is intentionally not included in automatic migration discovery.
-- Require authenticated original owner, signed geometry/complete dynamic frames,
-- same raw actor/role/vehicle anchor, actual paired CAS, and independent review.
CREATE TABLE world63_region_registered_intent_v2 (
 lease_id TEXT PRIMARY KEY REFERENCES world63_region_lease_v1(lease_id),
 request_id TEXT NOT NULL UNIQUE, payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),
 instance_id TEXT NOT NULL, parking_revision INTEGER NOT NULL CHECK(parking_revision>0),
 prior_motion TEXT NOT NULL CHECK(json_valid(prior_motion)),
 next_motion TEXT NOT NULL CHECK(json_valid(next_motion)),
 route_digest TEXT NOT NULL CHECK(length(route_digest)=64),
 anchor_digest TEXT NOT NULL CHECK(length(anchor_digest)=64),
 CHECK(json_extract(next_motion,'$.seen')>json_extract(prior_motion,'$.seen'))
);
CREATE TABLE world63_region_registered_receipt_v2 (
 lease_id TEXT PRIMARY KEY REFERENCES world63_region_registered_intent_v2(lease_id),
 request_id TEXT NOT NULL UNIQUE, payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 committed_real_ms INTEGER NOT NULL
);
CREATE TRIGGER world63_region_registered_intent_no_update_v2 BEFORE UPDATE ON world63_region_registered_intent_v2 BEGIN SELECT RAISE(ABORT,'immutable registered lease intent'); END;
CREATE TRIGGER world63_region_registered_intent_no_delete_v2 BEFORE DELETE ON world63_region_registered_intent_v2 BEGIN SELECT RAISE(ABORT,'immutable registered lease intent'); END;
CREATE TRIGGER world63_region_registered_receipt_no_update_v2 BEFORE UPDATE ON world63_region_registered_receipt_v2 BEGIN SELECT RAISE(ABORT,'immutable registered lease receipt'); END;
CREATE TRIGGER world63_region_registered_receipt_no_delete_v2 BEFORE DELETE ON world63_region_registered_receipt_v2 BEGIN SELECT RAISE(ABORT,'immutable registered lease receipt'); END;
-- No generic lease or ordinary generated-NPC claim can enter this branch.
CREATE TRIGGER world63_region_registered_intent_guard_v2 BEFORE INSERT ON world63_region_registered_intent_v2 BEGIN
 SELECT RAISE(ABORT,'registered lease intent unavailable') WHERE EXISTS(SELECT 1 FROM world63_region_registered_intent_v2 WHERE lease_id=NEW.lease_id OR request_id=NEW.request_id)
 OR NOT EXISTS(
 SELECT 1 FROM world63_region_lease_v1 l
 LEFT JOIN world63_region_lease_outcome_v1 done USING(lease_id)
 JOIN society_entities e ON e.kind='people' AND e.entity_id=NEW.uid
 JOIN society_presence p ON p.actor=NEW.uid
 JOIN society_outfits o ON o.actor=NEW.uid
 WHERE l.lease_id=NEW.lease_id AND done.lease_id IS NULL
 AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=json_extract(l.claim_json,'$.worldVersion') AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=json_extract(l.claim_json,'$.worldMs'))
 AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=l.epoch_id
 AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=l.epoch_at
 AND json_extract(l.claim_json,'$.subjectKind')='registered-drive-v2'
 AND json_extract(l.claim_json,'$.subjectKey')=NEW.uid
 AND json_extract(l.claim_json,'$.cid')=NEW.cid
 AND json_extract(l.claim_json,'$.generation')=NEW.generation
 AND json_extract(l.claim_json,'$.vehicleInstanceId')=NEW.instance_id
 AND json_extract(l.claim_json,'$.parkingRevision')=NEW.parking_revision
 AND json_extract(l.claim_json,'$.priorMotionReceipt')=NEW.anchor_digest
 AND json_extract(l.claim_json,'$.routeDigest')=NEW.route_digest
 AND json_extract(l.claim_json,'$.throughRealMs')=json_extract(NEW.next_motion,'$.seen')
 AND json_extract(e.body,'$.cid')=NEW.cid AND json_extract(e.body,'$.generation')=NEW.generation
 AND json_extract(e.body,'$.caravan.vehicleInstanceId')=NEW.instance_id
 AND json_extract(e.body,'$.caravan.vehicleParking.status')='driving'
 AND json_extract(e.body,'$.caravan.vehicleParking.revision')=NEW.parking_revision
 AND json_extract(o.detail,'$.registeredMotion') IS NEW.prior_motion
 AND json_extract(NEW.prior_motion,'$.key') IS json_extract(NEW.next_motion,'$.key')
 AND p.room='street' AND p.vehicle=1 AND p.x=json_extract(NEW.prior_motion,'$.pose.x')
 AND p.y=json_extract(NEW.prior_motion,'$.pose.y') AND p.seen=json_extract(NEW.prior_motion,'$.seen')
 AND NOT EXISTS(SELECT 1 FROM world63_region_lease_intent_v1 i WHERE i.lease_id=l.lease_id OR i.request_id=NEW.request_id)
 AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c WHERE c.lease_id=l.lease_id AND NOT EXISTS(
 SELECT 1 FROM world63_region_frame_head_v1 h WHERE h.epoch_id=c.epoch_id AND h.epoch_at=c.epoch_at AND h.cell_key=c.cell_key AND h.revision=c.revision AND h.frame_hash=c.frame_hash AND h.valid=1))
 );
END;
-- Original paired CAS must already have actually committed both writes IN
-- THIS transaction. This trigger cannot prove a dynamic path by itself.
CREATE TRIGGER world63_region_registered_receipt_guard_v2 BEFORE INSERT ON world63_region_registered_receipt_v2 BEGIN
 SELECT RAISE(ABORT,'registered lease receipt unavailable') WHERE EXISTS(SELECT 1 FROM world63_region_registered_receipt_v2 WHERE lease_id=NEW.lease_id OR request_id=NEW.request_id)
 OR NOT EXISTS(
 SELECT 1 FROM world63_region_registered_intent_v2 i JOIN world63_region_lease_v1 l USING(lease_id)
 LEFT JOIN world63_region_lease_outcome_v1 done USING(lease_id)
 JOIN society_entities e ON e.kind='people' AND e.entity_id=i.uid
 JOIN society_presence p ON p.actor=i.uid JOIN society_outfits o ON o.actor=i.uid
 WHERE i.lease_id=NEW.lease_id AND i.request_id=NEW.request_id AND i.payload_hash=NEW.payload_hash
 AND done.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=json_extract(l.claim_json,'$.worldVersion') AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=json_extract(l.claim_json,'$.worldMs'))
 AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=l.epoch_id
 AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)=l.epoch_at
 AND NEW.committed_real_ms BETWEEN l.issued_real_ms AND l.expires_real_ms
 AND json_extract(e.body,'$.cid')=i.cid AND json_extract(e.body,'$.generation')=i.generation
 AND json_extract(e.body,'$.caravan.vehicleInstanceId')=i.instance_id
 AND json_extract(e.body,'$.caravan.vehicleParking.status')='driving'
 AND json_extract(e.body,'$.caravan.vehicleParking.revision')=i.parking_revision
 AND json_extract(o.detail,'$.registeredMotion') IS i.next_motion
 AND p.room='street' AND p.vehicle=1 AND p.x=json_extract(i.next_motion,'$.pose.x')
 AND p.y=json_extract(i.next_motion,'$.pose.y') AND p.seen=json_extract(i.next_motion,'$.seen')
 AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c WHERE c.lease_id=l.lease_id AND NOT EXISTS(
 SELECT 1 FROM world63_region_frame_head_v1 h WHERE h.epoch_id=c.epoch_id AND h.epoch_at=c.epoch_at AND h.cell_key=c.cell_key AND h.revision=c.revision AND h.frame_hash=c.frame_hash AND h.valid=1))
 );
END;
-- Actual NPC intent guard remains unchanged. An original NPC outcome remains
-- exactly as before; only a separate verified registered owner receipt adds
-- a branch. Never use cancellation to bypass a vehicle write.
DROP TRIGGER world63_region_lease_outcome_guard_v1;
CREATE TRIGGER world63_region_lease_outcome_guard_v1 BEFORE INSERT ON world63_region_lease_outcome_v1 BEGIN
 SELECT RAISE(ABORT,'regional completion unverified') WHERE NEW.kind='committed' AND NOT EXISTS( SELECT 1 FROM world63_region_registered_receipt_v2 r JOIN world63_region_registered_intent_v2 i USING(lease_id) JOIN world63_region_lease_v1 l USING(lease_id) WHERE r.lease_id=NEW.lease_id AND r.request_id=NEW.receipt_id AND r.payload_hash=NEW.receipt_hash AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) AND NOT EXISTS(
 SELECT 1 FROM world63_region_lease_v1 l JOIN world63_region_lease_intent_v1 i USING(lease_id) JOIN world63_formal_motion_receipts r ON r.epoch_id=l.epoch_id AND r.epoch_at=l.epoch_at AND r.subject_kind='generated-npc' AND r.subject_key=json_extract(l.claim_json,'$.subjectKey') AND r.request_id=i.request_id AND r.payload_hash=i.payload_hash
 JOIN world63_formal_motion_heads h ON h.epoch_id=r.epoch_id AND h.epoch_at=r.epoch_at AND h.subject_kind=r.subject_kind AND h.subject_key=r.subject_key AND h.last_request=r.request_id AND h.seq=r.expected_seq+1 AND h.x=r.x AND h.y=r.y
 WHERE l.lease_id=NEW.lease_id AND r.request_id=NEW.receipt_id AND r.payload_hash=NEW.receipt_hash AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER));
 SELECT RAISE(ABORT,'regional cancel after intent') WHERE NEW.kind='cancelled' AND (EXISTS(SELECT 1 FROM world63_region_lease_intent_v1 i WHERE i.lease_id=NEW.lease_id) OR EXISTS(SELECT 1 FROM world63_region_registered_intent_v2 i WHERE i.lease_id=NEW.lease_id));
END;
-- Do not modify original source watermark guard. Own lease is released only
-- by successful original paired CAS + registered receipt + committed outcome
-- in one batch, THEN invalidate the affected original watermarks/frame heads.
-- The original CAS owner must exclude precisely its verified own lease for
-- that batch (no other lease). All other writers/leases remain fenced.
-- Missing writer fences and six-source complete dynamic history still block
-- any vehicle lease acquisition. No DDL, binding, route or writes approved.
