-- #1086 proposed same-canonical-D1 queue. Never apply without the formal owner grant.
-- Does not create people, employment, care/stock, bank, clock or receipt records.
CREATE TABLE IF NOT EXISTS clinic_queue_heads(
 firm INTEGER PRIMARY KEY CHECK(firm>=4 AND firm<756 AND firm%12=4),
 revision INTEGER NOT NULL CHECK(revision>=0), serial INTEGER NOT NULL CHECK(serial>=0)
);
CREATE TABLE IF NOT EXISTS clinic_queue_tickets(
 firm INTEGER NOT NULL, ticket INTEGER NOT NULL CHECK(ticket>0),
 actor TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation>=1),
 status TEXT NOT NULL CHECK(status IN ('waiting','called','cancelled','expired','completed','invalidated')),
 revision INTEGER NOT NULL CHECK(revision>=0),
 registered_ms INTEGER NOT NULL, expires_ms INTEGER NOT NULL,
 called_ms INTEGER, provider_actor TEXT, provider_cid TEXT, provider_generation INTEGER, provider_role INTEGER,
 care_request TEXT, completed_ms INTEGER,
 PRIMARY KEY(firm,ticket), FOREIGN KEY(firm) REFERENCES clinic_queue_heads(firm)
);
CREATE UNIQUE INDEX IF NOT EXISTS clinic_queue_one_active_patient ON clinic_queue_tickets(actor,cid,generation)
 WHERE status IN ('waiting','called');
CREATE UNIQUE INDEX IF NOT EXISTS clinic_queue_one_active_provider ON clinic_queue_tickets(provider_actor,provider_cid,provider_generation)
 WHERE status='called';
CREATE INDEX IF NOT EXISTS clinic_queue_fifo ON clinic_queue_tickets(firm,status,ticket);
CREATE INDEX IF NOT EXISTS clinic_queue_own ON clinic_queue_tickets(actor,cid,generation,firm,ticket DESC);
CREATE TABLE IF NOT EXISTS clinic_queue_receipts(
 actor TEXT NOT NULL, request_id TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL,
 firm INTEGER NOT NULL, command TEXT NOT NULL, result TEXT NOT NULL, revision INTEGER NOT NULL,
 world_version INTEGER NOT NULL, world_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,request_id)
);
CREATE TRIGGER IF NOT EXISTS clinic_queue_guard BEFORE INSERT ON clinic_queue_receipts BEGIN
 SELECT RAISE(ABORT,'clinic_queue_world_conflict') WHERE NOT EXISTS(
   SELECT 1 FROM society_world WHERE singleton=1 AND version=NEW.world_version
       AND json_extract(body,'$.now')=NEW.world_ms
 );
 SELECT RAISE(ABORT,'clinic_queue_revision_conflict') WHERE NOT EXISTS(
   SELECT 1 FROM clinic_queue_heads WHERE firm=NEW.firm AND revision+1=NEW.revision
 );
END;

-- Provider identity is not in the public legacy clinic receipt. This link
-- must be inserted *in the original canonical care transaction*, after the
-- original receipt but before that transaction increments society_world.
CREATE TABLE IF NOT EXISTS clinic_queue_care_links(
 firm INTEGER NOT NULL,ticket INTEGER NOT NULL,actor TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 request_id TEXT NOT NULL,provider_actor TEXT NOT NULL,provider_cid TEXT NOT NULL,provider_generation INTEGER NOT NULL,
 provider_role INTEGER NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,
 PRIMARY KEY(firm,ticket),UNIQUE(actor,request_id),
 FOREIGN KEY(firm,ticket) REFERENCES clinic_queue_tickets(firm,ticket)
);
CREATE TRIGGER IF NOT EXISTS clinic_queue_care_link_guard BEFORE INSERT ON clinic_queue_care_links BEGIN
 SELECT RAISE(ABORT,'clinic_queue_care_link_conflict') WHERE NOT EXISTS(
 SELECT 1 FROM clinic_queue_tickets t JOIN society_world w ON w.singleton=1
 JOIN society_receipts r ON r.actor=NEW.actor AND r.request_id=NEW.request_id
 WHERE t.firm=NEW.firm AND t.ticket=NEW.ticket AND t.actor=NEW.actor AND t.cid=NEW.cid AND t.generation=NEW.generation
 AND t.status='called' AND t.care_request=NEW.request_id AND t.provider_actor=NEW.provider_actor
 AND t.provider_cid=NEW.provider_cid AND t.provider_generation=NEW.provider_generation AND t.provider_role=NEW.provider_role
 AND t.called_ms<=NEW.world_ms AND t.expires_ms>NEW.world_ms AND w.version+1=NEW.world_version
 AND json_extract(w.body,'$.now')=NEW.world_ms AND r.version=NEW.world_version AND r.world_ms=NEW.world_ms AND r.delta=-12
 AND json_extract(r.command,'$.type')='clinic' AND json_extract(r.command,'$.firm')=NEW.firm AND json_extract(r.command,'$.request')=NEW.request_id
 );
END;
