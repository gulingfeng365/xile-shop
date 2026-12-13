-- XILE_WORLD_DB, only after world-clock and workshop. No mutation of existing handovers.
CREATE INDEX IF NOT EXISTS xile_md47_transfer ON xile_workshop_actions(item,expected_version,op,actor);
CREATE INDEX IF NOT EXISTS xile_md47_recent ON xile_workshop_actions(actor,world_ms DESC,item DESC,expected_version DESC,op)
 WHERE op IN ('offer','accept');
CREATE TABLE IF NOT EXISTS xile_md47_cases (
 item TEXT NOT NULL,
 revision INTEGER NOT NULL,
 applicant TEXT NOT NULL,
 respondent TEXT NOT NULL CHECK(applicant<>respondent),
 opened INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('ask','agree','decline','withdraw')),
 closed INTEGER,
 PRIMARY KEY(item,revision),
 CHECK((status='ask')=(closed IS NULL)),
 CHECK(closed IS NULL OR closed>=opened)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_md47_received ON xile_md47_cases(respondent,opened DESC,item DESC,revision DESC);
CREATE INDEX IF NOT EXISTS xile_md47_sent ON xile_md47_cases(applicant,opened DESC,item DESC,revision DESC);
CREATE INDEX IF NOT EXISTS xile_md47_pending ON xile_md47_cases(respondent,opened,item,revision) WHERE status='ask';
CREATE INDEX IF NOT EXISTS xile_md47_outgoing ON xile_md47_cases(applicant,opened,item,revision) WHERE status='ask';
CREATE TABLE IF NOT EXISTS xile_md47_log (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 request_key TEXT NOT NULL CHECK(length(request_key)=64),
 item TEXT NOT NULL CHECK(length(item)=36),
 revision INTEGER NOT NULL CHECK(revision>=2),
 action TEXT NOT NULL CHECK(action IN ('ask','agree','decline','withdraw')),
 world_ms INTEGER NOT NULL,
 server_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,request_key)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_md47_rate ON xile_md47_log(actor,server_ms DESC);
CREATE TRIGGER IF NOT EXISTS xile_md47_apply AFTER INSERT ON xile_md47_log
BEGIN
 SELECT CASE WHEN (SELECT COUNT(*) FROM (SELECT 1 FROM xile_md47_log
   WHERE actor=NEW.actor AND server_ms>NEW.server_ms-60000 LIMIT 13))>12 THEN RAISE(ABORT,'md47-rate') END;
 -- Only the two participants in this exact accepted revision may open a case.
 INSERT INTO xile_md47_cases(item,revision,applicant,respondent,opened,status)
 SELECT NEW.item,NEW.revision,NEW.actor,CASE WHEN a.actor=NEW.actor THEN o.actor ELSE a.actor END,NEW.world_ms,'ask'
 FROM xile_workshop_actions a JOIN xile_workshop_actions o ON o.item=a.item AND o.expected_version=a.expected_version-1 AND o.op='offer'
 WHERE NEW.action='ask' AND a.item=NEW.item AND a.expected_version=NEW.revision AND a.op='accept'
  AND a.actor<>o.actor AND NEW.actor IN (o.actor,a.actor) AND a.world_ms<=NEW.world_ms
  AND NOT EXISTS(SELECT 1 FROM xile_md47_cases WHERE item=NEW.item AND revision=NEW.revision);
 SELECT CASE WHEN NEW.action='ask' AND changes()<>1 THEN RAISE(ABORT,'md47-unavailable') END;
 UPDATE xile_md47_cases SET closed=NEW.world_ms,status=NEW.action
 WHERE item=NEW.item AND revision=NEW.revision AND status='ask' AND opened<=NEW.world_ms AND (
  (NEW.action='withdraw' AND applicant=NEW.actor) OR (NEW.action IN ('agree','decline') AND respondent=NEW.actor)
 );
 SELECT CASE WHEN NEW.action<>'ask' AND changes()<>1 THEN RAISE(ABORT,'md47-unavailable') END;
END;
