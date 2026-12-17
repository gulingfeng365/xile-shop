-- Append this predicate to the existing transitReserve's WHERE, in the same statement
-- that already reads xile_world_now w for the immutable ticket creation time.
-- Binds after the original 1..9, using only the server-verified quote:
-- ?10 scope, ?11 tariff id, ?12 tariff revision, ?13 base minor, ?14 multiplier bp,
-- ?15 total minor, ?16 execution digest (nullable). ?4 remains server route JSON.
AND EXISTS(
 SELECT 1 FROM xile_transit_fare_tariff_v1 f
 WHERE f.scope=?10 AND f.id=?11 AND f.revision=?12 AND f.effective_ms<=w.world_ms AND w.world_ms<f.ends_ms
 AND NOT EXISTS(
  SELECT 1 FROM json_each(?4) l WHERE json_extract(l.value,'$.line') NOT IN ('Y1','Y2','S1','S2','S3','F1','F2','D1','D2')
  OR json_type(f.minor_per_line,'$.'||json_extract(l.value,'$.line')) IS NOT 'integer'
  OR json_extract(f.minor_per_line,'$.'||json_extract(l.value,'$.line')) NOT BETWEEN 0 AND 100000000
 )
 AND (SELECT sum(json_extract(f.minor_per_line,'$.'||json_extract(l.value,'$.line'))) FROM json_each(?4) l)=?13
)
AND ?13 BETWEEN 0 AND 100000000 AND ?14 BETWEEN 1 AND 10000 AND ?15=(?13*?14+5000)/10000
AND (
 (?16 IS NULL AND ?14=10000 AND NOT EXISTS(
   SELECT 1 FROM xile_verified_site_effect_v1 p WHERE p.scope=?10 AND p.kind='transit.fare.multiplier.v1'
    AND p.effective_ms<=w.world_ms AND w.world_ms<p.ends_ms
 ))
 OR (?16 IS NOT NULL AND EXISTS(
   SELECT 1 FROM xile_verified_site_effect_v1 p WHERE p.scope=?10 AND p.kind='transit.fare.multiplier.v1'
    AND p.effective_ms<=w.world_ms AND w.world_ms<p.ends_ms AND p.execution_digest=?16 AND p.multiplier_bp=?14
 ))
)
