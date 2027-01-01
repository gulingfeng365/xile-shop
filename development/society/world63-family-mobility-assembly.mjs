// Offline owner review only. This module reads the original schema and
// prepares one ordered change set. It never executes, signs or deploys it.
import {familyLookupSchema} from './world63-family-mobility-lookup.mjs';
import {familyFeedIndexCandidates} from './world63-family-vehicle-feed-index.mjs';
import {familyNpcBayIndex} from './world63-family-vehicle-feed-national.mjs';
import {familyDriveSchema} from './world63-family-mobility-driving-schema.mjs';
import {familyTrafficSchema,familyReplacedParkSchema} from './world63-family-mobility-traffic.mjs';
import {familyLifecycleSchema} from './world63-family-mobility-lifecycle.mjs';
import {familyCheckoutSchema} from './world63-family-mobility-checkout.mjs';
import {familyRightsSchema} from './world63-family-mobility-rights.mjs';
import {familyMarketSchema} from './world63-family-mobility-market.mjs';
import {familyUseSchema} from './world63-family-mobility-assignment.mjs';
import {familyBankCarSchema} from './world63-family-mobility-loans.mjs';
import {prepareFamilyNpcBank,familyNpcBankReview} from './world63-family-mobility-npc-bank.mjs';
import {prepareFamilyNpcWalk,familyNpcWalkAuthority} from './world63-family-mobility-npc-walk.mjs';

export const familySchemaReview=Symbol('joint original schema review');
const required=[
 'society_npc_economic_principals','society_npc_economic_authorizations','society_receipts','society_world',
 'society_entities','society_pop_members','society_pop_registry_meta','society_pop_events','society_presence','society_nearby',
 'world63_c38_initial_household_receipt_v1','world63_c38_alias_index','world63_c38_allocation_manifest',
 'world63_c38_allocation_revocations','world63_formal_motion_heads','world63_formal_motion_receipts',
 'world63_formal_encounter_receipts','world63_formal_motion_guard','world63_residential_unit_registration_v1',
 'bank_accounts','bank_events','bank_events_apply','bank_one_active_loan','bank_loans','bank_loan_payments','bank_loan_fund','bank_loan_collect',
 'world63_region_source_watermark_v1','world63_region_frame_head_v1','world63_region_lease_v1',
 'world63_region_lease_cell_v1','world63_region_lease_outcome_v1','world63_region_source_watermark_update_guard_v1',
 'world63_region_source_watermark_invalidate_update_v1','world63_region_park_insert_fence_v1',
 'world63_region_park_update_fence_v1','world63_region_park_delete_fence_v1'
];

// #1016's original registered parking fence covers player entities.
// Include the parked poses of non-login principals in the same source
// invalidation. Under an active lease the coordinator rejects the whole
// batch, including a preceding loan, receipt, principal or bank mutation.
const parked=row=>`json_extract(${row}.actor_json,'$.caravan.vehicleParking')`;
function invalidate(row){
 const p=k=>`json_extract(${row}.actor_json,'$.caravan.vehicleParking.pose.${k}')`;
 const overlaps=k=>`(typeof(${p(k)}) NOT IN ('integer','real') OR
   (min_${k}<=${p(k)}+1024 AND max_${k}>=${p(k)}-1024))`;
 return `UPDATE world63_region_source_watermark_v1 SET valid=0
  WHERE epoch_id=${row}.epoch_id AND epoch_at=${row}.epoch_at AND category='registered-parked' AND valid=1
   AND json_extract(${row}.actor_json,'$.caravan.vehicleParking.status')='parked'
   AND ${overlaps('x')} AND ${overlaps('y')};`;
}
export const familyNpcParkSchema=Object.freeze([
 `CREATE TRIGGER world63_family_npc_park_barrier_v1 AFTER UPDATE OF actor_json ON society_npc_economic_principals
  WHEN ${parked('OLD')} IS NOT ${parked('NEW')} OR
   json_extract(OLD.actor_json,'$.caravan.vehicleInstanceId') IS NOT json_extract(NEW.actor_json,'$.caravan.vehicleInstanceId')
   OR json_extract(OLD.actor_json,'$.caravan.model') IS NOT json_extract(NEW.actor_json,'$.caravan.model')
  BEGIN ${invalidate('OLD')} ${invalidate('NEW')} END`,
 `CREATE TRIGGER world63_family_npc_park_added_v1 AFTER INSERT ON society_npc_economic_principals
  WHEN ${parked('NEW')} IS NOT NULL BEGIN ${invalidate('NEW')} END`,
 `CREATE TRIGGER world63_family_npc_park_removed_v1 BEFORE DELETE ON society_npc_economic_principals
  WHEN ${parked('OLD')} IS NOT NULL BEGIN ${invalidate('OLD')} END`
]);
// The original bank applies deposits, funds and collections with triggers.
// A namesake or a disabled guard is not a compatible ledger.
const originalBank='dd6759c736052ccc95e2a6581dcbe6faaf8d3cbf31776dc11337b87adb66a298';
async function schemaDigest(rows){
 const text=JSON.stringify(rows.map(r=>[r.name,r.sql]));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),
  n=>n.toString(16).padStart(2,'0')).join('');
}
const bankDigest=rows=>schemaDigest(rows.filter(r=>r.name.startsWith('bank_')));
const installedKeys=[...new Set([...required,'society_guard','society_post','npc_economic_actor_guard'])];
const inspectInstalled=`SELECT name,sql FROM sqlite_schema WHERE name GLOB 'world63_family_*'
 OR name IN (SELECT value FROM json_each(?)) ORDER BY name`;
// SQLite retains these exact CREATE statements. Compute the expected
// post-install digest during read-only review, before any database changes.
async function installation(rows,changes){
 const definitions=new Map(rows.map(({name,sql})=>[name,sql]));
 for(const [sql] of changes){
  const create=sql.match(/^CREATE (?:UNIQUE )?(?:TRIGGER|INDEX|TABLE) (\w+)/);
  const drop=sql.match(/^DROP (?:TRIGGER|INDEX|TABLE) (\w+)/);
  if(drop)definitions.delete(drop[1]);
  if(create)definitions.set(create[1],sql);
 }
 const ordered=[...definitions.keys()].sort().map(name=>({name,sql:definitions.get(name)}));
 return Object.freeze({objects:ordered.length,sha256:await schemaDigest(ordered)});
}
export async function verifyFamilyInstallation(db,expected,authority){
 if(authority!==familySchemaReview||!db?.prepare||!Number.isSafeInteger(expected?.objects)||
  expected.objects<=installedKeys.length||!(/^[0-9a-f]{64}$/).test(expected.sha256))return false;
 const {results}=await db.prepare(inspectInstalled).bind(JSON.stringify(installedKeys)).all();
 return results?.length===expected.objects&&await schemaDigest(results)===expected.sha256;
}
const prerequisites=`SELECT name,type,sql FROM sqlite_schema WHERE name IN (SELECT value FROM json_each(?)) ORDER BY name`;
const additions=[
 ...familyLookupSchema,...familyFeedIndexCandidates,familyNpcBayIndex,...familyDriveSchema,
 ...familyTrafficSchema,familyReplacedParkSchema,...familyNpcParkSchema,
 ...familyLifecycleSchema,...familyRightsSchema,...familyCheckoutSchema,...familyMarketSchema,
 ...familyBankCarSchema,...familyUseSchema
];
const failed=(code,missing=[])=>({ok:false,code,missing,writes:0});
export async function prepareFamilyAssembly(db,authority){
 if(authority!==familySchemaReview||!db?.prepare)return null;
 const names=JSON.stringify(required);
 const {results:rows}=await db.prepare(prerequisites).bind(names).all();
 const missing=required.filter(name=>!rows.some(r=>r.name===name&&typeof r.sql==='string'));
 if(missing.length)return failed('prerequisites',missing);
 if(await bankDigest(rows)!==originalBank)return failed('original-bank-version');
 const [bank,walk]=await Promise.all([prepareFamilyNpcBank(db,familyNpcBankReview),
  prepareFamilyNpcWalk(db,familyNpcWalkAuthority)]);
 if(!bank||!walk)return failed('original-guard-version');
 const changes=[...additions.map(sql=>[sql]),...bank,...walk];
 const created=changes.map(([sql])=>sql.match(/^CREATE (?:UNIQUE )?(?:TRIGGER|INDEX|TABLE) (\w+)/)?.[1])
  .filter(name=>name?.startsWith('world63_family_'));
 if(new Set(created).size!==created.length)throw Error('重复的车辆数据库对象');
 const prior=await db.prepare("SELECT name FROM sqlite_schema WHERE name GLOB 'world63_family_*' LIMIT 1").first();
 if(prior)return failed('already-present',[prior.name]);
 // Pin every reviewed prerequisite to this exact sqlite_schema before the
 // first change. Do not use IF NOT EXISTS to accept partially installed DDL.
 const check='world63_family_base_check_v1';
 const preflight=[
  [`CREATE TABLE ${check}(n INTEGER NOT NULL CHECK(n=1))`],
  ...rows.map(({name,type,sql})=>[`INSERT INTO ${check} SELECT count(*) FROM sqlite_schema
    WHERE name=? AND type=? AND sql=?`,name,type,sql]),
  ['DROP TABLE '+check]
 ];
 const expected=await installation(rows,changes);
 return Object.freeze({ok:true,writes:0,expected,statements:Object.freeze([...preflight,...changes].map(row=>Object.freeze(row)))});
}
