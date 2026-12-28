// Single-snapshot read-only admission for the existing *unmaterialized*
// public visual append lane. No authority for presence, interaction,
// materialization, employment, assets or another business owner.
export function createPublicAppendSceneAdmissionReader({resolvePopulation,cidProposal,districtInfo,sceneAuthority,epochSQL}){
 const N=x=>Number.isSafeInteger(x)&&x>=0;
 const S=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
 const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const tables=['scope','shards','approvals','activations','revocations'];
 const required=[
  ...tables.map(x=>['society_pop_append_tranche_'+x,'table']),
  ['society_pop_append_identity_snapshot_v1','view'],['society_pop_append_tranche_ordinal','index'],
  ...['scope_insert','shard_insert','approval_insert','activation_insert','revocation_insert'].map(x=>['society_pop_append_'+x,'trigger']),
  ...tables.flatMap(x=>['update','delete'].map(a=>['society_pop_append_'+x+'_immutable_'+a,'trigger']))
 ];
 const schemaValues=required.map(([n,t])=>"('"+n+"','"+t+"')").join(',');
 const allEpochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 ORDER BY version DESC LIMIT 1";
 // ?1 epoch, ?2 epoch timestamp, ?3 ordinal, ?4 CID, ?5 reference,
 // ?6 district, ?7 minimum allowed world version, ?8 old range hash,
 // ?9 pinned tranche, ?10 approval, ?11 activation, ?12/13 district bounds.
 const sql=`WITH required_schema(name,type) AS (VALUES ${schemaValues}),
 head AS (
 SELECT w.version,e.request_id epoch_id,e.world_ms epoch_at,p.plan_hash,p.approval_id,p.world_version
 FROM society_world w CROSS JOIN (${epochSQL}) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2
 AND e.request_id=?1 AND e.world_ms=?2 AND w.version>=?7 AND w.version>=p.world_version
 AND p.generated_count=600000 AND p.linked_old_count=0 AND p.plan_hash=?8
 AND EXISTS(SELECT 1 FROM (${allEpochSQL}) b WHERE b.request_id=e.request_id AND b.world_ms=e.world_ms)
 AND NOT EXISTS(SELECT 1 FROM required_schema q WHERE NOT EXISTS(SELECT 1 FROM sqlite_master m WHERE m.name=q.name AND m.type=q.type))
 ),
 activations AS (
 SELECT v.activation_id,v.approval_id,t.tranche_id,t.bitmap_root,t.selected_count,t.total_admitted,t.scope_kind,t.c38_manifest_id,
 t.old_range_plan_hash,t.old_allocation_hash,
 EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id) revoked
 FROM head h JOIN society_pop_append_tranche_activations v ON v.epoch_id=h.epoch_id AND v.epoch_at=h.epoch_at
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=v.tranche_id AND t.epoch_id=h.epoch_id AND t.epoch_at=h.epoch_at
 WHERE v.world_version<=h.version AND t.old_range_plan_hash=h.plan_hash
 ),
 shard AS (
 SELECT s.origin_district,s.ordinal_first,s.ordinal_last,s.selected_count,s.bitmap_blob
 FROM society_pop_append_tranche_shards s
 WHERE s.tranche_id=?9 AND s.ordinal_first<=?3 ORDER BY s.ordinal_first DESC LIMIT 1
 )
 SELECT h.version,h.plan_hash,h.approval_id old_approval,a.tranche_id,a.approval_id,a.activation_id,a.bitmap_root,
 s.origin_district,s.ordinal_first,s.ordinal_last,s.selected_count,r.ranges_json
 FROM head h CROSS JOIN activations a CROSS JOIN shard s
 JOIN society_pop_generated_ranges r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.origin_district=s.origin_district
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=a.c38_manifest_id AND m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND m.range_plan_hash=a.old_range_plan_hash AND m.allocation_hash=a.old_allocation_hash
 WHERE (SELECT count(*) FROM activations)=1
 AND (SELECT count(*) FROM society_pop_append_tranche_activations v WHERE v.epoch_id=h.epoch_id AND v.epoch_at=h.epoch_at)=1
 AND a.revoked=0 AND a.scope_kind='all-complement' AND a.selected_count=24400000 AND a.total_admitted=25000000
 AND a.tranche_id=?9 AND a.approval_id=?10 AND a.activation_id=?11
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND s.origin_district=?6 AND s.ordinal_first=?12 AND s.ordinal_last=?13 AND ?3 BETWEEN s.ordinal_first AND s.ordinal_last
 AND typeof(s.bitmap_blob)='blob' AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?3-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?3-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?3-s.ordinal_first)%8)%4))&1=1
 AND NOT EXISTS(SELECT 1 FROM society_entities z WHERE kind IN ('npcs','people') AND json_type(body,'$.cid')='text' AND json_extract(body,'$.cid')=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members z WHERE (z.epoch_id=?1 AND z.epoch_at=?2 AND z.ordinal=?3) OR z.cid=?4)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=?4 OR a.formal_ordinal=?3) AND (a.formal_cid<>?4 OR a.formal_ordinal<>?3 OR a.generation<>1))`;
 async function read(db,q,scope,old,append,authority){
  if(authority!==sceneAuthority||!S(q?.epochId)||!N(q?.epochAt)||!N(q?.ordinal)||q.ordinal<1||q.ordinal>25000000||
   scope?.epochId!==q.epochId||scope?.epochAt!==q.epochAt||!N(scope.worldVersion)||scope.worldVersion<1||
   !H(old?.planHash)||!S(old?.approvalId)||!Array.isArray(old?.rs)||!N(old?.total)||!append?.append||!S(append.planHash)||!S(append.approvalId)||!S(append.activationId))return null;
  try{
   const base=resolvePopulation(q.ordinal,q),district=base?.baselineDistrict,d=districtInfo.get(district);
   if(!base||base.ordinal!==q.ordinal||!d||q.ordinal<d.ordinalFirst||q.ordinal>d.ordinalLast)return null;
   const cid=await cidProposal(q);if(!S(cid))return null;
   const row=await db.prepare(sql).bind(q.epochId,q.epochAt,q.ordinal,cid,base.populationReference,district,scope.worldVersion,old.planHash,append.planHash,append.approvalId,append.activationId,d.ordinalFirst,d.ordinalLast).first();
   if(!row||!N(row.version)||row.version<scope.worldVersion||row.old_approval!==old.approvalId||row.plan_hash!==old.planHash||
    row.tranche_id!==append.planHash||row.approval_id!==append.approvalId||row.activation_id!==append.activationId||row.origin_district!==district||row.ordinal_first!==d.ordinalFirst||row.ordinal_last!==d.ordinalLast)return null;
   // Prove the actual current old range is canonical and exactly the
   // already-validated sampling shard. A failed old read cannot fall through.
   const ranges=JSON.parse(row.ranges_json);if(!Array.isArray(ranges)||ranges.length>40000||ranges.length!==old.rs.length)return null;
   let last=d.ordinalFirst-1,total=0;
   for(let i=0;i<ranges.length;i++){
    const p=ranges[i],prior=old.rs[i];
    if(!Array.isArray(p)||p.length!==2||!p.every(N)||p[0]<=last||p[0]<d.ordinalFirst||p[1]<p[0]||p[1]>d.ordinalLast||
     p[0]!==prior?.[0]||p[1]!==prior?.[1]||q.ordinal>=p[0]&&q.ordinal<=p[1])return null;
    total+=p[1]-p[0]+1;last=p[1];
   }
   if(total!==old.total||row.selected_count!==d.population-total||row.selected_count!==append.total)return null;
   return {...base,epochId:q.epochId,epochAt:q.epochAt,worldVersion:row.version,registeredCid:cid,registeredGeneration:1,
    formalRangeAdmitted:true,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'append-only-tranche-v1',admissionStatus:'append-active',
    rangeId:row.tranche_id+':'+district,rangeApprovalId:row.approval_id,rangePlanHash:row.tranche_id,baseRangePlanHash:row.plan_hash,rangeRevision:1,
    trancheId:row.tranche_id,activationId:row.activation_id,bitmapRoot:row.bitmap_root,originDistrict:district,materialized:false,overlayRevision:null,sourceKind:'generated-npc',
    current:{...base.current,reason:'formal-append-range-no-state-overlay'},addedPopulation:0,writes:0};
  }catch{return null}
 }
 return Object.freeze({read,sql});
}
