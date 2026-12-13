-- XILE_WORLD_DB only. Petition signatures do not confer any public office or ballot.
CREATE TABLE IF NOT EXISTS xile_cp_files(
 id TEXT PRIMARY KEY,
 topic INTEGER NOT NULL CHECK(topic BETWEEN 0 AND 5),
 scope INTEGER NOT NULL CHECK(scope IN (0,1)),
 threshold INTEGER NOT NULL CHECK((scope=0 AND threshold=3) OR (scope=1 AND threshold=5)),
 opened INTEGER NOT NULL,
 closes INTEGER NOT NULL CHECK(closes=opened+259200000),
 sent INTEGER,
 receipt TEXT UNIQUE,
 CHECK((sent IS NULL AND receipt IS NULL) OR (receipt IS NOT NULL AND sent IS NOT NULL AND opened<=sent AND sent<closes))
) STRICT;
CREATE INDEX IF NOT EXISTS xile_cp_recent ON xile_cp_files(topic,scope,opened DESC);
CREATE INDEX IF NOT EXISTS xile_cp_queue ON xile_cp_files(sent DESC,id) WHERE sent IS NOT NULL;
CREATE TABLE IF NOT EXISTS xile_cp_signatures(
 file TEXT NOT NULL REFERENCES xile_cp_files(id),
 actor TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>=1),
 active INTEGER NOT NULL CHECK(active IN (0,1)),
 PRIMARY KEY(file,actor)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_cp_sign_count ON xile_cp_signatures(file) WHERE active=1;
CREATE TABLE IF NOT EXISTS xile_cp_events(
 actor TEXT NOT NULL, nonce TEXT NOT NULL, intent TEXT NOT NULL,
 op TEXT NOT NULL CHECK(op IN ('open','sign','retract')),
 file TEXT NOT NULL, world INTEGER NOT NULL, realtime INTEGER NOT NULL, day INTEGER NOT NULL,
 topic INTEGER, scope INTEGER, stamp TEXT,
 PRIMARY KEY(actor,nonce)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_cp_daily ON xile_cp_events(actor,day) WHERE op='open';
CREATE INDEX IF NOT EXISTS xile_cp_rate ON xile_cp_events(actor,realtime DESC);
CREATE INDEX IF NOT EXISTS xile_cp_origin ON xile_cp_events(file,actor) WHERE op='open';
CREATE TRIGGER IF NOT EXISTS xile_cp_apply
AFTER INSERT ON xile_cp_events
BEGIN
 INSERT INTO xile_cp_files(id,topic,scope,threshold,opened,closes)
   SELECT NEW.file,NEW.topic,NEW.scope,CASE NEW.scope WHEN 0 THEN 3 ELSE 5 END,NEW.world,NEW.world+259200000
   WHERE NEW.op='open';
 INSERT INTO xile_cp_signatures(file,actor,revision,active)
   SELECT NEW.file,NEW.actor,1,1 WHERE NEW.op='sign'
   ON CONFLICT(file,actor) DO UPDATE SET revision=revision+1, active=1;
 UPDATE xile_cp_signatures SET revision=revision+1,active=0
   WHERE NEW.op='retract' AND file=NEW.file AND actor=NEW.actor;
 UPDATE xile_cp_files SET sent=NEW.world,receipt=NEW.stamp
   WHERE NEW.op='sign' AND id=NEW.file AND sent IS NULL
     AND threshold=(SELECT COUNT(*) FROM xile_cp_signatures WHERE file=NEW.file AND active=1);
END;
