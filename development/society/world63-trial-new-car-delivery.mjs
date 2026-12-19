// Isolated initial handover only: seeds the *existing* parking authority
// table; it never drives, moves, or re-mints a parked vehicle.
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {readWorld63Epoch,world63VisualReturnScope} from './world63-visual-return.mjs';
import {isolatedParkingInstanceKey} from './world63-parking-instance-key.mjs';

export async function planIsolatedNewCarDelivery(env,db,actor,me,command){
 if(env.SOCIETY!=='sandbox'||env.SOCIETY_NEW_CAR_DELIVERY!=='isolated'||command.type!=='registerCar')return null;
 const world=env.ISOLATED_NEW_CAR_DEPOT_WORLD;
 const epoch=await readWorld63Epoch(db);
 const scope=me?.cid&&Number.isSafeInteger(me.generation)&&me.generation>0&&
  await world63VisualReturnScope(db,actor,me,epoch);
 if(!world?.at||!epoch||!scope)return {ok:false,reason:'missing-authority'};
 const found=chooseRegisteredDepotBay(world,{city:command.city,model:command.model});
 if(!found.ok||found.pickup.source!=='freight-apron')return {ok:false,reason:'no-initial-depot-bay'};
 const bay=found.pickup;
 const epochKey=JSON.stringify([epoch.request_id,epoch.world_ms]);
 // Shared fixture uniqueness and the
 // world CAS arbitrate changes after this read without a second ledger.
 const busy=await db.prepare(`SELECT 1 AS yes FROM world63_parked_pose_fixture
    WHERE epoch_key=? AND bay_key=? AND occupied=1 LIMIT 1`).bind(epochKey,bay.key).first();
 if(busy)return {ok:false,reason:'no-initial-depot-bay'};
 return {ok:true,actor,scope,epochKey,bay};
}

export function linkIsolatedNewCarDelivery(db,plan,me,version,now){
 // Only original fleet registration creates the paid title and its plate.
 if(!plan?.ok||!me?.caravan||me.caravan.city!==plan.bay.city||me.caravan.model!==plan.bay.model||
   me.caravan.rentedUntil!==undefined||!me.caravan.invoice)return null;
 if(plan.used&&(me.caravan.plate!==plan.used.plate||me.caravan.purchased!==plan.used.purchased))return null;
 me.caravan.vehicleInstanceId=plan.used?.instance??crypto.randomUUID();
 const title=activeDepotTitle({me,now},()=>true),key=isolatedParkingInstanceKey(me,title);
 if(!key)return null;
 const {actor,scope,epochKey,bay}=plan;
 return db.prepare(`INSERT INTO world63_parked_pose_fixture
  (actor,scope,title_key,x,y,heading,record_version,world_ms,epoch_key,bay_key,occupied)
  VALUES (?,?,?,?,?,?,?,?,?,?,1)`).bind(actor,scope,key,bay.x,bay.y,bay.heading,version,now,epochKey,bay.key);
}

// An isolated registered car sold through the original ledger ceases to
// occupy its old owner's bay. This only prepares a statement for the same
// receipt/state transaction; it does not transfer a pose to a buyer.
export async function planIsolatedRetiredCarBay(env,db,actor,me,command,version,now){
 if(env.SOCIETY!=='sandbox'||env.SOCIETY_NEW_CAR_DELIVERY!=='isolated'||
    !env.ISOLATED_NEW_CAR_DEPOT_WORLD?.at||command.type!=='sellCar')return null;
 const car=me?.caravan;
 if(!car?.invoice||car.plate!==command.plate||car.rentedUntil!==undefined||me.ride||
    !Number.isSafeInteger(version)||!Number.isSafeInteger(now)||car.purchased>now)return null;
 // This is a historical key lookup, never proof the seller can drive now.
 // The owner may lawfully sell a title even after its insurance expires.
 const key=isolatedParkingInstanceKey(me,activeDepotTitle({me,now:car.purchased},()=>true));
 if(!key||!Number.isSafeInteger(me.generation)||me.generation<1)return null;
 const epoch=await readWorld63Epoch(db);
 const scope=epoch&&await world63VisualReturnScope(db,actor,me,epoch);
 if(!scope)return null;
 return db.prepare(`UPDATE world63_parked_pose_fixture SET occupied=0,record_version=?,world_ms=?
  WHERE actor=? AND scope=? AND title_key=? AND epoch_key=? AND occupied=1
   AND record_version<=? AND world_ms<=?`)
  .bind(version+1,now,actor,scope,key,JSON.stringify([epoch.request_id,epoch.world_ms]),version,now);
}

function reservedProof(row){
 try{
  const [key,instance]=JSON.parse(row.title_key),[city,index]=JSON.parse(key);
  const shape=models[fleet[index]?.[4]];
  if(!shape||!Number.isSafeInteger(city)||!Number.isSafeInteger(row.x)||!Number.isSafeInteger(row.y)||
    !Number.isFinite(row.heading)||typeof row.bay_key!=='string'||!row.bay_key)return null;
  return {key:row.bay_key,x:row.x,y:row.y,heading:row.heading,halfLength:shape[0],halfWidth:shape[1],instance}
 }catch{return null}
}

// A secondhand handover in the isolated pilot requires the same-world sale
// receipt and retired physical record, and an independently legal new bay.
// No listing/pose IDs are exposed through the public shop projection.
export async function planIsolatedUsedCarDelivery(env,db,actor,me,command,state,version,now){
 if(env.SOCIETY!=='sandbox'||env.SOCIETY_NEW_CAR_DELIVERY!=='isolated'||command.type!=='buyUsed')return null;
 const world=env.ISOLATED_NEW_CAR_DEPOT_WORLD;
 const fail={ok:false,reason:'no-verified-used-handover'};
 const epoch=await readWorld63Epoch(db);
 const scope=me?.cid&&Number.isSafeInteger(me.generation)&&me.generation>0&&
  await world63VisualReturnScope(db,actor,me,epoch);
 const matches=state.districts?.[command.city]?.preowned?.filter(x=>x.listing===command.listing);
 if(!world?.at||!epoch||!scope||matches?.length!==1||!Number.isSafeInteger(version))return fail;
 const car={...matches[0],city:command.city};
 if(car.purchased>now)return fail;
 const title=activeDepotTitle({me:{caravan:car},now:car.purchased},()=>true);
 if(!title?.plate)return fail;
 const epochKey=JSON.stringify([epoch.request_id,epoch.world_ms]);
 const historical=(await db.prepare(`SELECT p.actor,p.bay_key,p.x,p.y,p.heading,p.title_key,p.record_version
    FROM world63_parked_pose_fixture p JOIN society_receipts r
      ON r.actor=p.actor AND r.version=p.record_version AND r.world_ms=p.world_ms
   WHERE p.epoch_key=? AND p.occupied=0 AND p.record_version<=? AND p.world_ms<=?
     AND json_extract(CASE WHEN json_valid(p.title_key) THEN p.title_key ELSE '[]' END,'$[0]')=?
     AND r.delta>0
     AND json_extract(CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END,'$.type')='sellCar'
     AND json_extract(CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END,'$.plate')=?
   ORDER BY p.record_version DESC LIMIT 2`).bind(epochKey,version,now,title.key,title.plate).all()).results;
 if(!historical?.length||historical[0].actor===actor||historical[0].record_version===historical[1]?.record_version)return fail;
 const previous=reservedProof(historical[0]);
 if(!previous||!isolatedParkingInstanceKey({...me,caravan:{...car,vehicleInstanceId:previous.instance}},title))return fail;
 const rows=(await db.prepare(`SELECT title_key,bay_key,x,y,heading FROM world63_parked_pose_fixture
   WHERE epoch_key=? AND occupied=1 ORDER BY bay_key LIMIT 129`).bind(epochKey).all()).results;
 if(!Array.isArray(rows)||rows.length>128)return fail;
 const reserved=rows.map(reservedProof);
 if(reserved.some(x=>!x))return fail;
 const found=chooseRegisteredDepotBay(world,{city:car.city,model:car.model},{reserved:[previous,...reserved]});
 if(!found.ok||!Number.isSafeInteger(found.pickup.x)||!Number.isSafeInteger(found.pickup.y)||
    found.pickup.key===previous.key||found.pickup.x===previous.x&&found.pickup.y===previous.y)return fail;
 return {ok:true,actor,scope,epochKey,bay:found.pickup,
  used:{instance:previous.instance,plate:title.plate,purchased:car.purchased}};
}
