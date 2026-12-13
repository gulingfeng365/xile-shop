-- XILE_WORLD_DB only. Source rows are read-only, immutable bulletin references.
CREATE TABLE IF NOT EXISTS xile_news_posts(
 id TEXT PRIMARY KEY CHECK(length(id)=36),
 author TEXT NOT NULL CHECK(length(author)=64),
 kind TEXT NOT NULL CHECK(kind IN ('gather','notice','route')),
 source_id TEXT NOT NULL CHECK(length(source_id) BETWEEN 3 AND 64),
 mark TEXT NOT NULL CHECK(mark IN ('brief','guide','local')),
 published INTEGER NOT NULL,
 removed INTEGER,
 version INTEGER NOT NULL CHECK(version>0)
) WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_news_open_source ON xile_news_posts(kind,source_id) WHERE removed IS NULL;
CREATE INDEX IF NOT EXISTS xile_news_active ON xile_news_posts(published DESC,id) WHERE removed IS NULL;
CREATE INDEX IF NOT EXISTS xile_news_person ON xile_news_posts(author,published DESC,id);
CREATE TABLE IF NOT EXISTS xile_news_receipts(
 actor TEXT NOT NULL CHECK(length(actor)=64), nonce TEXT NOT NULL CHECK(length(nonce)=64), proof TEXT NOT NULL CHECK(length(proof)=64),
 post_id TEXT NOT NULL CHECK(length(post_id)=36),
 command TEXT NOT NULL CHECK(command IN ('publish','withdraw')),
 source_kind TEXT, source_id TEXT, mark TEXT, wanted_version INTEGER,
 world_ms INTEGER NOT NULL, world_day INTEGER NOT NULL, real_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,nonce),
 CHECK((command='publish' AND source_kind IS NOT NULL AND source_id IS NOT NULL AND mark IS NOT NULL AND wanted_version IS NULL)
    OR (command='withdraw' AND source_kind IS NULL AND source_id IS NULL AND mark IS NULL AND wanted_version IS NOT NULL))
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_news_daily ON xile_news_receipts(actor,world_day,command);
CREATE INDEX IF NOT EXISTS xile_news_rate ON xile_news_receipts(actor,real_ms DESC);
CREATE TRIGGER IF NOT EXISTS xile_news_gate
BEFORE INSERT ON xile_news_receipts
BEGIN
 SELECT CASE WHEN (
  SELECT count(*) FROM (SELECT 1 FROM xile_news_receipts WHERE actor=NEW.actor AND real_ms>NEW.real_ms-60000 LIMIT 12)
 )>=12 THEN RAISE(ABORT,'news-rate') END;
 SELECT CASE WHEN NEW.command='publish' AND (
  (SELECT COUNT(*) FROM xile_news_receipts WHERE actor=NEW.actor AND world_day=NEW.world_day AND command='publish')>=3
  OR EXISTS(SELECT 1 FROM xile_news_posts WHERE kind=NEW.source_kind AND source_id=NEW.source_id AND removed IS NULL)
  OR NOT (
   NEW.source_kind='gather' AND EXISTS(SELECT 1 FROM xile_gather_events WHERE id=NEW.source_id AND cancelled=0 AND end_ms>=NEW.world_ms-604800000)
   OR NEW.source_kind='notice' AND EXISTS(SELECT 1 FROM xile_notice_tickets WHERE id=NEW.source_id AND stage='adopt' AND ended>=NEW.world_ms-604800000)
   OR NEW.source_kind='route' AND EXISTS(SELECT 1 FROM xile_jobs_events WHERE route_key=NEW.source_id AND route_key IS NOT NULL AND action='catalogue' AND world_ms>=NEW.world_ms-604800000)
  )
 ) THEN RAISE(ABORT,'news-publish') END;
 SELECT CASE WHEN NEW.command='withdraw' AND NOT EXISTS(
  SELECT 1 FROM xile_news_posts WHERE id=NEW.post_id AND author=NEW.actor AND version=NEW.wanted_version AND removed IS NULL
 ) THEN RAISE(ABORT,'news-withdraw') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_news_write
AFTER INSERT ON xile_news_receipts
BEGIN
 INSERT INTO xile_news_posts(id,author,kind,source_id,mark,published,version)
  SELECT NEW.post_id,NEW.actor,NEW.source_kind,NEW.source_id,NEW.mark,NEW.world_ms,1 WHERE NEW.command='publish';
 UPDATE xile_news_posts SET removed=NEW.world_ms,version=version+1
   WHERE id=NEW.post_id AND author=NEW.actor AND NEW.command='withdraw';
END;
