// Lazy read-only public scene expansion; no actual interaction or state mutation.
const S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
async function districtAppendShard(db,scope,id,old,d,shardIntervals){
 if(!old)return null;
 try{
  const x=await db.prepare(`SELECT t.tranche_id,t.old_range_plan_hash,v.approval_id,v.activation_id,s.ordinal_first,s.ordinal_last,s.selected_count
   FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id)
   JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
   JOIN world63_c38_allocation_manifest m ON m.manifest_id=t.c38_manifest_id AND m.epoch_id=t.epoch_id AND m.epoch_at=t.epoch_at AND m.range_plan_hash=t.old_range_plan_hash AND m.allocation_hash=t.old_allocation_hash
   WHERE t.epoch_id=? AND t.epoch_at=? AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
   AND s.origin_district=? AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id)
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)`).bind(scope.epochId,scope.epochAt,id).first();
  if(!d||typeof shardIntervals!=='function')return null;
  if(!x||x.old_range_plan_hash!==old.planHash||!S(x.tranche_id)||!S(x.approval_id)||!S(x.activation_id)||x.ordinal_first!==d.ordinalFirst||x.ordinal_last!==d.ordinalLast||x.selected_count!==d.population-old.total)return null;
  const rs=[];let at=d.ordinalFirst;for(const [a,b] of old.rs){if(at<a)rs.push([at,a-1]);at=b+1}if(at<=d.ordinalLast)rs.push([at,d.ordinalLast]);
  const shard=shardIntervals(JSON.stringify(rs));if(!shard||shard.total!==x.selected_count)return null;
  return {...shard,planHash:x.tranche_id,approvalId:x.approval_id,activationId:x.activation_id,append:true};
 }catch{return null}
}
const appendStillActive=async(db,scope,shard)=>{
 try{const x=await db.prepare("SELECT 1 ok FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope s USING(tranche_id) WHERE v.epoch_id=? AND v.epoch_at=? AND v.tranche_id=? AND v.activation_id=? AND v.approval_id=? AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=s.c38_manifest_id)").bind(scope.epochId,scope.epochAt,shard.planHash,shard.activationId,shard.approvalId).first();return x?.ok===1}catch{return false}
};
// Only public model sampling needs the unified population owner. Do not initialize it until a new candidate is queried.
export function createAppendSceneReadRuntime(loadPop){let pending;return Object.freeze({readShard:districtAppendShard,stillActive:appendStillActive,readAdmission:async(db,q)=>{try{const p=await (pending??=Promise.resolve().then(()=>loadPop()));return typeof p?.readUnifiedGeneratedAdmission==='function'?await p.readUnifiedGeneratedAdmission(db,q,p.unifiedGeneratedAdmissionAuthority):null}catch{return null}}})}

