// Internal current household vehicle-scope reader. No HTTP, DDL, grants or writes.
// Extracted read-only roster from #997 and corrected #1011 NULL semantics.
// Default stays sparse. The opt-in path requires original-table indexes.
import {indexedFamilyVehicleRead,indexedMembers,indexedTitleCount} from './world63-family-vehicle-feed-index.mjs';
const fields=['epochId','epochAt','householdId','manifestId','worldVersion','worldMs'];
const tuple=q=>fields.map(k=>q[k]??null);
const valid=x=>typeof x==='string'&&!!x&&x.trim()===x&&x.length<=128;
const positive=x=>Number.isSafeInteger(x)&&x>0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
export const familyVehicleReadAuthority=Symbol('server-only household vehicle coverage');
const snapshotSQL=indexed=>`WITH pin(epoch,stamp,hid,manifest,version,ms) AS (VALUES(?,?,?,?,?,?)),
 roster AS (
 SELECT p.ordinal,p.cid,p.generation,p.revision,p.state_hash digest,p.source_kind kind,p.source_key actor,
   a.source_ordinal sourceOrdinal,a.origin_district district,p.last_world_ms lastMs,
   EXISTS (SELECT 1 FROM society_pop_events e WHERE e.epoch_id=s.epoch AND e.epoch_at=s.stamp
     AND e.ordinal=p.ordinal AND e.cid=p.cid AND e.generation=p.generation AND e.event_type='household'
     AND e.world_version<=s.version AND e.world_ms<=s.ms AND json_extract(e.next_state_json,'$.household')=s.hid
     AND e.revision=(SELECT max(b.revision) FROM society_pop_events b WHERE b.epoch_id=s.epoch AND b.epoch_at=s.stamp
       AND b.ordinal=p.ordinal AND b.event_type='household')) AS verified
 FROM pin s ${indexed?indexedMembers:'JOIN society_pop_members p'} ON p.epoch_id=s.epoch AND p.epoch_at=s.stamp
 LEFT JOIN world63_c38_alias_index a ON p.source_kind='generated-npc' AND a.manifest_id=s.manifest
   AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest x WHERE x.manifest_id=s.manifest AND x.epoch_id=s.epoch AND x.epoch_at=s.stamp)
   AND a.formal_ordinal=p.ordinal AND a.formal_cid=p.cid AND a.generation=p.generation
 WHERE json_extract(p.current_json,'$.household')=s.hid

 ORDER BY p.ordinal LIMIT 17)
 SELECT json_group_array(json_array(ordinal,cid,generation,revision,digest,kind,actor,sourceOrdinal,district,lastMs))
 FROM roster
 HAVING count(*) BETWEEN 1 AND 16 AND min(verified)=1
 AND EXISTS(SELECT 1 FROM pin s JOIN society_world w ON w.singleton=1 AND w.version=s.version
   AND json_extract(w.body,'$.now')=s.ms AND json_extract(w.body,'$.format')=2
   JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world'
    AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
    OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) ep
    ON ep.request_id=s.epoch AND ep.world_ms=s.stamp
   WHERE EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.manifest_id=s.manifest AND m.epoch_id=s.epoch AND m.epoch_at=s.stamp)
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=s.manifest))`;

const readSnapshot=(db,q,indexed)=>db.prepare('SELECT ('+snapshotSQL(indexed)+') AS value').bind(...tuple(q)).first();

const sparseSQL=`SELECT
 (SELECT count(*) FROM (SELECT 1 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? LIMIT 257)) members,
 (SELECT count(*) FROM (SELECT 1 FROM society_entities WHERE kind='people' LIMIT 257)) people,
 (SELECT count(*) FROM (SELECT 1 FROM society_npc_economic_principals LIMIT 257)) npc`;
const playerSQL=`SELECT e.revision,e.body FROM society_entities e JOIN users u ON u.id=e.entity_id
 WHERE e.kind='people' AND e.entity_id=? AND e.revision<=? AND json_valid(e.body)
 AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?
 AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')!='deceased'
 AND COALESCE(json_extract(e.body,'$.incident.stage'),'')!='dead'`;
const countSQL=`SELECT
 (SELECT count(*) FROM society_entities WHERE kind='people' AND json_valid(body) AND
  (json_extract(body,'$.caravan.vehicleInstanceId')=?1 OR json_extract(body,'$.caravan.plate')=?2)) +
 (SELECT count(*) FROM society_npc_economic_principals WHERE json_valid(actor_json) AND
  (json_extract(actor_json,'$.caravan.vehicleInstanceId')=?1 OR json_extract(actor_json,'$.caravan.plate')=?2)) AS n`;
const tupleOf=(m)=>({epochId:m.epochId,epochAt:m.epochAt,ordinal:m.ordinal});
async function roster(db,pin,deps,indexed){
 const {value}=await readSnapshot(db,pin,indexed)??{};if(!value)return null;
 const rows=JSON.parse(value),members=[];
 if(!Array.isArray(rows)||rows.length<1||rows.length>16||new Set(rows.map(x=>x[0])).size!==rows.length||new Set(rows.map(x=>x[1]+':'+x[2])).size!==rows.length)return null;
 const first=await read(db,`SELECT manifest_id id,district,member_count n,members_json roster
  FROM world63_c38_initial_household_receipt_v1 WHERE epoch_id=? AND epoch_at=? AND household_id=?`,pin.epochId,pin.epochAt,pin.householdId);
 const prior=first?JSON.parse(first.roster):[];
 if(first&&(!Array.isArray(prior)||first.id!==pin.manifestId||prior.length!==first.n||!positive(first.n)||first.n>4||new Set(prior.map(m=>m.ordinal)).size!==first.n))return null;
 for(const [ordinal,cid,generation,revision,stateHash,sourceKind,sourceKey,sourceOrdinal,district,lastMs] of rows){
  const rec=await deps.readMember(db,{epochId:pin.epochId,epochAt:pin.epochAt,ordinal});
  if(!rec?.materialized||rec.registeredCid!==cid||rec.registeredGeneration!==generation||rec.sourceKind!==sourceKind||
    rec.overlayRevision!==revision||rec.current?.household!==pin.householdId||!nat(lastMs)||lastMs>pin.worldMs)return null;
  if(sourceKind==='generated-npc'&&(!positive(sourceOrdinal)||!valid(district)))return null;
  if(!['generated-npc','player'].includes(sourceKind)||!valid(sourceKey))return null;
  members.push({ordinal,cid,generation,revision,stateHash,sourceKind,sourceKey,sourceOrdinal,district,age:rec.current.age,lifeState:rec.current.lifeState});
 }
 for(const p of prior){
  const active=members.find(m=>m.ordinal===p.ordinal);
  if(active){if(active.sourceKind!=='generated-npc'||active.cid!==p.cid||active.generation!==p.generation||active.sourceOrdinal!==p.sourceOrdinal||active.district!==first.district)return null;}
  else{
   const moved=await deps.readMember(db,{epochId:pin.epochId,epochAt:pin.epochAt,ordinal:p.ordinal});
   if(!moved?.materialized||moved.registeredCid!==p.cid||moved.registeredGeneration!==p.generation||!valid(moved.current?.household)||moved.current.household===pin.householdId)return null;
  }
 }
 return {members,value,first:JSON.stringify(first??null)};
}
async function holder(db,pin,m,deps){
 // Only the reviewed reader can establish an empty slot for a minor.
 // Never infer an empty title, grant driving or dispose of a child's assets.
 if(m.lifeState!=='active'||!nat(m.age)||m.age<18&&!deps.reviewMissing)return {record:'unverified-life-or-age',raw:null,revision:null};
 if(m.sourceKind==='player'){
  const r=await read(db,playerSQL,m.sourceKey,pin.worldVersion,m.cid,m.generation);
  if(!r||!nat(r.revision))return {record:'holder-unverified',raw:null,revision:null};
  const p=JSON.parse(r.body);
  return {record:Object.hasOwn(p,'caravan')?'recorded':'missing',raw:Object.hasOwn(p,'caravan')?JSON.stringify(p.caravan):null,revision:r.revision};
 }
 const v=await deps.readNpc(db,{epochId:pin.epochId,epochAt:pin.epochAt,ordinal:m.ordinal});
 if(v?.ok&&v.nativeMarketAccount===false&&m.age<18&&deps.reviewMissing&&v.actor===null&&v.actorRevision===null&&
  same(v,pin,['epochId','epochAt','worldVersion','worldMs'])&&same(v,m,['ordinal','cid','generation'])&&
  v.memberRevision===m.revision&&v.memberHash===m.stateHash&&v.current?.household===pin.householdId)
  return {record:'missing',raw:null,revision:null};
 if(!v?.ok||!v.nativeMarketAccount||!v.actor||!same(v,pin,['epochId','epochAt','worldVersion','worldMs'])||
  !same(v,m,['ordinal','cid','generation'])||v.memberRevision!==m.revision||v.memberHash!==m.stateHash||
  v.current?.household!==pin.householdId||!nat(v.actorRevision))return {record:'holder-unverified',raw:null,revision:null};
 const row=await read(db,`SELECT actor_revision r FROM society_npc_economic_principals WHERE principal_key=? AND epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND actor_json=?`,
  v.principalKey,pin.epochId,pin.epochAt,m.ordinal,m.cid,m.generation,v.actorRaw);
 if(row?.r!==v.actorRevision)return {record:'holder-unverified',raw:null,revision:null};
 return {record:Object.hasOwn(v.actor,'caravan')?'recorded':'missing',raw:Object.hasOwn(v.actor,'caravan')?JSON.stringify(v.actor.caravan):null,revision:v.actorRevision};
}
async function slots(db,pin,members,deps,indexed){
 const rows=[];
 for(const m of members){
  const h=await holder(db,pin,m,deps);let status=h.record;
  if(h.record==='missing'&&deps.reviewMissing){
   const proof=await deps.reviewMissing(db,pin,m,h.revision);
   if(proof){h.evidence=proof;status='reviewed-empty-slot'}
  }
  if(h.record==='recorded'){
   const car=JSON.parse(h.raw);
   if(car===null)status='explicit-empty-slot';
   else if(m.age<18)status='record-unverified';
   else if(!car||typeof car!=='object'||Array.isArray(car)||!deps.vehicleInstanceId(car.vehicleInstanceId)||!nat(car.purchased)||car.purchased>pin.worldMs)status='record-unverified';
   else{
    const title=deps.registeredOwner(car);
    if(!title||!deps.privatePassenger(car.model)||!['own','rental'].includes(title.role))status='record-unverified';
    else if((await read(db,indexed?indexedTitleCount:countSQL,car.vehicleInstanceId,car.plate))?.n!==1)status='duplicate-or-unverified';
    else status=title.role==='own'?'observed-private-owned-slot':car.rentedUntil>pin.worldMs?'observed-active-rental-slot':'observed-expired-rental-slot';
   }
  }
  rows.push({...h,status});
 }
 return rows;
}
// Adapter is server-only and deliberately returns aggregate statuses, never
// member CIDs, account keys, plate, vehicle instance, coordinates or pickup IDs.
// caller must already be the authorized private household owner/batch owner;
// no public request body or inferred spouse/home/contact can create this scope.
export function createFamilyVehicleFeed(deps,authority,mode){
 const indexed=mode===indexedFamilyVehicleRead;
 if(authority!==familyVehicleReadAuthority||!['readMember','readNpc','registeredOwner','vehicleInstanceId','privatePassenger'].every(k=>typeof deps?.[k]==='function'))return null;
 return async function readFamilyVehicleFeed(db,pin,expected){
  try{
   if(!db?.prepare||!valid(pin?.epochId)||!positive(pin.epochAt)||!valid(pin.householdId)||!valid(pin.manifestId)||!positive(pin.worldVersion)||!positive(pin.worldMs)||pin.worldMs<pin.epochAt)return null;
   const sparse=indexed?null:await read(db,sparseSQL,pin.epochId,pin.epochAt);
   if(!indexed&&(!sparse||![sparse.members,sparse.people,sparse.npc].every(n=>nat(n)&&n<=256)))return {ok:false,reason:'indexed-household-and-vehicle-owner-required'};
   const family=await roster(db,pin,deps,indexed);if(!family)return null;
   const observed=await slots(db,pin,family.members,deps,indexed);
   const after=await roster(db,pin,deps,indexed);
   if(!after||after.value!==family.value||after.first!==family.first||JSON.stringify(after.members)!==JSON.stringify(family.members)||
      JSON.stringify(await slots(db,pin,after.members,deps,indexed))!==JSON.stringify(observed))return null;
   // Compare inside the private reader so aggregate outputs never carry
   // identifiers. Equal counts alone cannot prove the same vehicle.
   let matchedRegistry;
   if(expected!==undefined){
    const seen=new Set();
    matchedRegistry=Array.isArray(expected)&&observed.every((slot,i)=>{
     if(slot.status==='explicit-empty-slot'||slot.status==='reviewed-empty-slot')return true;
     const tenure=slot.status==='observed-private-owned-slot'?'owned':
      ['observed-active-rental-slot','observed-expired-rental-slot'].includes(slot.status)?'rental':null;
     if(!tenure)return false;
     const id=JSON.parse(slot.raw).vehicleInstanceId;
     if(seen.has(id))return false;
     seen.add(id);
     return expected.some(c=>c.id===id&&c.tenure===tenure&&c.householdId===pin.householdId&&
      same(c.owner,family.members[i],['cid','generation']));
    })&&seen.size===expected.length;
   }
   const total=k=>observed.filter(v=>v.status===k).length;
   const reviewed=total('reviewed-empty-slot');
   const empty=total('explicit-empty-slot'),owned=total('observed-private-owned-slot'),rental=total('observed-active-rental-slot'),expired=total('observed-expired-rental-slot');
   return {ok:true,...(expected===undefined?{}:{matchedRegistry}),scope:'private-current-formal-household-registered-caravan-slots',worldVersion:pin.worldVersion,worldMs:pin.worldMs,
    members:family.members.length,explicitEmptySlots:empty,...(deps.reviewMissing?{reviewedEmptySlots:reviewed}:{}),observedPrivateOwnedSlots:owned,observedActiveRentalSlots:rental,observedExpiredRentalSlots:expired,
    unknownSlots:family.members.length-reviewed-empty-owned-rental-expired,completeSlotRead:family.members.length===reviewed+empty+owned+rental+expired,
    householdOwnedVehicles:null,householdRentalVehicles:null,wholeFleetCoverage:false,parkingOccupancy:null,mapVisibleVehicles:null,licensedDrivers:null,grantsDriving:false};
  }catch{return null}
 };
}

// For a separately authorized internal household owner (e.g. purchasing).
// Returns fresh private roster only to a server-side caller. Never public JSON.
// Uses the same exact current household proof and bounded sparse population scan.
export function createPrivateFamilyRosterReader(deps,authority,mode){
 const indexed=mode===indexedFamilyVehicleRead;
 if(authority!==familyVehicleReadAuthority||typeof deps?.readMember!=='function')return null;
 return async (db,pin)=>{
  try{
   if(!db?.prepare||!valid(pin?.epochId)||!positive(pin.epochAt)||!valid(pin.householdId)||!valid(pin.manifestId)||!positive(pin.worldVersion)||!positive(pin.worldMs)||pin.worldMs<pin.epochAt)return null;
   const sparse=indexed?null:await read(db,sparseSQL,pin.epochId,pin.epochAt);
   if(!indexed&&(!sparse||![sparse.members,sparse.people,sparse.npc].every(n=>nat(n)&&n<=256)))return null;
   const a=await roster(db,pin,deps,indexed),b=a&&await roster(db,pin,deps,indexed);
   if(!a||!b||a.value!==b.value||a.first!==b.first||JSON.stringify(a.members)!==JSON.stringify(b.members))return null;
   return Object.freeze({pin:Object.freeze({...Object.fromEntries(fields.map(k=>[k,pin[k]]))}),members:Object.freeze(a.members.map(m=>Object.freeze({...m})))});
  }catch{return null}
 };
}
