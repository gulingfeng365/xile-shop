// Independent for the public visual legacy lane only. The normal generated
// admission owner remains unchanged. This reads range policy and every
// existing identity/collision condition from one coherent SQL statement,
// retaining the original binary interval proof and materialized-member read.
export function createLegacySceneAdmissionReader({
 resolvePopulation,cidProposal,readMember,admissionAuthority,durableAuthority,epochSQL
}){
 const first=(db,sql,...p)=>db.prepare(sql).bind(...p).first();
 return async function readLegacySceneAdmission(db,q,authority){
  if(authority!==admissionAuthority)return null;
  try{
   const base=resolvePopulation(q?.ordinal,q);if(!base)return null;
   const cid=await cidProposal(q);
   const shard=await first(db,`SELECT r.origin_district,r.ranges_json,p.approval_id,p.plan_hash,p.world_version,1 ok,
 EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=? AND z.epoch_at=? AND z.ordinal=?) stored
 FROM society_pop_generated_ranges r JOIN society_pop_generated_policy p USING(epoch_id,epoch_at)
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.origin_district=?
 AND EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=? AND x.world_ms=?)
 AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND json_extract(w.body,'$.format')=2)
 AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE kind IN ('npcs','people') AND json_type(body,'$.cid')='text' AND json_extract(body,'$.cid')=?)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity s WHERE s.epoch_id=? AND s.epoch_at=? AND s.cid=?)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND (m.ordinal=? OR m.cid=?) AND (m.ordinal<>? OR m.cid<>? OR m.source_kind<>'generated-npc' OR m.generation<>1 OR m.source_key<>?))`,
    q.epochId,q.epochAt,q.ordinal,
    q.epochId,q.epochAt,base.baselineDistrict,
    q.epochId,q.epochAt,cid,q.epochId,q.epochAt,cid,
    q.epochId,q.epochAt,q.ordinal,cid,q.ordinal,cid,base.populationReference);
   if(shard?.ok!==1)return null;
   const intervals=JSON.parse(shard.ranges_json);let lo=0,hi=intervals.length-1,pair=null;
   while(lo<=hi){
    const mid=(lo+hi)>>1,r=intervals[mid];
    if(q.ordinal<r[0])hi=mid-1;else if(q.ordinal>r[1])lo=mid+1;else{pair=r;break}
   }
   if(!pair)return null;
   const range={...shard,first:pair[0],last:pair[1]},stored=shard.stored===1;
   const member=stored?await readMember(db,q,durableAuthority):null;
   if(stored&&!member)return null;
   return {...base,epochId:q.epochId,epochAt:q.epochAt,registeredCid:cid,registeredGeneration:1,
    formalRangeAdmitted:true,rangeId:range.plan_hash+':'+range.first,rangeApprovalId:range.approval_id,
    rangeRevision:1,originDistrict:range.origin_district,materialized:!!member,overlayRevision:member?.overlayRevision??null,
    sourceKind:member?.sourceKind??'generated-npc',current:member?.current??{...base.current,reason:'formal-range-identity-no-state-overlay'},addedPopulation:0};
  }catch{return null;}
 };
}
