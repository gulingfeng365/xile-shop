-- ?1: JSON array of public map listing descriptors [unit,city,district,door,floor].
-- Run only against the existing formal XILE_DB; outputs district COUNTS only.
WITH head AS(SELECT version,json_extract(body,'$.tick') tick FROM society_world WHERE singleton=1),
l AS(SELECT json_extract(value,'$[0]') unit,json_extract(value,'$[1]') city,json_extract(value,'$[2]') district,json_extract(value,'$[3]') door,json_extract(value,'$[3]')||'#'||json_extract(value,'$[4]')||'01' home FROM json_each(?1)),
people AS(SELECT body FROM society_entities WHERE kind='people'),
leases AS(SELECT json_extract(body,'$.lease.unit') unit FROM people,head WHERE json_extract(body,'$.lease.until')>head.tick),
titles AS(SELECT json_extract(body,'$.homeTitle.unit') unit FROM people WHERE json_type(body,'$.homeTitle')='object'),
occupied AS(SELECT unit FROM leases UNION ALL SELECT unit FROM titles),
births AS(SELECT COALESCE(json_extract(body,'$.birthHome.home'),json_extract(body,'$.birthHome.door')) ref FROM people WHERE json_type(body,'$.birthHome')='object'),
flags AS(SELECT l.*,EXISTS(SELECT 1 FROM occupied o WHERE o.unit=l.unit) occupied,
 EXISTS(SELECT 1 FROM births b WHERE b.ref=l.home OR b.ref=l.door) birthBlocked,
 EXISTS(SELECT 1 FROM society_entities e WHERE e.kind='firms' AND e.entity_id=CAST(l.city*12+9 AS TEXT) AND json_extract(e.body,'$.open')=1 AND NOT COALESCE(json_extract(e.body,'$.sealed'),0)) firmOpen FROM l)
SELECT district,city,count(*) catalogue,SUM(occupied) occupied,SUM(birthBlocked) birthBlocked,
 SUM(CASE WHEN firmOpen=0 THEN 1 ELSE 0 END) firmBlocked,
 SUM(CASE WHEN occupied=0 AND birthBlocked=0 AND firmOpen=1 THEN 1 ELSE 0 END) offered,
 (SELECT count(*) FROM occupied) activeHoldingRows,(SELECT COUNT(DISTINCT unit) FROM occupied) distinctOccupied,
 (SELECT version FROM head) version,(SELECT tick FROM head) tick FROM flags GROUP BY district,city ORDER BY district;
