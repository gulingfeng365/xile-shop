-- Additive. Requires the website sessions and Youdan Bank schema.
CREATE TABLE IF NOT EXISTS society_world(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 version INTEGER NOT NULL, body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS society_receipts(
 actor TEXT NOT NULL, request_id TEXT NOT NULL, command TEXT NOT NULL,
 delta INTEGER NOT NULL, version INTEGER NOT NULL, world_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,request_id)
);
CREATE TRIGGER IF NOT EXISTS society_guard BEFORE INSERT ON society_receipts
BEGIN
 SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version !=
  COALESCE((SELECT version FROM society_world WHERE singleton=1),0)+1;
 SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS
  (SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0
    AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991);
END;
CREATE TRIGGER IF NOT EXISTS society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0
BEGIN
 UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor;
END;
CREATE INDEX IF NOT EXISTS society_bank_history ON society_receipts(actor,version DESC) WHERE delta!=0;

-- Version 2. Legacy snapshots are promoted atomically on the first write.
CREATE TABLE IF NOT EXISTS society_entities(
 kind TEXT NOT NULL, entity_id TEXT NOT NULL, revision INTEGER NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(kind,entity_id)
);
CREATE INDEX IF NOT EXISTS society_changes ON society_entities(revision);
CREATE TABLE IF NOT EXISTS society_presence(
 actor TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 alias TEXT NOT NULL UNIQUE, room TEXT NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,
 vehicle INTEGER NOT NULL, seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS society_nearby ON society_presence(room,x,y,seen);

-- Separate visual state permits upgrades without invalidating active sessions.
CREATE TABLE IF NOT EXISTS society_outfits(
 actor TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 detail TEXT NOT NULL CHECK(json_valid(detail))
);
