// Read-only queries for one D1 batch. Constants are internal, all world
// coordinates and catalogues are bound parameters. No personal rows leave SQL.
// Cap the unindexed ledgers *before* filtering or joining. A truncated ledger
// is never reported as a total. The formal population is always point-read.
import {populationIndexVersion} from './world63-pop-generated-index.mjs';

export const ledgerLimit=16384;
// Optional recovery only for small current rosters. The historical row
// budget stays unchanged, including across all recursive chains together.
const rosterLimit=1024;
export const firmLimit=2048;
export const enterpriseLimit=252;
const coordinates=`s(epochId,epochAt,worldVersion,worldMs,tick) AS (VALUES(?,?,?,?,?)),`;
const scope='WITH '+coordinates;

export const tablesSQL=`SELECT name FROM sqlite_master WHERE type IN ('table','index') AND name IN
 ('world63_statistics_housing_survey_v1','world63_residential_unit_registration_v1','world63_residential_family_assignment_v1',
 'society_entities','users','society_pop_members','society_pop_registry_meta',
 'society_pop_authority_proofs','society_pop_events','society_pop_legacy_identity','society_pop_source_cid_idx',
 'world63_formal_job_choice_receipts','society_bank_history',
 'society_npc_economic_principals','society_npc_economic_authorizations','bank_accounts','society_npc_economic_housing','bank_npc_principal_unique')`;

// SQLite json_set with bound D1 numbers can encode a whole millisecond as
// 1800014461000.0. Require a numeric JSON value, then exact equality with
// the safe-integer clock and tick checked by validEconomyScope.
export const headSQL=`WITH e AS (
 SELECT request_id,world_ms,command,version FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
 SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,json_extract(w.body,'$.tick') tick,
 e.request_id epochId,e.world_ms epochAt,CASE WHEN json_type(w.body,'$.labour')='object' THEN json_extract(w.body,'$.labour') END labour,
 CASE WHEN json_type(w.body,'$.seeking')='object' THEN json_extract(w.body,'$.seeking') END seeking
 FROM society_world w CROSS JOIN e
 WHERE w.singleton=1 AND e.command='initial-national-world' AND e.version<=w.version
 AND json_extract(w.body,'$.format')=2 AND json_type(w.body,'$.now') IN ('integer','real') AND json_type(w.body,'$.tick') IN ('integer','real')`;

// Both sides of the sample require the same generated identity and consumed
// admission proof. A schedule is not an admission to the formal registry.
// Unary + removes column affinity so SQLite seeks the existing CID expression
// index, even when the people / legacy NPC catalogue exceeds the page limit.
// Keep the proof groups balanced. Workerd D1 enforces an expression
// depth of 100, lower than the default SQLite build used by Node.
export const currentGenerated=`(m.epoch_id=s.epochId AND m.epoch_at=s.epochAt AND m.source_kind='generated-npc'
 AND m.generation=1 AND m.source_revision=0 AND m.source_key=m.population_ref
 AND m.population_ref='${populationIndexVersion}:'||m.epoch_id||':'||m.epoch_at||':'||printf('%08d',m.ordinal)
 AND length(m.cid)=72 AND m.cid GLOB 'npc-cid-*' AND substr(m.cid,9) NOT GLOB '*[^a-f0-9]*'
 AND m.world_version<=s.worldVersion AND m.last_world_ms BETWEEN s.epochAt AND s.worldMs)
 AND (NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l
  WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_entities old INDEXED BY society_pop_source_cid_idx
  WHERE old.kind IN ('people','npcs') AND json_type(old.body,'$.cid')='text' AND json_extract(old.body,'$.cid')=+m.cid))
 AND EXISTS(SELECT 1 FROM society_pop_authority_proofs ad
  WHERE ad.epoch_id=m.epoch_id AND ad.epoch_at=m.epoch_at AND ad.proof_id=m.admission_proof
  AND ad.ordinal=m.ordinal AND ad.cid=m.cid AND ad.generation=m.generation AND ad.expected_revision=0
  AND ad.kind='admit' AND ad.authority_domain='formal-generated-admission' AND ad.world_version<=m.world_version
  AND ad.payload_hash=m.registration_hash AND ad.consumed_request='admit:'||m.registration_request)
 AND EXISTS(
 SELECT 1 FROM society_pop_events t WHERE t.epoch_id=m.epoch_id AND t.epoch_at=m.epoch_at
 AND t.request_id=m.last_request AND t.cid=m.cid AND t.ordinal=m.ordinal AND t.generation=m.generation
 AND t.world_version=m.world_version AND t.world_ms=m.last_world_ms AND t.revision=m.revision
 AND t.next_state_hash=m.state_hash AND t.next_state_json=m.current_json)`;

export const currentAdult=currentGenerated+` AND json_extract(m.current_json,'$.lifeState')='active'
 AND json_type(m.current_json,'$.age')='integer' AND json_extract(m.current_json,'$.age') BETWEEN 18 AND 130`;

// Pick the last job change *before* checking evidence. A leave or invalid
// reappointment must never expose a matching older appointment. Group the
// bounded event input once instead of re-reading each actor's job history.
export const currentAppointmentCount=`(SELECT count(DISTINCT m.ordinal)
 FROM s CROSS JOIN (SELECT ordinal,max(revision) revision FROM events
   WHERE event_type IN ('appointment','leave') GROUP BY ordinal) j
 CROSS JOIN society_pop_events e CROSS JOIN society_pop_members m CROSS JOIN society_pop_authority_proofs p
 WHERE e.epoch_id=s.epochId AND e.epoch_at=s.epochAt AND e.ordinal=j.ordinal AND e.revision=j.revision AND e.event_type='appointment'
 AND e.ordinal=m.ordinal AND e.cid=m.cid AND e.generation=m.generation AND e.revision<=m.revision
 AND e.world_ms BETWEEN s.epochAt AND m.last_world_ms AND e.world_version<=m.world_version AND (${currentAdult})
 AND (p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id AND p.kind='event'
 AND p.ordinal=e.ordinal AND p.cid=e.cid AND p.generation=e.generation AND p.expected_revision=e.expected_revision
 AND p.authority_domain='formal-employment' AND p.world_version=e.world_version
 AND p.payload_hash=e.payload_hash AND p.consumed_request='event:'||e.request_id)
 AND (json_extract(e.payload_json,'$.type')='appointment'
 ${['assignmentId','employerId','sector','roleKey'].map(key=>`
 AND json_extract(e.payload_json,'$.data.${key}')=json_extract(m.current_json,'$.occupation.${key}')
 AND json_extract(e.next_state_json,'$.occupation.${key}')=json_extract(m.current_json,'$.occupation.${key}')`).join('')}))`;

// The append trigger consumes exactly one revision per event. Before using
// any short path, reconcile every current member (including non-generated
// ones) with all three registry counters. Missing or oversized rosters fail
// closed. Apply the limit before deciding which adults qualify.
const rosterSQL=when=>`meta AS MATERIALIZED (
 SELECT event_count,materialized_count,generated_count FROM s CROSS JOIN society_pop_registry_meta r
 WHERE r.epoch_id=s.epochId AND r.epoch_at=s.epochAt AND r.baseline_population=25000000),
 roster AS MATERIALIZED (SELECT u.ordinal,u.revision,u.source_kind='generated-npc' generated,
  json_type(u.current_json,'$.occupation') occupation,
  json_extract(u.current_json,'$.lifeState')='active' AND json_extract(u.current_json,'$.age') BETWEEN 18 AND 130 adult
 FROM s CROSS JOIN meta CROSS JOIN society_pop_members u
 WHERE (${when}) AND meta.materialized_count BETWEEN 1 AND ${rosterLimit}
 AND u.epoch_id=s.epochId AND u.epoch_at=s.epochAt LIMIT ${rosterLimit+1}),
 audit AS MATERIALIZED (SELECT count(*)=(SELECT materialized_count FROM meta)
  AND count(*) BETWEEN 1 AND ${rosterLimit} AND total(generated)=(SELECT generated_count FROM meta)
  AND total(revision-1)=(SELECT event_count FROM meta) complete,
  count(*) FILTER(WHERE generated AND adult AND occupation='object') occupied,
  count(*) FILTER(WHERE generated AND adult AND occupation='null') potential FROM roster)`;

// Large histories need not be reread if each occupied member has a recent
// job change. Step back by the unique (epoch,ordinal,revision) key until the
// first appointment OR leave. Never skip a gap, a leave or an invalid proof.
export const employmentSQL=`WITH RECURSIVE ${coordinates}
 ${rosterSQL('meta.event_count>'+ledgerLimit)},
 recent(ordinal,revision,event_type) AS MATERIALIZED (
  SELECT r.ordinal,r.revision,e.event_type FROM s CROSS JOIN audit CROSS JOIN roster r CROSS JOIN society_pop_events e
  WHERE audit.complete AND r.generated AND r.adult AND r.occupation='object' AND e.epoch_id=s.epochId AND e.epoch_at=s.epochAt
  AND e.ordinal=r.ordinal AND e.revision=r.revision
  AND NOT EXISTS(SELECT 1 FROM society_pop_events later WHERE later.epoch_id=e.epoch_id AND later.epoch_at=e.epoch_at
   AND later.ordinal=e.ordinal AND later.revision>r.revision)
  UNION ALL
  SELECT r.ordinal,e.revision,e.event_type FROM recent r CROSS JOIN s CROSS JOIN society_pop_events e
  WHERE r.event_type NOT IN ('appointment','leave') AND r.revision>2 AND e.epoch_id=s.epochId AND e.epoch_at=s.epochAt
  AND e.ordinal=r.ordinal AND e.revision=r.revision-1 LIMIT ${ledgerLimit+1}),
 events AS MATERIALIZED (
  SELECT * FROM recent UNION ALL
  SELECT ordinal,revision,event_type FROM s CROSS JOIN meta CROSS JOIN society_pop_events
  WHERE meta.event_count BETWEEN 0 AND ${ledgerLimit} AND epoch_id=s.epochId AND epoch_at=s.epochAt LIMIT ${ledgerLimit+1})
 SELECT (SELECT event_count FROM meta) expected,(SELECT count(*) FROM events) scanned,
  (SELECT complete AND occupied=(SELECT count(*) FROM recent WHERE event_type IN ('appointment','leave')) FROM audit) recovered,
  ${currentAppointmentCount} employed`;

// Only the separate trusted SQLite reader requests complete ledgers. D1
// always uses materialized, bounded inputs before any join or aggregation.
export function buildEconomySQL(offline=false){
 const cap=n=>offline?'':`LIMIT ${n+1}`;
 const storage=offline?'NOT MATERIALIZED':'MATERIALIZED';
 const limits=offline?{ledger:Number.MAX_SAFE_INTEGER,firms:Number.MAX_SAFE_INTEGER,enterprises:Number.MAX_SAFE_INTEGER}:
  {ledger:ledgerLimit,firms:firmLimit,enterprises:enterpriseLimit};
 // There is no applicant or time index. An incomplete receipt set can
 // establish a total only when it positively proves *every* possible
 // current applicant. Never infer a negative from an unseen application.
 const choicesSQL=recover=>scope+`
  choices AS ${storage} (SELECT ordinal,cid,generation,member_revision,world_version,world_ms,choice,outcome
  FROM s CROSS JOIN world63_formal_job_choice_receipts
  WHERE epoch_id=s.epochId AND epoch_at=s.epochAt ${cap(ledgerLimit)}),
  eligible AS (SELECT ${offline?'':'DISTINCT'} ordinal,cid,generation,member_revision FROM s CROSS JOIN choices c
   WHERE c.choice='apply' AND c.outcome<>'declined' AND c.world_version<=s.worldVersion
   AND c.world_ms BETWEEN max(s.epochAt,s.worldMs-604800000) AND s.worldMs),
  found AS (SELECT count(DISTINCT m.ordinal) seeking FROM s CROSS JOIN eligible c CROSS JOIN society_pop_members m
   WHERE c.ordinal=m.ordinal AND c.cid=m.cid AND c.generation=m.generation AND c.member_revision=m.revision
   AND (${currentAdult}) AND json_type(m.current_json,'$.occupation')='null')
  ${recover?', '+rosterSQL('(SELECT count(*) FROM choices)>'+ledgerLimit):''}
  SELECT (SELECT count(*) FROM choices) scanned,seeking
  ${recover?', seeking>0 AND (SELECT complete AND potential=found.seeking FROM audit) recovered':''}
  FROM found`;

 // A wage offer, authorisation or balance alone never proves a payment.
 // Joining the receipt by (actor,request_id) deduplicates any retry.
 // An authorization does not necessarily have a payment. If the global
 // proof history is too long, start at this epoch's typed principals and
 // their nonzero bank receipts. Reconcile the entire committed sequence,
 // never assume version order proves timestamps of unexamined payments.
 const payrollSQL=recover=>scope+`
  proofs AS ${storage} (SELECT principal_key,request_id FROM society_npc_economic_authorizations ${cap(ledgerLimit)}),
  ${recover?`holders AS MATERIALIZED (SELECT principal_key,actor_revision,created_world_ms,generation
   FROM s CROSS JOIN society_npc_economic_principals p WHERE (SELECT count(*) FROM proofs)>${ledgerLimit}
   AND p.epoch_id=s.epochId AND p.epoch_at=s.epochAt LIMIT ${rosterLimit+1}),
  totals AS MATERIALIZED (SELECT total(actor_revision) revisions,count(*) BETWEEN 1 AND ${rosterLimit}
   AND min(actor_revision)>=0 AND total(actor_revision) BETWEEN 1 AND ${ledgerLimit} bounded FROM holders),
  payments AS MATERIALIZED (SELECT h.*,r.request_id,r.version,r.delta,r.world_ms,r.command
   FROM totals CROSS JOIN holders h CROSS JOIN society_receipts r INDEXED BY society_bank_history
   WHERE totals.bounded AND r.actor=h.principal_key AND r.delta!=0 LIMIT ${ledgerLimit+1}),
  ordered AS (SELECT *,rank() OVER(PARTITION BY principal_key ORDER BY version DESC) pos,
   count(*) OVER(PARTITION BY principal_key,version) sameVersion,
   count(*) OVER(PARTITION BY principal_key) n FROM payments),
  confirmed AS MATERIALIZED (SELECT z.principal_key,z.request_id FROM s CROSS JOIN ordered z
   CROSS JOIN society_npc_economic_authorizations a CROSS JOIN bank_accounts b
   WHERE z.n=z.actor_revision AND z.sameVersion=1 AND z.generation=1
   AND b.npc_principal_key=z.principal_key AND b.user_id IS NULL
   AND a.principal_key=z.principal_key AND a.request_id=z.request_id AND a.actor_revision=z.n-z.pos
   AND a.world_version+1=z.version AND z.version<=s.worldVersion AND a.world_ms=z.world_ms
   AND z.world_ms BETWEEN max(s.epochAt,z.created_world_ms) AND s.worldMs AND z.command=a.kind
   AND typeof(z.delta)='integer' AND z.delta=a.delta
   AND json_type(a.firm_old,'$.cash')='integer' AND json_type(a.firm_next,'$.cash')='integer'
   AND json_extract(a.firm_old,'$.cash')-json_extract(a.firm_next,'$.cash')=a.delta),
  reconciliation AS (SELECT bounded AND revisions=(SELECT count(*) FROM payments)
   AND revisions=(SELECT count(*) FROM confirmed) complete FROM totals),
  authorizations AS (SELECT * FROM proofs WHERE (SELECT count(*) FROM proofs)<=${ledgerLimit}
   UNION ALL SELECT * FROM confirmed WHERE (SELECT complete FROM reconciliation)),`:
   'authorizations AS (SELECT * FROM proofs),'}
  wages AS (SELECT p.principal_key,total(a.delta) amount,count(*) payments
  FROM s CROSS JOIN authorizations x CROSS JOIN society_npc_economic_authorizations a
  CROSS JOIN society_npc_economic_principals p CROSS JOIN society_receipts r CROSS JOIN bank_accounts b
  WHERE a.principal_key=x.principal_key AND a.request_id=x.request_id AND a.kind='npc-wage'
  AND p.epoch_id=s.epochId AND p.epoch_at=s.epochAt AND p.principal_key=a.principal_key
  AND p.generation=1 AND a.actor_revision<p.actor_revision AND b.user_id IS NULL AND b.npc_principal_key=p.principal_key
  AND r.actor=a.principal_key AND r.request_id=a.request_id AND r.command=a.kind
  AND r.version=a.world_version+1 AND r.version<=s.worldVersion AND r.world_ms=a.world_ms
  AND r.world_ms BETWEEN max(p.created_world_ms,s.epochAt,s.worldMs-604800000) AND s.worldMs
  AND typeof(r.delta)='integer' AND r.delta=a.delta AND r.delta>0
  AND json_type(a.firm_old,'$.cash')='integer' AND json_type(a.firm_next,'$.cash')='integer'
  AND json_extract(a.firm_old,'$.cash')-json_extract(a.firm_next,'$.cash')=a.delta
  GROUP BY p.principal_key)
  SELECT (SELECT count(*) FROM proofs) scanned,count(*) recipients,total(amount) amount,total(payments) payments,
  ${recover?'(SELECT complete FROM reconciliation) AND count(*)>0 recovered,':''}
  count(*) FILTER(WHERE amount<12) tier0,count(*) FILTER(WHERE amount>=12 AND amount<24) tier1,
  count(*) FILTER(WHERE amount>=24 AND amount<48) tier2,count(*) FILTER(WHERE amount>=48 AND amount<96) tier3,
  count(*) FILTER(WHERE amount>=96 AND amount<192) tier4,count(*) FILTER(WHERE amount>=192) tier5 FROM wages`;


 // home-market has one listed unit per surveyed building. A lease is
 // measured in shifts (tick), unlike a vehicle rental (milliseconds).
 const players=`people AS ${storage} (SELECT body,entity_id,revision FROM society_entities
  WHERE kind='people' ${cap(ledgerLimit)})`;
 const npcHousing=`SELECT actor_json body,epoch_id,epoch_at FROM society_npc_economic_principals
  INDEXED BY society_npc_economic_housing
  WHERE (json_type(actor_json,'$.lease')='object' OR json_type(actor_json,'$.homeTitle')='object')
  ${cap(ledgerLimit)}`;

 const housingSQL=typed=>scope+players+`,
  npc AS ${storage} (${typed?npcHousing:'SELECT NULL body,NULL epoch_id,NULL epoch_at WHERE 0'}),
  occupants AS ${storage} (SELECT body FROM people CROSS JOIN s WHERE revision BETWEEN 1 AND s.worldVersion
  UNION ALL SELECT body FROM npc CROSS JOIN s WHERE epoch_id=s.epochId AND epoch_at=s.epochAt),
  listed AS MATERIALIZED (SELECT json_extract(value,'$[0]') unit,'road-'||json_extract(value,'$[1]') door,
  'road-'||json_extract(value,'$[1]')||'#'||json_extract(value,'$[2]')||'01' home FROM json_each(?)),
  holdings AS (
  SELECT 'title' kind,json_extract(body,'$.homeTitle.unit') unit,
  (json_type(body,'$.homeTitle.unit')='integer' AND json_type(body,'$.homeTitle.serial')='integer'
  AND json_type(body,'$.homeRevision')='integer' AND json_extract(body,'$.homeTitle.serial') BETWEEN 1 AND 9007199254740991
  AND json_extract(body,'$.homeTitle.serial')=json_extract(body,'$.homeRevision')) valid
  FROM occupants WHERE COALESCE(json_type(body,'$.homeTitle'),'null')<>'null'
  UNION ALL
  SELECT 'lease',json_extract(body,'$.lease.unit'),
  (json_type(body,'$.lease.unit')='integer' AND json_type(body,'$.lease.until')='integer')
  FROM occupants CROSS JOIN s WHERE COALESCE(json_type(body,'$.lease'),'null')<>'null'
  AND (json_type(body,'$.lease.until') IS NOT 'integer' OR json_extract(body,'$.lease.until')>s.tick)),
  held AS (SELECT unit,count(*) n,max(kind) kind,min(COALESCE(valid,0)) valid FROM holdings GROUP BY unit),
  births AS (SELECT DISTINCT COALESCE(json_extract(body,'$.birthHome.home'),json_extract(body,'$.birthHome.door')) ref
  FROM occupants WHERE COALESCE(json_type(body,'$.birthHome'),'null')<>'null')
  SELECT (SELECT count(*) FROM people) players,(SELECT count(*) FROM npc) npcHousing,
  (SELECT count(*) FROM people CROSS JOIN s WHERE revision NOT BETWEEN 1 AND s.worldVersion)
  +(SELECT count(*) FROM births WHERE typeof(ref)<>'text' OR ref='')
  +(SELECT count(*) FROM held WHERE unit IS NULL OR unit NOT IN (SELECT unit FROM listed) OR valid<>1 OR n<>1) invalid,
  count(*) listed,count(*) FILTER(WHERE h.valid=1 AND h.n=1 AND h.kind='title') owned,
  count(*) FILTER(WHERE h.valid=1 AND h.n=1 AND h.kind='lease') rented,
  count(*) FILTER(WHERE h.n IS NULL AND (l.home IN (SELECT ref FROM births) OR l.door IN (SELECT ref FROM births))) birthReserved
  FROM listed l LEFT JOIN held h ON l.unit=h.unit`;

 // Stored garage + used lots form the uniqueness domain in fleet.mjs.
 // A legacy plate alone is not a verified instance. Keep those cases
 // outside both sides of the observed ratio. Insurance expiry is not a sale.
 const vehiclesSQL=scope+players+`,
  badges AS (SELECT key city,value badge FROM json_each(?)),
  garage AS MATERIALIZED (SELECT
   (revision BETWEEN 1 AND s.worldVersion AND EXISTS(SELECT 1 FROM users WHERE id=p.entity_id)
    AND json_type(body,'$.cid')='text' AND length(json_extract(body,'$.cid'))>0
    AND COALESCE(json_type(body,'$.generation'),'null') IN ('null','integer')
    AND COALESCE(json_extract(body,'$.generation'),1)>0 AND COALESCE(json_extract(body,'$.lifeStatus'),'')<>'deceased'
    AND COALESCE(json_extract(body,'$.deceased'),0)=0 AND COALESCE(json_extract(body,'$.incident.stage'),'')<>'dead') active,
    count(*) OVER(PARTITION BY json_extract(body,'$.cid')) sameCid,COALESCE(json_type(body,'$.caravan'),'null') kind,
    CASE WHEN json_type(body,'$.caravan')='object' THEN json_extract(body,'$.caravan') END car
  FROM people p CROSS JOIN s),
  lots AS MATERIALIZED (SELECT 0 active,0 sameCid,'object' kind,lot.value car
  FROM society_world w,json_each(w.body,'$.districts') d,json_each(CASE WHEN d.type='object' THEN d.value END,'$.preowned') lot
  WHERE w.singleton=1 AND lot.type='object' ${cap(ledgerLimit)}),
  titles AS (SELECT *,json_extract(car,'$.vehicleInstanceId') id,json_extract(car,'$.city') city,json_extract(car,'$.plate') plate,
  count(*) OVER(PARTITION BY json_extract(car,'$.vehicleInstanceId')) sameId,
  count(*) OVER(PARTITION BY json_extract(car,'$.plate')) samePlate
  FROM (SELECT * FROM garage UNION ALL SELECT * FROM lots)),
  verified AS (SELECT t.car,t.kind,s.worldMs,
  (sameId=1 AND samePlate=1 AND length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,2)='-4'
  AND substr(id,19,1)='-' AND substr(id,20,1) GLOB '[89ab]' AND substr(id,24,1)='-'
  AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^0-9a-f]*'
  AND json_type(car,'$.model')='integer' AND json_extract(car,'$.model') BETWEEN 0 AND ?
  AND json_type(car,'$.purchased')='integer' AND json_extract(car,'$.purchased') BETWEEN 0 AND s.worldMs
  AND json_type(car,'$.city')='integer' AND t.city BETWEEN 0 AND 62
  AND CAST(substr(plate,instr(plate,'·')+1) AS INTEGER) BETWEEN 1 AND 9007199254740991
  AND plate=(SELECT badge FROM badges WHERE badges.city=t.city)||'·'||printf('%05d',CAST(substr(plate,instr(plate,'·')+1) AS INTEGER))) valid
  FROM titles t CROSS JOIN s WHERE active=1 AND sameCid=1)
  SELECT (SELECT count(*) FROM people) players,(SELECT count(*) FROM lots) lots,count(*) active,
  count(*) FILTER(WHERE kind='null') none,
  count(*) FILTER(WHERE valid AND json_type(car,'$.rentedUntil') IS NULL AND json_type(car,'$.insuredUntil')='integer'
  AND json_extract(car,'$.insuredUntil')>json_extract(car,'$.purchased')) owned,
  count(*) FILTER(WHERE valid AND json_type(car,'$.rentedUntil')='integer' AND json_extract(car,'$.rentedUntil')>worldMs) rented,
  count(*) FILTER(WHERE valid AND json_type(car,'$.rentedUntil')='integer' AND json_extract(car,'$.rentedUntil')<=worldMs
  AND json_extract(car,'$.rentedUntil')>json_extract(car,'$.purchased')) expired
  FROM verified`;


 // Keep commercial firms separate from public services. Registered sites
 // must match the native licence, parcel and completed development. Inspect
 // raw books: the normal getter migrates missing figures to zero.
 const validPosting=b=>`json_type(${b},'$.revenue')='integer' AND json_type(${b},'$.wages')='integer'
  AND json_type(${b},'$.costs')='integer' AND json_type(${b},'$.netProfit')='integer'
  AND json_extract(${b},'$.revenue') BETWEEN 0 AND 9007199254740991
  AND json_extract(${b},'$.wages')>=0 AND json_extract(${b},'$.costs')>=0
  AND json_extract(${b},'$.wages')+json_extract(${b},'$.costs')<=9007199254740991
  AND json_extract(${b},'$.netProfit')=json_extract(${b},'$.revenue')-json_extract(${b},'$.wages')-json_extract(${b},'$.costs')`;
 const businessSQL=scope+`
  firms AS ${storage} (SELECT entity_id,revision,body FROM society_entities WHERE kind='firms' ${cap(firmLimit)}),
  enterprises AS MATERIALIZED (SELECT j.key door,CASE WHEN j.type='object' THEN j.value END body
  FROM society_world w,json_each(w.body,'$.enterprises') j WHERE w.singleton=1 ${cap(enterpriseLimit)}),
  permits AS (SELECT key door,value city FROM json_each(?)),
  licences AS (SELECT key kind,value license FROM json_each(?)),
  built AS (SELECT j.key door,CASE WHEN j.type='object' THEN j.value END site
  FROM society_world w,json_each(w.body,'$.development') j WHERE w.singleton=1 ${cap(enterpriseLimit)}),
  units AS (SELECT 'firm:'||entity_id id,body,revision BETWEEN 1 AND s.worldVersion
    AND json_type(body,'$.city')='integer' AND json_extract(body,'$.city') BETWEEN 0 AND 62
    AND json_type(body,'$.sector')='integer' AND json_type(body,'$.name')='text' registered
  FROM firms CROSS JOIN s
  WHERE json_extract(body,'$.sector') BETWEEN 3 AND 11 AND COALESCE(json_extract(body,'$.publicOffice'),0)=0
  AND COALESCE(json_extract(body,'$.ownership'),'') NOT IN ('机关','事业单位')
  AND (json_extract(body,'$.sector') NOT IN (4,5,8) OR json_extract(body,'$.ownership') IN ('合作社','连锁分店','个体工商户','国有企业','私营企业'))
  UNION ALL
  SELECT 'site:'||e.door,e.body,
    json_extract(b.site,'$.phase')='open' AND json_extract(b.site,'$.kind')=l.kind
    AND json_extract(e.body,'$.number')=p.city||'/'||json_extract(l.license,'$.office')||'/'||e.door
    AND json_extract(e.body,'$.baselinePrice')=json_extract(l.license,'$.price')
  FROM enterprises e LEFT JOIN permits p ON p.door=e.door LEFT JOIN built b ON b.door=e.door
  LEFT JOIN licences l ON l.kind=json_extract(e.body,'$.kind')),
  books AS MATERIALIZED (SELECT id,CASE WHEN registered AND json_type(body,'$.pnl')='object' THEN json_extract(body,'$.pnl') END b FROM units),
  closed AS ${storage} (SELECT u.id,j.key seq,json_extract(u.b,'$.period') currentPeriod,CASE WHEN j.type='object' THEN j.value END posting
  FROM books u,json_each(u.b,'$.periods') j ${cap(ledgerLimit)}),
  ordered AS (SELECT *,lag(json_extract(posting,'$.period'),1,-1) OVER(PARTITION BY id ORDER BY seq) prior FROM closed),
  history AS (SELECT id,count(*) FILTER(WHERE ${validPosting('posting')} AND json_type(posting,'$.period')='integer'
  AND json_extract(posting,'$.period')>prior AND json_extract(posting,'$.period')<currentPeriod) valid,
  total(json_extract(posting,'$.revenue')) revenue,total(json_extract(posting,'$.wages')) wages,total(json_extract(posting,'$.costs')) costs
  FROM ordered GROUP BY id),
  summary AS (SELECT u.id,json_extract(b,'$.revenue') revenue,json_extract(b,'$.wages') wages,
  json_extract(b,'$.costs') costs,json_extract(b,'$.netProfit') netProfit,json_extract(b,'$.migrated') migrated
  FROM books u LEFT JOIN history h ON h.id=u.id CROSS JOIN s
  WHERE ${validPosting('b')}
  AND (json_extract(b,'$.revenue')>0 OR json_extract(b,'$.wages')>0 OR json_extract(b,'$.costs')>0)
  AND ((json_type(b,'$.periods') IS NULL AND json_type(b,'$.current') IS NULL)
  OR (json_type(b,'$.periods')='array' AND json_type(b,'$.current')='object'
  AND (json_type(b,'$.period')='null' OR (json_type(b,'$.period')='integer' AND json_extract(b,'$.period') BETWEEN 0 AND s.tick))
  AND ${validPosting("CASE WHEN json_type(b,'$.current')='object' THEN json_extract(b,'$.current') END")}
  AND COALESCE(h.valid,0)=json_array_length(b,'$.periods')
  AND COALESCE(h.revenue,0)+json_extract(b,'$.current.revenue')=json_extract(b,'$.revenue')
  AND COALESCE(h.wages,0)+json_extract(b,'$.current.wages')=json_extract(b,'$.wages')
  AND COALESCE(h.costs,0)+json_extract(b,'$.current.costs')=json_extract(b,'$.costs'))))
  SELECT (SELECT count(*) FROM firms) firms,(SELECT count(*) FROM enterprises) enterprises,
  (SELECT count(*) FROM closed) periods,(SELECT count(*) FROM books) eligible,count(*) verified,
  count(*) FILTER(WHERE migrated=1) migrated,count(*) FILTER(WHERE netProfit>0) profitCount,
  count(*) FILTER(WHERE netProfit<0) lossCount,count(*) FILTER(WHERE netProfit=0) evenCount,
  total(revenue) revenue,total(costs) costs,total(wages) wages,total(netProfit) netProfit FROM summary`;


 // Separate physical-unit catalogue for initial public use. A signed family
 // assignment consumes one registered home irrespective of household size.
 const publicHousingSQL=hasAssignments=>scope+`
  registered AS ${storage} (SELECT home_id,verified_sleeping_places,world_version
  FROM s CROSS JOIN world63_residential_unit_registration_v1
  WHERE epoch_id=s.epochId AND epoch_at=s.epochAt ${cap(ledgerLimit)}),
  assignments AS ${storage} (${hasAssignments?`SELECT home_id,member_count,world_version,world_ms
  FROM world63_residential_family_assignment_v1
  WHERE epoch_id=(SELECT epochId FROM s) AND epoch_at=(SELECT epochAt FROM s) ${cap(ledgerLimit)}`:
  'SELECT NULL home_id,NULL member_count,NULL world_version,NULL world_ms WHERE 0'})
  SELECT (SELECT count(*) FROM registered) scanned,(SELECT count(*) FROM assignments) claims,
  count(*) FILTER(WHERE r.world_version BETWEEN 1 AND s.worldVersion) registered,
  count(*) FILTER(WHERE r.world_version>0 AND a.world_version BETWEEN r.world_version AND s.worldVersion
  AND a.world_ms BETWEEN s.epochAt AND s.worldMs AND a.member_count BETWEEN 1 AND r.verified_sleeping_places) assigned
  FROM s CROSS JOIN registered r LEFT JOIN assignments a ON r.home_id=a.home_id`;

 return {limits,seekingSQL:choicesSQL(false),incomeSQL:payrollSQL(false),housingSQL,publicHousingSQL,vehiclesSQL,businessSQL,
  ...(!offline&&{boundedSeekingSQL:choicesSQL(true),bankIncomeSQL:payrollSQL(true)})};
}
export const onlineSQL=buildEconomySQL();
