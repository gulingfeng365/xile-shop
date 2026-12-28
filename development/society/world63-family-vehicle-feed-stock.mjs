// Owner-only scan on one immutable database snapshot. No network interface,
// cursor input, account opening, guessed household, plate issue or write.
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {GROUPS} from './world63-c38-income-distribution.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {readIndexedFamilyVehicleFeed} from './world63-family-vehicle-feed.mjs';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const valid=s=>typeof s==='string'&&!!s&&s.length<=128&&s.trim()===s;
const metaSQL=`SELECT m.baseline_population population,m.materialized_count members,
 m.event_count events,m.generated_count generated
 FROM society_pop_registry_meta m JOIN society_world w ON w.singleton=1
 WHERE m.epoch_id=?1 AND m.epoch_at=?2 AND m.baseline_population=25000000
 AND w.version=?3 AND json_extract(w.body,'$.now')=?4 AND json_extract(w.body,'$.format')=2
 AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world'
  AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
   OR (request_id='national-initial-world.formal.v2' AND version=2))
  ORDER BY version DESC LIMIT 1)=?1
 AND EXISTS(SELECT 1 FROM society_receipts WHERE actor='' AND command='initial-national-world'
  AND request_id=?1 AND world_ms=?2 AND delta=0)
 AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest
  WHERE manifest_id=?5 AND epoch_id=?1 AND epoch_at=?2)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=?5)`;
// Seek by the original household expression. A family cannot straddle a
// page. People with no usable current ID are accounted for separately.
const pageSQL=`SELECT json_extract(current_json,'$.household') hid,
 min(ordinal) firstOrdinal,count(*) members
 FROM society_pop_members INDEXED BY world63_family_vehicle_household_v1
 WHERE epoch_id=?1 AND epoch_at=?2 AND json_extract(current_json,'$.household')>?3
 AND json_type(current_json,'$.household')='text'
 GROUP BY json_extract(current_json,'$.household')
 ORDER BY json_extract(current_json,'$.household') LIMIT ?4`;
const empty=()=>({households:0,members:0,reviewedEmptySlots:0,verifiedParked:0,parkingReads:0,unknownSlots:0,explicitEmptySlots:0,
 observedPrivateOwnedSlots:0,observedActiveRentalSlots:0,observedExpiredRentalSlots:0,
 verifiedFleets:0,registeredOwned:0,registeredRentals:0,knownVisibility:0,visible:0,
 verifiedZero:0,verifiedOne:0,verifiedMultiple:0,
 targets:0,observedIncome:0,desiredZero:0,desiredOne:0,desiredMultiple:0,desiredVehicles:0,
 completeSlotHouseholds:0,incompleteSlotHouseholds:0,zeroOwnedSlots:0,oneOwnedSlot:0,multipleOwnedSlots:0});
const keys=['unknownSlots','explicitEmptySlots','observedPrivateOwnedSlots',
 'observedActiveRentalSlots','observedExpiredRentalSlots'];
function count(r,n,pin){
 const v=empty();
 v.households=1;v.members=n;
 if(!r){
  v.unknownSlots=n;v.incompleteSlotHouseholds=1;
  return v;
 }
 v.reviewedEmptySlots=r.reviewedEmptySlots??0;
 if(!natural(v.reviewedEmptySlots)||!r.ok||r.scope!=='private-current-formal-household-registered-caravan-slots'||
  r.worldVersion!==pin.worldVersion||r.worldMs!==pin.worldMs||r.members!==n||
  !keys.every(k=>natural(r[k]))||keys.reduce((sum,k)=>sum+r[k],v.reviewedEmptySlots)!==n||
  r.completeSlotRead!==(r.unknownSlots===0))throw Error('mismatched feed');
 for(const k of keys)v[k]=r[k];
 if(r.completeSlotRead){
  v.completeSlotHouseholds=1;
  v[r.observedPrivateOwnedSlots===0?'zeroOwnedSlots':r.observedPrivateOwnedSlots===1?'oneOwnedSlot':'multipleOwnedSlots']=1;
 }else v.incompleteSlotHouseholds=1;
 return v;
}
// A complete native slot read is necessary but not sufficient. Only the
// independent owner registry can confirm a fleet and its map observations.
function reconcile(v,f,q){
 if(!f?.completeTitleRead||!v.completeSlotHouseholds)return;
 const g=f.garage;
 if(f.verified!==true||f.completeTitleRead!==true||
  !['epochId','epochAt','worldVersion','worldMs','householdId'].every(k=>f[k]===q[k])||
  !Array.isArray(g?.cars)||!natural(g.registered)||g.registered!==v.observedPrivateOwnedSlots||
  g.cars.length!==g.registered+v.observedActiveRentalSlots+v.observedExpiredRentalSlots||
  g.cars.some(c=>c.householdId!==q.householdId||!vehicleInstanceId(c.id)||!['owned','rental'].includes(c.tenure))||
  new Set(g.cars.map(c=>c.id)).size!==g.cars.length||
  g.cars.filter(c=>c.tenure==='owned').length!==g.registered)throw Error('conflicting register');
 v.verifiedFleets=1;v.registeredOwned=g.registered;v.registeredRentals=g.cars.length-g.registered;
 v[g.registered===0?'verifiedZero':g.registered===1?'verifiedOne':'verifiedMultiple']=1;
 if(g.parked!=null){
  if(!natural(g.parked)||g.parked>g.cars.length)throw Error('parking count');
  v.parkingReads=1;v.verifiedParked=g.parked;
 }
 if(g.mapVehicles!==null){
  if(!natural(g.mapVehicles)||g.mapVehicles>g.cars.length)throw Error('map count');
  v.knownVisibility=1;v.visible=g.mapVehicles;
 }
}
function addTarget(v,f,q){
 const t=f?.demand;
 if(!t)return;
 if(f.verified!==true||!['epochId','epochAt','worldVersion','worldMs','householdId'].every(k=>f[k]===q[k])||
  t.householdId!==q.householdId||!GROUPS.includes(t.group)||!natural(t.desired)||t.desired>2||
  !['initial','observed'].includes(t.basis)||t.writes!==0)throw Error('unverified demand');
 v.targets=1;v.observedIncome=Number(t.basis==='observed');
 v[t.desired===0?'desiredZero':t.desired===1?'desiredOne':'desiredMultiple']=1;
 v.desiredVehicles=t.desired;
}
function report(v){
 const {targets,observedIncome,desiredZero,desiredOne,desiredMultiple,desiredVehicles,...stock}=v;
 const demand=targets?{households:targets,observedIncome,initialIncome:targets-observedIncome,
  zero:desiredZero,one:desiredOne,multiple:desiredMultiple,vehicles:desiredVehicles}:null;
 return {...stock,...(demand?{demand}:{}),verifiedParked:v.parkingReads?v.verifiedParked:null,registeredOwned:v.verifiedFleets?v.registeredOwned:null,
  registeredRentals:v.verifiedFleets?v.registeredRentals:null,visible:v.knownVisibility?v.visible:null};
}
function add(a,b){for(const k of Object.keys(b))a[k]+=b[k]}
const failed=code=>({ok:false,code,writes:0,authorizesAssets:false});
// Offline owner only. The live object still exposes just advance().
// A durable record contains anonymous district counters and no position,
// ordinal or household ID. The file reader authenticates it before restore.
const reviews=new WeakMap(),fields=Object.keys(empty());
export const offlineStockReader=Symbol('read-only original SQLite snapshot');
export function familyStockReview(scan,authority){
 return authority===familyVehicleReadAuthority?reviews.get(scan)??null:null;
}
function consistent(v){
 const h=v.households;
 return fields.every(k=>natural(v[k]))&&h<=v.members&&v.members<=25000000&&
  keys.reduce((n,k)=>n+v[k],v.reviewedEmptySlots)===v.members&&
  v.completeSlotHouseholds+v.incompleteSlotHouseholds===h&&
  v.zeroOwnedSlots+v.oneOwnedSlot+v.multipleOwnedSlots===v.completeSlotHouseholds&&
  v.verifiedZero+v.verifiedOne+v.verifiedMultiple===v.verifiedFleets&&
  v.verifiedFleets<=v.completeSlotHouseholds&&v.registeredOwned<=v.observedPrivateOwnedSlots&&
  v.registeredOwned>=v.verifiedOne+2*v.verifiedMultiple&&
  v.registeredRentals<=v.observedActiveRentalSlots+v.observedExpiredRentalSlots&&
  Math.max(v.parkingReads,v.knownVisibility)<=v.verifiedFleets&&
  Math.max(v.verifiedParked,v.visible)<=v.registeredOwned+v.registeredRentals&&
  v.observedIncome<=v.targets&&v.targets<=h&&v.desiredZero+v.desiredOne+v.desiredMultiple===v.targets&&
  v.desiredVehicles===v.desiredOne+v.desiredMultiple*2;
}

// The database owner supplies the snapshot and fixed pin. No raw results
// or member IDs are returned while a scan is incomplete or invalid.
export async function openFamilyVehicleStock(db,input,authority,{readSlots=readIndexedFamilyVehicleFeed,readRegistry=null}={}){
 if(authority!==familyVehicleReadAuthority||!db?.prepare||typeof readSlots!=='function'||
   readRegistry!==null&&typeof readRegistry!=='function')return null;
 const {epochId,epochAt,worldVersion,worldMs,manifestId}=input??{};
 if(!valid(epochId)||!valid(manifestId)||![epochAt,worldVersion,worldMs].every(x=>natural(x)&&x>0)||worldMs<epochAt)return null;
 const pin=Object.freeze({epochId,epochAt,worldVersion,worldMs,manifestId});
 const readHead=()=>db.prepare(metaSQL).bind(epochId,epochAt,worldVersion,worldMs,manifestId).first();
 const head=await readHead();
 if(!head||![head.events,head.members,head.generated].every(natural)||
  head.members>head.population||head.generated>head.members)return null;
 const current=async()=>{
  const next=await readHead();
  return next&&Object.keys(head).every(k=>next[k]===head[k]);
 };
 const {districts}=populationIndexInfo();
 const groups=new Map(districts.map(d=>[d.district,{originDistrict:d.district,city:d.city,...empty()}]));
 const total=empty();
 let cursor='',busy=false,closed=false,finished=false,resumed=false;
 function capture(){
  if(busy||closed&&!finished||!consistent(total))throw Error('stock not available');
  const counts=[];
  for(const v of groups.values())counts.push(fields.map(k=>v[k]));
  return {processed:total.households,counts};
 }
 async function restore(state){
  if(closed||busy||resumed||total.households)throw Error('a new stock scan is required');
  busy=true;
  try{
   const {processed,counts}=state;
   if(!natural(processed)||processed>head.members||!Array.isArray(counts)||counts.length!==groups.size)
    throw Error('invalid progress');
   let i=0;
   for(const v of groups.values()){
    const counters=counts[i++];
    if(!Array.isArray(counters)||counters.length!==fields.length)throw Error('invalid progress');
    const area=Object.fromEntries(fields.map((key,j)=>[key,counters[j]]));
    if(!consistent(area))throw Error('inconsistent district');
    add(total,area);add(v,area);
   }
   if(!consistent(total)||total.households!==processed||total.members>head.members||!await current())
    throw Error('invalid stock totals');
   // Seek once on cold restart. Every subsequent page uses the indexed
   // household range as before. Never consume a caller-supplied raw ID.
   if(processed){
    const last=await db.prepare(pageSQL+' OFFSET ?5').bind(epochId,epochAt,'',1,processed-1).first();
    if(!valid(last?.hid)||!await current())throw Error('stock boundary unavailable');
    cursor=last.hid;
   }
   resumed=true;
  }catch(error){closed=true;throw error}
  finally{busy=false}
 }
 async function advance(limit=4){
  if(closed||busy||!natural(limit)||limit<1||limit>32)return failed('unavailable');
  busy=true;
  try{
   if(!await current())throw Error('changed snapshot');
   const {results}=await db.prepare(pageSQL).bind(epochId,epochAt,cursor,limit+1).all();
   if(!Array.isArray(results)||results.length>limit+1)throw Error('invalid page');
   for(const {hid,firstOrdinal,members} of results.slice(0,limit)){
    if(!natural(members)||!members||!natural(firstOrdinal)||hid===cursor||!valid(hid))throw Error('invalid household');
    const d=districts.find(v=>v.ordinalFirst<=firstOrdinal&&v.ordinalLast>=firstOrdinal);
    if(!d)throw Error('unknown origin');
    const q=Object.freeze({...pin,householdId:hid});
    const registry=readRegistry?await readRegistry({XILE_DB:db},q):null;
    const slots=await readSlots(db,q,registry?.completeTitleRead?registry.garage?.cars:undefined);
    const v=count(slots,members,pin);
    addTarget(v,registry,q);
    if(registry?.completeTitleRead&&v.completeSlotHouseholds){
     if(slots.matchedRegistry!==true)throw Error('wrong title');
     reconcile(v,registry,q);
    }
    add(total,v);add(groups.get(d.district),v);
    cursor=hid;
   }
   if(!await current()||total.members>head.members)throw Error('changed snapshot');
   if(results.length>limit)return {ok:true,done:false,processed:total.households,writes:0,authorizesAssets:false};
   closed=true;
   const cities=new Map();
   for(const {city,originDistrict,...v} of groups.values()){
    if(!cities.has(city))cities.set(city,{city,...empty()});
    add(cities.get(city),v);
   }
   const complete=total.members===head.population&&total.verifiedFleets===total.households;
   finished=true;
   return {ok:true,done:true,worldVersion,worldMs,scope:'current-materialized-slots-by-first-member-origin',
    population:head.population,unmaterializedPeople:head.population-head.members,
    unlinkedPeople:head.members-total.members,linked:report(total),byDistrict:[...groups.values()].map(report),
    byCity:[...cities.values()].sort((a,b)=>a.city-b.city).map(report),
    nationwideHouseholds:total.members===head.population?total.households:null,
    nationwideOwnedVehicles:complete?total.registeredOwned:null,
    mapVehicles:complete&&total.knownVisibility===total.households?total.visible:null,writes:0,authorizesAssets:false};
  }catch{
   closed=true;
   return failed('unverified-snapshot');
  }finally{busy=false}
 }
 const scan=Object.freeze({advance});
 if(!db.batch&&db[offlineStockReader]===authority)reviews.set(scan,Object.freeze({capture,restore}));
 return scan;
}
