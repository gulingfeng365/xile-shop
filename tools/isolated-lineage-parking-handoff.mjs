// Used only by createIsolatedLineageHomeFixture, whose DB is private :memory:.
// Same registered paid vehicle and immutable initial bay, no pose writes.
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {isolatedParkingInstanceKey} from '../development/society/world63-parking-instance-key.mjs';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';

const columns='actor=? AND scope=? AND title_key=? AND x=? AND y=? AND heading=? AND record_version=? AND world_ms=? AND epoch_key=? AND bay_key=? AND occupied=1';
const args=(row,scope=row.scope,title=row.title_key)=>[row.actor,scope,title,row.x,row.y,row.heading,row.record_version,row.world_ms,row.epoch_key,row.bay_key];

export function makeParkedLineageFixture(db){
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 return {
  async prepare(uid,epoch,me,next,now,version){
   const c=me.caravan,oldTitle=activeDepotTitle({me,now},()=>true);
   if(!oldTitle||!c||c.rentedUntil!==undefined||c.listing||me.caravan.ride||
      !Number.isSafeInteger(c.invoice?.total)||c.invoice.total<1)return null;
   const nextTitle=activeDepotTitle({me:next,now},()=>true);
   if(nextTitle?.key!==oldTitle.key||next.caravan.vehicleInstanceId!==c.vehicleInstanceId)return null;
   const previousScope=await world63VisualReturnScope(db,uid,me,epoch);
   const newScope=await world63VisualReturnScope(db,uid,next,epoch);
   const previousKey=isolatedParkingInstanceKey(me,oldTitle),newKey=isolatedParkingInstanceKey(next,nextTitle);
   if(!previousScope||!newScope||newScope===previousScope||!previousKey||!newKey||newKey===previousKey)return null;
   const epochKey=JSON.stringify([epoch.request_id,epoch.world_ms]);
   // Unique across the epoch, not merely across the old UI scope.
   const {results}=await db.prepare(`SELECT * FROM world63_parked_pose_fixture WHERE
    occupied=1 AND epoch_key=? AND json_valid(title_key) AND json_extract(title_key,'$[1]')=? LIMIT 2`)
    .bind(epochKey,c.vehicleInstanceId).all();
   const [row]=results;
   if(results.length!==1||row.actor!==uid||row.scope!==previousScope||row.title_key!==previousKey||
      !Number.isSafeInteger(row.record_version)||row.record_version>version||row.world_ms!==c.purchased||row.world_ms>now)return null;
   const bay=chooseRegisteredDepotBay(world,{model:c.model,city:c.city});
   if(!bay.ok||bay.pickup.source!=='freight-apron'||row.bay_key!==bay.pickup.key||
      row.x!==bay.pickup.x||row.y!==bay.pickup.y||row.heading!==bay.pickup.heading)return null;
   const {results:backing}=await db.prepare('SELECT command,delta,world_ms FROM society_receipts WHERE actor=? AND version=? AND delta<0 LIMIT 2')
    .bind(uid,row.record_version).all();
   if(backing.length!==1||backing[0].delta!==-c.invoice.total||backing[0].world_ms!==row.world_ms)return null;
   let order;try{order=JSON.parse(backing[0].command)}catch{return null}
   if(order?.type!=='registerCar'||order.model!==c.model||order.city!==c.city||order.price!==c.invoice.total)return null;
   // Do not write into any already occupied *or retired* identical primary key.
   const collision=await db.prepare('SELECT 1 AS hit FROM world63_parked_pose_fixture WHERE actor=? AND scope=? AND title_key=? AND bay_key=?')
    .bind(uid,newScope,newKey,row.bay_key).first();
   if(collision)return null;
   return {row,old:args(row),fresh:args(row,newScope,newKey),newScope,newKey,vehicleInstanceId:c.vehicleInstanceId};
  },
  steps(plan,uid,receipt,command,version,now){
   const {row,old,fresh,newScope,newKey,vehicleInstanceId}=plan;
   return [
    db.prepare(`UPDATE world63_parked_pose_fixture SET scope=?,title_key=?
      WHERE ${columns} AND (SELECT count(*) FROM world63_parked_pose_fixture WHERE
       occupied=1 AND epoch_key=? AND json_valid(title_key) AND json_extract(title_key,'$[1]')=?)=1`)
     .bind(newScope,newKey,...old,row.epoch_key,vehicleInstanceId),
    // A stale/ignored update fails an existing NOT NULL constraint and rolls
    // back the movement of the ownership key and the character change alike.
    db.prepare(`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
     VALUES(CASE
      WHEN EXISTS(SELECT 1 FROM world63_parked_pose_fixture WHERE ${columns})
       AND NOT EXISTS(SELECT 1 FROM world63_parked_pose_fixture WHERE ${columns})
       AND (SELECT count(*) FROM world63_parked_pose_fixture WHERE
        occupied=1 AND epoch_key=? AND json_valid(title_key) AND json_extract(title_key,'$[1]')=?)=1
       THEN ? ELSE NULL END,?,?,0,?,?)`)
     .bind(...fresh,...old,row.epoch_key,vehicleInstanceId,uid,receipt,command,version,now)
   ]
  }
 }
}
