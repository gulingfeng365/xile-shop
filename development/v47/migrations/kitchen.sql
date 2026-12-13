-- Apply only to XILE_WORLD_DB after the canonical world-clock migration.
-- A batch is both a ration debit and the creation receipt. No wallet, no items.
CREATE TABLE IF NOT EXISTS xile_kitchen_pots (
  dish TEXT PRIMARY KEY CHECK(length(dish)=36),
  chef TEXT NOT NULL CHECK(length(chef)=64),
  start_key TEXT NOT NULL CHECK(length(start_key)=64),
  fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64),
  day INTEGER NOT NULL CHECK(day>=0),
  recipe TEXT NOT NULL CHECK(recipe IN ('noodleTomato','riceMushroom','noodleMushroom','riceTomato')),
  grain TEXT NOT NULL CHECK(grain IN ('rice','noodle')),
  side TEXT NOT NULL CHECK(side IN ('tomato','mushroom')),
  cut TEXT NOT NULL CHECK(cut IN ('slice','dice')),
  vessel TEXT NOT NULL CHECK(vessel IN ('soup','pan')),
  heat TEXT NOT NULL CHECK(heat IN ('low','high')),
  minutes INTEGER NOT NULL CHECK(minutes IN (4,8,12)),
  started INTEGER NOT NULL CHECK(started>=0),
  ready INTEGER NOT NULL CHECK(ready=started+minutes*60000),
  offered INTEGER CHECK(offered IS NULL OR offered>=ready),
  offer_key TEXT UNIQUE CHECK(offer_key IS NULL OR length(offer_key)=64),
  diner TEXT CHECK(diner IS NULL OR length(diner)=64),
  served INTEGER CHECK(served IS NULL OR served>=coalesce(offered,ready)),
  serve_key TEXT UNIQUE CHECK(serve_key IS NULL OR length(serve_key)=64),
  CHECK((offered IS NULL)=(offer_key IS NULL)),
  CHECK((served IS NULL)=(diner IS NULL) AND (served IS NULL)=(serve_key IS NULL)),
  CHECK(diner IS NULL OR ((offered IS NULL)=(diner=chef))),
  UNIQUE(chef,start_key)
);
CREATE INDEX IF NOT EXISTS xile_kitchen_day ON xile_kitchen_pots(chef,day,grain,side);
CREATE INDEX IF NOT EXISTS xile_kitchen_mine ON xile_kitchen_pots(chef,started DESC);
CREATE UNIQUE INDEX IF NOT EXISTS xile_kitchen_single ON xile_kitchen_pots(chef) WHERE offered IS NULL AND served IS NULL;
CREATE INDEX IF NOT EXISTS xile_kitchen_shelf ON xile_kitchen_pots(offered,dish) WHERE offered IS NOT NULL AND served IS NULL;
CREATE INDEX IF NOT EXISTS xile_kitchen_received ON xile_kitchen_pots(diner,served DESC) WHERE diner IS NOT NULL AND chef<>diner;
CREATE INDEX IF NOT EXISTS xile_kitchen_waiting ON xile_kitchen_pots(chef) WHERE offered IS NOT NULL AND served IS NULL;
