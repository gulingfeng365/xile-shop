// Bridge #1316 sealed population-model evidence to family-vehicle planning.
// There is intentionally no purchase/finance/driver/parking/identity write
// or model-local-to-formal-ordinal crosswalk. One sealed district report
// covers all its modeled residents; no per-person national scan.
import {attachLifeReport} from './world63-national-life-report.mjs';
import {validJourney} from './world63-national-life-traveller.mjs';
import {publicModelHousehold,validModelPlace} from './world63-national-life-family.mjs';
import {validLifeCounts,validNationalCounts} from './world63-national-life-closure.mjs';
import {GROUPS,TARGET,groupOf,equivalenceScale} from './world63-c38-income-distribution.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const popVehiclePlanningAuthority=Symbol('sealed model mobility planning; never a right');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const key=s=>typeof s==='string'&&s.length>0&&s.length<=160&&s.trim()===s;
const districts=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const noRights=Object.freeze({modelIdentityLink:false,actualVehicles:null,actualDriverLicenceCount:null,
 actualParkingSpaces:null,actualDisposableIncome:null,approvedBudget:null,approvedTravel:null,
 actualAssignment:false,authorizesAssets:false,authorizesEmployment:false,grantsDriving:false,
 grantsPurchase:false,grantsParking:false,automaticPurchaseApproved:false,writes:0});
const sealed=new WeakMap(),formal=new WeakMap();
function immutable(x){
 if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))immutable(v);Object.freeze(x)}
 return x;
}
const share=(n,d)=>d>0?n/d:null;
function districtProjection(d){
 if(d?.source!=='national-settled-model-v1'||d.modelOnly!==true||d.actualAssignment!==false||!positive(d.day)||!sha(d.seal))return null;
 const national=d.district===null,base=districts.get(d.district);
 if(national?!validNationalCounts(d):!base||!validLifeCounts(d)||d.population!==base.population||d.employed!==base.baselineEmployed)return null;
 const bus=d.busRiders*2,walk=(d.worked-d.busRiders)*2;
 if(bus+walk!==d.commuteLegs)return null;
 return {source:'pop25m-model-district-vehicle-planning-v1',modelOnly:true,scope:national?'national':'district',district:d.district,day:d.day,seal:d.seal,
  coverage:'sealed-model-population-not-registered-vehicle-fleet',modeledPopulation:d.population,modeledHouseholds:d.households,
  modeledAdults:d.population-d.minor,modeledWorkingAge:d.population-d.minor-d.retired,modeledWorkersCommuting:d.worked,
  modeledCommuteLegs:d.commuteLegs,modeledPublicBusCommuteLegs:bus,modeledWalkOnlyCommuteLegs:walk,
  modeledPublicBusCommuteShare:share(bus,d.commuteLegs),modeledShoppingHouseholds:d.shoppers,
  modeledPrivateCarCommuteLegs:null,desiredVehicles:null,...noRights};
}
const mealTrips=new Set(['market','eatingOut','accompanying','takeout','collectMeal']);
function modeledTrips(m){
 const minutes={walk:0,waiting:0,bus:0,collect:0,cycle:0};
 let current=null,legs=0,busLegs=0,walkOnlyLegs=0,otherLegs=0,shopping=0,mealActivities=0,courierMinutes=0,lastActivity=null;
 const flush=()=>{if(!current)return;legs++;if(current.bus)busLegs++;else if(current.walk&&!current.waiting)walkOnlyLegs++;else otherLegs++;current=null};
 for(const [start,end,activity,mode] of m.timeline){
  const n=end-start,isCommute=activity==='outbound'||activity==='returning';
  if(!isCommute||current?.direction!==activity)flush();
  if(isCommute&&!current)current={direction:activity,bus:false,walk:false,waiting:false};
  if(isCommute&&current&&Object.hasOwn(current,mode))current[mode]=true;
  if((isCommute||mealTrips.has(activity))&&Object.hasOwn(minutes,mode))minutes[mode]+=n;
  if(activity==='shopping'&&lastActivity!=='shopping')shopping++;
  if(mealTrips.has(activity)&&lastActivity!==activity)mealActivities++;
  if(activity==='delivering'&&mode==='cycle')courierMinutes+=n;
  lastActivity=activity;
 }
 flush();
 return {legs,busLegs,walkOnlyLegs,otherLegs,shopping,mealActivities,courierMinutes,minutes};
}
function anonymousProjection(h){
 if(!h||h.modelOnly!==true||!Array.isArray(h.members)||!h.members.length||h.members.length>4||!h.receipt)return null;
 const members=h.members,minor=members.filter(m=>m.ageGroup==='minor').length,adult=members.length-minor;
 if(!adult)return null;
 const receipt=h.receipt,day=h.day,hasPeriod=positive(receipt.incomeDays)&&nat(receipt.periodIncome);
 const complete=hasPeriod&&day%30===0&&receipt.incomeDays===30;
 // #1316's national income brackets deterministically distinguish minors
 // below 14 using district-wide minor rank. The anonymous household API
 // omits that rank; preserve the valid equivalence-scale interval instead
 // of guessing the child's age or substituting the slot number.
 const lowerScale=equivalenceScale(adult,minor),upperScale=equivalenceScale(members.length,0);
 const lo=complete?receipt.periodIncome/upperScale:null,hi=complete?receipt.periodIncome/lowerScale:null;
 const lowGroup=complete?groupOf(lo,TARGET.median):null,highGroup=complete?groupOf(hi,TARGET.median):null;
 const income={basis:complete?'sealed-model-30-day-period':hasPeriod?'model-period-to-date-not-monthly':'model-income-period-unavailable',
  currency:TARGET.currency,days:hasPeriod?receipt.incomeDays:null,modelPeriodIncome:hasPeriod?receipt.periodIncome:null,
  modelMonthlyHouseholdIncome:complete?receipt.periodIncome:null,modelEquivalentMonthlyIncomeInterval:complete?{min:lo,max:hi}:null,
  modelC38IncomeGroupInterval:complete?{min:GROUPS[lowGroup],max:GROUPS[highGroup],referenceMedian:TARGET.median}:null,
  actualMonthlyIncome:null};
 const moves=members.map(modeledTrips),total=k=>moves.reduce((n,m)=>n+m[k],0);
 const time=Object.fromEntries(['walk','waiting','bus','collect','cycle'].map(k=>[k,moves.reduce((n,m)=>n+m.minutes[k],0)]));
 const type=h.place.split('/')[1];
 return {source:'pop25m-anonymous-model-household-vehicle-planning-v1',modelOnly:true,scope:'anonymous-household',
  district:h.district,day,settlementType:type,modelHouseholdSize:members.length,modelAdults:adult,modelMinors:minor,
  modelWorkingAge:members.filter(m=>m.ageGroup==='workingAge').length,modelRetired:members.filter(m=>m.ageGroup==='retired').length,
  modelHousingType:h.homeType,modelClosingCash:h.closingCash,modelDailyFoodSpending:receipt.spent,
  modelDailyEarned:h.earned,modelCashIsBankDeposit:false,income,
  travel:{modeledCommuteMembers:moves.filter(m=>m.legs>0).length,modeledCommuteLegs:total('legs'),
   modeledBusCommuteLegs:total('busLegs'),modeledWalkOnlyCommuteLegs:total('walkOnlyLegs'),modeledOtherCommuteLegs:total('otherLegs'),
   modeledShoppingActivities:total('shopping'),modeledMealActivities:total('mealActivities'),modeledCourierCycleMinutes:total('courierMinutes'),
   modeledTravelActivityMinutes:time,actualRoute:null,actualArrivals:null,privateCarTrips:null},
  hypotheticalAdultCountUpperBoundForFutureDriverDemand:adult,desiredVehicles:null,...noRights};
}
// Shape-only validation for model workers/tests. It is not a sealed archive
// receipt and never satisfies the formal-context join below.
export function projectAnonymousHouseholdMobilityShape(h,selector,authority){
 if(authority!==popVehiclePlanningAuthority)return null;
 const verified=publicModelHousehold(h,selector);
 if(!verified)return null;
 const view=anonymousProjection(verified);return view?immutable({...view,coverage:'model-shape-checked-not-sealed'}):null;
}
function validQuery(q){
 if(!q||!validModelPlace(q.place)||!positive(q.day))return false;
 // Only non-identifying settlement-local selectors accepted here. A
 // registered resident or a formal ordinal may not be used as model slot.
 const keys=Object.keys(q);
 if(q.local!==undefined)return keys.length===3&&positive(q.local)&&keys.every(k=>['place','day','local'].includes(k));
 return keys.length===5&&keys.every(k=>['place','day','minute','group','after'].includes(k))&&validJourney(q);
}
export async function readSealedPopulationVehiclePlanning(env,result,query,authority){
 if(authority!==popVehiclePlanningAuthority||!result||result.readOnly!==true||result.resident||Object.hasOwn(result,'modelDay')||
  !key(result.epochId)||!positive(result.epochAt)||!positive(result.worldVersion)||!nat(result.asOfWorldMs)||
  query!==undefined&&(!validQuery(query)||!result.district))return null;
 try{
  const attached=await attachLifeReport(env,result,query);
  if(attached===result||!attached?.modelDay||attached.epochId!==result.epochId||attached.epochAt!==result.epochAt||
    attached.worldVersion!==result.worldVersion||attached.asOfWorldMs!==result.asOfWorldMs)return null;
  const day=attached.modelDay,aggregate=districtProjection(day);
  if(!aggregate)return null;
  if(query!==undefined){
   if(!day.household||day.household.day!==day.day||day.household.district!==day.district)return null;
   const view=anonymousProjection(day.household);
   if(!view)return null;
   const output=immutable({...view,coverage:'sealed-anonymous-household-model-only',seal:day.seal});
   sealed.set(output,{kind:'anonymous-household',epochId:result.epochId,epochAt:result.epochAt,worldVersion:result.worldVersion,asOfWorldMs:result.asOfWorldMs,db:env.XILE_DB});
   return output;
  }
  const output=immutable(aggregate);
  sealed.set(output,{kind:'aggregate',epochId:result.epochId,epochAt:result.epochAt,worldVersion:result.worldVersion,asOfWorldMs:result.asOfWorldMs,db:env.XILE_DB,
   result:immutable({epochId:result.epochId,epochAt:result.epochAt,worldVersion:result.worldVersion,asOfWorldMs:result.asOfWorldMs,readOnly:true,
    ...(aggregate.scope==='district'?{district:{district:aggregate.district}}:{index:true})})});
  return output;
 }catch{return null}
}
const currentScopeSQL=`SELECT w.version,CAST(json_extract(w.body,'$.now') AS INTEGER) now FROM society_world w
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version=? AND json_extract(w.body,'$.now')=?
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
  AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
  ORDER BY version DESC LIMIT 1) e WHERE e.request_id=? AND e.world_ms=?)`;
const currentScope=(db,q)=>read(db,currentScopeSQL,q.worldVersion,q.worldMs,q.epochId,q.epochAt);
const finalFormalSQL=`SELECT m.state_hash hash,a.source_ordinal sourceOrdinal,a.origin_district originDistrict,
 json_extract(m.current_json,'$.district') currentDistrict,
 EXISTS(SELECT 1 FROM society_pop_events x WHERE x.epoch_id=m.epoch_id AND x.epoch_at=m.epoch_at AND x.ordinal=m.ordinal AND x.cid=m.cid AND x.generation=m.generation
  AND x.event_type='residence' AND x.world_version<=w.version AND x.world_ms<=json_extract(w.body,'$.now')
  AND json_extract(x.next_state_json,'$.district')=json_extract(m.current_json,'$.district')
  AND json_extract(x.next_state_json,'$.homeId')=json_extract(m.current_json,'$.homeId')
  AND x.revision=(SELECT max(y.revision) FROM society_pop_events y WHERE y.epoch_id=m.epoch_id AND y.epoch_at=m.epoch_at AND y.ordinal=m.ordinal AND y.event_type='residence')) residenceVerified
 FROM society_pop_members m JOIN world63_c38_alias_index a ON a.formal_ordinal=m.ordinal AND a.formal_cid=m.cid AND a.generation=m.generation
 JOIN world63_c38_allocation_manifest c ON c.manifest_id=a.manifest_id AND c.epoch_id=m.epoch_id AND c.epoch_at=m.epoch_at
 JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
 WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.cid=? AND m.generation=? AND m.revision=? AND m.source_kind='generated-npc'
 AND a.manifest_id=? AND m.world_version<=w.version AND m.last_world_ms<=json_extract(w.body,'$.now')
 AND json_extract(m.current_json,'$.household')=? AND json_extract(m.current_json,'$.lifeState') IN ('active','injured','recovering','incapacitated')
 AND EXISTS(SELECT 1 FROM society_pop_events x WHERE x.epoch_id=m.epoch_id AND x.epoch_at=m.epoch_at AND x.ordinal=m.ordinal AND x.cid=m.cid AND x.generation=m.generation
  AND x.event_type='household' AND x.world_version<=w.version AND x.world_ms<=json_extract(w.body,'$.now')
  AND json_extract(x.next_state_json,'$.household')=json_extract(m.current_json,'$.household')
  AND x.revision=(SELECT max(y.revision) FROM society_pop_events y WHERE y.epoch_id=m.epoch_id AND y.epoch_at=m.epoch_at AND y.ordinal=m.ordinal AND y.event_type='household'))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=c.manifest_id)`;
async function formalState(env,q){
 const db=env?.XILE_DB;
 if(!db?.prepare||!key(q?.epochId)||!positive(q.epochAt)||!positive(q.worldVersion)||!nat(q.worldMs)||q.worldMs<q.epochAt||
  !positive(q.formalOrdinal)||q.formalOrdinal>25000000||!key(q.registeredCid)||q.generation!==1||!sha(q.manifestId))return null;
 if(!await currentScope(db,q))return null;
 // Reuse the signed C38 allocation and exact *already persisted* alias.
 // No per-household archive lookup or new sparse alias creation, and no
 // use of national model slot selectors at this boundary.
 const bound=await readFormalC38Bridge(env),summary=await bound?.bridge.readVerifiedManifestSummary(identityBridgeAuthority);
 if(!summary||summary.manifestId!==q.manifestId||bound.manifestId!==q.manifestId||
  summary.epochId!==q.epochId||summary.epochAt!==q.epochAt||summary.aliasOnly!==true||
  summary.authorizesAssets!==false||summary.authorizesEmployment!==false||summary.addedPopulation!==0)return null;
 const map=bound.batchAllocation().fromFormal(q.formalOrdinal);
 if(!map)return null;
 const a=await readUnifiedGeneratedAdmission(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.formalOrdinal,generation:1,worldVersion:q.worldVersion},unifiedGeneratedAdmissionAuthority);
 if(!a?.materialized||a.formalRangeAdmitted!==true||a.registeredCid!==q.registeredCid||a.registeredGeneration!==1||
  a.originDistrict!==map.originDistrict||a.baseRangePlanHash!==summary.rangePlanHash)return null;
 const m=await readFormalPopMember(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.formalOrdinal},formalPopDurableAuthority);
 if(!m?.materialized||m.sourceKind!=='generated-npc'||m.registeredCid!==q.registeredCid||m.registeredGeneration!==1||
  !m.current||!key(m.current.household)||!positive(m.overlayRevision))return null;
 const r=await read(db,finalFormalSQL,q.worldVersion,q.worldMs,q.epochId,q.epochAt,q.formalOrdinal,q.registeredCid,1,m.overlayRevision,q.manifestId,m.current.household);
 if(!r||!sha(r.hash)||r.sourceOrdinal!==map.sourceOrdinal||r.originDistrict!==map.originDistrict||!await currentScope(db,q))return null;
 const currentDistrict=r.residenceVerified===1&&r.currentDistrict===m.current.district&&districts.has(r.currentDistrict)?r.currentDistrict:null;
 return {db,q:{...q},hash:r.hash,currentDistrict,originDistrict:r.originDistrict};
}
export async function readFormalC38VehicleDistrictContext(env,q,authority){
 if(authority!==popVehiclePlanningAuthority||!q||Object.keys(q).length!==8||!['epochId','epochAt','worldVersion','worldMs','formalOrdinal','registeredCid','generation','manifestId'].every(k=>Object.hasOwn(q,k)))return null;
 try{
  const state=await formalState(env,q);
  if(!state)return null;
  const out=immutable({source:'formal-c38-current-civil-district-context-v1',formalIdentityVerified:true,currentHouseholdEventVerified:true,
   district:state.currentDistrict,districtBasis:state.currentDistrict?'verified-current-residence':'no-verified-current-residence',
   originDistrict:state.originDistrict,originIsNotCurrentResidence:true,formalVehicleOwnership:null,formalDriverLicenceCount:null,...noRights});
  formal.set(out,state);return out;
 }catch{return null}
}
export async function joinDistrictMobilityPlanningContext(env,anchor,modelAggregate,authority){
 if(authority!==popVehiclePlanningAuthority)return null;
 const a=formal.get(anchor),b=sealed.get(modelAggregate);
 if(!a||!b||b.kind!=='aggregate'||modelAggregate.scope!=='district'||!a.currentDistrict||
  a.currentDistrict!==modelAggregate.district||a.db!==env?.XILE_DB||a.db!==b.db||a.q.epochId!==b.epochId||
  a.q.epochAt!==b.epochAt||a.q.worldVersion!==b.worldVersion||a.q.worldMs!==b.asOfWorldMs)return null;
 try{
  // The sealed private archive may be revoked or its pointer superseded without
  // mutating the formal world row. Re-read using the exact immutable scope,
  // then re-check formal identity/household/residence after that async read.
  const fresh=await readSealedPopulationVehiclePlanning(env,b.result,undefined,authority);
  if(!fresh||JSON.stringify(fresh)!==JSON.stringify(modelAggregate))return null;
  const now=await formalState(env,a.q);
  if(!now||now.hash!==a.hash||now.currentDistrict!==a.currentDistrict)return null;
  return immutable({source:'formal-district-model-context-only-v1',district:a.currentDistrict,formalHouseholdContextVerified:true,
   modelPlanning:modelAggregate,modelPersonOrHouseholdMatched:false,modelOnly:true,...noRights});
 }catch{return null}
}
