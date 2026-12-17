-- Optional isolated extension after the private garage and atomic purchase.
-- "Room" is a shared household spending limit, not a copy or source of money.
-- Actual legal tender still comes from exactly one verified buyer budget in the purchase trigger.
CREATE TABLE npc_household_car_budget (
 epoch TEXT NOT NULL, household_id TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>=0),
 basis_ref TEXT NOT NULL, upfront_room INTEGER NOT NULL CHECK(upfront_room>=0),
 monthly_room INTEGER NOT NULL CHECK(monthly_room>=0),
 PRIMARY KEY(epoch,household_id), FOREIGN KEY(epoch) REFERENCES npc_garage_world(epoch)
) STRICT;
CREATE TABLE npc_household_car_member (
 epoch TEXT NOT NULL, household_id TEXT NOT NULL, npc_id TEXT NOT NULL,
 active INTEGER NOT NULL CHECK(active IN (0,1)),
 PRIMARY KEY(epoch,npc_id), UNIQUE(epoch,household_id,npc_id),
 FOREIGN KEY(epoch,npc_id) REFERENCES npc_garage_identity_proof(epoch,npc_id),
 FOREIGN KEY(epoch,household_id) REFERENCES npc_household_car_budget(epoch,household_id)
) STRICT;
CREATE TABLE npc_household_car_plan (
 epoch TEXT NOT NULL, order_id TEXT NOT NULL, household_id TEXT NOT NULL, npc_id TEXT NOT NULL,
 budget_rev INTEGER NOT NULL CHECK(budget_rev>=0), basis_ref TEXT NOT NULL, need_slot TEXT NOT NULL,
 upfront INTEGER NOT NULL CHECK(upfront>0), monthly_cost INTEGER NOT NULL CHECK(monthly_cost>=0),
 PRIMARY KEY(epoch,order_id),
 FOREIGN KEY(epoch,order_id) REFERENCES npc_car_sale_order_proof(epoch,order_id),
 FOREIGN KEY(epoch,household_id,npc_id) REFERENCES npc_household_car_member(epoch,household_id,npc_id)
) STRICT;
CREATE TRIGGER npc_household_plan_no_update BEFORE UPDATE ON npc_household_car_plan
 BEGIN SELECT RAISE(ABORT,'NPC household: issue a fresh plan'); END;
CREATE TABLE npc_household_car_claim (
 epoch TEXT NOT NULL, household_id TEXT NOT NULL, need_slot TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 order_id TEXT NOT NULL, PRIMARY KEY(epoch,household_id,need_slot),
 UNIQUE(epoch,vehicle_id), UNIQUE(epoch,order_id),
 FOREIGN KEY(epoch,order_id) REFERENCES npc_household_car_plan(epoch,order_id)
) STRICT;

CREATE TRIGGER npc_household_guard BEFORE INSERT ON npc_car_sale_receipt
BEGIN
 -- Existing contributor affiliation or procedural home is not proof of a
 -- family's ability and approval to pool resources for this exact order.
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM npc_household_car_plan p JOIN npc_household_car_member m
   ON m.epoch=p.epoch AND m.household_id=p.household_id AND m.npc_id=p.npc_id AND m.active=1
  WHERE p.epoch=NEW.epoch AND p.order_id=NEW.order_id AND p.npc_id=NEW.npc_id AND p.upfront=NEW.total
 ) THEN RAISE(ABORT,'NPC household: missing approved spending plan') END;
 UPDATE npc_household_car_budget SET
  upfront_room=upfront_room-(SELECT upfront FROM npc_household_car_plan WHERE epoch=NEW.epoch AND order_id=NEW.order_id),
  monthly_room=monthly_room-(SELECT monthly_cost FROM npc_household_car_plan WHERE epoch=NEW.epoch AND order_id=NEW.order_id),
  revision=revision+1
 WHERE EXISTS (
  SELECT 1 FROM npc_household_car_plan p WHERE p.epoch=NEW.epoch AND p.order_id=NEW.order_id
   AND p.epoch=npc_household_car_budget.epoch AND p.household_id=npc_household_car_budget.household_id
   AND p.budget_rev=npc_household_car_budget.revision AND p.basis_ref=npc_household_car_budget.basis_ref
   AND p.upfront<=npc_household_car_budget.upfront_room AND p.monthly_cost<=npc_household_car_budget.monthly_room
 );
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'NPC household: shared budget changed or insufficient') END;
 INSERT INTO npc_household_car_claim
 SELECT p.epoch,p.household_id,p.need_slot,NEW.vehicle_id,p.order_id
 FROM npc_household_car_plan p WHERE p.epoch=NEW.epoch AND p.order_id=NEW.order_id;
 -- A failure of any purchase or household statement aborts the entire receipt.
END;
