-- XILE_WORLD_DB. Requires city-notices and world-clock. No votes, free text or account fields.
CREATE TABLE IF NOT EXISTS xile_ph47_meeting (
 id TEXT PRIMARY KEY CHECK(length(id)=36),
 ticket TEXT NOT NULL UNIQUE REFERENCES xile_notice_tickets(id),
 opened INTEGER NOT NULL,
 cutoff INTEGER NOT NULL CHECK(cutoff=opened+86400000),
 support INTEGER NOT NULL DEFAULT 0 CHECK(support>=0),
 scope INTEGER NOT NULL DEFAULT 0 CHECK(scope>=0),
 cost INTEGER NOT NULL DEFAULT 0 CHECK(cost>=0),
 issue INTEGER NOT NULL DEFAULT 0 CHECK(issue>=0),
 reply INTEGER NOT NULL DEFAULT 0 CHECK(reply>=0),
 missing INTEGER NOT NULL DEFAULT 0 CHECK(missing>=0),
 CHECK(support+scope+cost=issue+reply+missing)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_ph47_recent ON xile_ph47_meeting(opened DESC,id);
CREATE TABLE IF NOT EXISTS xile_ph47_opinion (
 meeting TEXT NOT NULL REFERENCES xile_ph47_meeting(id),
 actor TEXT NOT NULL CHECK(length(actor)=64),
 position TEXT NOT NULL CHECK(position IN ('support','scope','cost')),
 basis TEXT NOT NULL CHECK(basis IN ('issue','reply','missing')),
 revision INTEGER NOT NULL CHECK(revision>0),
 updated INTEGER NOT NULL,
 PRIMARY KEY(meeting,actor)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ph47_action (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 key_hash TEXT NOT NULL CHECK(length(key_hash)=64),
 intent TEXT NOT NULL CHECK(length(intent)=64),
 meeting TEXT NOT NULL CHECK(length(meeting)=36),
 ticket TEXT CHECK(ticket IS NULL OR length(ticket)=36),
 position TEXT CHECK(position IN ('support','scope','cost')),
 basis TEXT CHECK(basis IN ('issue','reply','missing')),
 prev INTEGER NOT NULL CHECK(prev BETWEEN 0 AND 19),
 world_ms INTEGER NOT NULL,
 server_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,key_hash),
 CHECK((ticket IS NULL AND position IS NOT NULL AND basis IS NOT NULL) OR
  (ticket IS NOT NULL AND position IS NULL AND basis IS NULL AND prev=0))
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_ph47_rate ON xile_ph47_action(actor,server_ms DESC);
CREATE TRIGGER IF NOT EXISTS xile_ph47_apply AFTER INSERT ON xile_ph47_action
BEGIN
 SELECT CASE WHEN (SELECT COUNT(*) FROM (SELECT 1 FROM xile_ph47_action
 WHERE actor=NEW.actor AND server_ms>NEW.server_ms-60000 LIMIT 13))>12 THEN RAISE(ABORT,'ph-rate') END;
 INSERT INTO xile_ph47_meeting(id,ticket,opened,cutoff)
 SELECT NEW.meeting,t.id,NEW.world_ms,NEW.world_ms+86400000 FROM xile_notice_tickets t
 WHERE t.id=NEW.ticket AND t.stage='adopt' AND t.owner=NEW.actor AND t.ended<=NEW.world_ms
   AND NOT EXISTS(SELECT 1 FROM xile_ph47_meeting m WHERE m.ticket=t.id);
 SELECT CASE WHEN NEW.ticket IS NOT NULL AND changes()<>1 THEN RAISE(ABORT,'ph-conflict') END;
 SELECT CASE WHEN NEW.ticket IS NULL AND NOT EXISTS(
   SELECT 1 FROM xile_ph47_meeting m LEFT JOIN xile_ph47_opinion p ON p.meeting=m.id AND p.actor=NEW.actor
   WHERE m.id=NEW.meeting AND m.opened<=NEW.world_ms AND m.cutoff>NEW.world_ms AND COALESCE(p.revision,0)=NEW.prev
    AND COALESCE(p.updated,m.opened)<=NEW.world_ms AND (p.revision IS NULL OR p.position<>NEW.position OR p.basis<>NEW.basis)
 ) THEN RAISE(ABORT,'ph-conflict') END;
 INSERT INTO xile_ph47_opinion(meeting,actor,position,basis,revision,updated)
 SELECT NEW.meeting,NEW.actor,NEW.position,NEW.basis,NEW.prev+1,NEW.world_ms WHERE NEW.ticket IS NULL
 ON CONFLICT(meeting,actor) DO UPDATE SET position=excluded.position,basis=excluded.basis,revision=excluded.revision,updated=excluded.updated;
END;
CREATE TRIGGER IF NOT EXISTS xile_ph47_first AFTER INSERT ON xile_ph47_opinion
BEGIN
 UPDATE xile_ph47_meeting SET
  support=support+(NEW.position='support'),scope=scope+(NEW.position='scope'),cost=cost+(NEW.position='cost'),
  issue=issue+(NEW.basis='issue'),reply=reply+(NEW.basis='reply'),missing=missing+(NEW.basis='missing')
 WHERE id=NEW.meeting;
END;
CREATE TRIGGER IF NOT EXISTS xile_ph47_revise AFTER UPDATE ON xile_ph47_opinion
BEGIN
 UPDATE xile_ph47_meeting SET
  support=support+(NEW.position='support')-(OLD.position='support'),
  scope=scope+(NEW.position='scope')-(OLD.position='scope'),
  cost=cost+(NEW.position='cost')-(OLD.position='cost'),
  issue=issue+(NEW.basis='issue')-(OLD.basis='issue'),
  reply=reply+(NEW.basis='reply')-(OLD.basis='reply'),
  missing=missing+(NEW.basis='missing')-(OLD.basis='missing')
 WHERE id=NEW.meeting;
END;
