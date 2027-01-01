// Read-only join at the original, owner-approved snapshot. The trusted
// service reader supplies the coverage of its own records, never a bank
// balance, earnings, licence count, holder, car, occupancy or simulated ID.
import {actualIncomeReadAuthority} from './world63-c38-income-distribution.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {readFamilyParking} from './world63-family-mobility-rights.mjs';
import {familyDemand,familyVehicleTarget,calibrateDemand,passenger,listingQuote} from './world63-family-mobility-demand.mjs';
import {readFamilyWagePeriod} from './world63-family-mobility-income.mjs';
import {openFamilyCoverage,familyCoverageAuthority} from './world63-family-mobility-coverage.mjs';

export const familyObservationAuthority=Symbol('national household mobility statistics owner');
const keys=['manifestId','epochId','epochAt','worldVersion','worldMs'];
const same=(a,b,fields=keys)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const pick=(q,fields)=>Object.freeze(Object.fromEntries(fields.map(k=>[k,q[k]])));
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const valid=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const identity=['ordinal','cid','generation','revision','stateHash'];
const proof=(p,scope)=>p?.verified===true&&valid(p.sourceRef)&&same(p,scope,[...keys,'householdId','topologyHash'])&&
 Array.isArray(p.members)&&p.members.length===scope.members.length&&scope.members.every((m,i)=>same(p.members[i],m,identity));
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();

// A right is neither an occupancy nor a map observation. Count only
// current marked bays usable for this model, never all nearby road tiles.
async function permittedBays(db,family,world,city,model){
 const {epochId,epochAt,householdId,manifestId,worldMs}=family;
 const {results}=await db.prepare(`SELECT r.resource FROM world63_family_vehicle_rights_v1 r
  INDEXED BY world63_family_rights_member_v1
  WHERE r.epoch_id=? AND r.epoch_at=? AND r.household_id=? AND r.domain='parking'
   AND r.manifest_id=? AND r.until_ms>? AND json_extract(r.details,'$.city')=?
   AND r.revision=(SELECT max(t.revision) FROM world63_family_vehicle_rights_v1 t
    WHERE t.epoch_id=r.epoch_id AND t.epoch_at=r.epoch_at AND t.domain='parking' AND t.resource=r.resource)
  ORDER BY r.resource LIMIT 65`).bind(epochId,epochAt,householdId,manifestId,worldMs,city).all();
 if(!Array.isArray(results)||results.length>64)return null;
 const costs=[];
 for(const {resource} of results){
  const bay=await readFamilyParking(db,{...family,city,map:world},resource,model);
  if(bay&&natural(bay.monthlyCost))costs.push(bay.monthlyCost);
 }
 return {spaces:costs.length,monthlyParking:costs.length?Math.min(...costs):0};
}

async function funds(db,family,budget){
 if(budget?.verified!==true||!valid(budget.sourceRef)||![budget.monthlyEssential,budget.monthlyFleetCost,
   budget.protectedReserve,budget.cashLimit].every(natural))return {};
 const m=family.members.find(m=>m.ordinal===budget.payerOrdinal&&m.lifeState==='active'&&m.age>=18);
 if(!m)return {};
 const account=m.sourceKind==='player'?
  await read(db,`SELECT b.deposit FROM bank_accounts b JOIN society_entities e
   ON e.kind='people' AND e.entity_id=b.user_id WHERE b.user_id=? AND b.frozen=0 AND e.revision<=?
   AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?`,
   m.sourceKey,family.worldVersion,m.cid,m.generation):
  await read(db,`SELECT b.deposit FROM bank_accounts b JOIN society_npc_economic_principals p
   ON p.principal_key=b.npc_principal_key WHERE p.epoch_id=? AND p.epoch_at=? AND p.ordinal=?
   AND p.cid=? AND p.generation=? AND b.frozen=0`,family.epochId,family.epochAt,m.ordinal,m.cid,m.generation);
 if(!natural(account?.deposit))return {};
 return {savings:Math.min(account.deposit,budget.cashLimit),monthlyEssentials:budget.monthlyEssential,
  monthlyFleetCost:budget.monthlyFleetCost,cashReserve:budget.protectedReserve};
}

async function readListing(db,family,world,city,model,listing){
 if(!natural(listing))return null;
 const {results}=await db.prepare(`SELECT v.value FROM society_world w,json_each(w.body,?) v
   WHERE w.singleton=1 AND w.version=? AND json_extract(v.value,'$.listing')=? LIMIT 2`)
  .bind('$.districts['+city+'].preowned',family.worldVersion,listing).all();
 if(results.length!==1)return null;
 const c=JSON.parse(results[0].value);
 // The owning district is authoritative even for a street pickup whose
 // key does not encode a city. Do not silently substitute a new car.
 if(listingQuote(c,model,family.worldMs,city)===null)return null;
 const bay=legalRegisteredPark(world,{...c,city},c.vehicleParking.pose);
 return bay?.kind==='depot'&&bay.key===c.vehicleParking.key?c:null;
}

async function marketInputs(db,family,world,basis){
 if(!basis||basis.completeParking!==true||basis.completeLicences!==true||
    !['urban','rural'].includes(basis.area)||!Number.isFinite(basis.transit)||basis.transit<0||basis.transit>1||
    !natural(basis.city)||basis.city>=63||!passenger(basis.model))return null;
 const {area,transit,city,model,period,initial}=basis;
 const bays=await permittedBays(db,family,world,city,model);
 if(!bays)return null;
 const market={area,transit,model,...bays};
 if(basis.listing!==undefined){
  market.listing=await readListing(db,family,world,city,model,basis.listing);
  if(!market.listing)return null;
 }
 // Never silently fall back from a rejected actual period to a model.
 if(period!=null){
  if(period.complete!==true||period.payrollOnly!==true||!valid(period.sourceRef)||Object.hasOwn(period,'receipts'))return null;
  const actual=await readFamilyWagePeriod(db,family,period);
  return {...market,period:actual,authority:actualIncomeReadAuthority,...await funds(db,family,basis.budget)};
 }
 if(initial?.scoreIncome instanceof Map&&Number.isSafeInteger(initial.score)&&valid(initial.sourceRef)){
  return {...market,score:initial.score,scoreIncome:initial.scoreIncome};
 }
 return null;
}

async function observeSafely(readSource,scope){
 if(!readSource)return null;
 try{
  const value=await readSource(scope);
  return proof(value,scope)?value:null;
 }catch{return null}
}

// A map owner attests the rendered frame. Positions, registrations and
// parking permissions are all insufficient to manufacture this set.
function rendered(frame){
 const ids=frame?.visibleInstances;
 if(frame?.complete!==true||!valid(frame.frameId)||!(ids instanceof Set)||ids.size>4096||
    ![...ids].every(vehicleInstanceId))return null;
 return new Set(ids);
}
export async function openNationalFamilyObservation(env,q,{projectionProof,readServices,readFrame}={},authority){
 if(authority!==familyObservationAuthority||!env?.XILE_DB?.prepare||!valid(q?.manifestId)||
   readServices!=null&&typeof readServices!=='function'||readFrame!=null&&typeof readFrame!=='function')return null;
 const pin=pick(q,keys),{manifestId}=pin,db=env.XILE_DB;
 const scene=await readFormalSceneTopology(env,pin,formalMotionContextAuthority);
 if(!scene)return null;
 const {map:world,topologyHash}=scene;
 const offset=readServices?calibrateDemand(projectionProof).offset:null;
 let frameId;
 const assessment={offset,familyDemand,familyVehicleTarget,async read(source,family){
  if(source?.XILE_DB!==db||!same(pin,family))return null;
  const scope=Object.freeze({...pin,topologyHash,householdId:family.householdId,
   members:Object.freeze(family.members.map(m=>pick(m,identity)))});
  const [services,frame]=await Promise.all([observeSafely(readServices,scope),observeSafely(readFrame,scope)]);
  let market=null;
  try{market=await marketInputs(db,family,world,services)}catch{/* Incomplete source, never report a zero. */}
  const visibleInstances=rendered(frame);
  // A world tick can contain many pictures. Never add cars drawn on
  // different frames to manufacture one nationwide simultaneous count.
  if(visibleInstances){
   frameId??=frame.frameId;
   if(frameId!==frame.frameId)throw Error('地图观测帧已更新');
  }
  return {market,visibleInstances};
 }};
 const registry=createNationalVehicleRegister({manifestId,world,assessment},familyVehicleReadAuthority);
 const readMobility=(source,household)=>source?.XILE_DB===db&&same(pin,household)?
  registry.readRegistry(source,household):null;
 const openCoverage=({scope,c38}={})=>same(pin,scope,keys.slice(0,3))?
  openFamilyCoverage({scope,c38,readMobility},familyCoverageAuthority):null;
 return Object.freeze({readMobility,openCoverage,openStock:()=>registry.openStock(db,pin)});
}
