// Internal read-only formal population batch. No HTTP entry and no proof issuance.
// Only the existing signed C38 allocation owner may supply the verified context.
// A batch is one district, at most 512 consecutive ordinals; any inconsistency
// fails the whole slice. Never convert historical birth/identity into real duty.
import {resolveGeneratedPopulation,populationIndexInfo} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal,readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
export const formalPopIdentityBatchAuthority=Symbol('private verified C38 formal batch reader');
const nat=n=>Number.isSafeInteger(n)&&n>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const districts=new Map(populationIndexInfo().districts.map(d=>[d.district,d])),fail=code=>({ok:false,code,writes:0,actualEmploymentAdded:0});
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
export const batchScopeSQL=`SELECT w.version,json_extract(w.body,'$.now') processed_ms,e.request_id epoch_id,e.world_ms epoch_at,
 p.plan_hash,p.generated_count,p.linked_old_count,p.world_version,m.manifest_id,m.allocation_hash,m.district_ranges_hash,
 json_extract(m.manifest_json,'$.sourceIdentityRoot') identity_root,
 t.tranche_id,t.bitmap_root,t.selected_count,t.total_admitted,v.activation_id,v.approval_id,
 s.origin_district,s.ordinal_first,s.ordinal_last,s.selected_count shard_selected,
 hex(substr(s.bitmap_blob,CAST((?4-s.ordinal_first)/8 AS INTEGER)+1,CAST((?5-s.ordinal_first)/8 AS INTEGER)-CAST((?4-s.ordinal_first)/8 AS INTEGER)+1)) selected_bytes
 FROM society_world w CROSS JOIN (${epochSQL}) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.old_allocation_hash=m.allocation_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_range_plan_hash=p.plan_hash AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=e.request_id AND v.epoch_at=e.world_ms
 JOIN society_pop_append_tranche_approvals ap ON ap.approval_id=v.approval_id AND ap.tranche_id=t.tranche_id AND ap.expected_world_version=v.world_version
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2 AND s.origin_district=?3
 AND ?4>=s.ordinal_first AND ?5<=s.ordinal_last AND w.version>=?6 AND w.version>=p.world_version AND w.version>=v.world_version AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)`;
export const batchCollisionSQL=`WITH i AS (SELECT json_extract(value,'$.ordinal') ordinal,json_extract(value,'$.cid') cid,json_extract(value,'$.populationRef') population_ref,json_extract(value,'$.sourcePn') source_pn,json_extract(value,'$.sourceOrdinal') source_ordinal FROM json_each(?1))
 SELECT i.ordinal,EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) stored,EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE a.manifest_id=?4 AND a.formal_cid=i.cid AND a.formal_ordinal=i.ordinal AND a.source_pn=i.source_pn AND a.source_ordinal=i.source_ordinal AND a.generation=1 AND a.origin_district=?5) AS alias_indexed,
 (SELECT m.revision FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_revision,
 (SELECT m.state_hash FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_state_hash,
 (SELECT m.current_json FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_current_json,
 (SELECT m.last_request FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_last_request,
 (SELECT m.last_world_ms FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_last_world_ms,
 (SELECT e.next_state_hash FROM society_pop_members m JOIN society_pop_events e ON e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at AND e.ordinal=m.ordinal AND e.request_id=m.last_request AND e.revision=m.revision AND e.world_ms=m.last_world_ms WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) member_last_event_hash
 FROM i WHERE NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=i.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=i.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE ((m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=i.ordinal) OR m.cid=i.cid) AND (m.epoch_id<>?2 OR m.epoch_at<>?3 OR m.ordinal<>i.ordinal OR m.cid<>i.cid OR m.generation<>1 OR m.source_kind<>'generated-npc' OR m.source_revision<>0 OR m.source_key<>i.population_ref OR m.population_ref<>i.population_ref))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=i.cid OR a.formal_ordinal=i.ordinal OR a.source_pn=i.source_pn OR a.source_ordinal=i.source_ordinal) AND (a.manifest_id<>?4 OR a.formal_cid<>i.cid OR a.formal_ordinal<>i.ordinal OR a.source_pn<>i.source_pn OR a.source_ordinal<>i.source_ordinal OR a.generation<>1 OR a.origin_district<>?5))
 ORDER BY i.ordinal`;
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
function valid(q){const d=districts.get(q?.originDistrict);return d&&S(q.epochId)&&nat(q.epochAt)&&nat(q.worldVersion)&&q.worldVersion>0&&nat(q.worldMs)&&q.worldMs>=q.epochAt&&nat(q.firstOrdinal)&&nat(q.count)&&q.count>=1&&q.count<=512&&q.firstOrdinal>=d.ordinalFirst&&q.firstOrdinal+q.count-1<=d.ordinalLast?d:null}
const scopeArgs=q=>[q.epochId,q.epochAt,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1,q.worldVersion];
async function scope(db,q,d,ctx){return checkedScope(await get(db,batchScopeSQL,...scopeArgs(q)),q,d,ctx)}
function checkedScope(r,q,d,ctx){
 if(!r||!nat(r.version)||r.version<q.worldVersion||!nat(r.processed_ms)||r.epoch_id!==q.epochId||r.epoch_at!==q.epochAt||r.generated_count!==600000||r.linked_old_count!==0||r.selected_count!==24400000||r.total_admitted!==25000000||r.origin_district!==q.originDistrict||r.ordinal_first!==d.ordinalFirst||r.ordinal_last!==d.ordinalLast||!H(r.plan_hash)||!H(r.manifest_id)||!H(r.allocation_hash)||!H(r.district_ranges_hash)||!H(r.identity_root)||!H(r.tranche_id)||!H(r.bitmap_root)||!S(r.activation_id)||!S(r.approval_id))return null;
 if(r.manifest_id!==ctx.manifestId||r.plan_hash!==ctx.baseRangePlanHash||r.allocation_hash!==ctx.allocationHash||r.district_ranges_hash!==ctx.districtRangesHash||r.identity_root!==ctx.sourceIdentityRoot||r.shard_selected!==d.population-ctx.firstRangeDistrictCount)return null;
 const startByte=Math.floor((q.firstOrdinal-r.ordinal_first)/8),endByte=Math.floor((q.firstOrdinal+q.count-1-r.ordinal_first)/8);
 if(typeof r.selected_bytes!=='string'||r.selected_bytes.length!==2*(endByte-startByte+1)||!/^[0-9A-Fa-f]+$/.test(r.selected_bytes))return null;
 return r;
}
function appendBit(r,q,ordinal){const startByte=Math.floor((q.firstOrdinal-r.ordinal_first)/8),offset=ordinal-r.ordinal_first,byte=Number.parseInt(r.selected_bytes.slice((Math.floor(offset/8)-startByte)*2,(Math.floor(offset/8)-startByte+1)*2),16);return !!(byte&(1<<(offset%8)))}
function headSame(a,b){return !!a&&!!b&&b.version>=a.version&&b.processed_ms>=a.processed_ms&&['epoch_id','epoch_at','plan_hash','manifest_id','allocation_hash','district_ranges_hash','identity_root','tranche_id','bitmap_root','activation_id','approval_id','origin_district','ordinal_first','ordinal_last','shard_selected','selected_bytes'].every(k=>a[k]===b[k])}
const sameChecked=(a,b)=>a.length===b.length&&a.every((r,i)=>['ordinal','stored','alias_indexed','member_revision','member_state_hash','member_current_json','member_last_request','member_last_world_ms','member_last_event_hash'].every(k=>r[k]===b[i][k]));
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),n=>n.toString(16).padStart(2,'0')).join('');
export function createFormalPopIdentityBatchReader({resolveVerifiedContext}={}){
 const issued=new WeakMap();
 async function readFormalPopIdentityBatch(env,q,authority){
  if(authority!==formalPopIdentityBatchAuthority||typeof resolveVerifiedContext!=='function')return fail('server-owner-required');
  const d=valid(q);if(!d||!env?.XILE_DB?.prepare)return fail('invalid-batch');
  const db=env.XILE_DB;
  try{
   const ctx=await resolveVerifiedContext(env,q);if(!ctx||ctx.verified!==true||typeof ctx.fromFormal!=='function'||typeof ctx.fromSource!=='function'||typeof ctx.readSourceBatch!=='function'||!H(ctx.manifestId)||!H(ctx.baseRangePlanHash)||!H(ctx.allocationHash)||!H(ctx.districtRangesHash)||!H(ctx.sourceIdentityRoot)||!nat(ctx.sourceCutoffWorldMs)||!nat(ctx.firstRangeDistrictCount)||!nat(ctx.clockWorldMs)||ctx.clockWorldMs<q.worldMs||typeof ctx.readCurrentClock!=='function')return fail('verified-batch-source-unavailable');
   const before=typeof ctx.readGroupScope==='function'?checkedScope((await ctx.readGroupScope(db.prepare(batchScopeSQL).bind(...scopeArgs(q))))?.results?.[0],q,d,ctx):await scope(db,q,d,ctx);if(!before)return fail('batch-scope-unavailable');
   const input=[];for(let i=0;i<q.count;i++){const ordinal=q.firstOrdinal+i,m=ctx.fromFormal(ordinal),base=resolveGeneratedPopulation(ordinal,q);
    if(!m||m.formalOrdinal!==ordinal||m.originDistrict!==q.originDistrict||!nat(m.sourceOrdinal)||m.sourceOrdinal<1||m.sourceOrdinal>25000000||ctx.fromSource(m.sourceOrdinal)?.formalOrdinal!==ordinal||typeof m.admitted!=='boolean'||m.admitted===appendBit(before,q,ordinal)||!base||base.baselineDistrict!==q.originDistrict)return fail('identity-allocation-mismatch');
    input.push({ordinal,sourceOrdinal:m.sourceOrdinal,admissionSource:m.admitted?'first-batch-range-v1':'append-only-tranche-v1',populationRef:base.populationReference});
   }
   const [sources,cids]=await Promise.all([ctx.readSourceBatch(input.map(x=>x.sourceOrdinal),ctx.sourceCutoffWorldMs),Promise.all(input.map(x=>generatedFormalCidProposal({...q,ordinal:x.ordinal})))]);
   if(!Array.isArray(sources)||sources.length!==input.length||new Set(cids).size!==input.length)return fail('source-batch-unavailable');
   for(let i=0;i<input.length;i++){const x=input[i],r=sources[i],birth=r?.profile?.birthMs,historicalAge=ageFromC38Birth(birth,ctx.sourceCutoffWorldMs);
    if(r?.ordinal!==x.sourceOrdinal||r.worldMs!==ctx.sourceCutoffWorldMs||r.total!==25000000||r.schema!=='c38-census-1'||r.uid!==r.profile?.cid||r.uid!=='PN'+String(r.profile?.sourceIndex+1).padStart(9,'0')||!nat(r.profile?.sourceIndex)||r.profile.sourceIndex>37881355||historicalAge===null||r.profile.age!==historicalAge||r.profile.adult!==(historicalAge>=18)||!/^npc-cid-[a-f0-9]{64}$/.test(cids[i]))return fail('source-identity-or-age-mismatch');
    x.sourcePn=r.uid;x.cid=cids[i];
   }
   if(new Set(input.map(x=>x.sourcePn)).size!==input.length)return fail('source-duplicate');
   const collisionArgs=[JSON.stringify(input),q.epochId,q.epochAt,ctx.manifestId,q.originDistrict],collisionStmt=db.prepare(batchCollisionSQL).bind(...collisionArgs),checked=(await (typeof ctx.readGroupCollision==='function'?ctx.readGroupCollision(collisionStmt):collisionStmt.all()))?.results;if(!Array.isArray(checked))return fail('formal-collision-unavailable');
   if(checked.length!==input.length||checked.some((r,i)=>r.ordinal!==input[i].ordinal||![0,1].includes(r.stored)||![0,1].includes(r.alias_indexed)||r.stored===1&&r.alias_indexed!==1))return fail('formal-identity-collision');
   const rows=[];for(let i=0;i<input.length;i++){const x=input[i],stored=checked[i].stored===1,member=stored?await readFormalPopMember(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:x.ordinal},formalPopDurableAuthority):null;
    if(stored&&(!member||member.registeredCid!==x.cid||member.registeredGeneration!==1||member.sourceKind!=='generated-npc'||member.populationReference!==x.populationRef||member.overlayRevision!==checked[i].member_revision||!H(checked[i].member_state_hash)||await digest(member.current)!==checked[i].member_state_hash||canonical(member.current)!==checked[i].member_current_json||member.overlayRevision===1&&checked[i].member_last_request!==null||member.overlayRevision>1&&checked[i].member_last_event_hash!==checked[i].member_state_hash))return fail('materialized-state-unverified');
    const life=member?.current?.lifeState;rows.push({ordinal:x.ordinal,registeredCid:x.cid,generation:1,admissionSource:x.admissionSource,materialized:stored,lifeState:['active','injured','recovering','incapacitated'].includes(life)?life:'unknown',adultQualification:null,currentOccupation:member?.current?.occupation??null,currentQualification:null});
   }
   if(typeof ctx.recheckVerifiedSource!=='function'||!await ctx.recheckVerifiedSource(q))return fail('historical-source-revoked-or-changed');
   // One actual SQLite batch snapshot observes current world head, immutable
   // scope/bit window, and every candidate collision/member state together.
   // An unrelated tick cannot invalidate a cohort. Actual changed member
   // state or revoked range must still fail closed for this bounded slice.
   const statements=[db.prepare(batchScopeSQL).bind(...scopeArgs(q)),db.prepare(batchCollisionSQL).bind(...collisionArgs)],checkpoints=await (typeof ctx.readGroupCheckpoint==='function'?ctx.readGroupCheckpoint(statements):db.batch(statements));if(!Array.isArray(checkpoints)||checkpoints.length!==2)return fail('batch-checkpoint-unavailable');
   const after=checkedScope(checkpoints[0]?.results?.[0],q,d,ctx),finalRows=checkpoints[1]?.results;
   if(!headSame(before,after))return {...fail('batch-scope-changed'),retryable:true};
   if(!Array.isArray(finalRows)||!sameChecked(checked,finalRows))return {...fail('batch-member-changed'),retryable:true};
   let observedMs=ctx.clockWorldMs;
   if(observedMs<after.processed_ms){const clock=await ctx.readCurrentClock(q);if(!clock||clock.paused||!nat(clock.worldMs)||clock.worldMs<observedMs||clock.worldMs<after.processed_ms)return {...fail('batch-clock-behind'),retryable:true};observedMs=clock.worldMs}
   for(let i=0;i<rows.length;i++){const age=ageFromC38Birth(sources[i].profile.birthMs,observedMs);if(age===null)return fail('current-age-unavailable');rows[i].adultQualification=Object.freeze({adult:age>=18,source:'verified-c38-current-birth',worldMs:observedMs});Object.freeze(rows[i]);}
   const result={ok:true,contract:'formal-pop-identity-batch-v1',scope:Object.freeze({epochId:q.epochId,epochAt:q.epochAt,worldVersion:after.version,worldMs:observedMs,manifestId:ctx.manifestId,sourceIdentityRoot:ctx.sourceIdentityRoot,allocationHash:ctx.allocationHash,baseRangePlanHash:ctx.baseRangePlanHash,appendTrancheId:after.tranche_id}),originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,rows:Object.freeze(rows),writes:0,actualEmploymentAdded:0};
   const receipt=await digest(result);issued.set(result,receipt);result.batchReceipt=receipt;return Object.freeze(result);
  }catch{return fail('batch-read-failed')}
 }
 readFormalPopIdentityBatch.verify=async(v,q,authority)=>{
  if(authority!==formalPopIdentityBatchAuthority||!v||issued.get(v)!==v.batchReceipt||!H(v.batchReceipt)||v.scope?.epochId!==q?.epochId||v.scope?.epochAt!==q?.epochAt||v.scope.worldVersion<q.worldVersion||v.scope.worldMs<q.worldMs||v.originDistrict!==q.originDistrict||v.firstOrdinal!==q.firstOrdinal||v.count!==q.count)return null;
  const {batchReceipt,...body}=v;return await digest(body)===batchReceipt?{ok:true,batchReceipt}:null;
 };
 return Object.freeze(readFormalPopIdentityBatch);
}
