// Reviewed source-only migration adapter. All SQL changes are returned,
// never applied automatically. This does not authorize a case, actor, trip,
// database migration, source coverage or deployment.
import {roadHold,roadArrival} from './world63-family-mobility-npc-road-schema.mjs';
import {careHold} from './world63-family-mobility-aftercare-schema.mjs';
export const familyNpcWalkAuthority=Symbol('verified NPC activity scheduler');
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const table='world63_family_npc_steps_v1';
const gate=`EXISTS(SELECT 1 FROM ${table} s JOIN world63_family_market_v1 a USING(approval)
 JOIN society_pop_members m ON m.epoch_id=a.epoch_id AND m.epoch_at=a.epoch_at AND m.ordinal=a.ordinal
 JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal
 WHERE s.request_id=NEW.request_id AND s.digest=NEW.payload_hash
  AND NEW.subject_kind='generated-npc' AND a.source_kind='generated-npc'
  AND a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND CAST(a.ordinal AS TEXT)=NEW.subject_key
  AND m.cid=a.cid AND p.cid=a.cid AND a.cid=NEW.cid AND m.generation=a.generation AND p.generation=a.generation
  AND a.generation=NEW.generation AND json_extract(m.current_json,'$.household')=a.household_id
  AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.age')>=18
  AND json_extract(m.current_json,'$.attendance.duty') IS NOT 'on-duty'
  AND json_extract(p.actor_json,'$.caravan') IS NULL
  AND a.issued_version<=NEW.world_version AND a.issued_ms<=NEW.world_ms AND a.until_ms>NEW.world_ms
  AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=a.manifest_id)
  AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 WHERE approval=a.approval)
  AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 WHERE approval=a.approval))`;
// R850 actual sqlite_schema changed: preserve its original append-tranche,
// static-reanchor and direction-intent branches, rather than replacing them
// with the older guard. Only these exact independently verified source pins.
const reviewedGuards=new Set([
 'ef8b7b069a011133400c347e80f9cc62ef6c7f57accacce8a24a908d89553013',
 '3c6e89d6fa3737344dd2f4ab7068dc68535ba062fa46e1171b4e8e58895d6771'
]);
export async function prepareFamilyNpcWalk(db,auth){
 if(auth!==familyNpcWalkAuthority)return null;
 const {sql}=await get(db,"SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'")??{};
 const anchor="OR NEW.subject_kind<>'player' OR NOT EXISTS(";
 if(!sql||!reviewedGuards.has(await hash(sql))||sql.split(anchor).length!==2)return null;
 const entered="OR (NEW.expected_seq>=0 AND (NEW.kind NOT IN ('walk','hold')";
 if(sql.split(entered).length!==2)return null;
 const a="OR (NEW.subject_kind<>'player' AND NOT "+gate+" AND NOT "+roadHold+" AND NOT "+careHold+") OR NOT EXISTS(";
 const b="OR (NEW.expected_seq>=0 AND NOT "+roadArrival+" AND (NEW.kind NOT IN ('walk','hold')";
 const next=sql.replace(anchor,a).replace(entered,b);
 if(next.split(a).length!==2||next.split(b).length!==2||next.replace(b,entered).replace(a,anchor)!==sql)return null;
 return [
  ["CREATE TABLE world63_family_step_review_v1(n INTEGER NOT NULL CHECK(n=1))"],
  ["INSERT INTO world63_family_step_review_v1 SELECT count(*) FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard' AND sql=?",sql],
  ["DROP TABLE world63_family_step_review_v1"],
  [`CREATE TABLE ${table}(request_id TEXT PRIMARY KEY NOT NULL,approval TEXT NOT NULL REFERENCES world63_family_market_v1(approval),
    digest TEXT NOT NULL CHECK(length(digest)=64))`],
  ...['UPDATE','DELETE'].map(op=>[`CREATE TRIGGER world63_family_step_no_${op} BEFORE ${op} ON ${table}
   BEGIN SELECT RAISE(ABORT,'family_step_history'); END`]),
  [`CREATE TRIGGER world63_family_step_no_replace BEFORE INSERT ON ${table}
    WHEN EXISTS(SELECT 1 FROM ${table} WHERE request_id=NEW.request_id)
    BEGIN SELECT RAISE(ABORT,'family_step_history'); END`],
  ['DROP TRIGGER world63_formal_motion_guard'],[next]
 ];
}

