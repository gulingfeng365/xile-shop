-- Dedicated synthetic manufacturing pilot ONLY. Not an ordinary app migration.
CREATE TABLE pop_pilot_mfg_unit (
 id INTEGER PRIMARY KEY CHECK(id=1),rev INTEGER NOT NULL DEFAULT 0,
 supplier_stock INTEGER NOT NULL CHECK(supplier_stock>=0),supplier_cash INTEGER NOT NULL CHECK(supplier_cash>=0),
 factory_cash INTEGER NOT NULL CHECK(factory_cash>=0),fees INTEGER NOT NULL DEFAULT 0,
 buyer_cash INTEGER NOT NULL CHECK(buyer_cash>=0),buyer_flour INTEGER NOT NULL DEFAULT 0,order_remaining INTEGER NOT NULL CHECK(order_remaining>=0),
 raw INTEGER NOT NULL DEFAULT 0 CHECK(raw>=0),pending INTEGER NOT NULL DEFAULT 0 CHECK(pending>=0),flour INTEGER NOT NULL DEFAULT 0 CHECK(flour>=0),
 cost INTEGER NOT NULL DEFAULT 0,revenue INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE pop_pilot_mfg_receipt (
 request TEXT PRIMARY KEY,step TEXT NOT NULL CHECK(step IN('receive','mill','inspect','ship')),worker TEXT NOT NULL,
 cid TEXT NOT NULL,generation INTEGER NOT NULL,before_rev INTEGER NOT NULL UNIQUE,
 performed INTEGER NOT NULL,shift_start INTEGER NOT NULL,attendance TEXT NOT NULL,
 batch_id TEXT NOT NULL,walk_body TEXT CHECK(walk_body IS NULL OR json_valid(walk_body)),UNIQUE(batch_id,step)
) STRICT;
CREATE TRIGGER pop_pilot_mfg_apply AFTER INSERT ON pop_pilot_mfg_receipt BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM pop_pilot_mfg_unit WHERE id=1 AND rev=NEW.before_rev AND CASE NEW.step
  WHEN 'receive' THEN supplier_stock>0 AND factory_cash>=32 AND raw=0 AND pending=0
  WHEN 'mill' THEN raw>0 AND factory_cash>=2 AND EXISTS(SELECT 1 FROM pop_pilot_mfg_receipt WHERE batch_id=NEW.batch_id AND step='receive')
  WHEN 'inspect' THEN pending>=2 AND EXISTS(SELECT 1 FROM pop_pilot_mfg_receipt WHERE batch_id=NEW.batch_id AND step='mill' AND cid!=NEW.cid)
  WHEN 'ship' THEN flour>=1 AND buyer_cash>=32 AND order_remaining>=1 AND EXISTS(SELECT 1 FROM pop_pilot_mfg_receipt WHERE batch_id=NEW.batch_id AND step='inspect') END)
 THEN RAISE(ABORT,'unavailable stock, order, funds or operation') END;
 UPDATE pop_pilot_mfg_unit SET rev=rev+1,
 supplier_stock=supplier_stock-(NEW.step='receive'),supplier_cash=supplier_cash+30*(NEW.step='receive'),
 factory_cash=factory_cash-30*(NEW.step='receive')-2*(NEW.step='mill')+30*(NEW.step='ship'),
 fees=fees+2*((NEW.step='mill')+(NEW.step='ship')),
 buyer_cash=buyer_cash-32*(NEW.step='ship'),buyer_flour=buyer_flour+(NEW.step='ship'),order_remaining=order_remaining-(NEW.step='ship'),
 raw=raw+(NEW.step='receive')-(NEW.step='mill'),pending=pending+2*((NEW.step='mill')-(NEW.step='inspect')),
 flour=flour+2*(NEW.step='inspect')-(NEW.step='ship'),cost=cost+30*(NEW.step='receive')+2*(NEW.step='mill'),
 revenue=revenue+30*(NEW.step='ship') WHERE id=1;
 -- Only an actual locally simulated transfer from the common time-clock to the
 -- machine frees that point for the inspector. No teleport, no official clock.
 UPDATE pop_pilot_scene_state SET seq=seq+1,body=NEW.walk_body WHERE NEW.walk_body IS NOT NULL AND pilot_id='trial-mfg-city1' AND epoch='synthetic.pop.mfg.city1.v1' AND local_id=NEW.worker AND cid=NEW.cid AND generation=NEW.generation AND seq+1=json_extract(NEW.walk_body,'$.seq');
 SELECT CASE WHEN NEW.walk_body IS NOT NULL AND changes()!=1 THEN RAISE(ABORT,'stale machine transfer') END;
 UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=world_ms+8000,motion_ms=motion_ms+8000 WHERE NEW.walk_body IS NOT NULL AND epoch_id='synthetic.pop.mfg.city1.v1';
END;
