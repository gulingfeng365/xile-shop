-- XILE_WORLD_DB only. Stationery and keepsakes are not paid shop items.
CREATE TABLE IF NOT EXISTS xile_workshop_items(
  id TEXT PRIMARY KEY CHECK(length(id)=36),
  owner TEXT NOT NULL CHECK(length(owner)=64),
  maker TEXT NOT NULL CHECK(length(maker)=64),
  recipe TEXT NOT NULL CHECK(recipe IN ('bookmark','sketchbook','postcard')),
  condition INTEGER NOT NULL CHECK(condition BETWEEN 1 AND 5),
  created INTEGER NOT NULL,
  version INTEGER NOT NULL CHECK(version>0),
  gift_code TEXT UNIQUE,
  gift_until INTEGER,
  CHECK((gift_code IS NULL)=(gift_until IS NULL))
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_workshop_owner ON xile_workshop_items(owner,created DESC,id);
CREATE TABLE IF NOT EXISTS xile_workshop_actions(
  actor TEXT NOT NULL CHECK(length(actor)=64),
  request_key TEXT NOT NULL CHECK(length(request_key)=64),
  fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64),
  op TEXT NOT NULL CHECK(op IN ('make','use','repair','offer','withdraw','accept')),
  item TEXT NOT NULL CHECK(length(item)=36),
  recipe TEXT CHECK(recipe IN ('bookmark','sketchbook','postcard')),
  materials INTEGER NOT NULL CHECK(materials BETWEEN 0 AND 3),
  expected_version INTEGER,
  issued_code TEXT CHECK(issued_code IS NULL OR length(issued_code)=36),
  game_day INTEGER NOT NULL,
  world_ms INTEGER NOT NULL,
  server_ms INTEGER NOT NULL,
  PRIMARY KEY(actor,request_key),
  CHECK((op='make')=(recipe IS NOT NULL)),
  CHECK((op='make')=(expected_version IS NULL)),
  CHECK((op='offer')=(issued_code IS NOT NULL)),
  CHECK((op IN ('make','repair'))=(materials>0))
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_workshop_action_quota ON xile_workshop_actions(actor,game_day,materials);
CREATE INDEX IF NOT EXISTS xile_workshop_action_rate ON xile_workshop_actions(actor,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_workshop_transfers ON xile_workshop_actions(item) WHERE op='accept';
CREATE INDEX IF NOT EXISTS xile_workshop_visible ON xile_workshop_actions(item,world_ms DESC,op DESC) WHERE op IN ('make','use','repair','accept');
CREATE TRIGGER IF NOT EXISTS xile_workshop_check
BEFORE INSERT ON xile_workshop_actions
BEGIN
 SELECT CASE WHEN (
   SELECT COUNT(*) FROM (SELECT 1 FROM xile_workshop_actions a
    WHERE a.actor=NEW.actor AND a.server_ms>NEW.server_ms-60000 LIMIT 15)
 )>=15 THEN RAISE(ABORT,'workshop-rate') END;
 SELECT CASE WHEN NEW.materials>0 AND
   NEW.materials+COALESCE((SELECT SUM(a.materials) FROM xile_workshop_actions a WHERE a.actor=NEW.actor AND a.game_day=NEW.game_day AND a.materials>0),0)>7
   THEN RAISE(ABORT,'workshop-material') END;
 SELECT CASE WHEN NEW.op='make' AND (SELECT count(*) FROM xile_workshop_items WHERE owner=NEW.actor)>=30 THEN RAISE(ABORT,'workshop-limit') END;
 SELECT CASE WHEN NEW.op='accept' AND (SELECT count(*) FROM xile_workshop_items WHERE owner=NEW.actor)>=30 THEN RAISE(ABORT,'workshop-limit') END;
 SELECT CASE WHEN NEW.op<>'make' AND NOT EXISTS(
   SELECT 1 FROM xile_workshop_items i WHERE i.id=NEW.item AND i.version=NEW.expected_version AND (
     (NEW.op='accept' AND i.owner<>NEW.actor AND i.gift_until>NEW.world_ms) OR
     (i.owner=NEW.actor AND (
       (NEW.op='withdraw' AND i.gift_code IS NOT NULL) OR
       ((i.gift_code IS NULL OR i.gift_until<=NEW.world_ms) AND
        ((NEW.op='use' AND i.condition>1) OR
         (NEW.op='repair' AND i.condition<5) OR NEW.op='offer'))
     ))
   )
 ) THEN RAISE(ABORT,'workshop-state') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_workshop_apply
AFTER INSERT ON xile_workshop_actions
BEGIN
 INSERT INTO xile_workshop_items(id,owner,maker,recipe,condition,created,version)
  SELECT NEW.item,NEW.actor,NEW.actor,NEW.recipe,5,NEW.world_ms,1 WHERE NEW.op='make';
 UPDATE xile_workshop_items SET
  owner=CASE WHEN NEW.op='accept' THEN NEW.actor ELSE owner END,
  condition=CASE NEW.op WHEN 'use' THEN condition-1 WHEN 'repair' THEN 5 ELSE condition END,
  version=version+1,
  gift_code=CASE WHEN NEW.op='offer' THEN NEW.issued_code ELSE NULL END,
  gift_until=CASE WHEN NEW.op='offer' THEN NEW.world_ms+86400000 ELSE NULL END
 WHERE id=NEW.item AND NEW.op<>'make';
END;
