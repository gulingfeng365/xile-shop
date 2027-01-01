// Optional transport-owner candidate. No HTTP, cron or implicit DDL. Only
// a server adapter resolving a committed, passenger-specific receipt may
// supply a leg. A vehicle movement or a seat reservation alone is not one.
import {statisticsHeadSQL} from './world63-statistics-events.mjs';
export const transportAuthority=Symbol('formal generated passenger ledger');
export const transportDDL=Object.freeze([
  `CREATE TABLE world63_npc_transport_steps_v1(
    epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000),
    cid TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation=1), receipt TEXT NOT NULL,
    world_version INTEGER NOT NULL, start_ms INTEGER NOT NULL, world_ms INTEGER NOT NULL,
    mode TEXT NOT NULL CHECK(mode IN ('walk','car','bus','tram')), moving INTEGER NOT NULL CHECK(moving IN (0,1)),
    origin TEXT NOT NULL, destination TEXT NOT NULL, passenger_proof TEXT NOT NULL, motion_proof TEXT NOT NULL,
    choice_id TEXT, assignment_id TEXT, site_id TEXT,
    CHECK(start_ms>=epoch_at AND start_ms<world_ms AND origin<>destination),
    CHECK((choice_id IS NULL AND assignment_id IS NULL AND site_id IS NULL) OR
      (choice_id IS NOT NULL AND assignment_id IS NOT NULL AND site_id IS NOT NULL)),
    PRIMARY KEY(epoch_id,epoch_at,ordinal,world_ms,receipt),
    UNIQUE(epoch_id,epoch_at,receipt), UNIQUE(epoch_id,epoch_at,ordinal,motion_proof)
  )`,
  ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_npc_transport_no_${op} BEFORE ${op}
    ON world63_npc_transport_steps_v1 BEGIN SELECT RAISE(ABORT,'immutable NPC transport observation'); END`)
]);
const key=x=>typeof x==='string' && x.length>0 && x.length<=256 && x.trim()===x;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const fail=code=>({ok:false,code});

// The field binding order mirrors transportDDL. No evidence is sourced
// from a caller-provided payload, only the provider's sealed observation.
const job=`EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts j
 JOIN society_pop_events e ON e.epoch_id=j.epoch_id AND e.epoch_at=j.epoch_at
  AND e.ordinal=j.ordinal AND e.revision=j.member_revision+1 AND e.event_type='appointment'
 JOIN society_pop_authority_proofs p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id
 WHERE j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.request_id=?16
 AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=m.generation AND j.site_id=?18
 AND j.choice='apply' AND j.outcome='candidate-selected' AND ?9<j.shift_start
 AND j.world_ms<=e.world_ms AND e.world_ms<=?8 AND j.world_version<=e.world_version AND e.world_version<=?7
 AND p.kind='event' AND p.authority_domain='formal-employment' AND p.consumed_request='event:'||e.request_id
 AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation AND p.world_version=e.world_version
 AND p.payload_hash=e.payload_hash AND p.expected_revision=e.expected_revision AND e.expected_revision=j.member_revision
 AND e.cid=m.cid AND e.generation=m.generation AND e.revision<=m.revision
 AND json_extract(m.current_json,'$.occupation.assignmentId')=?17
 AND json_extract(e.next_state_json,'$.occupation.assignmentId')=?17
 AND json_extract(e.payload_json,'$.data.assignmentId')=?17
 AND json_extract(e.payload_json,'$.data.employerId')=j.employer_id
 AND json_extract(e.payload_json,'$.data.roleKey')=j.role_key
 AND json_extract(e.payload_json,'$.data.sector')=j.sector
 AND NOT EXISTS(SELECT 1 FROM society_pop_events z WHERE z.epoch_id=e.epoch_id AND z.epoch_at=e.epoch_at
   AND z.ordinal=e.ordinal AND z.revision>e.revision AND z.event_type IN ('leave','appointment')))`;
const foot=`EXISTS(SELECT 1 FROM world63_formal_motion_receipts r WHERE r.epoch_id=m.epoch_id AND r.epoch_at=m.epoch_at
 AND r.subject_kind='generated-npc' AND r.subject_key=CAST(m.ordinal AS TEXT) AND r.request_id=?15
 AND r.cid=m.cid AND r.generation=m.generation AND r.world_ms=?9 AND r.world_version=?7 AND r.kind='walk'
 AND r.expected_seq>=0 AND (r.x=r.x0 OR r.y=r.y0) AND abs(r.x-r.x0)+abs(r.y-r.y0) BETWEEN 1 AND 80)`;

export async function appendVerifiedTransport(db,receipt,{resolveCommittedLeg}={},authority){
  if(authority!==transportAuthority || !key(receipt) || typeof resolveCommittedLeg!=='function')
    return fail('transport-owner-required');
  try{
    const r=await resolveCommittedLeg(db,receipt);
    if(!r || r.receipt!==receipt || r.source!=='formal-npc-transport-v1' || r.committed!==true ||
      r.subject!=='generated-npc' || r.passengerVerified!==true || r.pathVerified!==true ||
      !['car','bus','tram','walk'].includes(r.mode) || !['personal','work'].includes(r.purpose) ||
      ![r.epochId,r.cid,r.origin,r.destination,r.passengerProof,r.motionProof].every(key) ||
      r.origin===r.destination || r.motionProof===r.passengerProof || typeof r.moving!=='boolean' ||
      ![r.ordinal,r.worldVersion,r.epochAt,r.startMs,r.worldMs].every(nat) || r.generation!==1 ||
      r.startMs<r.epochAt || r.startMs>=r.worldMs || !/^npc-cid-[0-9a-f]{64}$/.test(r.cid))
      return fail('missing-passenger-motion');
    const work=r.purpose==='work';
    const links=[r.choiceId,r.assignmentId,r.siteId];
    if(work ? !links.every(key) || r.worksiteVerified!==true : links.some(x=>x!=null))
      return fail('unverified-worksite');
    const values=[r.epochId,r.epochAt,r.ordinal,r.cid,r.generation,receipt,r.worldVersion,r.startMs,r.worldMs,r.mode,
      Number(r.moving),r.origin,r.destination,r.passengerProof,r.motionProof,...links.map(x=>x??null)];
    const sql=`INSERT INTO world63_npc_transport_steps_v1 SELECT ${values.map((_,i)=>'?'+(i+1)).join(',')}
      FROM (${statisticsHeadSQL}) s CROSS JOIN society_pop_members m WHERE s.epochId=?1 AND s.epochAt=?2
      AND s.worldMs=?9 AND s.worldVersion=?7 AND m.epoch_id=?1 AND m.epoch_at=?2 AND m.ordinal=?3
      AND m.cid=?4 AND m.generation=?5 AND m.source_kind='generated-npc' AND m.world_version<=?7
      AND m.last_world_ms<=?9 AND json_extract(m.current_json,'$.lifeState')='active'
      AND NOT EXISTS(SELECT 1 FROM world63_npc_transport_steps_v1 v WHERE v.epoch_id=?1 AND v.epoch_at=?2
        AND v.ordinal=?3 AND v.world_ms>?8)
      ${work?'AND '+job:''} ${r.mode==='walk'?'AND '+foot:''}
      ON CONFLICT DO NOTHING`;
    const result=await db.prepare(sql).bind(...values).run();
    if(result?.success && result.meta?.changes===1)return {ok:true,inserted:true};
    return fail('duplicate-or-stale');
  }catch{return fail('transport-source-unavailable')}
}
