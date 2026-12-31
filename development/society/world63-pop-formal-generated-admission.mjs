// Candidate first formal NPC admission batch. Server-only; no public routes,
// no source edits, no account/asset/attendance fabrication. Existing durable state
// is sparse; persisted immutable ordinal ranges register initial generated IDs.
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal,readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const generatedAdmissionAuthority=Symbol('approved formal generated admission owner');
const index=populationIndexInfo(),TARGET=600000;
const valid=(q)=>!!resolveGeneratedPopulation(1,q);
const int=n=>Number.isSafeInteger(n);
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=128;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof x==='string'?x:canonical(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const first=(db,sql,...p)=>db.prepare(sql).bind(...p).first();
const all=async(db,sql,...p)=>(await db.prepare(sql).bind(...p).all()).results;
const run=(db,sql,...p)=>db.prepare(sql).bind(...p).run();
const fail=code=>({ok:false,code});
const epochSQL=`SELECT request_id, world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const currentLegacySQL=`m.source_kind='legacy-npc' AND (EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation) OR (EXISTS(SELECT 1 FROM society_entities s WHERE s.kind='npcs' AND s.entity_id=m.source_key AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased') AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1)) AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND (l.cid=m.cid AND l.source_key<>m.source_key OR l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation)))`;
export async function readAdmissionOccupied(db,q,authority){
 if(authority!==generatedAdmissionAuthority||!valid(q))return null;
 const r=await first(db,epochSQL);if(r?.request_id!==q.epochId||r.world_ms!==q.epochAt)return null;
 const rows=await all(db,`SELECT m.ordinal,m.cid,m.generation,m.source_kind sourceKind,CASE WHEN ${currentLegacySQL} THEN 1 ELSE 0 END verifiedLegacy FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? ORDER BY m.ordinal LIMIT 20001`,q.epochId,q.epochAt);
 if(!rows||rows.length>20000||rows.some(m=>m.sourceKind==='generated-npc'))return null;
 return rows;
}
// Input is server-verified snapshot only. Unlinked old source NPCs never count
// as extra population and never acquire guessed ordinals. All occupied slots
// are skipped; only verified current linked legacy NPCs reduce the target.
export function planGeneratedAdmission(q,occupied){
 if(!valid(q)||!Array.isArray(occupied)||occupied.length>20000)throw Error('invalid-scope');
 let old=0,previous=0;
 const sorted=[...occupied].sort((a,b)=>a.ordinal-b.ordinal);
 for(const m of sorted){
  if(!int(m.ordinal)||m.ordinal<=previous||m.ordinal>index.population||!key(m.cid)||!int(m.generation)||m.generation<1||!['legacy-npc','player'].includes(m.sourceKind)||![0,1].includes(m.verifiedLegacy)||m.verifiedLegacy&&m.sourceKind!=='legacy-npc')throw Error('invalid-occupied-snapshot');
  old+=m.verifiedLegacy;previous=m.ordinal;
 }
 const generated=TARGET-old;
 if(generated<0)throw Error('target-exceeded');
 const occupiedBlocks=new Set(),districts=[];
 // Occupied ordinals never acquire guessed family links. Skip their entire
 // existing 15-member model block to avoid selecting partial old households.
 for(const x of sorted){const d=resolveGeneratedPopulation(x.ordinal,q);const info=index.districts.find(r=>r.district===d.baselineDistrict);occupiedBlocks.add(info.district+':'+Math.floor((x.ordinal-info.ordinalFirst)/15))}
 let cumulative=0,prior=0,total=0;
 const familySizes=[3,2,4,1,5];
 for(const d of index.districts){
  cumulative+=d.population;const cumulativeQuota=Math.floor(cumulative*generated/index.population);
  const quota=cumulativeQuota-prior;prior=cumulativeQuota;
  const full=Math.floor(quota/15),remainder=quota%15,blockCount=Math.floor(d.population/15),used=new Set(),ranges=[];
  let state=2166136261;for(const ch of d.district)state=Math.imul(state^ch.charCodeAt(0),16777619)>>>0;
  if(!state)state=1;
  function take(){
   for(let tries=0;tries<blockCount*2+64;tries++){
    state^=state<<13;state^=state>>>17;state^=state<<5;
    const block=Math.floor((state>>>0)*blockCount/4294967296);
    if(!used.has(block)&&!occupiedBlocks.has(d.district+':'+block)){used.add(block);return block}
   }
   for(let block=0;block<blockCount;block++)if(!used.has(block)&&!occupiedBlocks.has(d.district+':'+block)){used.add(block);return block}
   throw Error('district-family-capacity-insufficient');
  }
  for(let k=0;k<full;k++){const first=d.ordinalFirst+15*take();ranges.push([first,first+14]);total+=15}
  if(remainder){
   const first=d.ordinalFirst+15*take();
   let best=null;
   for(let mask=1;mask<32;mask++){
    let sum=0,segments=0,last=false;
    for(let k=0;k<5;k++){const on=!!(mask&(1<<k));if(on){sum+=familySizes[k];if(!last)segments++}last=on}
    if(sum===remainder&&(!best||segments<best.segments))best={mask,segments};
   }
   if(!best)throw Error('exact-family-quota-unavailable');
   let off=0;for(let k=0;k<5;k++){if(best.mask&(1<<k)){ranges.push([first+off,first+off+familySizes[k]-1]);total+=familySizes[k]}off+=familySizes[k]}
  }
  ranges.sort((a,b)=>a[0]-b[0]);const merged=[];
  for(const r of ranges){const last=merged.at(-1);if(last&&last[1]+1===r[0])last[1]=r[1];else merged.push(r)}
  districts.push({originDistrict:d.district,ordinalFirst:d.ordinalFirst,ordinalLast:d.ordinalLast,ranges:merged});
 }
 if(total!==generated||cumulative!==25000000)throw Error('population-conservation');
 return {epochId:q.epochId,epochAt:q.epochAt,target:TARGET,baselinePopulation:index.population,verifiedLinkedOld:old,generated,districts,occupied:sorted};
}
export function flattenGeneratedAdmissionRanges(plan){return plan.districts.flatMap(d=>d.ranges.map(([first,last])=>({originDistrict:d.originDistrict,first,last})))}
export async function describeGeneratedAdmissionApproval(db,q,authority){
 if(authority!==generatedAdmissionAuthority||!key(q?.approvalId)||!key(q?.operatorUid)||!int(q?.worldVersion)||q.worldVersion<1)return null;
 try{
  const occupied=await readAdmissionOccupied(db,q,authority);if(!occupied)return null;
  const world=await first(db,'SELECT version FROM society_world WHERE singleton=1 AND json_extract(body,\'$.format\')=2');
  if(!int(world?.version)||world.version<q.worldVersion)return null;
  const plan=planGeneratedAdmission(q,occupied);
  const known=await all(db,`SELECT cid FROM (SELECT json_extract(body,'$.cid') cid FROM society_entities WHERE kind IN ('people','npcs') AND json_type(body,'$.cid')='text' UNION SELECT cid FROM society_pop_legacy_identity WHERE epoch_id=? AND epoch_at=? UNION SELECT cid FROM society_pop_members WHERE epoch_id=? AND epoch_at=?) ORDER BY cid LIMIT 20001`,q.epochId,q.epochAt,q.epochId,q.epochAt);
  if(!known||known.length>20000)return null;
  plan.knownCids=known.map(r=>r.cid);
  const sourceRows=await all(db,`SELECT kind,source_key,cid,generation FROM (
   SELECT kind,entity_id source_key,json_extract(body,'$.cid') cid,json_extract(body,'$.generation') generation FROM society_entities WHERE kind IN ('people','npcs')
   UNION ALL SELECT 'legacy-registry',source_key,cid,generation FROM society_pop_legacy_identity WHERE epoch_id=? AND epoch_at=?
  ) ORDER BY kind,source_key LIMIT 20001`,q.epochId,q.epochAt);
  if(!sourceRows||sourceRows.length>20000)return null;
  plan.sourceIdentitySnapshot=sourceRows.map(r=>[r.kind,r.source_key,r.cid??null,r.generation??null]);
  const planJson=canonical(plan);
  if(new TextEncoder().encode(planJson).byteLength>1800000)return null;
  return {epochId:q.epochId,epochAt:q.epochAt,approvalId:q.approvalId,operatorUid:q.operatorUid,worldVersion:q.worldVersion,planJson,planHash:await digest(planJson),generated:plan.generated,verifiedLinkedOld:plan.verifiedLinkedOld,rangeCount:flattenGeneratedAdmissionRanges(plan).length};
 }catch{return null}
}
// Only an independently authorized owner service may create the proof row,
// AFTER an exact snapshot/legacy CID collision sweep and explicit approval.
// This function consumes the proof, it does not mint it or mutate source rows.
export async function activateGeneratedAdmission(db,q,authority){
 if(authority!==generatedAdmissionAuthority)return fail('owner-authority-required');
 try{
  const prior=await first(db,`SELECT p.approval_id,p.plan_hash FROM society_pop_generated_policy p WHERE p.epoch_id=? AND p.epoch_at=? AND EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=p.epoch_id AND x.world_ms=p.epoch_at) AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND json_extract(w.body,'$.format')=2)`,q.epochId,q.epochAt);
  if(prior)return prior.approval_id===q.approvalId&&prior.plan_hash===q.planHash?{ok:true,replayed:true,writes:0}:fail('immutable-policy-conflict');
  const d=await describeGeneratedAdmissionApproval(db,q,authority);
  if(!d||d.planHash!==q.planHash)return fail('approval-snapshot-mismatch');
  const receipt=await run(db,`INSERT INTO society_pop_generated_policy(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,generated_count,linked_old_count)
   VALUES(?,?,?,?,?,?,?,?,?)`,d.epochId,d.epochAt,d.approvalId,d.operatorUid,d.worldVersion,d.planJson,d.planHash,d.generated,d.verifiedLinkedOld);
  if(receipt?.success===false)throw Error('D1 rejected');
  return {ok:true,replayed:false,generated:d.generated,verifiedLinkedOld:d.verifiedLinkedOld,rangeCount:d.rangeCount};
 }catch{
  try{const prior=await first(db,`SELECT p.approval_id,p.plan_hash FROM society_pop_generated_policy p WHERE p.epoch_id=? AND p.epoch_at=? AND EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=p.epoch_id AND x.world_ms=p.epoch_at) AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND json_extract(w.body,'$.format')=2)`,q.epochId,q.epochAt);
   return prior?.approval_id===q.approvalId&&prior.plan_hash===q.planHash?{ok:true,replayed:true,writes:null,receiptRecovered:true}:fail('approval-conflict');
  }catch{return {ok:false,code:'approval-receipt-unavailable',writes:null}}
 }
}
export async function readGeneratedAdmission(db,q,authority){
 if(authority!==generatedAdmissionAuthority)return null;
 try{
  const base=resolveGeneratedPopulation(q?.ordinal,q);if(!base)return null;
  const shard=await first(db,`SELECT r.origin_district,r.ranges_json,p.approval_id,p.plan_hash,p.world_version
  FROM society_pop_generated_ranges r JOIN society_pop_generated_policy p USING(epoch_id,epoch_at) WHERE r.epoch_id=? AND r.epoch_at=? AND r.origin_district=?`,q.epochId,q.epochAt,base.baselineDistrict);
  if(!shard)return null;
  const intervals=JSON.parse(shard.ranges_json);let lo=0,hi=intervals.length-1,pair=null;
  while(lo<=hi){const mid=(lo+hi)>>1,r=intervals[mid];if(q.ordinal<r[0])hi=mid-1;else if(q.ordinal>r[1])lo=mid+1;else{pair=r;break}}
  if(!pair)return null;const range={...shard,first:pair[0],last:pair[1]};
  const cid=await generatedFormalCidProposal(q);
  const row=await first(db,`SELECT 1 ok, EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=? AND z.epoch_at=? AND z.ordinal=?) stored WHERE EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=? AND x.world_ms=?)
   AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=? AND json_extract(w.body,'$.format')=2)
   AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE kind IN ('npcs','people') AND json_type(body,'$.cid')='text' AND json_extract(body,'$.cid')=?)
   AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity s WHERE s.epoch_id=? AND s.epoch_at=? AND s.cid=?)
   AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND (m.ordinal=? OR m.cid=?) AND (m.ordinal<>? OR m.cid<>? OR m.source_kind<>'generated-npc' OR m.generation<>1 OR m.source_key<>?))`,
   q.epochId,q.epochAt,q.ordinal,q.epochId,q.epochAt,range.world_version,cid,q.epochId,q.epochAt,cid,q.epochId,q.epochAt,q.ordinal,cid,q.ordinal,cid,base.populationReference);
  if(row?.ok!==1)return null;
  const stored=row.stored===1;
  const member=stored?await readFormalPopMember(db,q,formalPopDurableAuthority):null;
  if(stored&&!member)return null;
  return {...base,epochId:q.epochId,epochAt:q.epochAt,registeredCid:cid,registeredGeneration:1,formalRangeAdmitted:true,rangeId:range.plan_hash+':'+range.first,rangeApprovalId:range.approval_id,rangeRevision:1,originDistrict:range.origin_district,materialized:!!member,overlayRevision:member?.overlayRevision??null,sourceKind:member?.sourceKind??'generated-npc',current:member?.current??{...base.current,reason:'formal-range-identity-no-state-overlay'},addedPopulation:0};
 }catch{return null}
}
export async function readGeneratedAdmissionCounts(db,q,authority){
 if(authority!==generatedAdmissionAuthority||!valid(q))return null;
 try{
  const p=await first(db,`SELECT p.generated_count,p.linked_old_count,p.approval_id, (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.source_kind='generated-npc') materialized,
  (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=p.epoch_id AND l.epoch_at=p.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=l.epoch_id AND m.epoch_at=l.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=l.source_key AND m.cid=l.cid AND m.generation=l.generation)) unlinked,
  (SELECT count(*) FROM society_entities s WHERE s.kind='npcs' AND s.entity_id<>'32' AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=s.entity_id)) raw_unlinked
  , (SELECT count(*) FROM society_entities s WHERE s.kind='npcs') legacy_sources
  , (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=p.epoch_id AND l.epoch_at=p.epoch_at) legacy_mappings
  , (SELECT count(*) FROM society_pop_legacy_current l WHERE l.epoch_id=p.epoch_id AND l.epoch_at=p.epoch_at) legacy_verified
  , (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND ${currentLegacySQL}) legacy_links
  FROM society_pop_generated_policy p WHERE p.epoch_id=? AND p.epoch_at=? AND EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=p.epoch_id AND x.world_ms=p.epoch_at) AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND json_extract(w.body,'$.format')=2)`,q.epochId,q.epochAt);
  if(!p||p.generated_count+p.linked_old_count!==TARGET||p.materialized>p.generated_count)return null;
  return {population:25000000,firstBatchTarget:TARGET,generatedRangeAdmitted:p.generated_count,verifiedLinkedOldAtApproval:p.linked_old_count,unlinkedLegacyIdentityRecords:p.unlinked,rawUnlinkedNpcSourceRows:p.raw_unlinked,legacySourceRows:p.legacy_sources,legacyMappedRecords:p.legacy_mappings,legacyCurrentVerified:p.legacy_verified,legacyPermanentOrdinalLinks:p.legacy_links,generatedStateMaterialized:p.materialized,outsideFirstBatchBaseline:25000000-TARGET,actualDuty:null,addedPopulation:0,rangeApprovalId:p.approval_id};
 }catch{return null}
}
