// Join the original private registry and independently indexed title reader.
// No pre-populated classifications, household counts, licences or map objects.
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {privatePassenger,createReviewedFamilyFeed} from './world63-family-vehicle-feed.mjs';
import {openFamilyVehicleStock} from './world63-family-vehicle-feed-stock.mjs';
import {createFamilyRegistry,familyRegistryAuthority} from './world63-family-mobility-registry.mjs';
import {readFamilyLicence,verifiedVacancy} from './world63-family-mobility-rights.mjs';

const readSlots=createReviewedFamilyFeed(verifiedVacancy,familyVehicleReadAuthority);
const unknown=record=>record&&({...record,completeTitleRead:false,garage:null,demand:null});
const inventory=`SELECT 1 conflict FROM society_world w,json_each(w.body,'$.districts') d,
 json_each(d.value,'$.preowned') item WHERE w.singleton=1 AND w.version=? AND
 (json_extract(item.value,'$.vehicleInstanceId')=? OR json_extract(item.value,'$.plate')=? OR
  json_extract(item.value,'$.vehicleParking.key')=?) LIMIT 1`;
const occupied=`SELECT
 (SELECT count(*) FROM (SELECT 1 FROM society_entities INDEXED BY world63_family_vehicle_bay_v1
  WHERE kind='people' AND json_extract(body,'$.caravan.vehicleParking.key') IS NOT NULL
   AND json_extract(body,'$.caravan.vehicleParking.key')=?1 LIMIT 2))+
 (SELECT count(*) FROM (SELECT 1 FROM society_npc_economic_principals INDEXED BY world63_family_vehicle_npc_bay_v1
  WHERE json_extract(actor_json,'$.caravan.vehicleParking.key') IS NOT NULL
   AND json_extract(actor_json,'$.caravan.vehicleParking.key')=?1 LIMIT 2)) n`;
export const familyNpcBayIndex=`CREATE INDEX world63_family_vehicle_npc_bay_v1
 ON society_npc_economic_principals(json_extract(actor_json,'$.caravan.vehicleParking.key'))
 WHERE json_extract(actor_json,'$.caravan.vehicleParking.key') IS NOT NULL`;

async function inspectTitle(db,q,car){
 if(!privatePassenger(car.model)||!['own','rental'].includes(registeredOwner(car)?.role)||
    car.enterprise||car.institution||car.publicTransport||car.specialPermit||car.firmId!=null||
    !Number.isSafeInteger(car.purchased)||car.purchased<0||car.purchased>q.worldMs)return false;
 const bay=car.vehicleParking?.status==='parked'?car.vehicleParking.key:null;
 if(typeof car.plate!=='string'||!car.vehicleInstanceId||await db.prepare(inventory)
  .bind(q.worldVersion,car.vehicleInstanceId,car.plate,bay??null).first())return false;
 if(bay&&(await db.prepare(occupied).bind(bay).first())?.n!==1)return false;
 return true;
}

export function createNationalVehicleRegister({manifestId,world,assessment=null}={},authority){
 if(authority!==familyVehicleReadAuthority||!world?.at||typeof manifestId!=='string'||!manifestId)return null;
 if(assessment&&typeof assessment.read!=='function')return null;
 const readInputs=async(env,pin,family)=>{
  const inputs=assessment?await assessment.read(env,family):null;
  const members=[];
  for(const m of pin.members){
   const licence=await readFamilyLicence(env.XILE_DB,{...pin,manifestId},m);
   // Pass through the original title. Its eligibility as a household car
   // still has to match registeredOwner and the independent slot reader.
   members.push({...m,kind:'private',licensed:!!licence});
  }
  return {...pin,members,verified:true,market:inputs?.market,visibleInstances:inputs?.visibleInstances};
 };
 const read=createFamilyRegistry({manifestId,world,reviewMissing:verifiedVacancy,inspectTitle,readInputs,
  familyDemand:assessment?.familyDemand,familyVehicleTarget:assessment?.familyVehicleTarget,
  offset:assessment?.offset},familyRegistryAuthority);
 const readRegistry=async(env,q)=>{
  if(q.manifestId!==manifestId)return null;
  const record=await read(env,q);
  if(!record?.completeTitleRead)return record;
  const check=await readSlots(env.XILE_DB,q,record.garage.cars);
  return check?.ok&&check.completeSlotRead&&check.matchedRegistry?record:unknown(record);
 };
 const openStock=(db,pin)=>pin.manifestId===manifestId?
  openFamilyVehicleStock(db,pin,authority,{readRegistry:read,readSlots}):null;
 return Object.freeze({readRegistry,openStock});
}
