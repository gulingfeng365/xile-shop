-- M47 gallery room, XILE_WORLD_DB only. V1 deterministic in-game scene specs.
CREATE TABLE IF NOT EXISTS xile_gallery_photos (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id)=36),
  owner TEXT NOT NULL CHECK(length(owner)=64),
  nonce TEXT NOT NULL CHECK(length(nonce)=36),
  scene TEXT CHECK(scene IN ('avenue','pier')),
  moment TEXT CHECK(moment IN ('noon','sunset','night')),
  grade TEXT CHECK(grade IN ('clear','print','mono')),
  pan INTEGER CHECK(typeof(pan)='integer' AND pan BETWEEN -100 AND 100 OR pan IS NULL),
  tilt INTEGER CHECK(typeof(tilt)='integer' AND tilt BETWEEN -100 AND 100 OR tilt IS NULL),
  focal INTEGER CHECK(typeof(focal)='integer' AND focal BETWEEN 24 AND 60 OR focal IS NULL),
  captured INTEGER NOT NULL CHECK(typeof(captured)='integer' AND captured>=0),
  theme TEXT CHECK(theme IN ('ordinary','lines','distance')),
  published INTEGER CHECK(published IS NULL OR (typeof(published)='integer' AND published>=captured)),
  withdrawn INTEGER CHECK(withdrawn IS NULL OR (typeof(withdrawn)='integer' AND published IS NOT NULL AND withdrawn>=published)),
  erased INTEGER CHECK(erased IS NULL OR (typeof(erased)='integer' AND erased>=COALESCE(withdrawn,captured))),
  CHECK ((erased IS NULL AND scene IS NOT NULL AND moment IS NOT NULL AND grade IS NOT NULL
    AND pan IS NOT NULL AND tilt IS NOT NULL AND focal IS NOT NULL AND (theme IS NULL)=(published IS NULL))
    OR (erased IS NOT NULL AND scene IS NULL AND moment IS NULL AND grade IS NULL
    AND pan IS NULL AND tilt IS NULL AND focal IS NULL AND theme IS NULL AND (published IS NULL OR withdrawn IS NOT NULL))),
  UNIQUE(owner,nonce)
);
CREATE INDEX IF NOT EXISTS xile_gallery_private ON xile_gallery_photos(owner,captured DESC,id) WHERE erased IS NULL;
CREATE INDEX IF NOT EXISTS xile_gallery_daily ON xile_gallery_photos(owner,captured DESC);
CREATE UNIQUE INDEX IF NOT EXISTS xile_gallery_one_slot ON xile_gallery_photos(owner) WHERE published IS NOT NULL AND withdrawn IS NULL;
CREATE INDEX IF NOT EXISTS xile_gallery_show ON xile_gallery_photos(published DESC,id) WHERE published IS NOT NULL AND withdrawn IS NULL;
CREATE TRIGGER IF NOT EXISTS xile_gallery_guard_new
BEFORE INSERT ON xile_gallery_photos
WHEN NEW.published IS NOT NULL OR NEW.erased IS NOT NULL
  OR NOT EXISTS(SELECT 1 FROM xile_world_now WHERE world_ms=NEW.captured)
BEGIN
  SELECT RAISE(ABORT,'invalid shutter');
END;
CREATE TRIGGER IF NOT EXISTS xile_gallery_guard_change
BEFORE UPDATE ON xile_gallery_photos
WHEN NEW.owner IS NOT OLD.owner OR NEW.id IS NOT OLD.id OR NEW.nonce IS NOT OLD.nonce
  OR NEW.captured IS NOT OLD.captured OR OLD.erased IS NOT NULL
  OR NOT EXISTS (SELECT 1 FROM xile_world_now WHERE
    (NEW.erased=world_ms AND NEW.published IS OLD.published AND NEW.withdrawn IS OLD.withdrawn)
    OR (NEW.erased IS NULL AND NEW.scene IS OLD.scene AND NEW.moment IS OLD.moment AND NEW.grade IS OLD.grade
      AND NEW.pan IS OLD.pan AND NEW.tilt IS OLD.tilt AND NEW.focal IS OLD.focal
      AND ((OLD.published IS NULL AND NEW.published=world_ms AND NEW.withdrawn IS NULL)
      OR (NEW.published IS OLD.published AND NEW.theme IS OLD.theme AND OLD.withdrawn IS NULL AND NEW.withdrawn=world_ms))))
BEGIN
  SELECT RAISE(ABORT,'invalid gallery transition');
END;
CREATE TRIGGER IF NOT EXISTS xile_gallery_floor_capture
AFTER INSERT ON xile_gallery_photos
BEGIN
  UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now) WHERE singleton=1;
END;
CREATE TRIGGER IF NOT EXISTS xile_gallery_floor_curate
AFTER UPDATE ON xile_gallery_photos
BEGIN
  UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now) WHERE singleton=1;
END;
