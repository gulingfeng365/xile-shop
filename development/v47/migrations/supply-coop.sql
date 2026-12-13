-- XILE_WORLD_DB only. Prerequisite xile_world_now. A tray carries two seedlings.
CREATE TABLE IF NOT EXISTS xile_coop_steps (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 proof TEXT NOT NULL CHECK(length(proof)=64),
 action TEXT NOT NULL CHECK(action IN ('grow','send','plant')),
 lot TEXT NOT NULL CHECK(length(lot)=32),
 species TEXT NOT NULL CHECK(species IN ('daisy','iris','rose')),
 park TEXT CHECK(park IN ('river','square')),
 bed INTEGER CHECK(bed BETWEEN 1 AND 12),
 world_ms INTEGER NOT NULL,
 server_ms INTEGER NOT NULL,
 world_day INTEGER NOT NULL,
 PRIMARY KEY(actor,receipt),
 CHECK((action='grow' AND park IS NULL AND bed IS NULL) OR (action='send' AND park IS NOT NULL AND bed IS NULL)
 OR (action='plant' AND park IS NOT NULL AND bed IS NOT NULL))
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_coop_recent ON xile_coop_steps(actor,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_coop_today ON xile_coop_steps(actor,world_day,action);
CREATE TABLE IF NOT EXISTS xile_coop_trays (
 lot TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 species TEXT NOT NULL,
 started INTEGER NOT NULL,
 ready INTEGER NOT NULL,
 park TEXT,
 arrival INTEGER,
 units INTEGER NOT NULL CHECK(units BETWEEN 0 AND 2)
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_coop_one ON xile_coop_trays(owner) WHERE park IS NULL;
CREATE INDEX IF NOT EXISTS xile_coop_available ON xile_coop_trays(park,arrival,lot) WHERE units>0 AND park IS NOT NULL;
CREATE INDEX IF NOT EXISTS xile_coop_owned ON xile_coop_trays(owner,started DESC);
CREATE TABLE IF NOT EXISTS xile_coop_beds (
 park TEXT NOT NULL, bed INTEGER NOT NULL, lot TEXT NOT NULL, species TEXT NOT NULL,
 planted INTEGER NOT NULL, mature INTEGER NOT NULL, until_ms INTEGER NOT NULL, PRIMARY KEY(park,bed)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_coop_grow AFTER INSERT ON xile_coop_steps WHEN NEW.action='grow'
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_coop_trays WHERE owner=NEW.actor AND park IS NULL)
 OR (SELECT SUM(CASE species WHEN 'rose' THEN 3 WHEN 'daisy' THEN 2 ELSE 1 END)>6
 OR SUM(CASE species WHEN 'iris' THEN 3 WHEN 'daisy' THEN 1 ELSE 2 END)>6 OR COUNT(*)>3
 FROM xile_coop_steps WHERE actor=NEW.actor AND world_day=NEW.world_day AND action='grow')
 THEN RAISE(ABORT,'coop-seeds') END;
 INSERT INTO xile_coop_trays(lot,owner,species,started,ready,units)
 VALUES(NEW.lot,NEW.actor,NEW.species,NEW.world_ms,NEW.world_ms+CASE NEW.species WHEN 'daisy' THEN 120000 WHEN 'iris' THEN 240000 ELSE 360000 END,2);
END;
CREATE TRIGGER IF NOT EXISTS xile_coop_send AFTER INSERT ON xile_coop_steps WHEN NEW.action='send'
BEGIN
 SELECT CASE WHEN (SELECT COUNT(*) FROM xile_coop_trays WHERE park=NEW.park AND park IS NOT NULL AND units>0)>=12
 OR NOT EXISTS(SELECT 1 FROM xile_coop_trays WHERE lot=NEW.lot AND owner=NEW.actor AND park IS NULL AND ready<=NEW.world_ms AND species=NEW.species)
 THEN RAISE(ABORT,'coop-route') END;
 UPDATE xile_coop_trays SET park=NEW.park,arrival=NEW.world_ms+CASE NEW.park WHEN 'river' THEN 60000 ELSE 180000 END WHERE lot=NEW.lot;
END;
CREATE TRIGGER IF NOT EXISTS xile_coop_plant AFTER INSERT ON xile_coop_steps WHEN NEW.action='plant'
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_coop_trays WHERE lot=NEW.lot AND park=NEW.park AND species=NEW.species AND units>0 AND arrival<=NEW.world_ms)
 OR EXISTS(SELECT 1 FROM xile_coop_beds WHERE park=NEW.park AND bed=NEW.bed AND until_ms>NEW.world_ms)
 OR (SELECT COUNT(*) FROM xile_coop_steps WHERE actor=NEW.actor AND world_day=NEW.world_day AND action='plant')>6
 THEN RAISE(ABORT,'coop-bed') END;
 UPDATE xile_coop_trays SET units=units-1 WHERE lot=NEW.lot;
 INSERT INTO xile_coop_beds(park,bed,lot,species,planted,mature,until_ms)
 VALUES(NEW.park,NEW.bed,NEW.lot,NEW.species,NEW.world_ms,NEW.world_ms+180000,NEW.world_ms+28800000)
 ON CONFLICT(park,bed) DO UPDATE SET lot=excluded.lot,species=excluded.species,planted=excluded.planted,mature=excluded.mature,until_ms=excluded.until_ms;
END;
