-- World D1 only: independent microclasses and marks, no backfill.
CREATE TABLE IF NOT EXISTS xile_td_classes(
 id TEXT PRIMARY KEY,
 editor TEXT NOT NULL CHECK(length(editor)=64),
 title INTEGER NOT NULL CHECK(title BETWEEN 0 AND 5),
 plan TEXT NOT NULL CHECK(length(plan)=3 AND plan NOT GLOB '*[^0-5]*'),
 version INTEGER NOT NULL CHECK(version=1),
 opened INTEGER NOT NULL,
 closed INTEGER CHECK(closed IS NULL OR closed>=opened),
 pupils INTEGER NOT NULL DEFAULT 0 CHECK(pupils>=0),
 hits0 INTEGER NOT NULL DEFAULT 0 CHECK(hits0 BETWEEN 0 AND pupils),
 hits1 INTEGER NOT NULL DEFAULT 0 CHECK(hits1 BETWEEN 0 AND pupils),
 hits2 INTEGER NOT NULL DEFAULT 0 CHECK(hits2 BETWEEN 0 AND pupils)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_td_one_room ON xile_td_classes(editor) WHERE closed IS NULL;
CREATE INDEX IF NOT EXISTS xile_td_open ON xile_td_classes(opened DESC,id) WHERE closed IS NULL;
CREATE INDEX IF NOT EXISTS xile_td_owner ON xile_td_classes(editor,opened DESC,id);
CREATE TABLE IF NOT EXISTS xile_td_events(
 seq INTEGER PRIMARY KEY,
 actor TEXT NOT NULL CHECK(length(actor)=64),
 request TEXT NOT NULL,
 proof TEXT NOT NULL CHECK(length(proof)=64),
 course TEXT NOT NULL,
 op TEXT NOT NULL CHECK(op IN ('publish','withdraw','submit')),
 title INTEGER,
 plan TEXT,
 answers TEXT,
 marks TEXT,
 world_ms INTEGER NOT NULL,
 server_ms INTEGER NOT NULL,
 UNIQUE(actor,request),
 CHECK(op<>'submit' OR (answers IS NOT NULL AND length(answers)=3 AND answers NOT GLOB '*[^0-2]*'
     AND marks IS NOT NULL AND length(marks)=3 AND marks NOT GLOB '*[^01]*'))
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_td_once ON xile_td_events(course,actor) WHERE op='submit';
CREATE INDEX IF NOT EXISTS xile_td_limit ON xile_td_events(actor,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_td_history ON xile_td_events(actor,seq DESC) WHERE op='submit';
CREATE TRIGGER IF NOT EXISTS xile_td_apply
AFTER INSERT ON xile_td_events
BEGIN
 INSERT INTO xile_td_classes(id,editor,title,plan,version,opened)
   SELECT NEW.course,NEW.actor,NEW.title,NEW.plan,1,NEW.world_ms WHERE NEW.op='publish';
 UPDATE xile_td_classes SET closed=NEW.world_ms WHERE NEW.op='withdraw' AND id=NEW.course AND editor=NEW.actor AND closed IS NULL;
 UPDATE xile_td_classes SET pupils=pupils+1,hits0=hits0+substr(NEW.marks,1,1),hits1=hits1+substr(NEW.marks,2,1),hits2=hits2+substr(NEW.marks,3,1)
   WHERE NEW.op='submit' AND id=NEW.course AND editor<>NEW.actor AND closed IS NULL;
END;
