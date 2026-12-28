// Read-only. The audience is a set of disjoint, server-owned ordinal
// intervals, not the first N identities, current map sprites or job slots.
import {populationIndexInfo, populationIndexVersion} from './world63-pop-generated-index.mjs';

import {transportTable,transportMetrics,workWalk,vehicleSQL,modeProjection} from './world63-statistics-transport.mjs';

const districts = new Map(populationIndexInfo().districts.map(d => [d.district, d]));
const integer = x => Number.isSafeInteger(x) && x >= 0;
export const statisticsPeriods = Object.freeze({hour: 3600000, day: 86400000});
export const statisticsHeadSQL = `SELECT w.version worldVersion, json_extract(w.body,'$.now') worldMs,
 json_extract(w.body,'$.tick') tick, e.request_id epochId, e.world_ms epochAt
 FROM society_world w CROSS JOIN (SELECT request_id,world_ms,version FROM society_receipts
 WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 WHERE w.singleton=1 AND w.version>=e.version AND json_extract(w.body,'$.format')=2
 AND json_type(w.body,'$.now') IN ('integer','real') AND json_type(w.body,'$.tick') IN ('integer','real')`;

export function sameStatisticsHead(a, b) {
  return !!a && !!b && integer(a.worldVersion) && a.worldVersion > 0 && integer(a.worldMs) &&
    ['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(a.epochId) &&
    integer(a.tick) && integer(a.epochAt) && a.epochAt <= a.worldMs &&
    ['epochId','epochAt','worldVersion','worldMs','tick'].every(k => a[k] === b[k]);
}

// Keep the SQL plan independent of the population size. Range scans use
// society_pop_members(epoch_id,epoch_at,ordinal). No per-NPC D1/RPC calls.
export function checkedWindows(windows) {
  if (!Array.isArray(windows) || !windows.length || windows.length > 2048) return null;
  if (windows.some(x=>!Array.isArray(x) || x.length!==3)) return null;
  let last = 0;
  const ranges = [], sizes = new Map();
  const sorted = windows.slice().sort((a,b) => a[0] - b[0]);
  for (const [lo, hi, id] of sorted) {
    const d = districts.get(id);
    if (!d || !integer(lo) || !integer(hi) || lo <= last || hi < lo ||
        lo < d.ordinalFirst || hi > d.ordinalLast) return null;
    sizes.set(id,(sizes.get(id)??0)+hi-lo+1);
    // Numeric members and TEXT motion keys share a range when both ends
    // have the same decimal width. Keep the indexed TEXT column uncast.
    let first=lo;
    while (first<=hi) {
      const end=Math.min(hi,10**String(first).length-1);
      ranges.push([first,end,id]);
      first=end+1;
    }
    last = hi;
  }
  return {json: JSON.stringify(ranges), sizes};
}

const base = `WITH s AS MATERIALIZED (SELECT ? eid, ? origin, ? version, ? now, ? since),
 ranges AS MATERIALIZED (SELECT json_extract(value,'$[0]') lo,json_extract(value,'$[1]') hi,
 json_extract(value,'$[2]') area FROM json_each(?)), areas AS (SELECT DISTINCT area FROM ranges)`;
const identitySources = ['society_pop_members', 'society_pop_legacy_identity', 'society_entities'];
const memberSources = [...identitySources, 'society_pop_events', 'society_pop_authority_proofs'];
const housingSources = ['world63_residential_unit_registration_v1', 'world63_residential_family_assignment_v1'];
const shiftSources = ['world63_formal_job_choice_receipts'];
const motionSources = ['world63_formal_motion_heads', 'world63_formal_motion_receipts'];
const commuteSources = ['world63_npc_bakery_commute_trips', 'world63_npc_bakery_commute_intents',
  'world63_npc_wage_reservations'];
const cidIndex='society_pop_source_cid_idx';
export const statisticsEventTables = Object.freeze([...memberSources,...housingSources,...shiftSources,...motionSources,...commuteSources,transportTable]);
const selectionIndex='world63_formal_job_choice_post_selection';
const sources = [cidIndex,selectionIndex,...statisticsEventTables];
const schemaSQL = `SELECT name FROM sqlite_master WHERE type IN ('table','index') AND name IN (${sources.map(() => '?').join(',')})`;

// The live reader never enumerates a whole historical ledger to answer a
// foreground refresh. LIMIT and OFFSET stop on the first key over budget,
// before JSON/proof joins. The gates and aggregates share one SQL snapshot.
// A hit means "unknown" for this group of metrics, never a partial count.
// The separate local reader uses an immutable, read-only SQLite transaction.
export const eventReadLimit=16384;
export const motionReadLimit=65536;
// Only an explicit owner count can afford a wider index check. Its
// second pass returns at most one ordinary query budget of active keys.
export const shiftHistoryLimit=40*eventReadLimit;
const selectionFrom=selected=>'world63_formal_job_choice_receipts j'+
  (selected?' INDEXED BY '+selectionIndex+" WHERE j.outcome='candidate-selected' AND ":' WHERE ')+
  'j.epoch_id=s.eid AND j.epoch_at=s.origin';
const validShift="j.choice='apply' AND j.outcome='candidate-selected' AND j.shift_start<=s.now AND s.now<j.shift_end AND j.world_version<=s.version";

// After the foreground cap, inspect the historical ledger at most once
// per owner part. An incomplete set is never used. IDs stay in the same
// request and are rejoined under the same clock and receipt frontier.
export async function readBatchShiftKeys(db,head,windows,tables) {
  const from='s CROSS JOIN '+selectionFrom(tables.has(selectionIndex));
  const sql=`WITH s AS (SELECT ? eid,? origin,? version,? now)
   SELECT CASE WHEN EXISTS(SELECT 1 FROM ${from} LIMIT 1 OFFSET ${shiftHistoryLimit}) THEN NULL
    ELSE (SELECT json_group_array(entry) FROM (
     SELECT j.rowid entry FROM ${from} AND ${validShift}
      AND j.ordinal BETWEEN ? AND ? LIMIT ${eventReadLimit+1}
    )) END entries`;
  const low=Math.min(...windows.map(w=>w[0])),high=Math.max(...windows.map(w=>w[1]));
  const result=await db.prepare(sql).bind(head.epochId,head.epochAt,head.worldVersion,head.worldMs,low,high).first();
  if(!result?.entries)return null;
  const keys=JSON.parse(result.entries);
  if(!Array.isArray(keys) || keys.length>eventReadLimit || !keys.every(integer))return null;
  return result.entries;
}

function gates(motion,{transport,indexed,offline,shift,exact,selected,shiftKeys}) {
  // For a bounded set of ordinals, probe by canonical TEXT keys. A decimal
  // prefix such as "1" would otherwise also visit every key from "10" to
  // "19999999" across the differing key widths.
  const points=motion && exact;
  const source=points?'points':'ranges';
  const input=points?base+`, points(lo,hi,area) AS MATERIALIZED (
    SELECT lo,hi,area FROM ranges UNION ALL SELECT lo+1,hi,area FROM points WHERE lo<hi)`:base;
  const exceeds=(from,limit=eventReadLimit)=>offline ? '0' :
    'EXISTS(SELECT 1 FROM '+from+' LIMIT 1 OFFSET '+limit+')';
  const actorRange=table=>`s CROSS JOIN ranges q CROSS JOIN ${table} v WHERE
    v.epoch_id=s.eid AND v.epoch_at=s.origin AND v.ordinal BETWEEN q.lo AND q.hi`;
  // Charge for keys visited by the lexical search even across digit widths.
  const heads='s CROSS JOIN '+source+' q CROSS JOIN world63_formal_motion_heads g';
  const activeRange=`WHERE g.epoch_id=s.eid AND g.epoch_at=s.origin AND g.subject_kind='generated-npc'
    AND g.subject_key ${points?'=CAST(q.lo AS TEXT)':'BETWEEN CAST(q.lo AS TEXT) AND CAST(q.hi AS TEXT)'}`;
  const receipts=heads+` CROSS JOIN world63_formal_motion_receipts z ON z.epoch_id=g.epoch_id
    AND z.epoch_at=g.epoch_at AND z.subject_kind=g.subject_kind AND z.subject_key=g.subject_key `+
    activeRange+' AND length(g.subject_key)=length(CAST(q.lo AS TEXT)) AND g.world_ms>s.since';
  const checks=[indexed ? '0' : exceeds("society_entities WHERE kind IN ('people','npcs')")];
  if(motion) {
    if (!points) checks.push(exceeds(heads+' '+activeRange,motionReadLimit));
    checks.push(exceeds(receipts,motionReadLimit));
    if(transport)checks.push(exceeds(actorRange(transportTable),motionReadLimit));
  }
  else checks.push(exceeds(actorRange('society_pop_members')),exceeds(actorRange('society_pop_events')));
  const choices=!motion && shift && !shiftKeys ? exceeds('s CROSS JOIN '+selectionFrom(selected)) : '0';
  const overflow=offline?'0':'CASE '+checks.map(probe=>'WHEN '+probe+' THEN 1').join(' ')+' ELSE 0 END';
  return input+`, guard AS MATERIALIZED (SELECT ${overflow} limited,${choices} shiftLimited),
    b AS MATERIALIZED (SELECT ${source}.* FROM guard CROSS JOIN ${source} WHERE NOT limited)`;
}

// Unary + removes the column affinity so SQLite can use the partial
// expression index for a CID point lookup, including unmaterialized walkers.
const noCollision = (cid,indexed) => `NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l
    WHERE l.epoch_id=s.eid AND l.epoch_at=s.origin AND l.cid=${cid})
  AND ${indexed ? `NOT EXISTS(SELECT 1 FROM society_entities c INDEXED BY society_pop_source_cid_idx
    WHERE c.kind IN ('people','npcs') AND json_type(c.body,'$.cid')='text'
    AND json_extract(c.body,'$.cid')=+${cid})` :
    `${cid} NOT IN (SELECT json_extract(body,'$.cid') FROM society_entities
      WHERE kind IN ('people','npcs') AND json_type(body,'$.cid')='text')`}`;

// The current row is an overlay for the same person. Only the latest
// committed event of each kind may support a fact. An old home or a
// previous job cannot survive a move, leave or later off-duty event.
const members = indexed => `, actors AS NOT MATERIALIZED (
 SELECT b.area, m.ordinal, m.cid, m.generation, m.current_json, m.revision, m.epoch_id, m.epoch_at, m.last_world_ms,
  json_extract(m.current_json,'$.homeId') home, json_extract(m.current_json,'$.district') district,
  json_extract(m.current_json,'$.household') household, json_extract(m.current_json,'$.occupation.assignmentId') assignment,
  json_extract(m.current_json,'$.attendance.siteId') site, json_extract(m.current_json,'$.attendance.duty') duty
 FROM s CROSS JOIN b CROSS JOIN society_pop_members m
 WHERE m.epoch_id=s.eid AND m.epoch_at=s.origin AND m.ordinal BETWEEN b.lo AND b.hi AND
  m.source_kind='generated-npc' AND m.generation=1 AND m.source_revision=0 AND m.source_key=m.population_ref
  AND m.population_ref='${populationIndexVersion}:'||s.eid||':'||m.epoch_at||':'||printf('%08d',m.ordinal)
  AND m.cid GLOB 'npc-cid-*' AND length(m.cid)=72 AND substr(m.cid,9) NOT GLOB '*[^a-f0-9]*'
  AND m.world_version<=s.version AND m.last_world_ms BETWEEN s.origin AND s.now
  AND ${noCollision('m.cid',indexed)}
  AND EXISTS(SELECT 1 FROM society_pop_authority_proofs p WHERE p.epoch_id=s.eid AND p.epoch_at=s.origin
    AND p.proof_id=m.admission_proof AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation
    AND p.kind='admit' AND p.authority_domain='formal-generated-admission' AND p.world_version<=m.world_version
    AND p.expected_revision=0 AND p.payload_hash=m.registration_hash AND p.consumed_request='admit:'||m.registration_request)
  AND ((m.revision=1 AND m.last_request IS NULL) OR EXISTS(SELECT 1 FROM society_pop_events e
    WHERE e.epoch_id=s.eid AND e.epoch_at=s.origin AND e.request_id=m.last_request
    AND e.ordinal=m.ordinal AND e.cid=m.cid AND e.generation=m.generation AND e.revision=m.revision
    AND e.world_version=m.world_version AND e.world_ms=m.last_world_ms
    AND e.next_state_hash=m.state_hash AND e.next_state_json=m.current_json))
)`;

// Resolve a single revision by the member/revision index. Verify the
// consumed proof, not just a client-visible copy of an appointment.
function event(type, domain, extra) {
  return `EXISTS(SELECT 1 FROM society_pop_events e
   JOIN society_pop_authority_proofs p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id
    AND p.kind='event' AND p.authority_domain='formal-${domain}' AND p.ordinal=e.ordinal AND p.cid=e.cid
    AND p.generation=e.generation AND p.world_version=e.world_version AND p.expected_revision=e.expected_revision
    AND p.payload_hash=e.payload_hash AND p.consumed_request='event:'||e.request_id
   WHERE e.epoch_id=a.epoch_id AND e.epoch_at=a.epoch_at AND e.ordinal=a.ordinal AND e.cid=a.cid
    AND e.generation=a.generation AND e.event_type='${type}' AND e.revision<=a.revision
    AND json_extract(e.payload_json,'$.type')=e.event_type
    AND e.world_ms BETWEEN s.origin AND a.last_world_ms AND e.world_version<=s.version
    AND e.revision=(SELECT z.revision FROM society_pop_events z WHERE z.epoch_id=a.epoch_id
      AND z.epoch_at=a.epoch_at AND z.ordinal=a.ordinal AND z.event_type='${type}' ORDER BY z.revision DESC LIMIT 1)
    AND ${extra})`;
}
const residenceMatch = `json_extract(e.payload_json,'$.data.homeId')=a.home
 AND json_extract(e.payload_json,'$.data.district')=a.district
 AND json_extract(e.next_state_json,'$.homeId')=a.home
 AND json_extract(e.next_state_json,'$.district')=a.district`;
const occupied = `${residenceMatch} AND EXISTS(
 SELECT 1 FROM world63_residential_family_assignment_v1 f
 JOIN world63_residential_unit_registration_v1 u ON u.epoch_id=f.epoch_id AND u.epoch_at=f.epoch_at AND u.home_id=f.home_id
 WHERE f.epoch_id=a.epoch_id AND f.epoch_at=a.epoch_at AND f.home_id=a.home AND f.household_id=a.household
 AND u.district=a.district AND u.world_version<=f.world_version AND u.verified_sleeping_places>=f.member_count
 AND f.world_version=e.world_version AND f.world_ms=e.world_ms AND length(f.decision_receipt)>0
 AND json_array_length(f.members_json)=f.member_count
 AND (SELECT count(*) FROM json_each(f.members_json) j WHERE json_extract(j.value,'$.ordinal')=a.ordinal
   AND json_extract(j.value,'$.cid')=a.cid AND json_extract(j.value,'$.generation')=a.generation
   AND json_extract(j.value,'$.revision')=e.expected_revision AND json_extract(j.value,'$.stateHash')=e.prior_state_hash)=1)`;

const matchesJob = `json_extract(e.payload_json,'$.data.assignmentId')=a.assignment
 AND json_extract(e.payload_json,'$.data.employerId')=json_extract(a.current_json,'$.occupation.employerId')
 AND json_extract(e.payload_json,'$.data.roleKey')=json_extract(a.current_json,'$.occupation.roleKey')
 AND json_extract(e.payload_json,'$.data.sector')=json_extract(a.current_json,'$.occupation.sector')
 AND json_extract(e.next_state_json,'$.occupation.assignmentId')=a.assignment
 AND json_extract(e.next_state_json,'$.occupation.sector')=json_extract(a.current_json,'$.occupation.sector')
 AND json_extract(e.next_state_json,'$.occupation.employerId')=json_extract(a.current_json,'$.occupation.employerId')
 AND json_extract(e.next_state_json,'$.occupation.roleKey')=json_extract(a.current_json,'$.occupation.roleKey')
 AND NOT EXISTS(SELECT 1 FROM society_pop_events z WHERE z.epoch_id=a.epoch_id AND z.epoch_at=a.epoch_at
   AND z.ordinal=a.ordinal AND z.revision>e.revision AND z.event_type='leave')`;
const checkedIn = event('attendance','attendance',`e.proof_id=json_extract(a.current_json,'$.attendance.proofReceipt')
 AND e.revision=json_extract(a.current_json,'$.attendance.revision') AND e.world_ms=json_extract(a.current_json,'$.attendance.worldMs')
 AND json_extract(e.payload_json,'$.data.duty')='on-duty'
 AND json_extract(e.payload_json,'$.data.assignmentId')=a.assignment
 AND json_extract(e.payload_json,'$.data.siteId')=a.site
 AND json_extract(e.next_state_json,'$.attendance.duty')='on-duty'
 AND json_extract(e.next_state_json,'$.attendance.siteId')=a.site
 AND json_extract(e.next_state_json,'$.attendance.assignmentId')=a.assignment`);
// No index on ordinal in the selection table. Restrict to live shifts once
// before matching them to actual appointments.
const shifts = ({selected,shiftKeys}) => `, shifts AS MATERIALIZED (
 SELECT j.ordinal,j.cid,j.generation,j.member_revision,j.world_version,j.world_ms,j.site_id,
   j.role_key,j.sector,j.employer_id
 FROM guard CROSS JOIN s CROSS JOIN ${shiftKeys ?
   'json_each(?7) k CROSS JOIN world63_formal_job_choice_receipts j ON j.rowid=k.value WHERE j.epoch_id=s.eid AND j.epoch_at=s.origin' :
   selectionFrom(selected)}
 AND NOT limited AND NOT shiftLimited AND ${validShift})`;
const duringShift = event('appointment','employment',`${matchesJob}
 AND e.revision<json_extract(a.current_json,'$.attendance.revision')
 AND (SELECT count(*) FROM shifts j
  WHERE j.ordinal=a.ordinal AND j.cid=a.cid
  AND j.generation=a.generation AND j.member_revision=e.expected_revision AND j.world_version<=e.world_version
  AND j.site_id=a.site AND j.sector=json_extract(a.current_json,'$.occupation.sector')
  AND j.role_key=json_extract(a.current_json,'$.occupation.roleKey')
  AND j.employer_id=json_extract(a.current_json,'$.occupation.employerId')
  AND j.world_ms<=e.world_ms)=1`);

function memberSQL(flags) {
  const {housing,shift,indexed}=flags;
  return `${gates(false,flags)}${members(indexed)}${shift ? shifts(flags) : ''}, facts AS MATERIALIZED (
 SELECT a.area, a.home IS NOT NULL AND ${event('residence','residence',residenceMatch)} recordedHome,
  ${housing ? "a.home IS NOT NULL AND a.household IS NOT NULL AND " + event('residence','residence',occupied) : 'NULL'} housed,
  a.assignment IS NOT NULL AND ${event('appointment','employment',matchesJob)} appointed,
  a.duty='on-duty' AND a.site IS NOT NULL AND a.assignment=json_extract(a.current_json,'$.attendance.assignmentId')
    AND coalesce(json_extract(a.current_json,'$.lifeState'),'') NOT IN ('incapacitated','deceased') AND ${checkedIn} present,
  ${shift ? "a.duty='on-duty' AND " + duringShift : 'NULL'} inShift
 FROM s CROSS JOIN actors a), scanned AS (
 SELECT b.area, count(*) n FROM s CROSS JOIN b CROSS JOIN society_pop_members m
 WHERE m.epoch_id=s.eid AND m.epoch_at=s.origin AND m.ordinal BETWEEN b.lo AND b.hi GROUP BY b.area
 ), verified AS (
 SELECT area, count(*) materialized,
 count(*) FILTER(WHERE recordedHome) recordedHomes, ${housing ? 'count(*) FILTER(WHERE housed)' : 'NULL'} housed,
 count(*) FILTER(WHERE appointed) appointed, count(*) FILTER(WHERE appointed AND present) checkedIn,
 ${shift ? 'count(*) FILTER(WHERE appointed AND present AND inShift)' : 'NULL'} onDuty FROM facts GROUP BY area)
 SELECT areas.area, limited, shiftLimited, coalesce(materialized,0) materialized, coalesce(n,0)-coalesce(materialized,0) excluded,
 coalesce(recordedHomes,0) recordedHomes, ${housing ? 'coalesce(housed,0)' : 'NULL'} housed,
 coalesce(appointed,0) appointed, coalesce(checkedIn,0) checkedIn, ${shift ? 'coalesce(onDuty,0)' : 'NULL'} onDuty
 FROM guard CROSS JOIN areas LEFT JOIN scanned USING(area) LEFT JOIN verified USING(area)`;
}

// A scheduled journey, a spawn position, an elapsed ETA or an arrival
// without a walk is not motion. A person can take many steps. Count the
// person only once per observation window, even after a later hold.
const onCommute = `EXISTS(SELECT 1 FROM world63_npc_bakery_commute_intents i
 JOIN world63_npc_bakery_commute_trips t USING(trip_id)
 JOIN world63_npc_wage_reservations w ON w.reservation_id=t.reservation_id
 WHERE i.request_id=r.request_id AND i.kind='walk' AND i.expected_seq=r.expected_seq
 AND (i.world_ms,i.real_ms,i.world_version,i.x0,i.y0,i.x,i.y,i.source_receipt)=
     (r.world_ms,r.real_ms,r.world_version,r.x0,r.y0,r.x,r.y,r.source_receipt)
 AND (t.epoch_id,t.epoch_at,t.ordinal,t.cid,t.generation,t.topology_hash)=
     (r.epoch_id,r.epoch_at,CAST(r.subject_key AS INTEGER),r.cid,r.generation,r.topology_hash)
 AND (w.epoch_id,w.epoch_at,w.ordinal,w.cid,w.generation,w.assignment_id,w.site_id)=
     (t.epoch_id,t.epoch_at,t.ordinal,t.cid,t.generation,t.assignment_id,t.site_id)
 AND t.started_ms<=r.world_ms AND t.started_version<=r.world_version AND r.world_ms<w.shift_start
 AND length(t.origin_receipt)>0 AND length(t.approval_digest)=64)`;

function motionSQL(flags) {
  const {commute,indexed,both,transport}=flags;
  const purpose=[...(commute?[onCommute]:[]),...(transport?[workWalk]:[])].join(' OR ')||'NULL';
  const modes=transport?modeProjection(both):null;
  return `${gates(true,flags)}, walks AS NOT MATERIALIZED (
  SELECT b.area, CAST(r.subject_key AS INTEGER) ordinal, r.world_ms=s.now AND r.request_id=h.last_request atHead,
   ${both?'r.world_ms>s.now-3600000 withinHour,':''}
   ${purpose} commute${transport?", 'walk' mode":''}
  FROM s CROSS JOIN b CROSS JOIN world63_formal_motion_heads h
  CROSS JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at
   AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.cid=h.cid
   AND r.generation=h.generation AND r.topology_hash=h.topology_hash AND r.expected_seq<h.seq
  WHERE h.epoch_id=s.eid AND h.epoch_at=s.origin AND h.subject_kind='generated-npc' AND h.generation=1
   AND h.world_ms>s.since AND h.world_ms<=s.now AND h.world_version<=s.version AND h.seq>0
   AND h.subject_key ${flags.exact?'=CAST(b.lo AS TEXT)':'BETWEEN CAST(b.lo AS TEXT) AND CAST(b.hi AS TEXT)'}
   AND length(h.subject_key)=length(CAST(b.lo AS TEXT))
   AND h.subject_key=CAST(CAST(h.subject_key AS INTEGER) AS TEXT)
   AND substr(h.cid,1,8)='npc-cid-' AND length(h.cid)=72 AND substr(h.cid,9) NOT GLOB '*[^a-f0-9]*'
   AND ${noCollision('h.cid',indexed)}
   AND NOT EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=s.eid AND p.epoch_at=s.origin
    AND p.cid=h.cid AND p.ordinal<>CAST(h.subject_key AS INTEGER))
   AND r.world_ms>s.since AND r.world_ms BETWEEN s.origin AND s.now AND r.world_version<=s.version
   AND r.kind='walk' AND r.expected_seq>=0 AND (r.x=r.x0 OR r.y=r.y0)
   AND abs(r.x-r.x0)+abs(r.y-r.y0) BETWEEN 1 AND 80 AND length(r.payload_hash)=64
   AND (r.source_receipt='routine:'||r.request_id OR r.source_receipt='direction:'||
     CASE WHEN r.x>r.x0 THEN 'east' WHEN r.x<r.x0 THEN 'west' WHEN r.y>r.y0 THEN 'south' ELSE 'north' END)
   AND r.world_ms<=h.world_ms AND r.real_ms<=h.real_ms AND r.world_version<=h.world_version
   AND EXISTS(SELECT 1 FROM world63_formal_motion_receipts z WHERE z.epoch_id=h.epoch_id AND z.epoch_at=h.epoch_at
    AND z.subject_kind=h.subject_kind AND z.subject_key=h.subject_key AND z.request_id=h.last_request
    AND (z.cid,z.generation,z.expected_seq+1,z.topology_hash,z.x,z.y,z.world_ms,z.world_version,z.real_ms)=
        (h.cid,h.generation,h.seq,h.topology_hash,h.x,h.y,h.world_ms,h.world_version,h.real_ms))
   AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=s.eid AND m.epoch_at=s.origin
    AND m.ordinal=CAST(h.subject_key AS INTEGER) AND (m.cid<>h.cid OR m.generation<>h.generation OR m.source_kind<>'generated-npc'))
  ${transport?vehicleSQL(both,noCollision('v.cid',indexed)):''}
 ), travelers AS (
  SELECT area, ordinal,
  ${both?'max(withinHour) walkedHour, max(withinHour AND commute) workHour,':''}
  max(atHead) moving, max(commute) commuted, max(atHead AND commute) commuting${modes?.grouped??''}
  FROM walks GROUP BY area,ordinal
 )
 SELECT areas.area,limited, count(ordinal) travelled, count(*) FILTER(WHERE moving) moving,
 ${both?'count(*) FILTER(WHERE walkedHour) travelledHour, '+(commute||transport?'count(*) FILTER(WHERE workHour)':'NULL')+' commutedHour,':''}
 ${commute||transport ? 'count(*) FILTER(WHERE commuted)' : 'NULL'} commuted,
 ${commute||transport ? 'count(*) FILTER(WHERE commuting)' : 'NULL'} commuting${modes?.counted??''}
 FROM guard CROSS JOIN areas LEFT JOIN travelers USING(area) GROUP BY areas.area`;
}

const emptyMembers = {materialized:null, excluded:null, recordedHomes:null, housed:null, appointed:null, checkedIn:null, onDuty:null};
const emptyMotion = {travelled:null, moving:null, commuted:null, commuting:null};
export const emptyStatisticsEvents = period => ({...emptyMembers, ...emptyMotion, covered:null, period});
const check = (row, keys, size) => keys.every(k => row[k] === null || integer(row[k]) && row[k] <= size);

// The SQL result contains at most one aggregate per district. These
// disjoint buckets can be summed up through the entire territory tree.
export function sumStatisticsEvents(rows,period) {
  const result=emptyStatisticsEvents(period);
  if (!rows.length) return result;
  const extra=rows.some(row=>Object.hasOwn(row,'walked'))?transportMetrics:[];
  for(const key of extra)result[key]=null;
  for (const key of [...Object.keys(emptyMembers),...Object.keys(emptyMotion),...extra,'covered']) {
    if (rows.every(x=>integer(x[key]) && x.period===period))
      result[key]=rows.reduce((n,x)=>n+x[key],0);
  }
  const limited=[...new Set(rows.flatMap(row=>row.limited??[]))];
  if (limited.length) result.limited=limited;
  return result;
}

// Detect field-level migration gaps only on a schema error. Each retry
// starts a fresh, complete D1 batch containing its own save boundary.
const missingSchema=error=>[error,error?.cause].some(e=>/no such (column|table|index):|cannot join using column [^\r\n]+ - column not present in both tables/i.test(e?.message??e?.error??e));
async function eventBatch(db,flags,bind) {
  const run=async()=>{
    const reads=[db.prepare(statisticsHeadSQL)],fields=[null];
    if (flags.members) {
      reads.push(bind(memberSQL(flags)));
      fields.push(Object.keys(emptyMembers));
    }
    if (flags.motion) {
      reads.push(bind(motionSQL(flags)));
      fields.push([...Object.keys(emptyMotion),...(flags.transport?modeProjection(flags.both).names:[]),...(flags.both?['travelledHour','commutedHour']:[])]);
    }
    const rows=await db.batch(reads);
    if(rows.length!==reads.length)throw Error('missing statistics batch rows');
    for(const row of rows)if(!row.success)throw Error(row.error??'statistics read failed');
    return {rows,fields};
  };
  try {return await run()} catch(error) {
    if(!missingSchema(error))throw error;
    const usable=async sql=>{
      try {
        const probe=await bind('SELECT * FROM ('+sql+') LIMIT 0').all();
        if (!probe.success) throw Error(probe.error??'statistics schema unavailable');
        return true;
      } catch(e) {
        if(!missingSchema(e))throw e;
        return false;
      }
    };
    // Optional migration tables are never prerequisites for the canonical
    // motion ledger. Probe from a baseline with BOTH extensions disabled;
    // otherwise an outdated transport column makes even valid walks unknown.
    // The commuter ledger and passenger ledger may be installed separately.
    const baseFlags={...flags,housing:false,shift:false,commute:false,transport:false};
    if(flags.members){
      flags.members=await usable(memberSQL(baseFlags));
      if(flags.members)for(const part of ['housing','shift']){
        if(flags[part])flags[part]=await usable(memberSQL({...baseFlags,[part]:true}));
      }
    }
    if(flags.motion){
      flags.motion=await usable(motionSQL(baseFlags));
      if(flags.motion)for(const part of ['commute','transport']){
        if(flags[part])flags[part]=await usable(motionSQL({...baseFlags,[part]:true}));
      }
    }
    return run();
  }
}

export async function readStatisticsSchema(db) {
  const schema=await db.prepare(schemaSQL).bind(...sources).all();
  if (!schema.success) throw Error('statistics schema unavailable');
  return new Set(schema.results.map(x=>x.name));
}

export async function readStatisticsEventGroups(db,scope,period='hour',{offline=false,both=false,exact=false,tables:knownTables,shiftKeys}={}) {
  if (both && (!offline || period!=='day')) return null;
  const ranges=checkedWindows(scope?.windows);
  if (!ranges || !Object.hasOwn(statisticsPeriods,period) || !sameStatisticsHead(scope,scope)) return null;
  const {epochId,epochAt,worldVersion,worldMs}=scope;
  try {
    if (exact && [...ranges.sizes.values()].reduce((n,x)=>n+x,0)>eventReadLimit) return null;
    const tables=knownTables??await readStatisticsSchema(db);
    const has=names=>names.every(n=>tables.has(n));
    const flags={offline,both,exact,shiftKeys,transport:tables.has(transportTable)&&has(memberSources),selected:tables.has(selectionIndex),indexed:tables.has(cidIndex),members:has(memberSources),motion:has(motionSources)&&has(identitySources),
      housing:has(housingSources),shift:has(shiftSources),commute:has(commuteSources)};
    const bind=sql=>db.prepare(sql).bind(epochId,epochAt,worldVersion,worldMs,worldMs-statisticsPeriods[period],
      ranges.json,...(sql.includes('?7')?[shiftKeys]:[]));
    const {rows,fields}=await eventBatch(db,flags,bind);
    if (rows[0].results.length!==1 ||
        !sameStatisticsHead(rows[0].results[0],scope)) return null;
    const grouped=new Map();
    for (const [area,covered] of ranges.sizes) grouped.set(area,{...emptyStatisticsEvents(period),covered});
    if(flags.transport)for(const row of grouped.values())for(const key of transportMetrics)row[key]=null;
    for (let i=1;i<rows.length;i++) {
      const {success,results}=rows[i];
      if (!success || results.length!==grouped.size || new Set(results.map(x=>x.area)).size!==grouped.size) return null;
      for (const row of results) {
        const bucket=grouped.get(row.area);
        if (!bucket || !check(row,fields[i],bucket.covered)) return null;
        if (row.limited===1) {
          (bucket.limited??=[]).push(fields[i].includes('materialized')?'members':'motion');
          continue;
        }
        if (row.shiftLimited===1) {
          (bucket.limited??=[]).push('shifts');
          row.onDuty=null;
        }
        for (const key of fields[i]) bucket[key]=row[key];
      }
    }
    return grouped;
  } catch {
    return null;
  }
}

export async function readStatisticsEvents(db,scope,period='hour',options) {
  const grouped=await readStatisticsEventGroups(db,scope,period,options);
  return grouped ? sumStatisticsEvents([...grouped.values()],period) : emptyStatisticsEvents(period);
}
