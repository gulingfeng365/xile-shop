-- XILE_WORLD_DB • additive. Every accepted action appends one event.
-- Ticket projection updates in the same statement. Do not install in the account DB.
CREATE TABLE IF NOT EXISTS xile_notice_tickets (
 id TEXT PRIMARY KEY CHECK(length(id)=36),
 owner TEXT NOT NULL CHECK(length(owner)=64),
 issue TEXT NOT NULL CHECK(issue IN ('platform','interchange','leaves','bench','slope','crossing')),
 stage TEXT NOT NULL CHECK(stage IN ('file','offer','withdraw','adopt','decline')),
 opened INTEGER NOT NULL,
 helper TEXT CHECK(length(helper)=64 AND helper<>owner),
 plan INTEGER CHECK(plan IN (0,1)),
 offered INTEGER,
 ended INTEGER,
 CHECK((stage IN ('file','withdraw') AND helper IS NULL AND plan IS NULL AND offered IS NULL)
    OR (stage IN ('offer','adopt','decline') AND helper IS NOT NULL AND plan IS NOT NULL AND offered IS NOT NULL AND offered>=opened)),
 CHECK((stage IN ('file','offer') AND ended IS NULL)
    OR (stage IN ('withdraw','adopt','decline') AND ended IS NOT NULL AND ended>=COALESCE(offered,opened)))
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_notice_active ON xile_notice_tickets(owner,issue) WHERE ended IS NULL;
CREATE INDEX IF NOT EXISTS xile_notice_public ON xile_notice_tickets(stage,ended DESC,opened,id);
CREATE INDEX IF NOT EXISTS xile_notice_mine ON xile_notice_tickets(owner,(ended IS NULL) DESC,opened DESC,id);
CREATE INDEX IF NOT EXISTS xile_notice_assisted ON xile_notice_tickets(helper,offered DESC,id) WHERE helper IS NOT NULL;
CREATE TABLE IF NOT EXISTS xile_notice_events (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 proof TEXT NOT NULL CHECK(length(proof)=64),
 ticket TEXT NOT NULL CHECK(length(ticket)=36),
 verb TEXT NOT NULL CHECK(verb IN ('file','offer','withdraw','adopt','decline')),
 issue TEXT NOT NULL,
 plan INTEGER,
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
 server_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,receipt),
 UNIQUE(ticket,verb),
 CHECK((verb='offer' AND plan IS NOT NULL AND plan IN (0,1)) OR (verb<>'offer' AND plan IS NULL))
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_notice_rate ON xile_notice_events(actor,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_notice_window ON xile_notice_events(actor,verb,world_ms DESC);
CREATE TRIGGER IF NOT EXISTS xile_notice_project
AFTER INSERT ON xile_notice_events
BEGIN
 INSERT INTO xile_notice_tickets(id,owner,issue,stage,opened)
 SELECT NEW.ticket,NEW.actor,NEW.issue,'file',NEW.world_ms WHERE NEW.verb='file';
 UPDATE xile_notice_tickets SET stage='offer',helper=NEW.actor,plan=NEW.plan,offered=NEW.world_ms
 WHERE id=NEW.ticket AND NEW.verb='offer' AND stage='file' AND owner<>NEW.actor AND issue=NEW.issue;
 UPDATE xile_notice_tickets SET stage=NEW.verb,ended=NEW.world_ms
 WHERE id=NEW.ticket AND owner=NEW.actor AND issue=NEW.issue
 AND ((stage='file' AND NEW.verb='withdraw') OR (stage='offer' AND NEW.verb IN ('adopt','decline')));
 SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM xile_notice_tickets t
 WHERE t.id=NEW.ticket AND t.stage=NEW.verb AND t.issue=NEW.issue
 AND (CASE WHEN NEW.verb='offer' THEN t.helper ELSE t.owner END)=NEW.actor)
 THEN RAISE(ABORT,'Notice transition rejected') END;
END;
