
-- Candidate view on World D1. Scoped to the signed C38 baseline and its official
-- event projection; not a count of all in-game characters or of eligible voters.
-- This source cannot register first-time foreign-born migrants by itself.
CREATE VIEW IF NOT EXISTS xile_c38_resident_accounting AS
WITH clock AS (
 SELECT n.world_ms,n.revision,o.world_ms origin_ms
 FROM xile_world_now n JOIN xile_c38_origin o ON o.singleton=1
 WHERE n.world_ms>=o.world_ms
), births AS (
 SELECT COUNT(*) born,COALESCE(MAX(b.seq),0) birth_id_highwater
 FROM clock c JOIN xile_c38_civic_births b
   ON b.birth_world_ms BETWEEN c.origin_ms AND c.world_ms AND b.clock_revision<=c.revision
), transitions AS (
 SELECT e.ordinal,e.kind,LAG(e.kind,1,'residence') OVER (
   PARTITION BY e.ordinal ORDER BY e.world_ms,e.seq
 ) prior
 FROM clock c JOIN xile_c38_civic_events e
   ON e.world_ms BETWEEN c.origin_ms AND c.world_ms AND e.clock_revision<=c.revision
), movements AS (
 SELECT
 COUNT(*) FILTER (WHERE kind='residence' AND prior='outside') returns,
 COUNT(*) FILTER (WHERE kind='outside' AND prior='residence') departures,
 COUNT(*) FILTER (WHERE kind='deceased' AND prior='residence') resident_deaths,
 COUNT(*) FILTER (WHERE kind='deceased' AND prior='outside') deaths_outside,
 COUNT(*) FILTER (WHERE kind='residence' AND prior='residence') internal_moves
 FROM transitions
)
SELECT c.world_ms,c.revision,25000000 baseline,
  b.born births, m.returns reentries,m.departures,
  m.resident_deaths,m.deaths_outside,m.internal_moves,
  25000000+b.born+m.returns-m.departures-m.resident_deaths resident_npc_in_c38,
  25000000+b.birth_id_highwater npc_identity_ordinal_highwater,
  'c38-baseline-and-ledger-only' AS scope
FROM clock c CROSS JOIN births b CROSS JOIN movements m;
