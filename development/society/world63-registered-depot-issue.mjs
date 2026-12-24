// Isolated, private dealer delivery. A new registered car enters the world
// at the verified dealership logistics apron, never at the buyer's coordinates.
// The DB batch already owns the purchase receipt, bank debit and title CAS.
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleet,parseFleetPlate,quoteCar} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {verifiedDepotParkingPose} from './world63-depot-pose-validation.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(s);
// This symbol is only installed by an isolated server harness. It is not
// HTTP request input, a production binding, or browser presence data.
export const isolatedDepotIssueOwner=Symbol('isolatedDepotIssueOwner');
export function createIsolatedDepotIssueOwner(readOccupied){
 if(typeof readOccupied!=='function')throw TypeError('trusted occupancy provider required');
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 return Object.freeze({world,readOccupied});
}
const geometry=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 b.halfLength>0&&b.halfWidth>0&&Math.abs(b.c*b.c+b.s*b.s-1)<.0001&&['surface','underpass'].includes(b.level);
export async function initialRegisteredDepotIssue(env,{db,actor,person,command,clock,previousVersion,delta},fail){
 // Independent gate; never active for a real official world, normal purchase,
 // resale, rental, renewals, old accounts or a background tick.
 if(env.SOCIETY!=='sandbox'||env.WORLD63_INITIAL_DEPOT!=='isolated-v1'||command?.type!=='registerCar')return [];
 const require=(test,msg)=>{if(!test)fail(msg)};
 require(env.WORLD63_VEHICLE_INSTANCE==='new-issues-v1','隔离车辆编号功能未启用');
 const owner=env[isolatedDepotIssueOwner],world=owner?.world,caravan=person?.caravan;
 require(typeof world?.at==='function'&&typeof owner.readOccupied==='function','没有可信车场交付服务');
 require(id(actor)&&id(person?.cid)&&nat(person.generation??1)&&(person.generation??1)>0&&
  !person.ride&&!person.deceased&&person.lifeStatus!=='deceased'&&person.incident?.stage!=='dead','车辆交付须先核对当前角色');
 require(id(command.request)&&clock?.protocol===dualPhaseV1&&clock.paused===false&&clock.rate===1.5&&
   [clock.worldMs,clock.motionMs,clock.revision,previousVersion].every(nat)&&previousVersion>0,'车辆交付的世界时钟未核实');
 const title=activeDepotTitle({me:person,now:clock.worldMs},()=>true),instance=caravan?.vehicleInstanceId;
 require(title&&vehicleInstanceId(instance)&&parseFleetPlate(title.plate)?.city===title.city&&
   title.city===command.city&&title.model===command.model&&caravan.rentedUntil===undefined&&
   caravan.purchased===clock.worldMs&&command.price===quoteCar(title.model).total&&delta===-command.price,
   '新购车辆交付与订单不一致');
 const epoch=await db.prepare(`WITH e AS (
  SELECT request_id,world_ms,command FROM society_receipts WHERE actor='' AND delta=0
  AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
       (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
 ) SELECT e.request_id,e.world_ms FROM e CROSS JOIN society_world w
 WHERE e.command='initial-national-world' AND w.singleton=1 AND w.version=? AND
 json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=?`).bind(previousVersion,clock.worldMs).first();
 require(epoch&&nat(epoch.world_ms),'世界纪元已变化，不能交付车辆');
 const city=title.city,spot=freightPickupCounter(world,'district-'+city+'-8');
 const bay=chooseRegisteredDepotBay(world,title).pickup;
 // Only the dedicated real off-road handover apron is admitted in this pilot.
 // Capacity is one confirmed bay per city; no reserved-bay fallback, street
 // spawn or silent purchase if that bay is already occupied.
 const p=bay&&verifiedDepotParkingPose(world,title,bay.key,bay);
 require(spot&&bay?.source==='freight-apron'&&p&&spot.apron.x===bay.x&&spot.apron.y===bay.y,
  '本地车行没有已核验的专用交付位');
 const shape=fleet[title.model]?.[4],body={...roadVehicleFootprint({...p,angle:p.heading,shape}),level:'surface'};
 require(geometry(body),'车位外廓尚未核验');
 require(!await db.prepare(`SELECT 1 FROM r74_depot_parking
 WHERE epoch=? AND epoch_at=? AND occupied=1 AND (bay=? OR instance_id=?)`).bind(
  epoch.request_id,epoch.world_ms,bay.key,instance).first(),'本地交付位已占用，请稍后购买');
 const sample=Object.freeze({epoch:epoch.request_id,epochAt:epoch.world_ms,worldVersion:previousVersion,
  worldMs:clock.worldMs,motionMs:clock.motionMs,revision:clock.revision,bay:bay.key,...body});
 const observed=await owner.readOccupied(sample);
 require(observed?.complete===true&&Object.keys(sample).every(k=>observed[k]===sample[k])&&
  Array.isArray(observed.bodies)&&observed.bodies.length<=128&&observed.bodies.every(geometry)&&
  !observed.bodies.some(b=>stationaryRoadOverlap(b,body)), '交付位的真实占用尚不能确认');
 const scope=[actor,person.cid,person.generation??1,epoch.request_id,epoch.world_ms,title.key,instance];
 // Critical: no separate commit. The called function only prepares the two
 // statements to run after the purchase receipt and title in its guarded
 // batch. Exclusive bay/instance constraints also protect other connections.
 return [db.prepare(`INSERT INTO r74_depot_parking(uid,cid,generation,epoch,epoch_at,title,instance_id,city,model,bay,x,y,heading,rev,motion,occupied)
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,1)`).bind(...scope,city,title.model,bay.key,p.x,p.y,p.heading,clock.motionMs),
  db.prepare(`INSERT INTO r74_depot_frames(uid,cid,generation,epoch,epoch_at,title,instance_id,event,op,rev,motion,clock_revision,world_version)
  VALUES(?,?,?,?,?,?,?,?,'issue',1,?,?,?)`).bind(...scope,command.request,clock.motionMs,clock.revision,previousVersion+1)];
}
