
-- First-time immigration ledger for the fictional simulation, distinct from C38 reentry.
CREATE TABLE IF NOT EXISTS xile_civic_external_mobility (
 sequence INTEGER PRIMARY KEY,
 event_id TEXT NOT NULL UNIQUE CHECK(length(event_id) BETWEEN 1 AND 120),
 subject TEXT NOT NULL CHECK(length(subject) BETWEEN 12 AND 140 AND subject LIKE 'external:%'),
 kind TEXT NOT NULL CHECK(kind IN ('arrival','departure','death')),
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
 clock_revision INTEGER NOT NULL CHECK(clock_revision>0),
 source_digest TEXT NOT NULL CHECK(length(source_digest)=64 AND source_digest NOT GLOB '*[^a-f0-9]*'),
 key_id TEXT NOT NULL CHECK(length(key_id) BETWEEN 1 AND 120),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*'),
 UNIQUE(subject,world_ms)
) STRICT;
CREATE TRIGGER IF NOT EXISTS xile_civic_external_transition BEFORE INSERT ON xile_civic_external_mobility
BEGIN
 SELECT RAISE(ABORT,'duplicate migration receipt') WHERE EXISTS(SELECT 1 FROM xile_civic_external_mobility WHERE event_id=NEW.event_id OR sequence=NEW.sequence);
 SELECT RAISE(ABORT,'noncanonical mobility clock') WHERE
 NOT EXISTS (SELECT 1 FROM xile_world_now c WHERE c.revision=NEW.clock_revision AND NEW.world_ms<=c.world_ms)
 OR EXISTS(SELECT 1 FROM xile_civic_external_mobility s WHERE s.subject=NEW.subject AND s.world_ms>=NEW.world_ms);
 SELECT RAISE(ABORT,'invalid mobility transition') WHERE COALESCE((
   SELECT CASE kind WHEN 'arrival' THEN 1 WHEN 'departure' THEN 0 ELSE -1 END
   FROM xile_civic_external_mobility s WHERE s.subject=NEW.subject ORDER BY world_ms DESC LIMIT 1
 ),0) NOT IN(
   CASE NEW.kind WHEN 'arrival' THEN 0 WHEN 'departure' THEN 1 ELSE 0 END,
   CASE NEW.kind WHEN 'death' THEN 1 WHEN 'arrival' THEN 0 ELSE 1 END
 );
 SELECT RAISE(ABORT,'death requires an existing immigration record') WHERE NEW.kind='death'
 AND NOT EXISTS(SELECT 1 FROM xile_civic_external_mobility s WHERE s.subject=NEW.subject);
END;
CREATE TRIGGER IF NOT EXISTS xile_civic_external_immutable BEFORE UPDATE ON xile_civic_external_mobility
BEGIN SELECT RAISE(ABORT,'immutable mobility receipt'); END;
CREATE TRIGGER IF NOT EXISTS xile_civic_external_no_delete BEFORE DELETE ON xile_civic_external_mobility
BEGIN SELECT RAISE(ABORT,'immutable mobility receipt'); END;
CREATE VIEW IF NOT EXISTS xile_civic_resident_population AS
WITH e AS(
 SELECT m.subject,m.kind,LAG(m.kind,1,'departure') OVER(PARTITION BY m.subject ORDER BY m.world_ms,m.sequence) prior
 FROM xile_civic_external_mobility m JOIN xile_c38_resident_accounting c ON m.world_ms<=c.world_ms AND m.clock_revision<=c.revision
), f AS(
 SELECT COUNT(*) FILTER(WHERE kind='arrival') arrivals,
 COUNT(*) FILTER(WHERE kind='departure') departures,
 COUNT(*) FILTER(WHERE kind='death' AND prior='arrival') resident_deaths,
 COUNT(*) FILTER(WHERE kind='death' AND prior='departure') deaths_outside
 FROM e
)
SELECT c.world_ms,c.revision,c.baseline,c.births,c.reentries,f.arrivals external_arrivals,
 c.departures+f.departures departures,c.resident_deaths+f.resident_deaths resident_deaths,
 c.deaths_outside+f.deaths_outside deaths_outside,
 c.resident_npc_in_c38+f.arrivals-f.departures-f.resident_deaths verified_resident_npc,
 'verified-fictional-ledgers-only' scope
FROM xile_c38_resident_accounting c CROSS JOIN f;
