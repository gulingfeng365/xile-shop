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
const activeScopeKey=(scope,shard)=>shard?.append===true&&[scope?.epochId,shard.planHash,shard.activationId,shard.approvalId].every(S)&&Number.isSafeInteger(scope?.epochAt)?JSON.stringify([scope.epochId,scope.epochAt,shard.planHash,shard.activationId,shard.approvalId]):null;
const appendStillActive=async(db,scope,shard)=>{
 try{const x=await db.prepare("SELECT 1 ok FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope s USING(tranche_id) WHERE v.epoch_id=? AND v.epoch_at=? AND v.tranche_id=? AND v.activation_id=? AND v.approval_id=? AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=s.c38_manifest_id)").bind(scope.epochId,scope.epochAt,shard.planHash,shard.activationId,shard.approvalId).first();return x?.ok===1}catch{return false}
};
// Only public model sampling needs the unified population owner. Do not initialize it until a new candidate is queried.
// Public-only urban extension for actual generated city tiles not in the
// older surveyed settlement atlas. The city/district bbox rank rectangle is
// immutable model sampling geometry, not a residence or actual location.
const publicHash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const day=86400000,period=600000;
function publicOrigin(tile,city,district,polygon,envelope,column,row,width,pixels){
 if(!tile||!polygon||!envelope||tile.lake||tile.water||tile.terminal||tile.network?.tunnel||(Number.isInteger(tile.urbanCity)&&tile.urbanCity!==city)||(Number.isInteger(tile.place?.area?.city)&&tile.place.area.city!==city)||!tile.lots?.some(x=>x.use&&x.plotId))return null;
 const [x0,y0,x1,y1]=polygon.bbox,[cx,cy]=envelope.center,r=envelope.reach;
 if(Math.hypot((tile.x+width/2)/pixels-cx,(tile.y+220)/pixels-cy)>r)return null;
 const i0=column(Math.max(x0,cx-r)*pixels),i1=column(Math.min(x1,cx+r)*pixels),j0=row(Math.max(y0,cy-r)*pixels),j1=row(Math.min(y1,cy+r)*pixels);
 const i=column(tile.x),j=row(tile.y),cols=i1-i0+1,rows=j1-j0+1;if(cols<1||rows<1||i<i0||i>i1||j<j0||j>j1)return null;
 return {district,city,i,j,tileKey:tile.key,anchorKey:'public-urban:'+district,index:(j-j0)*cols+i-i0,count:cols*rows,slot:0,slots:1,publicStreet:true};
}
function publicOrdinals(shard,origin,scope,ordinalAt){
 const a=Math.floor(shard.total*origin.index/origin.count),b=Math.floor(shard.total*(origin.index+1)/origin.count),first=a+(a%2),n=Math.ceil((b-first)/2);
 if(n<1)return [];
 const clock=scope.worldMs+(scope.scheduleOffsetMs??0)+28800000,dayIndex=Math.floor(clock/day),slot=Math.floor(clock/period),local=clock%day,night=local<18000000||local>=82800000;
 const start=(publicHash(origin.anchorKey+':'+origin.tileKey)+dayIndex+slot)%n,out=[];
 for(let i=0;i<Math.min(night?1:4,n);i++){const ordinal=ordinalAt(shard,first+2*((start+i)%n));if(ordinal)out.push(ordinal)}
 return out;
}
function publicPlan(map,origin,identity,scope,geo){
 const seed=publicHash(identity.registeredCid),venues=geo.candidates(map,origin,geo.poly,seed);
 const starts=venues.filter(v=>v.tileKey===origin.tileKey),publics=venues.filter(v=>v.use!=='residential');
 if(!starts.length||!publics.length)return null;
 const clock=scope.worldMs+(scope.scheduleOffsetMs??0)+28800000,local=clock%day,slot=Math.floor(local/period),night=local<18000000||local>=82800000;
 let path,destination,anchor;
 for(let i=0;i<Math.min(3,starts.length)&&!path;i++){
  const a=starts[(seed+i)%starts.length],pool=[...publics].filter(x=>geo.distance(x.position,a.position)>12&&geo.distance(x.position,a.position)<=1100).sort((x,y)=>(night?Number(!['civic','healthcare','transport'].includes(x.use))-Number(!['civic','healthcare','transport'].includes(y.use)):0)||geo.distance(x.position,a.position)-geo.distance(y.position,a.position)||String(x.candidateVenue).localeCompare(String(y.candidateVenue)));
  for(const b of pool.slice(0,6)){const q=geo.route(map,geo.poly,a.position,b.position,scope.topologyRevision);if(q){path=q;anchor=a;destination=b;break}}
 }
 if(!path)return null;const pace=geo.pace(28+(seed%9)-4),travelMs=Math.ceil(path.total/pace*1000),wait=night?150000+seed%30001:120000+seed%60001;
 // The sparse night cohort occupies a bounded local public route window.
 // Anchor its public departure waiting window at the ten-minute slot start;
 // ≥2.5-minute waits make the short round trip continuous within the slot.
 // Different identity waits/routes stagger actual walking; no real visit.
 const start=night?Math.max(wait,Math.min(slot*period+wait,day-(2*travelMs+3*wait))):slot*period+120000+(seed%30001),returnAt=start+travelMs+2*wait;
 if(start<wait||returnAt+travelMs+wait>day)return null;
 return {source:'admitted-npc-model-scene-v1',identityCid:identity.registeredCid,originDistrict:origin.district,originAnchor:{type:'街区公共步行点',venue:null,position:anchor.position,confirmedHome:false},
  destination:{type:'public-visit',venue:destination.candidateVenue,name:destination.name,position:destination.position,confirmedAssignment:false,confirmedEnrollment:false,confirmedPurchase:false},
  start,returnAt,travelMs,publicWaitMs:wait,pace,label:night?'夜间公共步行（场景计划）':'前往公共入口（场景计划）',path};
}

export function createAppendSceneReadRuntime(loadPop){let pending;return Object.freeze({readShard:districtAppendShard,stillActive:appendStillActive,activeScopeKey,publicOrigin,publicOrdinals,publicPlan,readAdmission:async(db,q)=>{try{const p=await (pending??=Promise.resolve().then(()=>loadPop()));return typeof p?.readUnifiedGeneratedAdmission==='function'?await p.readUnifiedGeneratedAdmission(db,q,p.unifiedGeneratedAdmissionAuthority):null}catch{return null}}})}

