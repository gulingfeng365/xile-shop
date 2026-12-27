// Independent read-only compatibility adapter for R551 first-range and #742
// separately signed initial append tranche. No write, activation, alias, motion,
// employment, scene or public route capability. National owner may integrate.
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {readGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {generatedFormalCidProposal,readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readActiveGeneratedTrancheMembership,readGeneratedTrancheCounts,generatedTrancheAuthority} from './world63-pop-append-tranche-store.mjs';
export const unifiedGeneratedAdmissionAuthority=Symbol('unified generated population read only');
const P=25000000,TARGET=600000,N=n=>Number.isSafeInteger(n)&&n>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=160,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const first=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const epochSql="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const districts=populationIndexInfo().districts,byDistrict=new Map(districts.map(d=>[d.district,d]));
async function head(db,epochId,epochAt){
 if(!S(epochId)||!N(epochAt))return null;
 const h=await first(db,`SELECT w.version,e.request_id epoch_id,e.world_ms epoch_at,p.generated_count,p.linked_old_count,p.plan_hash,p.approval_id,p.world_version FROM society_world w CROSS JOIN (${epochSql}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`);
 return h&&h.epoch_id===epochId&&h.epoch_at===epochAt&&N(h.version)&&h.version>=h.world_version&&N(h.generated_count)&&N(h.linked_old_count)&&h.generated_count+h.linked_old_count===TARGET&&H(h.plan_hash)&&S(h.approval_id)?h:null
}
const sameHead=(a,b)=>!!a&&!!b&&a.epoch_id===b.epoch_id&&a.epoch_at===b.epoch_at&&a.version===b.version&&a.plan_hash===b.plan_hash&&a.generated_count===b.generated_count&&a.linked_old_count===b.linked_old_count;
const tables=['scope','shards','approvals','activations','revocations'],requiredSchema=new Map([
 ...tables.map(x=>['society_pop_append_tranche_'+x,'table']),['society_pop_append_identity_snapshot_v1','view'],['society_pop_append_tranche_ordinal','index'],
 ...['scope_insert','shard_insert','approval_insert','activation_insert','revocation_insert'].map(x=>['society_pop_append_'+x,'trigger']),
 ...tables.flatMap(x=>['update','delete'].map(a=>['society_pop_append_'+x+'_immutable_'+a,'trigger']))
]);
async function appendSchema(db){
 const names=[...requiredSchema.keys()],rows=await all(db,"SELECT name,type FROM sqlite_master WHERE name IN ("+names.map(()=>'?').join(',')+")",...names);
 if(rows.length===0)return 'absent';
 return rows.length===requiredSchema.size&&rows.every(r=>requiredSchema.get(r.name)===r.type)?'present':'incomplete';
}
async function originalMembership(db,h,base){
 const r=await first(db,'SELECT ranges_json FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=? AND origin_district=?',h.epoch_id,h.epoch_at,base.baselineDistrict);
 if(!r)throw Error('old range unavailable');const d=byDistrict.get(base.baselineDistrict),rows=JSON.parse(r.ranges_json);if(!Array.isArray(rows))throw Error('invalid old ranges');let last=d.ordinalFirst-1;
 for(const pair of rows){if(!Array.isArray(pair)||pair.length!==2||!N(pair[0])||!N(pair[1])||pair[0]<=last||pair[0]<d.ordinalFirst||pair[1]<pair[0]||pair[1]>d.ordinalLast)throw Error('invalid old interval');last=pair[1]}
 let l=0,u=rows.length-1;while(l<=u){let m=(l+u)>>1,r=rows[m];if(base.ordinal<r[0])u=m-1;else if(base.ordinal>r[1])l=m+1;else return true}return false
}
function appendStatusFromCounts(c){return c?.scopeHash?{scopeHash:c.scopeHash,revoked:c.revoked,open:c.newMaterializationOpen,newAdmitted:c.newAdmitted,totalAdmitted:c.totalAdmitted}:null}
const sameAppend=(a,b)=>a===null&&b===null||!!a&&!!b&&a.scopeHash===b.scopeHash&&a.revoked===b.revoked&&a.open===b.open&&a.newAdmitted===b.newAdmitted&&a.totalAdmitted===b.totalAdmitted;
// One final SQLite statement observes world version and append revocation in
// the same snapshot. No stale combination of separate final head/status reads.
async function finalAppendCheckpoint(db,h,status){
 const r=await first(db,`SELECT w.version,e.request_id epoch_id,e.world_ms epoch_at,p.generated_count,p.linked_old_count,p.plan_hash,p.approval_id,p.world_version,
 v.activation_id,t.tranche_id,t.selected_count,t.total_admitted,EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id) revoked
 FROM society_world w CROSS JOIN (${epochSql}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 LEFT JOIN society_pop_append_tranche_activations v ON v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 LEFT JOIN society_pop_append_tranche_scope t ON t.tranche_id=v.tranche_id AND t.old_range_plan_hash=p.plan_hash AND v.world_version<=w.version
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND p.epoch_id=? AND p.epoch_at=?`,h.epoch_id,h.epoch_at);
 if(!sameHead(h,r)||r.activation_id&&!r.tranche_id)return false;
 const next=r.tranche_id?{scopeHash:r.tranche_id,revoked:r.revoked===1,open:r.revoked!==1,newAdmitted:r.selected_count,totalAdmitted:r.total_admitted}:null;
 return sameAppend(status,next)
}
// Historical range receipt only for a revoked, previously activated scope.
// Never resolve a draft/unapproved scope or authorize new materialization.
async function retainedRevokedMembership(db,h,base){
 const r=await first(db,`WITH a AS (SELECT v.activation_id,v.approval_id,t.tranche_id,t.bitmap_root FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope t USING(tranche_id)
 WHERE v.epoch_id=?1 AND v.epoch_at=?2 AND v.world_version<=?4 AND t.old_range_plan_hash=?5 AND EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations x WHERE x.approval_id=v.approval_id)),
 s AS (SELECT q.origin_district,q.ordinal_first,q.ordinal_last,q.bitmap_blob FROM society_pop_append_tranche_shards q WHERE q.tranche_id=(SELECT tranche_id FROM a) AND q.ordinal_first<=?3 ORDER BY q.ordinal_first DESC LIMIT 1)
 SELECT a.activation_id,a.approval_id,a.tranche_id,a.bitmap_root,s.origin_district FROM a CROSS JOIN s WHERE ?3 BETWEEN s.ordinal_first AND s.ordinal_last
 AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?3-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?3-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?3-s.ordinal_first)%8)%4))&1=1`,h.epoch_id,h.epoch_at,base.ordinal,h.version,h.plan_hash);
 return r&&r.origin_district===base.baselineDistrict?{trancheId:r.tranche_id,scopeHash:r.tranche_id,approvalId:r.approval_id,activationId:r.activation_id,bitmapRoot:r.bitmap_root,originDistrict:r.origin_district}:null
}
async function appendIdentity(db,h,base,membership,revoked){
 const q={epochId:h.epoch_id,epochAt:h.epoch_at,ordinal:base.ordinal},cid=await generatedFormalCidProposal(q);if(!S(cid))return null;
 // Same formal namespace collision barriers as the R551 first-range reader,
 // plus a conflicting C38 alias ordinal/CID/generation check (no PN reads).
 const row=await first(db,`SELECT 1 ok, EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=?1 AND z.epoch_at=?2 AND z.ordinal=?3) stored
 WHERE NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('npcs','people') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE ((m.epoch_id=?1 AND m.epoch_at=?2 AND m.ordinal=?3) OR m.cid=?4) AND (m.epoch_id<>?1 OR m.epoch_at<>?2 OR m.ordinal<>?3 OR m.cid<>?4 OR m.generation<>1 OR m.source_kind<>'generated-npc' OR m.source_revision<>0 OR m.source_key<>?5 OR m.population_ref<>?5))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=?4 OR a.formal_ordinal=?3) AND (a.formal_cid<>?4 OR a.formal_ordinal<>?3 OR a.generation<>1))`,q.epochId,q.epochAt,q.ordinal,cid,base.populationReference);
 if(row?.ok!==1)return null;const member=row.stored===1?await readFormalPopMember(db,q,formalPopDurableAuthority):null;
 if(row.stored===1&&(!member||member.registeredCid!==cid||member.registeredGeneration!==1||member.sourceKind!=='generated-npc'||member.populationReference!==base.populationReference))return null;
 const materialized=!!member;
 return {...base,epochId:q.epochId,epochAt:q.epochAt,worldVersion:h.version,registeredCid:cid,registeredGeneration:1,
  // Revocation preserves registered reservation and previously durable state.
  // Never hand a revoked unmaterialized identity to legacy lazy callers as admitted.
  formalRangeAdmitted:!revoked||materialized,registeredRangeAdmitted:true,materializationOpen:!revoked,admissionSource:'append-only-tranche-v1',admissionStatus:revoked?(materialized?'append-revoked-materialized':'append-revoked-unmaterialized'):'append-active',
  rangeId:membership.scopeHash+':'+membership.originDistrict,rangeApprovalId:membership.approvalId,rangePlanHash:membership.scopeHash,baseRangePlanHash:h.plan_hash,rangeRevision:1,
  trancheId:membership.trancheId,activationId:membership.activationId,bitmapRoot:membership.bitmapRoot,originDistrict:membership.originDistrict,materialized,overlayRevision:member?.overlayRevision??null,sourceKind:member?.sourceKind??'generated-npc',
  current:member?.current??{...base.current,reason:revoked?'formal-append-revoked-no-state-overlay':'formal-append-range-no-state-overlay'},addedPopulation:0,writes:0};
}
// Existing first-range durable members only: a world tick cannot invalidate a
// cryptographically verified overlay when every relevant immutable/fresh row
// still matches in one SQLite statement. No implicit write or new admission.
const stableCanonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(stableCanonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stableCanonical(x[k])).join(',')+'}'):JSON.stringify(x);
async function stableMaterializedFirstCheckpoint(db,h,base,old){
 if(!old.materialized||old.sourceKind!=='generated-npc'||old.registeredGeneration!==1||!N(old.overlayRevision)||old.overlayRevision<1||old.populationReference!==base.populationReference||old.rangeApprovalId!==h.approval_id||!S(old.registeredCid)||!old.current)return null;
 const prefix=h.plan_hash+':';if(typeof old.rangeId!=='string'||!old.rangeId.startsWith(prefix))return null;
 const firstOrdinal=Number(old.rangeId.slice(prefix.length));if(!N(firstOrdinal)||firstOrdinal<1||old.rangeId!==prefix+firstOrdinal)return null;
 const current=stableCanonical(old.current),stateHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(current))),b=>b.toString(16).padStart(2,'0')).join('');
 const row=await first(db,`SELECT w.version FROM society_world w CROSS JOIN (${epochSql}) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN society_pop_generated_ranges r ON r.epoch_id=p.epoch_id AND r.epoch_at=p.epoch_at AND r.origin_district=?3
 JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=?4
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2
 AND w.version>=?5 AND w.version>=p.world_version AND w.version>=m.world_version
 AND p.plan_hash=?6 AND p.approval_id=?7 AND p.generated_count=?8 AND p.linked_old_count=?9 AND p.world_version=?10
 AND EXISTS(SELECT 1 FROM json_each(r.ranges_json) j WHERE json_type(j.value,'$[0]')='integer' AND json_type(j.value,'$[1]')='integer' AND json_extract(j.value,'$[0]')=?11 AND ?4 BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))
 AND m.cid=?12 AND m.generation=1 AND m.source_kind='generated-npc' AND m.source_revision=0 AND m.source_key=?13 AND m.population_ref=?13 AND m.revision=?14 AND m.state_hash=?15 AND m.current_json=?16
 AND ((m.revision=1 AND m.last_request IS NULL) OR (m.revision>1 AND EXISTS(SELECT 1 FROM society_pop_events ev WHERE ev.epoch_id=m.epoch_id AND ev.epoch_at=m.epoch_at AND ev.ordinal=m.ordinal AND ev.request_id=m.last_request AND ev.revision=m.revision AND ev.next_state_hash=m.state_hash AND ev.world_ms=m.last_world_ms)))
 AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('npcs','people') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members x WHERE x.cid=m.cid AND (x.epoch_id<>m.epoch_id OR x.epoch_at<>m.epoch_at OR x.ordinal<>m.ordinal))
 AND EXISTS(SELECT 1 FROM world63_c38_alias_index a JOIN world63_c38_allocation_manifest b USING(manifest_id) WHERE a.formal_cid=m.cid AND a.formal_ordinal=m.ordinal AND a.generation=1 AND a.origin_district=r.origin_district AND b.epoch_id=m.epoch_id AND b.epoch_at=m.epoch_at AND b.range_plan_hash=p.plan_hash AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=b.manifest_id))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=m.cid OR a.formal_ordinal=m.ordinal) AND (a.formal_cid<>m.cid OR a.formal_ordinal<>m.ordinal OR a.generation<>1 OR a.origin_district<>r.origin_district))`,h.epoch_id,h.epoch_at,base.baselineDistrict,base.ordinal,h.version,h.plan_hash,h.approval_id,h.generated_count,h.linked_old_count,h.world_version,firstOrdinal,old.registeredCid,base.populationReference,old.overlayRevision,stateHash,current);
 return N(row?.version)&&row.version>=h.version?row.version:null
}
// Existing active append members only: preserve exact snapshot identity/alias,
// scope, signed activation and bit membership despite unrelated world ticks.
// No new materialization, no revoked scope fallback, and no write authority.
async function stableMaterializedAppendCheckpoint(db,h,base,counts,membership){
 const status=appendStatusFromCounts(counts),d=byDistrict.get(base.baselineDistrict);
 if(!status?.open||status.revoked||!H(status.scopeHash)||!H(counts.bitmapRoot)||!d||counts.existingAdmitted!==h.generated_count||!N(status.newAdmitted)||status.totalAdmitted!==h.generated_count+status.newAdmitted)return null;
 const q={epochId:h.epoch_id,epochAt:h.epoch_at,ordinal:base.ordinal},cid=await generatedFormalCidProposal(q);
 if(!S(cid))return null;
 const member=await readFormalPopMember(db,q,formalPopDurableAuthority);
 if(!member?.materialized||member.registeredCid!==cid||member.registeredGeneration!==1||member.sourceKind!=='generated-npc'||member.populationReference!==base.populationReference||!N(member.overlayRevision)||member.overlayRevision<1||!member.current)return null;
 const current=stableCanonical(member.current),stateHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(current))),b=>b.toString(16).padStart(2,'0')).join('');
 const r=await first(db,`SELECT w.version,v.activation_id,v.approval_id,t.tranche_id,t.bitmap_root,s.origin_district
 FROM society_world w CROSS JOIN (${epochSql}) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN society_pop_append_tranche_activations v ON v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=v.tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals ap ON ap.approval_id=v.approval_id AND ap.tranche_id=t.tranche_id
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=?3
 JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=?4
 JOIN world63_c38_allocation_manifest c ON c.manifest_id=t.c38_manifest_id AND c.epoch_id=p.epoch_id AND c.epoch_at=p.epoch_at
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2
 AND w.version>=?5 AND w.version>=p.world_version AND w.version>=v.world_version AND w.version>=m.world_version
 AND p.plan_hash=?6 AND p.approval_id=?7 AND p.generated_count=?8 AND p.linked_old_count=?9 AND p.world_version=?10
 AND t.tranche_id=?11 AND t.bitmap_root=?12 AND t.selected_count=?13 AND t.total_admitted=?14 AND t.old_range_plan_hash=p.plan_hash
 AND c.range_plan_hash=p.plan_hash AND c.allocation_hash=t.old_allocation_hash AND c.district_ranges_hash=t.old_range_hash
 AND ap.expected_world_version=v.world_version
 AND (?15 IS NULL OR v.approval_id=?15) AND (?16 IS NULL OR v.activation_id=?16)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=c.manifest_id)
 AND s.ordinal_first=?17 AND s.ordinal_last=?18 AND ?4 BETWEEN s.ordinal_first AND s.ordinal_last AND typeof(s.bitmap_blob)='blob'
 AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?4-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?4-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?4-s.ordinal_first)%8)%4))&1=1
 AND EXISTS(SELECT 1 FROM society_pop_generated_ranges f WHERE f.epoch_id=p.epoch_id AND f.epoch_at=p.epoch_at AND f.origin_district=s.origin_district AND NOT EXISTS(SELECT 1 FROM json_each(f.ranges_json) j WHERE ?4 BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')))
 AND m.cid=?19 AND m.generation=1 AND m.source_kind='generated-npc' AND m.source_revision=0 AND m.source_key=?20 AND m.population_ref=?20 AND m.revision=?21 AND m.state_hash=?22 AND m.current_json=?23
 AND ((m.revision=1 AND m.last_request IS NULL) OR (m.revision>1 AND EXISTS(SELECT 1 FROM society_pop_events ev WHERE ev.epoch_id=m.epoch_id AND ev.epoch_at=m.epoch_at AND ev.ordinal=m.ordinal AND ev.request_id=m.last_request AND ev.revision=m.revision AND ev.next_state_hash=m.state_hash AND ev.world_ms=m.last_world_ms)))
 AND NOT EXISTS(SELECT 1 FROM society_entities x WHERE x.kind IN ('npcs','people') AND json_type(x.body,'$.cid')='text' AND json_extract(x.body,'$.cid')=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members x WHERE x.cid=m.cid AND (x.epoch_id<>m.epoch_id OR x.epoch_at<>m.epoch_at OR x.ordinal<>m.ordinal))
 AND EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE a.manifest_id=c.manifest_id AND a.formal_cid=m.cid AND a.formal_ordinal=m.ordinal AND a.generation=1 AND a.origin_district=s.origin_district)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=m.cid OR a.formal_ordinal=m.ordinal) AND (a.manifest_id<>c.manifest_id OR a.formal_cid<>m.cid OR a.formal_ordinal<>m.ordinal OR a.generation<>1 OR a.origin_district<>s.origin_district))`,h.epoch_id,h.epoch_at,base.baselineDistrict,base.ordinal,h.version,h.plan_hash,h.approval_id,h.generated_count,h.linked_old_count,h.world_version,status.scopeHash,counts.bitmapRoot,status.newAdmitted,status.totalAdmitted,membership?.approvalId??null,membership?.activationId??null,d.ordinalFirst,d.ordinalLast,cid,base.populationReference,member.overlayRevision,stateHash,current);
 if(!N(r?.version)||r.version<h.version||!S(r.activation_id)||!S(r.approval_id)||r.tranche_id!==status.scopeHash||r.bitmap_root!==counts.bitmapRoot||r.origin_district!==base.baselineDistrict)return null;
 return {...base,epochId:q.epochId,epochAt:q.epochAt,worldVersion:r.version,registeredCid:cid,registeredGeneration:1,
  formalRangeAdmitted:true,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'append-only-tranche-v1',admissionStatus:'append-active',
  rangeId:r.tranche_id+':'+r.origin_district,rangeApprovalId:r.approval_id,rangePlanHash:r.tranche_id,baseRangePlanHash:h.plan_hash,rangeRevision:1,
  trancheId:r.tranche_id,activationId:r.activation_id,bitmapRoot:r.bitmap_root,originDistrict:r.origin_district,materialized:true,overlayRevision:member.overlayRevision,sourceKind:member.sourceKind,
  current:member.current,addedPopulation:0,writes:0};
}
export async function readUnifiedGeneratedAdmission(db,{epochId,epochAt,ordinal,originDistrict,generation=1,worldVersion}={},authority){
 if(authority!==unifiedGeneratedAdmissionAuthority||generation!==1||!N(ordinal)||ordinal<1||ordinal>P||originDistrict!==undefined&&!byDistrict.has(originDistrict)||worldVersion!==undefined&&!N(worldVersion))return null;
 try{
  const q={epochId,epochAt,ordinal},base=resolveGeneratedPopulation(ordinal,q);if(!base||originDistrict!==undefined&&originDistrict!==base.baselineDistrict)return null;
  const h=await head(db,epochId,epochAt);if(!h||worldVersion!==undefined&&worldVersion!==h.version)return null;
  const old=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
  if(old){if(old.originDistrict!==base.baselineDistrict||old.registeredGeneration!==1)return null;
   const observed=await head(db,epochId,epochAt);let readVersion=h.version;
   if(!sameHead(h,observed)){if(worldVersion!==undefined||!old.materialized)return null;readVersion=await stableMaterializedFirstCheckpoint(db,h,base,old);if(readVersion===null)return null;}
   return {...old,worldVersion:readVersion,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'first-batch-range-v1',admissionStatus:'first-range-active',rangePlanHash:h.plan_hash,baseRangePlanHash:h.plan_hash,addedPopulation:0,writes:0}}
  // A failed first-range identity check is not permission to fall through.
  if(await originalMembership(db,h,base))return null;
  if(await appendSchema(db)!=='present')return null;
  const counts=await readGeneratedTrancheCounts(db,{epochId,epochAt},generatedTrancheAuthority),status=appendStatusFromCounts(counts);if(!counts||!status)return null;
  let m,revoked=status.revoked;
  if(status.open&&!revoked)m=await readActiveGeneratedTrancheMembership(db,{...q,originDistrict:base.baselineDistrict,generation,worldVersion:h.version},generatedTrancheAuthority);
  else if(revoked&&!status.open)m=await retainedRevokedMembership(db,h,base);
  const stableAppend=()=>worldVersion===undefined&&status.open&&!revoked?stableMaterializedAppendCheckpoint(db,h,base,counts,m):null;
  if(!m||m.scopeHash!==status.scopeHash||m.originDistrict!==base.baselineDistrict)return !m?await stableAppend():null;
  const identity=await appendIdentity(db,h,base,m,revoked);if(!identity)return null;
  if(!await finalAppendCheckpoint(db,h,status))return identity.materialized?await stableAppend():null;
  return identity;
 }catch{return null}
}
// Aggregate only structural durable identity rows, not authoritative duty or
// a cryptographic re-verification of every overlay. Individual reads above
// perform actual shared durable-state verification. Raw conflicts are exposed.
const validGeneratedRow="m.source_kind='generated-npc' AND m.generation=1 AND m.source_revision=0 AND m.source_key=m.population_ref AND m.population_ref=('world63-pop-index-v1:'||m.epoch_id||':'||m.epoch_at||':'||printf('%08d',m.ordinal)) AND length(m.cid)=72 AND substr(m.cid,1,8)='npc-cid-' AND substr(m.cid,9) NOT GLOB '*[^0-9a-f]*'";
const legacyCurrent="m.source_kind='legacy-npc' AND (EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation) OR (EXISTS(SELECT 1 FROM society_entities s WHERE s.kind='npcs' AND s.entity_id=m.source_key AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased') AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1)) AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND (l.cid=m.cid AND l.source_key<>m.source_key OR l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation)))";
async function legacyCounts(db,h,d){
 const e=[h.epoch_id,h.epoch_at];
 if(d){const x=await first(db,`SELECT count(*) n FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal BETWEEN ? AND ? AND ${legacyCurrent}`,...e,d.ordinalFirst,d.ordinalLast);return {legacySourceRows:null,rawUnlinkedNpcSourceRows:null,legacyMappedRecords:null,legacyCurrentVerified:null,unlinkedLegacyIdentityRecords:null,legacyPermanentOrdinalLinks:x.n,geographyKnownOnlyForVerifiedOrdinalLinks:true}}
 const r=await first(db,`WITH e(epoch_id,epoch_at) AS(VALUES(?,?)) SELECT
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs') legacy_sources,
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs' AND s.entity_id<>'32' AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=s.entity_id)) raw_unlinked,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_mapped,
 (SELECT count(*) FROM society_pop_legacy_current l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_verified,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=l.epoch_id AND m.epoch_at=l.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=l.source_key AND m.cid=l.cid AND m.generation=l.generation)) unlinked,
 (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND ${legacyCurrent}) links FROM e`,...e);
 return {legacySourceRows:r.legacy_sources,rawUnlinkedNpcSourceRows:r.raw_unlinked,legacyMappedRecords:r.legacy_mapped,legacyCurrentVerified:r.legacy_verified,unlinkedLegacyIdentityRecords:r.unlinked,legacyPermanentOrdinalLinks:r.links,geographyKnownOnlyForVerifiedOrdinalLinks:true}
}
const memberBit="((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((m.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((m.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((m.ordinal-s.ordinal_first)%8)%4))&1=1";
export async function readUnifiedGeneratedCounts(db,{epochId,epochAt,originDistrict,worldVersion,includeDistricts=false}={},authority){
 if(authority!==unifiedGeneratedAdmissionAuthority||originDistrict!==undefined&&!byDistrict.has(originDistrict)||worldVersion!==undefined&&!N(worldVersion)||typeof includeDistricts!=='boolean')return null;
 try{
  const h=await head(db,epochId,epochAt);if(!h||worldVersion!==undefined&&h.version!==worldVersion)return null;
  const d=originDistrict?byDistrict.get(originDistrict):null,ds=d?[d]:districts;
  const schema=await appendSchema(db);if(schema==='incomplete')return null;
  const counts=schema==='present'?await readGeneratedTrancheCounts(db,{epochId,epochAt},generatedTrancheAuthority):{existingAdmitted:h.generated_count,newAdmitted:0,totalAdmitted:h.generated_count,scopeHash:null,revoked:false,newMaterializationOpen:false};
  if(!counts||counts.existingAdmitted!==h.generated_count)return null;const status=appendStatusFromCounts(counts);
  // JSON aggregation over 39k original intervals, indexed ordinal lookups only.
  const shardCoverage=await first(db,'SELECT count(*) n FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=?'+(d?' AND origin_district=?':''),epochId,epochAt,...(d?[d.district]:[]));if(shardCoverage?.n!==ds.length)return null;
  const a=await all(db,`WITH i AS(SELECT r.origin_district,r.epoch_id,r.epoch_at,CAST(json_extract(j.value,'$[0]') AS INTEGER) a,CAST(json_extract(j.value,'$[1]') AS INTEGER) b FROM society_pop_generated_ranges r JOIN json_each(r.ranges_json) j WHERE r.epoch_id=? AND r.epoch_at=? ${d?'AND r.origin_district=?':''})
   SELECT i.origin_district,sum(i.b-i.a+1) admitted,sum((SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=i.epoch_id AND m.epoch_at=i.epoch_at AND m.ordinal BETWEEN i.a AND i.b AND ${validGeneratedRow})) materialized FROM i GROUP BY i.origin_district`,epochId,epochAt,...(d?[d.district]:[]));
  const old=new Map(a.map(r=>[r.origin_district,r]));if(old.size!==a.length||a.some(r=>!byDistrict.has(r.origin_district)||!N(r.admitted)||!N(r.materialized)))return null;
  let b=[];if(status){
   b=await all(db,`SELECT s.origin_district,s.selected_count admitted,(SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ${validGeneratedRow} AND (${memberBit})) materialized
    FROM society_pop_append_tranche_shards s WHERE s.tranche_id=? ${d?'AND s.origin_district=?':''}`,epochId,epochAt,status.scopeHash,...(d?[d.district]:[]));
   if(b.length!==ds.length)return null;
  }
  const append=new Map(b.map(r=>[r.origin_district,r]));if(append.size!==b.length||b.some(r=>!byDistrict.has(r.origin_district)||!N(r.admitted)||!N(r.materialized)))return null;
  const regions=ds.map(x=>{const o=old.get(x.district)??{admitted:0,materialized:0},n=append.get(x.district)??{admitted:0,materialized:0},total=o.admitted+n.admitted;
   if(total>x.population||o.materialized>o.admitted||n.materialized>n.admitted)throw Error('count inconsistency');
   return {originDistrict:x.district,baselinePopulation:x.population,firstRangeAdmitted:o.admitted,appendRangeAdmitted:n.admitted,registeredRangeTotal:total,outsideRegisteredRange:x.population-total,appendMaterializationOpenCount:status?.open?n.admitted:0,firstRangeMaterializedRows:o.materialized,appendMaterializedRows:n.materialized,classifiedGeneratedMaterializedRows:o.materialized+n.materialized}});
  const fields=['baselinePopulation','firstRangeAdmitted','appendRangeAdmitted','registeredRangeTotal','outsideRegisteredRange','appendMaterializationOpenCount','firstRangeMaterializedRows','appendMaterializedRows','classifiedGeneratedMaterializedRows'];const sum=Object.fromEntries(fields.map(k=>[k,regions.reduce((n,x)=>n+x[k],0)]));
  if(!d&&(sum.baselinePopulation!==P||sum.firstRangeAdmitted!==h.generated_count||sum.appendRangeAdmitted!==counts.newAdmitted||sum.registeredRangeTotal!==counts.totalAdmitted))return null;
  const raw=await first(db,`SELECT count(*) n FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='generated-npc' ${d?'AND ordinal BETWEEN ? AND ?':''}`,epochId,epochAt,...(d?[d.ordinalFirst,d.ordinalLast]:[]));
  if(!N(raw?.n)||raw.n<sum.classifiedGeneratedMaterializedRows)return null;const legacy=await legacyCounts(db,h,d);
  const finalSchema=await appendSchema(db);if(finalSchema!==schema)return null;
  if(schema==='present'){if(!await finalAppendCheckpoint(db,h,status))return null}
  else if(!sameHead(h,await head(db,epochId,epochAt)))return null;
  return {...sum,epochId,epochAt,worldVersion:h.version,originDistrict:d?.district??null,firstBatchTarget:TARGET,firstBatchLinkedLegacyAtApproval:h.linked_old_count,appendSchema:schema,appendScopeHash:status?.scopeHash??null,appendRevoked:status?.revoked??false,appendNewMaterializationOpen:status?.open??false,
   rawGeneratedMaterializedRows:raw.n,unclassifiedGeneratedMaterializedRows:raw.n-sum.classifiedGeneratedMaterializedRows,materializedRowsStructurallyClassifiedOnly:true,actualDuty:null,legacy,addedPopulation:0,writes:0,...(!d&&includeDistricts?{districts:regions}:{})};
 }catch{return null}
}
