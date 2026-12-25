-- OFFLINE, optional extension to a NEW dedicated isolated simulation only.
-- Installing schema alone does not change the price of any route. A private
-- operator's #48 managed-company book and route mandate must already exist;
-- no default prices, balances, accounts, or national operator are fabricated.
CREATE TABLE isolated_fare_operators(
 domain TEXT NOT NULL, epoch TEXT NOT NULL, operator TEXT NOT NULL,
 opening_book TEXT NOT NULL CHECK(json_valid(opening_book)),
 PRIMARY KEY(domain,epoch,operator),
 CHECK(json_extract(opening_book,'$.id') IS operator AND json_extract(opening_book,'$.sector') IS 'transit'
   AND json_extract(opening_book,'$.open') IS 1 AND json_type(opening_book,'$.cash') IS 'integer'
   AND json_type(opening_book,'$.pnl.periods') IS 'array')
) STRICT;
CREATE TRIGGER isolated_fare_operator_admit BEFORE INSERT ON isolated_fare_operators BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM isolated_motion_identity i, society_receipts e
  WHERE i.singleton=1 AND i.domain=NEW.domain AND i.domain GLOB 'qa-isolated-*'
  AND i.uid GLOB 'qa-isolated-*' AND i.cid GLOB 'qa-isolated-*'
  AND e.actor='' AND e.command='initial-national-world' AND e.delta=0
  AND e.request_id||':'||e.world_ms=NEW.epoch)
  OR EXISTS(SELECT 1 FROM shop_admins)
  OR json_type(NEW.opening_book,'$.pnl.revenue') IS NOT 'integer'
  OR json_type(NEW.opening_book,'$.pnl.wages') IS NOT 'integer'
  OR json_type(NEW.opening_book,'$.pnl.costs') IS NOT 'integer'
  OR json_extract(NEW.opening_book,'$.pnl.netProfit') IS NOT
    (json_extract(NEW.opening_book,'$.pnl.revenue')-json_extract(NEW.opening_book,'$.pnl.wages')-json_extract(NEW.opening_book,'$.pnl.costs'))
  THEN RAISE(ABORT,'invalid-isolated-operator-book') END;
END;
CREATE TABLE isolated_fare_routes(
 domain TEXT NOT NULL,epoch TEXT NOT NULL,route TEXT NOT NULL,operator TEXT NOT NULL,
 PRIMARY KEY(domain,epoch,route), UNIQUE(domain,epoch,route,operator),
 FOREIGN KEY(domain,epoch,operator) REFERENCES isolated_fare_operators(domain,epoch,operator)
) STRICT;
CREATE TABLE isolated_fare_rates(
 domain TEXT NOT NULL,epoch TEXT NOT NULL,route TEXT NOT NULL,operator TEXT NOT NULL,version INTEGER NOT NULL CHECK(version>0),
 starts INTEGER NOT NULL CHECK(starts>=0),ends INTEGER NOT NULL CHECK(ends>starts),
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 200),currency TEXT NOT NULL CHECK(currency='federal-coins'),
 approval TEXT NOT NULL,PRIMARY KEY(domain,epoch,route,version),
 FOREIGN KEY(domain,epoch,route,operator) REFERENCES isolated_fare_routes(domain,epoch,route,operator)
) STRICT;
-- Every rate must be traceable to its operator's distinct authorized
-- proposer/approver. Windows are half-open and application is never retroactive.
CREATE TRIGGER isolated_fare_rate_admit BEFORE INSERT ON isolated_fare_rates BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM isolated_fare_operators o,json_each(o.opening_book,'$.priceHistory') h
  JOIN isolated_fare_routes r ON r.domain=o.domain AND r.epoch=o.epoch AND r.operator=o.operator
  WHERE r.domain=NEW.domain AND r.epoch=NEW.epoch AND r.route=NEW.route AND r.operator=NEW.operator
  AND json_extract(h.value,'$.seq')=NEW.version AND json_extract(h.value,'$.to')=NEW.amount
  AND json_extract(h.value,'$.source')='approved' AND json_extract(h.value,'$.approvedBy')=NEW.approval
  AND json_extract(h.value,'$.proposedBy')<>NEW.approval AND json_type(h.value,'$.at')='integer'
  AND json_extract(h.value,'$.at')<=NEW.starts
  AND (NEW.approval=json_extract(o.opening_book,'$.owner') OR NEW.approval IN(SELECT value FROM json_each(o.opening_book,'$.approvers')))
  AND (json_extract(h.value,'$.proposedBy')=json_extract(o.opening_book,'$.owner') OR
   json_extract(h.value,'$.proposedBy') IN(SELECT value FROM json_each(o.opening_book,'$.executives'))))
  OR EXISTS(SELECT 1 FROM isolated_fare_rates p WHERE p.domain=NEW.domain AND p.epoch=NEW.epoch AND p.route=NEW.route
   AND p.starts<NEW.ends AND NEW.starts<p.ends)
  OR EXISTS(SELECT 1 FROM isolated_independent_board_receipts b WHERE b.domain=NEW.domain AND b.epoch=NEW.epoch
   AND b.route=NEW.route AND b.world_ms>=NEW.starts)
  THEN RAISE(ABORT,'invalid-isolated-route-price') END;
END;
CREATE TABLE isolated_boarding_revenue(
 lease TEXT PRIMARY KEY REFERENCES world63_confirmed_bus_rides(lease_id), receipt TEXT NOT NULL UNIQUE,
 domain TEXT NOT NULL,epoch TEXT NOT NULL,route TEXT NOT NULL,operator TEXT NOT NULL,version INTEGER NOT NULL,
 uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,seat TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 200), world_ms INTEGER NOT NULL,
 period INTEGER NOT NULL CHECK(period>=0),
 FOREIGN KEY(domain,epoch,route,version) REFERENCES isolated_fare_rates(domain,epoch,route,version)
) STRICT;
CREATE INDEX isolated_boarding_revenue_by_operator ON isolated_boarding_revenue(domain,epoch,operator,period);
-- This trigger runs INSIDE the existing atomic two-observation seat writer.
-- SQL trigger order does not matter: subsequent frame/seat failures unwind
-- the debit and income too. No remote second-phase capture or reconciliation.
CREATE TRIGGER isolated_fare_on_seat AFTER INSERT ON world63_confirmed_bus_rides
WHEN EXISTS(SELECT 1 FROM isolated_fare_routes r JOIN isolated_motion_identity i ON i.domain=r.domain
 WHERE r.epoch=NEW.world_epoch AND r.route=NEW.route_key)
BEGIN
 INSERT INTO isolated_boarding_revenue
 SELECT NEW.lease_id,NEW.boarding_receipt,p.domain,p.epoch,p.route,p.operator,p.version,
 NEW.uid,NEW.cid,NEW.generation,NEW.seat_id,p.amount,NEW.boarded_world_ms,json_extract(w.body,'$.tick')
 FROM isolated_independent_board_receipts b JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=b.domain
 AND i.uid=b.uid AND i.cid=b.cid AND i.generation=b.generation
 JOIN isolated_fare_rates p ON p.domain=b.domain AND p.epoch=b.epoch AND p.route=b.route
 JOIN society_world w ON w.singleton=1 AND w.version=b.world_version
 WHERE b.lease_id=NEW.lease_id AND b.boarding_receipt=NEW.boarding_receipt AND b.foot_receipt=NEW.foot_receipt
 AND b.uid=NEW.uid AND b.cid=NEW.cid AND b.generation=NEW.generation AND b.epoch=NEW.world_epoch
 AND b.route=NEW.route_key AND b.vehicle=NEW.vehicle_id AND b.seat=NEW.seat_id AND b.cycle=NEW.cycle
 AND b.world_ms=NEW.boarded_world_ms AND b.motion_ms=NEW.boarded_motion_ms
 AND b.world_ms>=p.starts AND b.world_ms<p.ends;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'isolated-fare-proof-or-price-missing') END;
END;
CREATE TRIGGER isolated_fare_post AFTER INSERT ON isolated_boarding_revenue BEGIN
 -- A direct posting also requires the same persisted board/ride/price; no
 -- client amount, different payee, backdated charge, or fabricated lease.
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM isolated_independent_board_receipts b
 JOIN world63_confirmed_bus_rides s ON s.lease_id=b.lease_id AND s.boarding_receipt=b.boarding_receipt
 JOIN isolated_fare_rates p ON p.domain=b.domain AND p.epoch=b.epoch AND p.route=b.route AND p.operator=NEW.operator
 JOIN isolated_motion_identity i ON i.domain=b.domain AND i.uid=b.uid AND i.cid=b.cid AND i.generation=b.generation
 JOIN society_world w ON w.singleton=1 AND w.version=b.world_version AND json_extract(w.body,'$.tick')=NEW.period
 WHERE b.lease_id=NEW.lease AND b.boarding_receipt=NEW.receipt AND b.uid=NEW.uid AND b.cid=NEW.cid
 AND b.generation=NEW.generation AND b.seat=NEW.seat AND b.domain=NEW.domain AND b.epoch=NEW.epoch AND b.route=NEW.route
 AND b.world_ms=NEW.world_ms AND p.amount=NEW.amount AND p.version=NEW.version AND b.world_ms>=p.starts AND b.world_ms<p.ends)
 THEN RAISE(ABORT,'unverified-fare-post') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM isolated_fare_operators o WHERE o.domain=NEW.domain AND o.epoch=NEW.epoch AND o.operator=NEW.operator
 AND NEW.period>=COALESCE(json_extract(o.opening_book,'$.pnl.period'),0)
 AND (SELECT sum(amount) FROM isolated_boarding_revenue j WHERE j.domain=o.domain AND j.epoch=o.epoch AND j.operator=o.operator)
 <=9007199254740991-max(0,json_extract(o.opening_book,'$.cash'),json_extract(o.opening_book,'$.pnl.revenue'),json_extract(o.opening_book,'$.pnl.netProfit')))
 THEN RAISE(ABORT,'unrepresentable-isolated-income') END;
 UPDATE users SET balance=balance-NEW.amount WHERE id=NEW.uid AND balance>=NEW.amount;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'insufficient-isolated-wallet') END;
 INSERT INTO wallet_ledger(id,user_id,amount,kind,reference_id,description,created_at)
 VALUES('isolated-bus:'||NEW.receipt,NEW.uid,-NEW.amount,'purchase','isolated-bus:'||NEW.receipt,'公交车票（联邦币）',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
CREATE TRIGGER isolated_fare_operators_UPDATE BEFORE UPDATE ON isolated_fare_operators BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_operators_DELETE BEFORE DELETE ON isolated_fare_operators BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_routes_UPDATE BEFORE UPDATE ON isolated_fare_routes BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_routes_DELETE BEFORE DELETE ON isolated_fare_routes BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_rates_UPDATE BEFORE UPDATE ON isolated_fare_rates BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_rates_DELETE BEFORE DELETE ON isolated_fare_rates BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_boarding_revenue_UPDATE BEFORE UPDATE ON isolated_boarding_revenue BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_boarding_revenue_DELETE BEFORE DELETE ON isolated_boarding_revenue BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
-- SQLite INSERT OR REPLACE can delete an old row without running delete
-- triggers when recursive_triggers is off. Refuse replacement before it can.
CREATE TRIGGER isolated_fare_operator_no_replace BEFORE INSERT ON isolated_fare_operators
WHEN EXISTS(SELECT 1 FROM isolated_fare_operators WHERE domain=NEW.domain AND epoch=NEW.epoch AND operator=NEW.operator)
BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_route_no_replace BEFORE INSERT ON isolated_fare_routes
WHEN EXISTS(SELECT 1 FROM isolated_fare_routes WHERE domain=NEW.domain AND epoch=NEW.epoch AND route=NEW.route)
BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_version_no_replace BEFORE INSERT ON isolated_fare_rates
WHEN EXISTS(SELECT 1 FROM isolated_fare_rates WHERE domain=NEW.domain AND epoch=NEW.epoch AND route=NEW.route AND version=NEW.version)
BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
CREATE TRIGGER isolated_fare_income_no_replace BEFORE INSERT ON isolated_boarding_revenue
WHEN EXISTS(SELECT 1 FROM isolated_boarding_revenue WHERE lease=NEW.lease OR receipt=NEW.receipt)
BEGIN SELECT RAISE(ABORT,'immutable-isolated-fare'); END;
