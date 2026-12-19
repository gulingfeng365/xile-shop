// Isolated initial handover only: seeds the *existing* parking authority
// table; it never drives, moves, releases, or re-mints a parked vehicle.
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
 // This pilot releases no parking pose. Shared fixture uniqueness and the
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
