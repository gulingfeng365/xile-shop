// Partial source for #1016. Neither a parked-title reader nor a regional
// clearance issuer. All statements below run only in the owner's database.
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {parkingMotionKey} from './world63-vehicle-parking.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';

export const familyTrafficAuthority=Symbol('family vehicle regional owner');
const category='private-commercial-moving',live='world63_family_vehicle_live_v1';
const lengthFor=model=>Math.ceil(Math.hypot(...models[fleet[model][4]].slice(0,2)));
const bound=Math.max(...fleet.map((_,i)=>privatePassenger(i)?lengthFor(i):0));
const maximumStep=2400; // registeredParkingMotion fails closed beyond this distance
const point=(key,row='')=>`json_extract(${row}detail,'$.trip.motion.pose.${key}')`;
const pin=(key,row='')=>`json_extract(${row}detail,'$.binding.${key}')`;
const prior=(key,row='')=>`json_extract(${row}detail,'$.previousMotion.${key}')`;

// The coordinator already rejects watermark mutation under a lease and
// invalidates frame heads on every source change. Do not mint a watermark.
// Include both the vacated and the new segments in this same transaction.
function invalidate(row){
 const r=row+'.';
 const axis=k=>{
  const n=point(k,r),prev=prior(k,r);
  return `min_${k}<=max(${n},coalesce(${prev},${n}))+${bound}
   AND max_${k}>=min(${n},coalesce(${prev},${n}))-${bound}`;
 };
 return `SELECT RAISE(ABORT,'family traffic segment unavailable') WHERE
   typeof(${point('x',r)})<>'integer' OR typeof(${point('y',r)})<>'integer'
   OR typeof(${pin('epochId',r)})<>'text' OR typeof(${pin('epochAt',r)})<>'integer'
   OR typeof(json_extract(${r}detail,'$.trip.motion.seen'))<>'integer'
   OR (${r}seq>0 AND (typeof(${prior('x',r)})<>'integer' OR typeof(${prior('y',r)})<>'integer'
    OR typeof(${prior('seen',r)})<>'integer' OR ${prior('seen',r)}>=json_extract(${r}detail,'$.trip.motion.seen')));
  UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1
   AND category='${category}' AND epoch_id=${pin('epochId',r)} AND epoch_at=${pin('epochAt',r)}
   AND ${axis('x')} AND ${axis('y')};`;
}

// storage.writeState uses INSERT OR REPLACE. With recursive_triggers off,
// SQLite skips DELETE triggers on the displaced row. The new row can be
// driving or empty, so the coordinator's parked INSERT guard may never
// see the vacated bay. This optional bridge covers only passenger models.
// Omit it if the integrated parking owner already handles replaced rows.
const passengerIds=fleet.flatMap((_,model)=>privatePassenger(model)?[model]:[]);
const oldTitle="FROM society_entities WHERE kind='people' AND entity_id=NEW.entity_id";
const oldPose=k=>`(SELECT json_extract(body,'$.caravan.vehicleParking.pose.${k}') ${oldTitle})`;
const currentEpoch=`FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
function parkedOverlap(key){
 const value=oldPose(key);
 return `(typeof(${value}) NOT IN ('integer','real') OR
  (min_${key}<=${value}+1024 AND max_${key}>=${value}-1024))`;
}
export const familyReplacedParkSchema=`CREATE TRIGGER world63_family_vehicle_traffic_replaced_park_v1
 BEFORE INSERT ON society_entities WHEN NEW.kind='people' AND EXISTS(
 SELECT 1 ${oldTitle} AND json_extract(body,'$.caravan.vehicleParking.status')='parked'
  AND json_extract(body,'$.caravan.model') IN (${passengerIds.join(',')})
  AND (json_extract(body,'$.caravan.vehicleParking') IS NOT json_extract(NEW.body,'$.caravan.vehicleParking')
   OR json_extract(body,'$.caravan.vehicleInstanceId') IS NOT json_extract(NEW.body,'$.caravan.vehicleInstanceId')
   OR json_extract(body,'$.caravan.model') IS NOT json_extract(NEW.body,'$.caravan.model')))
 BEGIN
  UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE category='registered-parked' AND valid=1
   AND epoch_id=(SELECT request_id ${currentEpoch}) AND epoch_at=(SELECT world_ms ${currentEpoch})
   AND ${parkedOverlap('x')} AND ${parkedOverlap('y')};
 END`;

// Install only after #1007, #1016, the original registered parking guards,
// and a reviewed drain/check of older in-flight rows. No changes on import.
export const familyTrafficSchema=Object.freeze([
 `CREATE INDEX world63_family_vehicle_traffic_scope_v1 ON ${live}
  (${pin('epochId')},${pin('epochAt')},${point('x')},${point('y')}) WHERE stage='driving'`,
 `CREATE TRIGGER world63_family_vehicle_traffic_in_v1 AFTER INSERT ON ${live}
  WHEN NEW.stage='driving' BEGIN ${invalidate('NEW')} END`,
 `CREATE TRIGGER world63_family_vehicle_traffic_out_v1 BEFORE DELETE ON ${live}
  WHEN OLD.stage='driving' BEGIN ${invalidate('OLD')} END`,
 `CREATE TRIGGER world63_family_vehicle_traffic_move_v1 AFTER UPDATE ON ${live}
  WHEN (OLD.stage='driving' OR NEW.stage='driving') AND (
   OLD.seq<>NEW.seq OR OLD.stage<>NEW.stage OR OLD.vehicle_id<>NEW.vehicle_id
   OR OLD.driver<>NEW.driver OR OLD.owner<>NEW.owner OR OLD.grant_request<>NEW.grant_request
   OR json_remove(OLD.detail,'$.expires') IS NOT json_remove(NEW.detail,'$.expires')) BEGIN
   SELECT RAISE(ABORT,'family traffic segment mismatch') WHERE
    OLD.stage<>NEW.stage OR NEW.vehicle_id<>OLD.vehicle_id OR NEW.driver<>OLD.driver OR NEW.owner<>OLD.owner
    OR NEW.grant_request<>OLD.grant_request
    OR json_extract(NEW.detail,'$.binding') IS NOT json_extract(OLD.detail,'$.binding')
    OR NOT ((NEW.seq=OLD.seq AND json_extract(NEW.detail,'$.trip.motion') IS json_extract(OLD.detail,'$.trip.motion')
     AND json_extract(NEW.detail,'$.previousMotion') IS json_extract(OLD.detail,'$.previousMotion'))
     OR (NEW.seq=OLD.seq+1 AND ${prior('x','NEW.')} IS ${point('x','OLD.')}
      AND ${prior('y','NEW.')} IS ${point('y','OLD.')}
      AND ${prior('seen','NEW.')} IS json_extract(OLD.detail,'$.trip.motion.seen')));
   ${invalidate('OLD')}
   ${invalidate('NEW')}
  END`
]);

const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,'0')).join('');
const reject=reason=>({ok:false,complete:false,authorizesMovement:false,writes:0,reason});
const same=(a,b)=>a?.cid===b?.cid&&a?.generation===b?.generation;
const query=typed=>`WITH current AS (
 SELECT l.* FROM ${live} l WHERE l.stage='driving' AND ${pin('epochId')}=?1 AND ${pin('epochAt')}=?2
  AND ${point('x')} BETWEEN ?3 AND ?4 AND ${point('y')} BETWEEN ?5 AND ?6
  AND max(${point('x')},coalesce(${prior('x')},${point('x')}))>=?7
  AND min(${point('x')},coalesce(${prior('x')},${point('x')}))<=?8
  AND max(${point('y')},coalesce(${prior('y')},${point('y')}))>=?9
  AND min(${point('y')},coalesce(${prior('y')},${point('y')}))<=?10 LIMIT 129)
 SELECT w.version,l.vehicle_id,l.seq,l.detail,l.grant_request,
  ${typed?`CASE WHEN n.principal_key IS NULL THEN json_extract(o.body,'$.caravan')
   WHEN o.entity_id IS NULL AND d.entity_id IS NULL THEN json_extract(n.actor_json,'$.caravan') END title,
  coalesce(n.cid,json_extract(o.body,'$.cid')) ownerCid,coalesce(n.generation,json_extract(o.body,'$.generation')) ownerGeneration,
  coalesce(n.cid,json_extract(d.body,'$.cid')) driverCid,coalesce(n.generation,json_extract(d.body,'$.generation')) driverGeneration`:
  `json_extract(o.body,'$.caravan') title,json_extract(o.body,'$.cid') ownerCid,
  json_extract(o.body,'$.generation') ownerGeneration,
  json_extract(d.body,'$.cid') driverCid,json_extract(d.body,'$.generation') driverGeneration`}
 FROM society_world w LEFT JOIN current l ON 1
 LEFT JOIN society_entities o ON o.kind='people' AND o.entity_id=l.owner AND o.revision<=w.version
 LEFT JOIN society_entities d ON d.kind='people' AND d.entity_id=l.driver AND d.revision<=w.version
 ${typed?`LEFT JOIN society_npc_economic_principals n ON n.principal_key=l.owner AND n.principal_key=l.driver
  AND n.epoch_id=?1 AND n.epoch_at=?2`:''}
 WHERE w.singleton=1 AND w.version=?11 AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?12
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts
  WHERE actor='' AND command='initial-national-world' AND delta=0 AND
   ((request_id='national-initial-world.formal.v1' AND version=1) OR
    (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
  WHERE request_id=?1 AND world_ms=?2)`;

// Swept axis-aligned bounds are conservative: the half-diagonal contains
// the whole rotating body, including the corners between sampled poses.
export function createFamilyTraffic({regionalCellsForRect,map}={},authority){
 if(authority!==familyTrafficAuthority||typeof regionalCellsForRect!=='function'||!map?.at)return null;
 return async function read(env,q){
  const {rect,epochId,epochAt,worldVersion,worldMs,topologyHash,nowMs}=q??{};
  if(typeof epochId!=='string'||typeof topologyHash!=='string'||!/^[0-9a-f]{64}$/.test(topologyHash)||![epochAt,worldVersion,worldMs,nowMs].every(Number.isSafeInteger)||
   !Array.isArray(rect)||rect.length!==4||!rect.every(Number.isSafeInteger))return reject('scope');
  try{
   const cells=regionalCellsForRect(map,rect);
   if(!cells?.length||cells.length>9||new Set(cells.map(t=>t.cellKey)).size!==cells.length)return reject('cells');
   const [left,top,right,bottom]=rect,margin=bound+maximumStep;
   const typed=await env.XILE_DB.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='world63_family_npc_journeys_v1'").first();
   const {results}=await env.XILE_DB.prepare(query(!!typed)).bind(epochId,epochAt,left-margin,right+margin,
    top-margin,bottom+margin,left-bound,right+bound,top-bound,bottom+bound,worldVersion,worldMs).all();
   if(!results?.length||results.length>128)return reject('head-or-limit');
   const bodies=[];
   for(const row of results){
    if(row.vehicle_id==null)continue;
    const {binding,trip,previousMotion}=JSON.parse(row.detail),car=JSON.parse(row.title);
    const motion=trip?.motion,pos=motion?.pose;
    const owner={cid:row.ownerCid,generation:row.ownerGeneration},driver={cid:row.driverCid,generation:row.driverGeneration};
    if(!same(binding.owner,owner)||!same(binding.driver,driver)||!same(trip.driver,driver)||
      binding.topologyHash!==topologyHash||binding.id!==row.vehicle_id||car?.vehicleInstanceId!==binding.id||
      registeredOwner(car)?.role!=='own'||!privatePassenger(car.model)||binding.model!==car.model||binding.plate!==car.plate||
      binding.city!==car.city||binding.purchased!==car.purchased||
      binding.revision!==car.vehicleParking?.revision||!motion?.key||motion.key!==parkingMotionKey(car,driver)||
      !Number.isSafeInteger(motion.seen)||nowMs-motion.seen>2000||nowMs<motion.seen)return reject('stale-or-unverified');
    const from=row.seq?previousMotion:{x:pos.x,y:pos.y,seen:motion.seen};
    if(![from?.x,from?.y,from?.seen,pos.x,pos.y].every(Number.isSafeInteger)||
      row.seq>0&&from.seen>=motion.seen||!Number.isFinite(pos.angle)||
      Math.hypot(pos.x-from.x,pos.y-from.y)>maximumStep)return reject('segment');
    const radius=lengthFor(car.model);
    const x=(pos.x+from.x)/2,y=(pos.y+from.y)/2;
    const halfLength=Math.abs(pos.x-from.x)/2+radius,halfWidth=Math.abs(pos.y-from.y)/2+radius;
    if(x+halfLength<left||x-halfLength>right||y+halfWidth<top||y-halfWidth>bottom)continue;
    if(halfLength>1024||halfWidth>1024)return reject('oversize');
    const tiles=[map.at(from.x,from.y),map.at(pos.x,pos.y)];
    if(tiles.some(t=>!t||t.network?.tunnel||t.network?.underpass))return reject('level');
    const id=await digest(['family-moving-v1',epochId,epochAt,row.vehicle_id]);
    const receiptId=await digest([id,binding,row.grant_request,row.seq,from,pos,motion.seen]);
    bodies.push({id,receiptId,x,y,c:1,s:0,halfLength,halfWidth,level:'surface'});
   }
   bodies.sort((a,b)=>a.id.localeCompare(b.id));
   return {ok:true,category,complete:false,authorizesMovement:false,writes:0,
    cells:cells.map(t=>t.cellKey),payload:{sweptBodies:bodies}};
  }catch{return reject('source-unavailable')}
 };
}
