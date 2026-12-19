// Isolated initial handover only: seeds the *existing* parking authority
// table; it never drives, moves, or re-mints a parked vehicle.
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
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
 me.caravan.vehicleInstanceId=crypto.randomUUID();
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
 return db.prepare(`UPDATE world63_parked_pose_fixture SET occupied=0
  WHERE actor=? AND scope=? AND title_key=? AND epoch_key=? AND occupied=1
   AND record_version<=? AND world_ms<=?`)
  .bind(actor,scope,key,JSON.stringify([epoch.request_id,epoch.world_ms]),version,now);
}
