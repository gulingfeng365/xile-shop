-- M47. G35 adapted to private account scope. Only XILE_WORLD_DB.
-- No life_person dependency, no gifts, no claims against a CID or a wallet.
CREATE TABLE IF NOT EXISTS xile_private_capsules (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id)=36),
  account TEXT NOT NULL CHECK(length(account)=64),
  request_id TEXT NOT NULL CHECK(length(request_id)=36),
  label TEXT,
  message TEXT,
  sealed_world_ms INTEGER NOT NULL CHECK(typeof(sealed_world_ms)='integer' AND sealed_world_ms>=0),
  unlock_world_ms INTEGER NOT NULL CHECK(typeof(unlock_world_ms)='integer' AND unlock_world_ms>sealed_world_ms AND unlock_world_ms<=253402271999999),
  opened_world_ms INTEGER CHECK(opened_world_ms IS NULL OR (typeof(opened_world_ms)='integer' AND opened_world_ms>=unlock_world_ms)),
  erased_world_ms INTEGER CHECK(erased_world_ms IS NULL OR (typeof(erased_world_ms)='integer' AND erased_world_ms>=coalesce(opened_world_ms,sealed_world_ms))),
  CHECK ((erased_world_ms IS NULL AND label IS NOT NULL AND message IS NOT NULL
     AND length(trim(label)) BETWEEN 1 AND 48 AND instr(label,char(0))=0
     AND length(trim(message)) BETWEEN 1 AND 2000 AND instr(message,char(0))=0)
     OR (erased_world_ms IS NOT NULL AND label IS NULL AND message IS NULL)),
  UNIQUE(account,request_id)
);
CREATE INDEX IF NOT EXISTS xile_private_capsules_recent ON xile_private_capsules(account,sealed_world_ms DESC);
CREATE INDEX IF NOT EXISTS xile_private_capsules_live ON xile_private_capsules(account,sealed_world_ms DESC,id) WHERE erased_world_ms IS NULL;
CREATE TRIGGER IF NOT EXISTS xile_private_capsules_seal_guard
BEFORE INSERT ON xile_private_capsules
WHEN NEW.opened_world_ms IS NOT NULL OR NEW.erased_world_ms IS NOT NULL
  OR NOT EXISTS(SELECT 1 FROM xile_world_now WHERE world_ms=NEW.sealed_world_ms)
BEGIN
  SELECT RAISE(ABORT,'invalid capsule seal');
END;
-- The only mutations are a single dated receipt and scrubbing both text fields.
CREATE TRIGGER IF NOT EXISTS xile_private_capsules_change_guard
BEFORE UPDATE ON xile_private_capsules
WHEN OLD.erased_world_ms IS NOT NULL OR NEW.id IS NOT OLD.id OR NEW.account IS NOT OLD.account
  OR NEW.request_id IS NOT OLD.request_id OR NEW.unlock_world_ms IS NOT OLD.unlock_world_ms
  OR NEW.sealed_world_ms IS NOT OLD.sealed_world_ms OR NOT EXISTS (
    SELECT 1 FROM xile_world_now WHERE
    (NEW.erased_world_ms=world_ms AND NEW.opened_world_ms IS OLD.opened_world_ms
      AND NEW.message IS NULL AND NEW.label IS NULL)
    OR (NEW.opened_world_ms=world_ms AND OLD.opened_world_ms IS NULL
      AND world_ms>=OLD.unlock_world_ms AND NEW.erased_world_ms IS NULL
      AND NEW.message IS OLD.message AND NEW.label IS OLD.label)
  )
BEGIN
  SELECT RAISE(ABORT,'invalid capsule transition');
END;
CREATE TRIGGER IF NOT EXISTS xile_private_capsules_commit_seal
AFTER INSERT ON xile_private_capsules
BEGIN
  UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now)
    WHERE singleton=1;
END;
CREATE TRIGGER IF NOT EXISTS xile_private_capsules_commit_change
AFTER UPDATE ON xile_private_capsules
BEGIN
  UPDATE xile_world_floor SET (server_ms,day_index)=(SELECT server_ms,day_index FROM xile_world_now)
    WHERE singleton=1;
END;
