-- Private integration schema, requires #305 world63-bus-motion.sql.
-- No registrations are created here. Registration is a separate authority.
CREATE TABLE IF NOT EXISTS bus_route_operators(
 epoch TEXT NOT NULL, line TEXT NOT NULL CHECK(line GLOB 'apricot-city-v2/[1-8]'), operator TEXT NOT NULL,
 payee TEXT NOT NULL REFERENCES bank_accounts(user_id), grant_id TEXT NOT NULL UNIQUE,
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 PRIMARY KEY(epoch,line)
) STRICT;
-- Identity and destination cannot be redirected under an existing approval.
CREATE TRIGGER IF NOT EXISTS bus_route_grant_identity BEFORE UPDATE OF epoch,line,operator,payee,grant_id
 ON bus_route_operators BEGIN SELECT RAISE(ABORT,'grant-change-requires-review'); END;
CREATE TABLE IF NOT EXISTS bus_rate_proposals(
 id TEXT PRIMARY KEY, grant_id TEXT NOT NULL, prior TEXT,
 proposer TEXT NOT NULL, proposer_cid TEXT NOT NULL, proposed_at INTEGER NOT NULL,
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 200),
 FOREIGN KEY(grant_id) REFERENCES bus_route_operators(grant_id)
) STRICT;
CREATE TABLE IF NOT EXISTS bus_rates(
 id TEXT PRIMARY KEY, grant_id TEXT NOT NULL, revision INTEGER NOT NULL,
 approver TEXT NOT NULL, approver_cid TEXT NOT NULL, approved_at INTEGER NOT NULL,
 UNIQUE(grant_id,revision), FOREIGN KEY(id) REFERENCES bus_rate_proposals(id)
) STRICT;
CREATE TRIGGER IF NOT EXISTS bus_immutable_proposal BEFORE UPDATE ON bus_rate_proposals
 BEGIN SELECT RAISE(ABORT,'immutable-proposal'); END;
CREATE TRIGGER IF NOT EXISTS bus_immutable_rate BEFORE UPDATE ON bus_rates
 BEGIN SELECT RAISE(ABORT,'immutable-rate'); END;
CREATE TRIGGER IF NOT EXISTS bus_retain_rate BEFORE DELETE ON bus_rates
 BEGIN SELECT RAISE(ABORT,'immutable-rate'); END;
CREATE VIEW IF NOT EXISTS bus_active_rate AS
 SELECT o.*,a.id AS rate_id,a.revision,a.approved_at,p.amount
 FROM bus_route_operators o JOIN bus_rates a USING(grant_id)
 JOIN bus_rate_proposals p ON a.id=p.id AND p.grant_id=o.grant_id
 WHERE o.enabled=1 AND EXISTS(
   SELECT 1 FROM society_world w,json_each(w.body,'$.enterprises') e
   WHERE w.singleton=1 AND e.key=o.operator AND json_extract(e.value,'$.id')=o.operator
    AND json_extract(e.value,'$.sector')='transit' AND json_extract(e.value,'$.open')=1
    AND COALESCE(json_extract(e.value,'$.sealed'),0)=0
 ) AND a.revision=(SELECT MAX(revision) FROM bus_rates WHERE grant_id=o.grant_id);
-- A waiting passenger may inspect the price before the bus arrives. This
-- token cannot establish a position or hold a seat. It lives for 30 motion seconds.
CREATE TABLE IF NOT EXISTS bus_wait_offer(
 id TEXT PRIMARY KEY, rate_id TEXT NOT NULL REFERENCES bus_rates(id),uid TEXT NOT NULL,
 cid TEXT NOT NULL,generation INTEGER NOT NULL,epoch TEXT NOT NULL,
 route TEXT NOT NULL,sequence INTEGER NOT NULL,foot TEXT NOT NULL,
 revision INTEGER NOT NULL,issued INTEGER NOT NULL,expires INTEGER NOT NULL,
 UNIQUE(uid,cid,generation,epoch,route,sequence,rate_id,revision,issued)
) STRICT;
CREATE TABLE IF NOT EXISTS bus_quote(
 id TEXT PRIMARY KEY, rate_id TEXT NOT NULL REFERENCES bus_rates(id), uid TEXT NOT NULL,
 cid TEXT NOT NULL, generation INTEGER NOT NULL, epoch TEXT NOT NULL,
 route TEXT NOT NULL, capture TEXT NOT NULL, foot TEXT NOT NULL,
 version INTEGER NOT NULL, payee TEXT NOT NULL, amount INTEGER NOT NULL, accepted INTEGER NOT NULL DEFAULT 0,
 offer TEXT REFERENCES bus_wait_offer(id),
 UNIQUE(rate_id,uid,cid,generation,epoch,route,capture,foot)
) STRICT;
CREATE TABLE IF NOT EXISTS bus_ticket(
 lease TEXT PRIMARY KEY REFERENCES world63_confirmed_bus_rides(lease_id),
 quote TEXT NOT NULL UNIQUE REFERENCES bus_quote(id),
 boarding TEXT NOT NULL UNIQUE, uid TEXT NOT NULL, payee TEXT NOT NULL,
 rate_id TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0),
 epoch TEXT NOT NULL, vehicle TEXT NOT NULL, cycle INTEGER NOT NULL, route TEXT NOT NULL,
 cid TEXT NOT NULL,generation INTEGER NOT NULL,version INTEGER NOT NULL,
 UNIQUE(epoch,vehicle,cycle,route,uid,cid,generation)
) STRICT;
-- One SQLite statement claims the seat, consumes the cursor, records the
-- ticket and posts both bank entries. No client-provided fare or recipient.
-- Post only after #305 has sealed the seat evidence. Two independent AFTER
-- INSERT triggers on the lease would otherwise race the world revision CAS.
CREATE TRIGGER IF NOT EXISTS world63_paid_board AFTER INSERT ON world63_bus_board_evidence
WHEN EXISTS(SELECT 1 FROM bus_route_operators o JOIN world63_confirmed_bus_rides r
 ON r.lease_id=NEW.lease_id AND o.epoch=r.world_epoch AND substr(r.route_key,1,length(o.line)+1)=o.line||'/')
BEGIN
 INSERT INTO bus_ticket
 SELECT r.lease_id,q.id,r.boarding_receipt,r.uid,a.payee,a.rate_id,a.amount,
 r.world_epoch,r.vehicle_id,r.cycle,r.route_key,r.cid,r.generation,w.version+1
 FROM world63_confirmed_bus_rides r JOIN bus_quote q ON r.lease_id=NEW.lease_id AND q.capture=NEW.frame JOIN bus_active_rate a ON a.rate_id=q.rate_id AND a.epoch=q.epoch
 JOIN world63_bus_vehicle_frames f ON q.capture=f.capture_id
 JOIN society_world w ON w.singleton=1 AND w.version=q.version
 WHERE q.accepted=1 AND q.uid=r.uid AND q.cid=r.cid AND q.generation=r.generation
 AND q.epoch=r.world_epoch AND q.route=r.route_key AND q.foot=r.foot_receipt
 AND substr(q.route,1,length(a.line)+1)=a.line||'/'
 AND (q.offer IS NULL OR EXISTS (SELECT 1 FROM bus_wait_offer t WHERE t.id=q.offer
   AND t.rate_id=q.rate_id AND t.uid=q.uid AND t.cid=q.cid AND t.generation=q.generation
   AND t.epoch=q.epoch AND t.route=q.route AND t.foot=q.foot AND t.revision=r.clock_revision
   AND t.issued<=r.boarded_motion_ms AND t.expires>r.boarded_motion_ms))
 AND q.amount=a.amount AND q.payee=a.payee AND a.payee<>r.uid
 AND a.approved_at<=r.boarded_world_ms AND f.world_epoch=q.epoch
 AND f.vehicle_id=r.vehicle_id AND f.world_version=q.version AND f.revision=r.clock_revision
 AND f.world_ms=r.boarded_world_ms AND f.motion_ms=r.boarded_motion_ms
 AND json_extract(f.body,'$.doorOpen')=1 AND json_extract(f.body,'$.safe')=1
 AND json_extract(f.body,'$.route')=q.route AND json_extract(f.body,'$.cycle')=r.cycle
 AND json_extract(f.body,'$.atStop')=r.from_stop AND json_extract(f.body,'$.nextStop')=r.to_stop
 AND json_extract(f.body,'$.arrivalPhase')=r.arrival_phase;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'ticket-missing-or-stale') END;
 INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
 SELECT uid,'ride:'||lease,'bus-fare',-amount,version,(SELECT boarded_world_ms FROM world63_confirmed_bus_rides WHERE lease_id=NEW.lease_id) FROM bus_ticket WHERE lease=NEW.lease_id;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'fare-not-debited') END;
 INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
 SELECT payee,'ride:'||lease,'bus-revenue',amount,version,(SELECT boarded_world_ms FROM world63_confirmed_bus_rides WHERE lease_id=NEW.lease_id) FROM bus_ticket WHERE lease=NEW.lease_id;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'fare-not-credited') END;
 UPDATE society_world SET version=version+1 WHERE singleton=1
  AND version+1=(SELECT version FROM bus_ticket WHERE lease=NEW.lease_id);
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'stale-ticket-world') END;
END;
