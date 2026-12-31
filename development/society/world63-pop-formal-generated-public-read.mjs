// Public read adapter: existing signed endpoint only. No writes, no new route.
import {generatedAdmissionAuthority,readGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {formalPopDurableAuthority,readFormalPopDurableCounts,generatedFormalCidProposal,readFormalPopMember} from './world63-pop-formal-durable.mjs';
import {unifiedGeneratedAdmissionAuthority,readUnifiedGeneratedAdmission,readUnifiedGeneratedCounts} from './world63-pop-unified-generated-admission.mjs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
const S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const get=(db,sql,...params)=>db.prepare(sql).bind(...params).first(),all=async(db,sql,...params)=>(await db.prepare(sql).bind(...params).all()).results;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const scopeMarker=async(db,q)=>{
 const tables=await all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name IN ('society_pop_append_tranche_scope','society_pop_append_tranche_shards','society_pop_append_tranche_approvals','society_pop_append_tranche_activations','society_pop_append_tranche_revocations')");
 if(!tables.length)return null;if(tables.length!==5)throw Error('incomplete append schema');
 return await get(db,"SELECT v.tranche_id,a.bitmap_root,EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) revoked FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope a USING(tranche_id) WHERE v.epoch_id=? AND v.epoch_at=?",q.epochId,q.epochAt);
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function residentProjection(x){
 if(!x)return null;
 const current=x.materialized?x.current:null;
 return {ordinal:x.ordinal,baselineDistrict:x.baselineDistrict,originDistrict:x.originDistrict,registeredGeneration:x.registeredGeneration,
  ...(x.formalRangeAdmitted?{registeredCid:x.registeredCid}:{}),formalRangeAdmitted:x.formalRangeAdmitted,registeredRangeAdmitted:x.registeredRangeAdmitted,
  materializationOpen:x.materializationOpen,admissionSource:x.admissionSource,admissionStatus:x.admissionStatus,materialized:x.materialized,overlayRevision:x.overlayRevision??null,
  current:{age:Number.isFinite(current?.age)?current.age:null,lifeState:typeof current?.lifeState==='string'?current.lifeState:null,reason:x.materialized?'verified-sparse-state-projection':'no-formal-state-overlay'},addedPopulation:0};
}
const snapshotTables=['scope','shards','approvals','activations','revocations'],snapshotSchema=new Map([
 ...snapshotTables.map(x=>['society_pop_append_tranche_'+x,'table']),['society_pop_append_identity_snapshot_v1','view'],['society_pop_append_tranche_ordinal','index'],
 ...['scope_insert','shard_insert','approval_insert','activation_insert','revocation_insert'].map(x=>['society_pop_append_'+x,'trigger']),
 ...snapshotTables.flatMap(x=>['update','delete'].map(a=>['society_pop_append_'+x+'_immutable_'+a,'trigger']))
]);
const snapshotSchemaSQL="SELECT name,type FROM sqlite_master WHERE name IN ("+[...snapshotSchema].map(()=>'?').join(',')+")";
const snapshotEpochSQL="SELECT request_id epoch_id,world_ms epoch_at,version FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const snapshotHeadSQL=`WITH e AS(${snapshotEpochSQL}) SELECT w.version,json_extract(w.body,'$.now') processed,json_extract(w.body,'$.tick') tick,e.epoch_id,e.epoch_at,p.plan_hash,p.generated_count,p.linked_old_count,p.world_version policy_version,p.approval_id first_approval,
 m.manifest_id,m.allocation_hash,m.district_ranges_hash,m.range_plan_hash historical_plan_hash,EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id) historical_revoked,
 v.activation_id,v.approval_id,v.world_version activation_version,s.tranche_id,s.scope_kind,s.epoch_id append_epoch_id,s.epoch_at append_epoch_at,s.old_range_plan_hash,s.old_range_hash,s.old_allocation_hash append_allocation_hash,s.c38_manifest_id append_manifest_id,s.bitmap_root,s.selected_count,s.total_admitted,a.approval_id matching_approval,
 EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id) revoked
 FROM society_world w CROSS JOIN e JOIN society_pop_generated_policy p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at JOIN world63_c38_allocation_manifest m ON m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at
 LEFT JOIN society_pop_append_tranche_activations v ON v.epoch_id=e.epoch_id AND v.epoch_at=e.epoch_at LEFT JOIN society_pop_append_tranche_scope s ON s.tranche_id=v.tranche_id
 LEFT JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=v.tranche_id WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.epoch_id=? AND e.epoch_at=?`;
const snapshotMemberValid="m.source_kind='generated-npc' AND m.generation=1 AND m.source_revision=0 AND m.source_key=m.population_ref AND m.population_ref=('world63-pop-index-v1:'||m.epoch_id||':'||m.epoch_at||':'||printf('%08d',m.ordinal)) AND length(m.cid)=72 AND substr(m.cid,1,8)='npc-cid-' AND substr(m.cid,9) NOT GLOB '*[^0-9a-f]*'";
const snapshotMemberBit="((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((m.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((m.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((m.ordinal-s.ordinal_first)%8)%4))&1=1";
const snapshotRangesSQL=`WITH e AS(${snapshotEpochSQL}),
 old_i AS(SELECT r.origin_district,r.epoch_id,r.epoch_at,r.ordinal_first,r.ordinal_last,CAST(json_extract(j.value,'$[0]') AS INTEGER) a,CAST(json_extract(j.value,'$[1]') AS INTEGER) b
 FROM society_pop_generated_ranges r CROSS JOIN e LEFT JOIN json_each(r.ranges_json) j WHERE r.epoch_id=e.epoch_id AND r.epoch_at=e.epoch_at AND e.epoch_id=? AND e.epoch_at=?),
 old AS(SELECT i.origin_district,i.epoch_id,i.epoch_at,i.ordinal_first,i.ordinal_last,coalesce(sum(i.b-i.a+1),0) admitted,
 sum(CASE WHEN i.a IS NULL THEN 0 ELSE (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=i.epoch_id AND m.epoch_at=i.epoch_at AND m.ordinal BETWEEN i.a AND i.b AND ${snapshotMemberValid}) END) materialized,
 sum(CASE WHEN i.a IS NULL AND i.b IS NULL THEN 0 WHEN i.a IS NULL OR i.b IS NULL OR i.a<i.ordinal_first OR i.b>i.ordinal_last OR i.b<i.a THEN 1 ELSE 0 END) invalid
 FROM old_i i GROUP BY i.origin_district,i.epoch_id,i.epoch_at,i.ordinal_first,i.ordinal_last),
 newer AS(SELECT s.origin_district,s.ordinal_first,s.ordinal_last,s.selected_count admitted,
 (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=v.epoch_id AND m.epoch_at=v.epoch_at AND m.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ${snapshotMemberValid} AND (${snapshotMemberBit})) materialized
 FROM society_pop_append_tranche_activations v JOIN e ON e.epoch_id=v.epoch_id AND e.epoch_at=v.epoch_at JOIN society_pop_append_tranche_shards s USING(tranche_id))
 SELECT o.origin_district,o.ordinal_first,o.ordinal_last,o.admitted first_admitted,o.materialized first_materialized,o.invalid,n.ordinal_first append_first,n.ordinal_last append_last,n.admitted append_admitted,n.materialized append_materialized FROM old o LEFT JOIN newer n USING(origin_district) ORDER BY o.ordinal_first`;
const snapshotRawSQL=`WITH e AS(${snapshotEpochSQL}) SELECT (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.source_kind='generated-npc') raw_generated,
 (SELECT count(*) FROM society_pop_append_tranche_shards s JOIN society_pop_append_tranche_activations v USING(tranche_id) WHERE v.epoch_id=e.epoch_id AND v.epoch_at=e.epoch_at) append_shards
 FROM e WHERE e.epoch_id=? AND e.epoch_at=?`;

const legacyCurrent="m.source_kind='legacy-npc' AND (EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation) OR (EXISTS(SELECT 1 FROM society_entities s WHERE s.kind='npcs' AND s.entity_id=m.source_key AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased') AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1)) AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND (l.cid=m.cid AND l.source_key<>m.source_key OR l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation)))";

const publicLegacySQL=`WITH e(epoch_id,epoch_at) AS(VALUES(?,?)) SELECT
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs') legacy_sources,
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs' AND s.entity_id<>'32' AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=s.entity_id)) raw_unlinked,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_mapped,
 (SELECT count(*) FROM society_pop_legacy_current l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_verified,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=l.epoch_id AND m.epoch_at=l.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=l.source_key AND m.cid=l.cid AND m.generation=l.generation)) unlinked,
 (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND ${legacyCurrent}) links FROM e`;
async function publicAppendIdentity(db,h,base,membership,revoked){
 const q={epochId:h.epoch_id,epochAt:h.epoch_at,ordinal:base.ordinal},cid=await generatedFormalCidProposal(q);if(!S(cid))return null;
 // Same formal namespace collision barriers as the R551 first-range reader,
 // plus a conflicting C38 alias ordinal/CID/generation check (no PN reads).
 const row=await get(db,`SELECT 1 ok, EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=?1 AND z.epoch_at=?2 AND z.ordinal=?3) stored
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

// Public query only. All aggregate counts and requested ordinal membership
// are captured in a single committed SQLite batch. Ordinary world ticks are
// not identity changes, and may advance after the snapshot.
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const schemaOk=rows=>rows.length===snapshotSchema.size&&rows.every(r=>snapshotSchema.get(r.name)===r.type);
const scopeKeys=['epoch_id','epoch_at','plan_hash','generated_count','linked_old_count','first_approval','manifest_id','allocation_hash','district_ranges_hash','historical_plan_hash','historical_revoked','activation_id','approval_id','tranche_id','scope_kind','old_range_plan_hash','old_range_hash','bitmap_root','selected_count','total_admitted','revoked'];
const sameScope=(a,b)=>!!a&&!!b&&b.version>=a.version&&scopeKeys.every(k=>a[k]===b[k]);
function validHead(h,q){
 return h&&N(h.version)&&h.version>=q.worldVersion&&N(h.processed)&&h.epoch_id===q.epochId&&h.epoch_at===q.epochAt&&H(h.plan_hash)&&N(h.generated_count)&&N(h.linked_old_count)&&h.generated_count+h.linked_old_count===600000&&N(h.policy_version)&&h.policy_version<=h.version&&S(h.first_approval)&&H(h.manifest_id)&&H(h.allocation_hash)&&H(h.district_ranges_hash)&&h.historical_plan_hash===h.plan_hash&&h.historical_revoked===0&&S(h.activation_id)&&S(h.approval_id)&&h.matching_approval===h.approval_id&&N(h.activation_version)&&h.activation_version<=h.version&&H(h.tranche_id)&&H(h.bitmap_root)&&['all-complement','historical-selected-subset'].includes(h.scope_kind)&&h.append_epoch_id===q.epochId&&h.append_epoch_at===q.epochAt&&h.old_range_plan_hash===h.plan_hash&&h.old_range_hash===h.district_ranges_hash&&h.append_allocation_hash===h.allocation_hash&&h.append_manifest_id===h.manifest_id&&N(h.selected_count)&&h.selected_count>0&&h.total_admitted===h.generated_count+h.selected_count&&h.total_admitted<=25000000&&[0,1].includes(h.revoked);
}
const stampSQL=`SELECT m.cid,m.generation,m.source_kind,m.revision,m.state_hash FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=?`;
const membershipSQL=`WITH q(epoch_id,epoch_at,ordinal,district) AS(VALUES(?,?,?,?))
 SELECT EXISTS(SELECT 1 FROM society_pop_generated_ranges r JOIN json_each(r.ranges_json) j CROSS JOIN q WHERE r.epoch_id=q.epoch_id AND r.epoch_at=q.epoch_at AND r.origin_district=q.district AND q.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')) old_member,
 EXISTS(SELECT 1 FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_shards s USING(tranche_id) CROSS JOIN q WHERE v.epoch_id=q.epoch_id AND v.epoch_at=q.epoch_at AND s.origin_district=q.district AND q.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((q.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((q.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((q.ordinal-s.ordinal_first)%8)%4))&1=1) append_member FROM q`;
const publicMetaSQL='SELECT materialized_count materialized,generated_count generated,event_count events,baseline_population population FROM society_pop_registry_meta WHERE epoch_id=? AND epoch_at=?';
const legacyFields={legacy_sources:'legacySourceRows',raw_unlinked:'rawUnlinkedNpcSourceRows',legacy_mapped:'legacyMappedRecords',legacy_verified:'legacyCurrentVerified',unlinked:'unlinkedLegacyIdentityRecords',links:'legacyPermanentOrdinalLinks'};
const fields=['baselinePopulation','firstRangeAdmitted','appendRangeAdmitted','registeredRangeTotal','activeRangeTotal','retainedRangeTotal','outsideRegisteredRange','firstRangeMaterializedRows','appendMaterializedRows','rawGeneratedMaterializedRows','unclassifiedGeneratedMaterializedRows'];
function publicCounts(h,rows,raw){
 const ds=populationIndexInfo().districts;if(rows.length!==ds.length||ds.length!==296||raw?.append_shards!==296||!N(raw.raw_generated))return null;
 const totals=Object.fromEntries(fields.map(k=>[k,0])),regions=new Map();
 for(let i=0;i<rows.length;i++){
  const r=rows[i],d=ds[i],o=r.first_admitted,a=r.append_admitted,om=r.first_materialized,am=r.append_materialized;
  if(r.origin_district!==d.district||r.ordinal_first!==d.ordinalFirst||r.ordinal_last!==d.ordinalLast||r.append_first!==r.ordinal_first||r.append_last!==r.ordinal_last||r.invalid!==0||![o,a,om,am].every(N)||o+a>d.population||om>o||am>a)return null;
  const z={baselinePopulation:d.population,firstRangeAdmitted:o,appendRangeAdmitted:a,registeredRangeTotal:o+a,activeRangeTotal:o+(h.revoked?0:a),retainedRangeTotal:o+a,outsideRegisteredRange:d.population-o-a,firstRangeMaterializedRows:om,appendMaterializedRows:am,rawGeneratedMaterializedRows:om+am,unclassifiedGeneratedMaterializedRows:0,actualDuty:null};
  regions.set(d.district,z);for(const k of fields)totals[k]+=z[k]
 }
 if(totals.baselinePopulation!==25000000||totals.firstRangeAdmitted!==h.generated_count||totals.appendRangeAdmitted!==h.selected_count||totals.registeredRangeTotal!==h.total_admitted||totals.rawGeneratedMaterializedRows!==raw.raw_generated)return null;
 return {totals:{...totals,actualDuty:null},regions}
}
export async function attachUnifiedPublicPopulationIndex(db,result,authority,legacyAttach){
 if(authority!==generatedAdmissionAuthority||!result?.readOnly||!natural(result.worldVersion)||!natural(result.epochAt)||typeof result.epochId!=='string')return null;
 const q={epochId:result.epochId,epochAt:result.epochAt,worldVersion:result.worldVersion},e=[q.epochId,q.epochAt];
 try{
  const prior=await scopeMarker(db,q);
  if(!prior){const original=await legacyAttach(db,result,authority);return same(prior,await scopeMarker(db,q))?original:null}
  const names=[...snapshotSchema.keys()],ord=result.resident?.ordinal??0,district=result.resident?.baselineDistrict??'';
  const statements=[[snapshotHeadSQL,e],[snapshotRangesSQL,e],[snapshotRawSQL,e],[publicLegacySQL,e],[publicMetaSQL,e],[snapshotSchemaSQL,names],[membershipSQL,[...e,ord,district]],[stampSQL,[...e,ord]]];
  const batch=await db.batch(statements.map(([sql,args])=>db.prepare(sql).bind(...args)));
  if(batch.length!==statements.length||batch.some(x=>!x||x.success===false||!Array.isArray(x.results)||x.meta?.changes||x.meta?.rows_written))return null;
  const [headRows,ranges,rawRows,legacyRows,metaRows,schema,memberRows,stampRows]=batch.map(x=>x.results),h=headRows[0],raw=rawRows[0],lm=legacyRows[0],m=metaRows[0],membership=memberRows[0],stamp=stampRows[0]??null;
  if(headRows.length!==1||!validHead(h,q)||h.tranche_id!==prior.tranche_id||h.bitmap_root!==prior.bitmap_root||h.revoked!==prior.revoked||!schemaOk(schema)||!lm||!m||!Object.keys(legacyFields).every(k=>N(lm[k]))||!N(m.materialized)||!N(m.generated)||!N(m.events)||m.population!==25000000||m.generated>m.materialized||m.materialized>m.population)return null;
  const c=publicCounts(h,ranges,raw);if(!c||m.generated!==c.totals.rawGeneratedMaterializedRows)return null;
  let resident=null,legacyResident=null;
  if(ord){
   if(!membership||![0,1].includes(membership.old_member)||![0,1].includes(membership.append_member)||membership.old_member+membership.append_member>1)return null;
   if(membership.old_member){
    legacyResident=await readGeneratedAdmission(db,{...q,ordinal:ord},authority);
    if(!legacyResident||legacyResident.originDistrict!==district)return null;
    resident={...legacyResident,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'first-batch-range-v1',admissionStatus:'first-range-active'};
   }else if(membership.append_member){
    const base=resolveGeneratedPopulation(ord,q);if(!base||base.baselineDistrict!==district)return null;
    resident=await publicAppendIdentity(db,h,base,{scopeHash:h.tranche_id,trancheId:h.tranche_id,approvalId:h.approval_id,activationId:h.activation_id,bitmapRoot:h.bitmap_root,originDistrict:district},!!h.revoked);
    if(!resident)return null;
   }
   if(resident&&(resident.materialized!==!!stamp||stamp&&(resident.registeredCid!==stamp.cid||resident.registeredGeneration!==stamp.generation||resident.overlayRevision!==stamp.revision)))return null;
   if(!same(stamp,await get(db,stampSQL,...e,ord)))return null;
  }
  const final=await get(db,snapshotHeadSQL,...e);if(!validHead(final,q)||!sameScope(h,final))return null;
  const legacy=Object.fromEntries(Object.entries(legacyFields).map(([k,v])=>[v,lm[k]]));
  const d=result.district?.district,dc=d&&c.regions.get(d);if(d&&!dc)return null;
  return {...result,formalGeneratedAdmission:{population:c.totals.baselinePopulation,firstBatchTarget:600000,generatedRangeAdmitted:h.generated_count,verifiedLinkedOldAtApproval:h.linked_old_count,...legacy,
   generatedStateMaterialized:c.totals.firstRangeMaterializedRows,outsideFirstBatchBaseline:25000000-600000,actualDuty:null,addedPopulation:0,rangeApprovalId:h.first_approval,formalStateEvents:m.events,formalStateMaterializedAll:m.materialized},
   identityBasis:'frozen-index-and-approved-generated-range',...(result.resident?{resident:legacyResident??{...result.resident,formalRangeAdmitted:false,formalAdmissionStatus:'not-admitted-or-unverified'}}:{}),
   unifiedGeneratedAdmission:{...c.totals,snapshotBasis:'single-committed-d1-read-batch-v1',asOfWorldVersion:h.version,asOfWorldMs:h.processed,scopeHash:h.tranche_id,bitmapRoot:h.bitmap_root,appendRevoked:!!h.revoked,appendMaterializationOpen:!h.revoked,
    ...(dc?{district:{originDistrict:d,...dc}}:{}),...(result.resident?{resident:residentProjection(resident)}:{}),addedPopulation:0,writes:0}};
 }catch{return null}
}

