// Read-only regional surface contribution from the existing R74/R78 parking
// transaction. No HTTP or migration, no asserted completeness. A title alone,
// missing transaction evidence, or stale ownership cannot prove physical park.
import {decodeDrivingRow} from './world63-registered-driving-store.mjs';
import {clearDriveHull,driveSurface} from '../../site/city2d-drive-ground.js';
import {verifiedDepotParkingPose} from './world63-depot-pose-validation.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleet,parseFleetPlate} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ns='depot-r74:',motionNS='depot-motion-r78:';
const kinds=['vehicles','parked','pedestrians','closures'];
const geom=['x','y','c','s','halfLength','halfWidth','level'];
const sql=durable=>`WITH h AS MATERIALIZED (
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
${durable?',m.anchor_rev AS scene_anchor_rev,m.clock_revision AS scene_clock_revision,m.world_version AS scene_world_version,m.last_motion AS scene_last_motion,m.body AS scene_body,m.bay AS scene_bay':''}
FROM h CROSS JOIN e LEFT JOIN r74_depot_parking p
 ON p.epoch=e.request_id AND p.epoch_at=e.world_ms ${durable?'':'AND p.occupied=1'}
LEFT JOIN society_entities u ON u.kind='people' AND u.entity_id=p.uid AND u.revision<=h.version
LEFT JOIN r74_depot_frames f ON f.uid=p.uid AND f.cid=p.cid AND f.generation=p.generation
 AND f.epoch=p.epoch AND f.epoch_at=p.epoch_at AND f.title=p.title AND f.instance_id=p.instance_id AND f.rev=p.rev
LEFT JOIN society_receipts r ON f.op='issue' AND r.actor=p.uid AND r.request_id=f.event
${durable?`LEFT JOIN r78_depot_motion m ON m.uid=p.uid AND m.cid=p.cid AND m.generation=p.generation
 AND m.epoch=p.epoch AND m.epoch_at=p.epoch_at AND m.title=p.title AND m.instance_id=p.instance_id AND m.city=p.city AND m.model=p.model`:''}
WHERE e.command='initial-national-world' AND e.request_id||':'||e.world_ms=?2
LIMIT 257`;
// Only hold scalar frame labels across external and D1 calls.
function captureFrame(input,strict=false){
 const {epoch,revision,worldVersion,worldMs,motionMs,vehicleId}=input;
 if(strict&&(Object.keys(input).length!==6||
   !['epoch','revision','worldVersion','worldMs','motionMs','vehicleId'].every(k=>Object.hasOwn(input,k))||
   !(vehicleId===null||typeof vehicleId==='string'&&vehicleId.length>0)))return null;
 return {epoch,revision,worldVersion,worldMs,motionMs,vehicleId};
}
async function readVehicleEvidence(db,world,input,durable){
 let key;
 try{key=captureFrame(input)}catch{return null}
 if(!key||!nat(key.worldVersion)||!key.worldVersion||!nat(key.worldMs)||!nat(key.motionMs)||
    !nat(key.revision)||typeof key.epoch!=='string'||typeof world?.at!=='function')return null;
 try{
  const sample=async()=>(await db.prepare(sql(durable)).bind(key.worldVersion,key.epoch).all()).results;
  const rows=await sample();
  if(!Array.isArray(rows)||!rows.length||rows.length>256)return null;
  const parked=[],vehicles=[],ids=new Set(),instances=new Set();
  for(const r of rows){
   if(!nat(r.processed)||r.processed>key.worldMs)return null;
   if(r.uid===null)continue; // no entries: never invent a car from a title
   const isParked=r.occupied===1;
   if(![0,1].includes(r.occupied)||!vehicleInstanceId(r.instance_id)||instances.has(r.instance_id)||!nat(r.rev)||r.rev<1||
      !nat(r.motion)||r.motion>key.motionMs||!(isParked?['park','issue'].includes(r.event_op):r.event_op==='depart')||r.event_motion!==r.motion||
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
   let moving=false,p,shape=fleet[r.model]?.[4],id=ns+r.bay;
   if(!shape)return null;
   if(durable&&r.scene_body!=null){
    // Keep the bay reservation, but project the *actual moving body*, not
    // the outdated parking anchor, during the departure maneuver.
    if(isParked&&r.scene_anchor_rev+2===r.rev){
     // The physical park CAS already closed this previous drive.
    }else{
     if(r.scene_bay!==r.bay||r.scene_anchor_rev+(isParked?0:1)!==r.rev)return null;
     const scene=decodeDrivingRow({...r,anchor_rev:r.scene_anchor_rev,clock_revision:r.scene_clock_revision,
      world_version:r.scene_world_version,last_motion:r.scene_last_motion,body:r.scene_body},world);
     if(!scene||scene.broken||scene.worldVersion!==r.head||scene.revision!==key.revision||
      r.scene_last_motion!==key.motionMs||actor.ride||isParked&&scene.stage!=='depart')return null;
     const last=scene.ticks.at(-1);
     if(last.motion<r.motion||!driveSurface(world.at(last.x,last.y),last.x,last.y)||
      !clearDriveHull(world,scene.model,last.x,last.y,last.heading))return null;
     p=last;moving=true;
     const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(r.instance_id));
     id=motionNS+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    }
   }
   // A departed legacy row with no exact durable motion is an unknown
   // obstruction, not a vacant road or a replacement static parked vehicle.
   if(!moving){
    if(!isParked)return null;
    p=verifiedDepotParkingPose(world,title,r.bay,r);
   }
   if(!p||ids.has(id))return null;
   const b={id,...roadVehicleFootprint({...p,angle:p.heading,shape}),level:'surface'};
   if([...parked,...vehicles].some(q=>stationaryRoadOverlap(q,b)))return null;
   ids.add(id);(moving?vehicles:parked).push(b);
  }
  // A parked car may start moving, or a new anchor appear, while a
  // read is in flight. Neither requires the global version to change.
  if(durable){
   const latest=await sample();
   if(!Array.isArray(latest)||latest.length!==rows.length||
      rows.some((row,i)=>Object.keys(row).some(k=>row[k]!==latest[i]?.[k])))return null;
  }
  return durable?{parked,vehicles}:{parked};
 }catch{return null}
}
export const readParkedObstacles=(db,world,key)=>readVehicleEvidence(db,world,key,false);
// One coherent snapshot for both physical parking and moving bodies. The
// isolated durable source REPLACES (not layers over) the old parking adapter.
export const readRegisteredVehicleSurface=(db,world,key)=>readVehicleEvidence(db,world,key,true);

// Compatible with #343's readExternalSnapshot wrapper. Only this namespace is
// owned here. No five-part coverage bit may be upgraded by a partial source.
function withVehicleEvidence(db,world,external,durable){
 return async input=>{
  let key,snap;
  try{
   key=captureFrame(input,true);if(!key)return null;
   snap=structuredClone(await external({...key}));
  }catch{return null}
  if(!snap||Object.keys(key).some(k=>snap[k]!==key[k])||!nat(snap.version)||
     !kinds.every(k=>snap.coverage?.[k]===true&&Array.isArray(snap[k]))||
     snap.coverage?.seats!==true||!Array.isArray(snap.occupiedSeats))return null;
  const evidence=await readVehicleEvidence(db,world,key,durable);
  if(!evidence)return null;
  const groups=durable?['parked','vehicles']:['parked'];
  const own=new Map(groups.flatMap(k=>evidence[k].map(b=>[b.id,{k,b}]))),seen=new Set();
  for(const k of kinds)for(const b of snap[k]){
   if(typeof b?.id!=='string'||!(b.id.startsWith(ns)||durable&&b.id.startsWith(motionNS)))continue;
   const want=own.get(b.id);
   if(!want||want.k!==k||seen.has(b.id)||Object.hasOwn(b,'actor')||!geom.every(p=>want.b[p]===b[p]))return null;
   seen.add(b.id);
  }
  for(const k of groups)snap[k].push(...evidence[k].filter(b=>!seen.has(b.id)));
  return snap;
 };
}

export const withParkedEvidence=(db,world,external)=>withVehicleEvidence(db,world,external,false);
export const withRegisteredVehicleEvidence=(db,world,external)=>withVehicleEvidence(db,world,external,true);
