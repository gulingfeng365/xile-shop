// Isolated original fixed-slot claim terminal CAS. Never fabricates arrival,
// departure, return receipts or a new duty grant. No real DB/API route.
import {fixedLegacyMark,fixedLegacyFixtureAuthority} from './world63-fixed-legacy-motion-fixture.mjs';
const C='isolated_fixed_legacy_patrol_v1',MARK='isolated-formal-interior-owner-v1';
const N=v=>Number.isSafeInteger(v)&&v>=0,S=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v;
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const fit=(env,db)=>env?.XILE_DB===db&&env.WORLD63_FORMAL_INTERIOR_FIXTURE===MARK&&env.WORLD63_FIXED_LEGACY_FIXTURE===fixedLegacyMark;
const qValid=q=>q&&N(q.index)&&q.index<3780&&Math.floor(q.index/5)%12===1&&[0,2].includes(q.index%5)&&S(q.epochId)&&N(q.epochAt)&&N(q.expectedWorldVersion)&&q.expectedWorldVersion>0&&N(q.worldMs);
const fail=code=>({ok:false,code,writes:0,formalMutationEligible:false,formalDispatch:false});
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const worldFence=`EXISTS(SELECT 1 FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=? AND e.request_id=c.epoch_id AND e.world_ms=c.epoch_at)`;
// Every branch requires an explicit current authoritative fact. Missing
// rows, uncertain JSON, network errors, an unavailable plan or expired
// client lease alone are not evidence of revocation.
const reason=`CASE
 WHEN (SELECT json_extract(body,'$.now') FROM society_world WHERE singleton=1)>=c.shift_end THEN 'shift-ended'
 WHEN EXISTS(SELECT 1 FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=c.source_key AND n.revision BETWEEN 0 AND (SELECT version FROM society_world WHERE singleton=1) AND
  ((json_type(n.body,'$.cid')='text' AND json_extract(n.body,'$.cid')<>c.cid) OR (json_type(n.body,'$.generation')='integer' AND json_extract(n.body,'$.generation')>0 AND json_extract(n.body,'$.generation')<>c.generation))) THEN 'source-continuity-lost'
 WHEN EXISTS(SELECT 1 FROM society_pop_legacy_current l JOIN society_pop_members m ON (m.epoch_id,m.epoch_at,m.source_key,m.cid,m.generation)=(l.epoch_id,l.epoch_at,l.source_key,l.cid,l.generation)
  WHERE l.epoch_id=c.epoch_id AND l.epoch_at=c.epoch_at AND l.source_key=c.source_key AND l.cid=c.cid AND l.generation=c.generation AND m.source_kind='legacy-npc'
   AND (json_type(m.current_json,'$.occupation')='null' OR (json_type(m.current_json,'$.occupation.assignmentId')='text' AND json_extract(m.current_json,'$.occupation.assignmentId')<>c.assignment_id)
    OR (json_type(m.current_json,'$.occupation.roleKey')='text' AND json_extract(m.current_json,'$.occupation.roleKey')<>c.role_key))) THEN 'appointment-revoked'
 WHEN EXISTS(SELECT 1 FROM society_pop_legacy_current l JOIN society_pop_members m ON (m.epoch_id,m.epoch_at,m.source_key,m.cid,m.generation)=(l.epoch_id,l.epoch_at,l.source_key,l.cid,l.generation)
  WHERE l.epoch_id=c.epoch_id AND l.epoch_at=c.epoch_at AND l.source_key=c.source_key AND l.cid=c.cid AND l.generation=c.generation AND m.source_kind='legacy-npc' AND json_extract(m.current_json,'$.lifeState')='incapacitated') THEN 'source-unavailable'
 WHEN EXISTS(SELECT 1 FROM society_entities f WHERE f.kind='firms' AND f.entity_id=CAST(CAST(c.source_key AS INTEGER)/5 AS TEXT)
   AND f.revision BETWEEN 0 AND (SELECT version FROM society_world WHERE singleton=1)
   AND json_extract(f.body,'$.sector')=1 AND json_extract(f.body,'$.city')=c.city
   AND (json_type(f.body,'$.open')='false' OR json_type(f.body,'$.sealed')='true' OR
    EXISTS(SELECT 1 FROM json_each(f.body,'$.staff') j JOIN society_entities p ON p.kind='people' AND p.entity_id=j.value
     WHERE j.type='text' AND json_type(p.body,'$.role')='integer' AND 'base:'||json_extract(p.body,'$.role')=c.role_key AND json_extract(p.body,'$.firm')=CAST(c.source_key AS INTEGER)/5))) THEN 'slot-unavailable'
 ELSE NULL END`;
export function createIsolatedFixedPatrolTerminal({env,db,authority,schedulerCapability,approvedIndex}={}){
 if(authority!==fixedLegacyFixtureAuthority||!fit(env,db)||typeof schedulerCapability!=='symbol'||!N(approvedIndex))return null;
 const allowed=(cap,next,q)=>cap===schedulerCapability&&next===env&&fit(next,db)&&qValid(q)&&q.index===approvedIndex;
 return Object.freeze({async terminateIfInvalid(cap,next,q,claimId){
  if(!allowed(cap,next,q)||!S(claimId))return fail('isolated-scheduler');
  let attempted=false,wrote=false;
  try{
   const params=[q.epochId,q.epochAt,String(q.index),claimId,q.expectedWorldVersion,q.worldMs];
   // Single native atomic update also checks the current world and terminal
   // reason at its own commit point. No location, receipt or identity writes.
   attempted=true;
   const r=await db.prepare(`UPDATE ${C} AS c SET active=0,terminal_kind=(${reason}),terminal_world_version=?,terminal_world_ms=?
    WHERE c.epoch_id=? AND c.epoch_at=? AND c.source_key=? AND c.claim_id=? AND c.active=1 AND c.end_receipt IS NULL AND c.terminal_kind IS NULL AND ${worldFence} AND (${reason}) IS NOT NULL`).bind(q.expectedWorldVersion,q.worldMs,...params).run();
   wrote=r?.meta?.changes===1;
   const state=await get(db,`SELECT active,terminal_kind,terminal_world_version,terminal_world_ms,end_receipt,${worldFence} AS current_world FROM ${C} c WHERE c.epoch_id=? AND c.epoch_at=? AND c.source_key=? AND c.claim_id=?`,q.expectedWorldVersion,q.worldMs,q.epochId,q.epochAt,String(q.index),claimId);
   if(state?.active===0&&state.terminal_kind&&state.end_receipt===null&&((wrote&&state.terminal_world_version===q.expectedWorldVersion&&state.terminal_world_ms===q.worldMs)||(!wrote&&state.current_world===1)))return {ok:true,kind:state.terminal_kind,replayed:!wrote,writes:wrote?1:0,formalMutationEligible:false,formalDispatch:false,returned:false};
   return wrote?{...fail('terminal-receipt-unconfirmed'),writes:null,receiptCommitUnknown:true}:fail('claim-not-authoritatively-invalid');
  }catch{return attempted?{...fail('terminal-receipt-unconfirmed'),writes:null,receiptCommitUnknown:true}:fail('terminal-cas-rejected')}
 }});
}
