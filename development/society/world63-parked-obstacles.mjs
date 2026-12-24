// Read-only regional surface contribution from the existing R74/R78 parking
// transaction. No HTTP or migration, no asserted completeness. A title alone,
// missing transaction evidence, or stale ownership cannot prove physical park.
import {verifiedDepotParkingPose} from './world63-depot-pose-validation.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleet,parseFleetPlate} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ns='depot-r74:';
const kinds=['vehicles','parked','pedestrians','closures'];
const geom=['x','y','c','s','halfLength','halfWidth','level'];
const sql=`WITH h AS MATERIALIZED (
 SELECT version,json_extract(body,'$.now') AS processed FROM society_world
 WHERE singleton=1 AND version=?1 AND json_extract(body,'$.format')=2
 AND json_type(body,'$.now')='integer'
), e AS (
 SELECT command,request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
)
SELECT h.version AS head,h.processed,p.*,u.body AS holder,
 f.op AS event_op,f.motion AS event_motion,f.clock_revision,f.world_version AS event_world_version,
 r.world_ms AS issue_at,r.version AS issue_version,r.delta AS issue_delta,
 CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.type') END AS issue_type,
 CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.city') END AS issue_city,
 CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.model') END AS issue_model,
 CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.price') END AS issue_price
FROM h CROSS JOIN e LEFT JOIN r74_depot_parking p
 ON p.epoch=e.request_id AND p.epoch_at=e.world_ms AND p.occupied=1
LEFT JOIN society_entities u ON u.kind='people' AND u.entity_id=p.uid AND u.revision<=h.version
LEFT JOIN r74_depot_frames f ON f.uid=p.uid AND f.cid=p.cid AND f.generation=p.generation
 AND f.epoch=p.epoch AND f.epoch_at=p.epoch_at AND f.title=p.title AND f.instance_id=p.instance_id AND f.rev=p.rev
LEFT JOIN society_receipts r ON f.op='issue' AND r.actor=p.uid AND r.request_id=f.event
WHERE e.command='initial-national-world' AND e.request_id||':'||e.world_ms=?2
LIMIT 257`;
export async function readParkedObstacles(db,world,key){
 if(!key||!nat(key.worldVersion)||!key.worldVersion||!nat(key.worldMs)||!nat(key.motionMs)||
    !nat(key.revision)||typeof key.epoch!=='string'||typeof world?.at!=='function')return null;
 try{
  const {results:rows}=await db.prepare(sql).bind(key.worldVersion,key.epoch).all();
  if(!Array.isArray(rows)||!rows.length||rows.length>256)return null;
  const parked=[],ids=new Set(),instances=new Set();
  for(const r of rows){
   if(!nat(r.processed)||r.processed>key.worldMs)return null;
   if(r.uid===null)continue; // no current occupied rows: never create an initial car
   if(!vehicleInstanceId(r.instance_id)||instances.has(r.instance_id)||!nat(r.rev)||r.rev<1||
      !nat(r.motion)||r.motion>key.motionMs||!['park','issue'].includes(r.event_op)||r.event_motion!==r.motion||
      r.clock_revision!==key.revision||!nat(r.event_world_version)||!r.event_world_version||r.event_world_version>r.head)return null;
   instances.add(r.instance_id);
   const actor=JSON.parse(r.holder??'null'),caravan=actor?.caravan;
   if(actor?.cid!==r.cid||(actor.generation??1)!==r.generation||actor.deceased||
      actor.lifeStatus==='deceased'||actor.incident?.stage==='dead'||caravan?.vehicleInstanceId!==r.instance_id)return null;
   // The owner may be riding somewhere else: keep their actual parked car.
   // Expired or transferred titles do not silently erase an existing physical obstruction.
   const title=activeDepotTitle({me:{caravan},now:key.worldMs},()=>true);
   if(!title||title.key!==r.title||title.city!==r.city||title.model!==r.model||
      parseFleetPlate(title.plate)?.city!==title.city)return null;
   if(r.event_op==='issue'&&(r.rev!==1||r.issue_type!=='registerCar'||r.issue_city!==r.city||
      r.issue_model!==r.model||(!nat(r.issue_price)||r.issue_price===0||r.issue_price!==caravan.invoice?.total)||r.issue_delta!==-r.issue_price||
      r.issue_version!==r.event_world_version||r.issue_at!==caravan.purchased||caravan.rentedUntil!==undefined))return null;
   const p=verifiedDepotParkingPose(world,title,r.bay,r);
   if(!p)return null;
   const id=ns+r.bay;
   const shape=fleet[r.model]?.[4];
   if(!shape||ids.has(id))return null;
   const b={id,...roadVehicleFootprint({...p,angle:p.heading,shape}),level:'surface'};
   if(parked.some(q=>stationaryRoadOverlap(q,b)))return null;
   ids.add(id);parked.push(b);
  }
  return {parked};
 }catch{return null}
}
// Compatible with #343's readExternalSnapshot wrapper. Only this namespace is
// owned here. No five-part coverage bit may be upgraded by a partial source.
export function withParkedEvidence(db,world,external){
 return async key=>{
  let snap;try{snap=structuredClone(await external(key))}catch{return null}
  if(!snap||Object.keys(key).some(k=>snap[k]!==key[k])||!nat(snap.version)||
     !kinds.every(k=>snap.coverage?.[k]===true&&Array.isArray(snap[k]))||
     snap.coverage?.seats!==true||!Array.isArray(snap.occupiedSeats))return null;
  const evidence=await readParkedObstacles(db,world,key);
  if(!evidence)return null;
  const own=new Map(evidence.parked.map(b=>[b.id,b])),seen=new Set();
  for(const k of kinds)for(const b of snap[k]){
   if(typeof b?.id!=='string'||!b.id.startsWith(ns))continue;
   const want=own.get(b.id);
   if(k!=='parked'||!want||seen.has(b.id)||!geom.every(p=>want[p]===b[p]))return null;
   seen.add(b.id);
  }
  snap.parked.push(...evidence.parked.filter(b=>!seen.has(b.id)));
  return snap;
 };
}
