-- Isolated schema extension, after world63-npc-private-garage.candidate.sql.
-- These rows are protected server-side input providers, not user fields.
CREATE TABLE npc_car_sale_dealer (
 epoch TEXT NOT NULL, dealer_id TEXT NOT NULL,
 city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),
 open INTEGER NOT NULL CHECK(open IN (0,1)),
 PRIMARY KEY(epoch,dealer_id), FOREIGN KEY(epoch) REFERENCES npc_garage_world(epoch)
) STRICT;
CREATE TABLE npc_car_sale_cash (
 epoch TEXT NOT NULL, npc_id TEXT NOT NULL,
 balance INTEGER NOT NULL CHECK(balance BETWEEN 0 AND 9007199254740991),
 minimum_reserve INTEGER NOT NULL CHECK(minimum_reserve>=0),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 0 AND 9007199254740990),
 PRIMARY KEY(epoch,npc_id), FOREIGN KEY(epoch,npc_id) REFERENCES npc_garage_identity_proof(epoch,npc_id)
) STRICT;
CREATE TABLE npc_car_sale_stock (
 epoch TEXT NOT NULL, vehicle_id TEXT NOT NULL, dealer_id TEXT NOT NULL,
 issuance_ref TEXT NOT NULL, model INTEGER NOT NULL CHECK(model>=0),
 acquired_at INTEGER NOT NULL CHECK(acquired_at>=0),
 available INTEGER NOT NULL CHECK(available IN (0,1)),
 PRIMARY KEY(epoch,vehicle_id), UNIQUE(epoch,issuance_ref),
 FOREIGN KEY(epoch,dealer_id) REFERENCES npc_car_sale_dealer(epoch,dealer_id)
) STRICT;
-- Immutable quote revision from the real server catalog/pricing provider.
CREATE TABLE npc_car_sale_quote (
 epoch TEXT NOT NULL, dealer_id TEXT NOT NULL, model INTEGER NOT NULL,
 quote_rev INTEGER NOT NULL CHECK(quote_rev>0),
 retail INTEGER NOT NULL CHECK(retail>0), tax INTEGER NOT NULL CHECK(tax>=0),
 insurance INTEGER NOT NULL CHECK(insurance>=0), registration INTEGER NOT NULL CHECK(registration>=0),
 current INTEGER NOT NULL CHECK(current IN (0,1)),
 CHECK(retail+tax+insurance+registration BETWEEN 1 AND 9007199254740991),
 PRIMARY KEY(epoch,dealer_id,model,quote_rev),
 FOREIGN KEY(epoch,dealer_id) REFERENCES npc_car_sale_dealer(epoch,dealer_id)
) STRICT;
CREATE UNIQUE INDEX npc_one_current_car_quote ON npc_car_sale_quote(epoch,dealer_id,model) WHERE current=1;

CREATE TRIGGER npc_car_quote_terms_immutable BEFORE UPDATE OF epoch,dealer_id,model,quote_rev,retail,tax,insurance,registration ON npc_car_sale_quote
BEGIN SELECT RAISE(ABORT,'NPC car quote: publish a new revision'); END;
CREATE TABLE npc_car_dealer_cash (
 epoch TEXT NOT NULL, dealer_id TEXT NOT NULL,
 balance INTEGER NOT NULL CHECK(balance BETWEEN 0 AND 9007199254740991),
 PRIMARY KEY(epoch,dealer_id), FOREIGN KEY(epoch,dealer_id) REFERENCES npc_car_sale_dealer(epoch,dealer_id)
) STRICT;
CREATE TABLE npc_car_treasury_cash (
 epoch TEXT PRIMARY KEY NOT NULL,
 balance INTEGER NOT NULL CHECK(balance BETWEEN 0 AND 9007199254740991),
 FOREIGN KEY(epoch) REFERENCES npc_garage_world(epoch)
) STRICT;

-- A trusted NPC decision authorizes this exact stock, offer, and spend. The staging
-- provider certifies where that unit actually is, in the assigned marked bay. A quote
-- alone does not certify staging; coordinate/asset fields in a browser cannot mint this.
CREATE TABLE npc_car_sale_order_proof (
 epoch TEXT NOT NULL, order_id TEXT NOT NULL, npc_id TEXT NOT NULL,
 vehicle_id TEXT NOT NULL, bay_id TEXT NOT NULL, dealer_id TEXT NOT NULL,
 model INTEGER NOT NULL, quote_rev INTEGER NOT NULL,
 accepted_total INTEGER NOT NULL CHECK(accepted_total>0),
 cash_rev INTEGER NOT NULL CHECK(cash_rev>=0),
 staging_ref TEXT NOT NULL, map_rev TEXT NOT NULL,
 verified_from INTEGER NOT NULL CHECK(verified_from>=0),
 expires_at INTEGER NOT NULL CHECK(expires_at>verified_from),
 PRIMARY KEY(epoch,order_id), UNIQUE(epoch,staging_ref),
 FOREIGN KEY(epoch,map_rev) REFERENCES npc_garage_world(epoch,map_rev),
 FOREIGN KEY(epoch,vehicle_id) REFERENCES npc_car_sale_stock(epoch,vehicle_id),
 FOREIGN KEY(epoch,bay_id,npc_id) REFERENCES npc_garage_bay_proof(epoch,bay_id,npc_id),
 FOREIGN KEY(epoch,dealer_id,model,quote_rev) REFERENCES npc_car_sale_quote(epoch,dealer_id,model,quote_rev),
 FOREIGN KEY(epoch,npc_id) REFERENCES npc_car_sale_cash(epoch,npc_id)
) STRICT;
-- Restricted ledger: receipt records all three non-zero posting legs (NPC debit,
-- dealership retail credit, and separately recorded government fees). Credits are
-- recorded atomically in this isolated provider, not the production general ledger.
CREATE TABLE npc_car_sale_receipt (
 epoch TEXT NOT NULL, order_id TEXT NOT NULL, npc_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 dealer_id TEXT NOT NULL, bay_id TEXT NOT NULL, quote_rev INTEGER NOT NULL,
 total INTEGER NOT NULL CHECK(total>0), dealer_credit INTEGER NOT NULL CHECK(dealer_credit>0),
 tax INTEGER NOT NULL CHECK(tax>=0), insurance INTEGER NOT NULL CHECK(insurance>=0),
 registration INTEGER NOT NULL CHECK(registration>=0), occurred_at INTEGER NOT NULL,
 CHECK(total=dealer_credit+tax+insurance+registration),
 PRIMARY KEY(epoch,order_id), UNIQUE(epoch,vehicle_id),
 FOREIGN KEY(epoch,order_id) REFERENCES npc_car_sale_order_proof(epoch,order_id)
) STRICT;

CREATE TRIGGER npc_car_sale_apply BEFORE INSERT ON npc_car_sale_receipt
BEGIN
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM npc_car_sale_order_proof p
  JOIN npc_garage_world w ON w.epoch=p.epoch AND w.map_rev=p.map_rev
  JOIN npc_garage_identity_proof n ON n.epoch=p.epoch AND n.npc_id=p.npc_id AND n.active=1
  JOIN npc_car_sale_dealer d ON d.epoch=p.epoch AND d.dealer_id=p.dealer_id AND d.open=1
  JOIN npc_car_sale_stock s ON s.epoch=p.epoch AND s.vehicle_id=p.vehicle_id AND s.available=1
   AND s.dealer_id=p.dealer_id AND s.model=p.model
  JOIN npc_car_sale_quote q ON q.epoch=p.epoch AND q.dealer_id=p.dealer_id AND q.model=p.model
   AND q.quote_rev=p.quote_rev AND q.current=1
  JOIN npc_garage_bay_proof b ON b.epoch=p.epoch AND b.bay_id=p.bay_id AND b.npc_id=p.npc_id
   AND b.active=1 AND b.map_rev=p.map_rev AND b.city=d.city AND b.model=p.model
  WHERE p.epoch=NEW.epoch AND p.order_id=NEW.order_id AND p.npc_id=NEW.npc_id
   AND p.vehicle_id=NEW.vehicle_id AND p.dealer_id=NEW.dealer_id AND p.bay_id=NEW.bay_id
   AND q.quote_rev=NEW.quote_rev AND p.accepted_total=NEW.total
   AND q.retail=NEW.dealer_credit AND q.tax=NEW.tax AND q.insurance=NEW.insurance
   AND q.registration=NEW.registration
   AND s.acquired_at<=p.verified_from
   AND NEW.occurred_at>=p.verified_from AND NEW.occurred_at<p.expires_at
 ) THEN RAISE(ABORT,'NPC car sale: unavailable or stale authority') END;
 UPDATE npc_car_sale_cash SET balance=balance-NEW.total,revision=revision+1
 WHERE epoch=NEW.epoch AND npc_id=NEW.npc_id AND balance>=NEW.total
   AND balance-NEW.total>=minimum_reserve AND revision=(
   SELECT cash_rev FROM npc_car_sale_order_proof WHERE epoch=NEW.epoch AND order_id=NEW.order_id
 );
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'NPC car sale: insufficient funds, reserve or cash revision') END;
 UPDATE npc_car_sale_stock SET available=0
 WHERE epoch=NEW.epoch AND vehicle_id=NEW.vehicle_id AND available=1;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'NPC car sale: inventory already committed') END;

 INSERT INTO npc_car_dealer_cash VALUES(NEW.epoch,NEW.dealer_id,NEW.dealer_credit)
 ON CONFLICT(epoch,dealer_id) DO UPDATE SET balance=balance+excluded.balance;
 INSERT INTO npc_car_treasury_cash VALUES(NEW.epoch,NEW.tax+NEW.insurance+NEW.registration)
 ON CONFLICT(epoch) DO UPDATE SET balance=balance+excluded.balance;

 INSERT INTO npc_garage_title_proof (epoch,vehicle_id,npc_id,title_ref,city,model,active)
 SELECT s.epoch,s.vehicle_id,NEW.npc_id,s.issuance_ref,d.city,s.model,1
 FROM npc_car_sale_stock s JOIN npc_car_sale_dealer d
  ON d.epoch=s.epoch AND d.dealer_id=s.dealer_id
 WHERE s.epoch=NEW.epoch AND s.vehicle_id=NEW.vehicle_id;
 -- Purchase is the initial parking receipt: only already-staged stock is allowed.
 -- Enforces the same unique vehicle and reservation as the existing garage chain.
 INSERT INTO npc_garage_assignment (epoch,vehicle_id,npc_id,bay_id,status,trip_id,revision,updated_at)
 VALUES (NEW.epoch,NEW.vehicle_id,NEW.npc_id,NEW.bay_id,'parked',NULL,1,NEW.occurred_at);
END;
