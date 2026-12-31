// #995: private owner-side aggregate, never a client-provided passenger count.
// Reuses #305/#333's existing confirmed lease, sealed frame/surface and wait tables.
// No schema, writes, fares, public route, position grant or session logic here.
const routePattern=/^apricot-city-v2\/[1-8]\/\d{1,2}(?:\/back)?$/;
const nonneg=n=>Number.isSafeInteger(n)&&n>=0;
const text=(x,max=256)=>typeof x==='string'&&x.length>0&&x.length<=max&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const nulls=()=>({confirmedSameRun:null,confirmedCarryoverHeld:null,externalOccupiedSeatCount:null,
 physicalSeatCapacity:null,knownHeldSeatCount:null,unverifiedScheduledReservations:null,
 availableConfirmedCapacity:null,boardableSeatCount:null,waitingAtRoutePlatform:null,boardingGate:'unavailable'});
const unavailable=()=>({ok:false,status:'unavailable',...nulls()});
function pinValid(p){
 return p&&text(p.epoch)&&text(p.vehicleId)&&routePattern.test(p.route)&&
   text(p.captureId)&&text(p.surfaceToken)&&hex(p.geometryDigest)&&
   [p.worldVersion,p.revision,p.groundRevision,p.surfaceVersion,p.motionMs,p.worldMs,p.cycle].every(nonneg);
}
export const passengerAuthoritySql=`
WITH target AS (
 SELECT f.world_epoch,f.vehicle_id,f.revision,f.world_version,f.world_ms,f.motion_ms,
        f.surface_version,f.ground_revision,f.capture_id,f.body frame_body,
        s.token,s.body surface_body,? geometry_digest,w.body world_body,
        json_extract(f.body,'$.route') route_key,json_extract(f.body,'$.cycle') cycle
 FROM world63_bus_vehicle_frames f
 JOIN world63_bus_surfaces s ON s.world_epoch=f.world_epoch AND s.vehicle_id=f.vehicle_id
    AND s.revision=f.revision AND s.world_version=f.world_version AND s.motion_ms=f.motion_ms
    AND s.surface_version=f.surface_version AND s.token=json_extract(f.body,'$.surfaceToken')
 JOIN society_world w ON w.singleton=1 AND w.version=f.world_version
 WHERE f.world_epoch=? AND f.vehicle_id=? AND f.capture_id=? AND s.token=?
   AND f.world_version=? AND f.revision=? AND f.ground_revision=? AND f.surface_version=?
   AND f.motion_ms=? AND f.world_ms=?
   AND json_extract(f.body,'$.route')=? AND json_extract(f.body,'$.cycle')=?
),
held_raw AS (
 SELECT r.*, t.revision current_revision,t.cycle current_cycle,t.motion_ms frame_motion,t.world_ms frame_world,t.geometry_digest current_geometry,
   b.lease_id evidence_lease,b.frame evidence_frame,b.surface evidence_surface,b.capacity evidence_capacity,b.npc evidence_npc,b.external_count evidence_external,
   m.lease motion_lease,m.receipt motion_receipt,m.uid motion_uid,m.cid motion_cid,m.generation motion_generation,m.world_epoch motion_epoch,m.revision motion_revision,m.topology motion_topology,m.motion_ms cursor_motion,m.world_ms cursor_world,m.x cursor_x,m.y cursor_y,
   COALESCE(p.body,json_extract(t.world_body,'$.people."'||r.uid||'"')) person
 FROM target t JOIN world63_confirmed_bus_rides r ON r.world_epoch=t.world_epoch AND r.vehicle_id=t.vehicle_id
 LEFT JOIN world63_bus_board_evidence b ON b.lease_id=r.lease_id
 LEFT JOIN world63_bus_motion m ON m.lease=r.lease_id
 LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=r.uid AND p.revision<=t.world_version
 WHERE r.delivered_motion_ms IS NULL AND r.delivered_world_ms IS NULL
),
held AS (
 SELECT r.seat_id seat,r.cycle,
   CASE WHEN r.topology_version='apricot-city-v2/verified-frame/1'
       AND r.geometry_digest=r.current_geometry AND r.clock_revision=r.current_revision
       AND r.boarded_motion_ms<=r.frame_motion AND r.boarded_world_ms<=r.frame_world
       AND r.cycle<=r.current_cycle
       AND r.evidence_lease=r.lease_id AND length(r.evidence_frame)>0 AND length(r.evidence_surface)>0
       AND r.evidence_capacity>0 AND r.evidence_npc>=0 AND r.evidence_external>=0
       AND r.motion_lease=r.lease_id AND r.motion_receipt=r.boarding_receipt
       AND r.motion_uid=r.uid AND r.motion_cid=r.cid AND r.motion_generation=r.generation
       AND r.motion_epoch=r.world_epoch AND r.motion_revision=r.clock_revision AND r.motion_topology=r.geometry_digest
       AND r.cursor_motion<=r.frame_motion AND r.cursor_world<=r.frame_world
       AND r.cursor_x IS NULL AND r.cursor_y IS NULL
       AND json_extract(r.person,'$.cid')=r.cid AND COALESCE(json_extract(r.person,'$.generation'),1)=r.generation
       AND COALESCE(json_extract(r.person,'$.deceased'),0)<>1
       AND COALESCE(json_extract(r.person,'$.lifeStatus'),'')<>'deceased'
       AND COALESCE(json_type(r.person,'$.incident'),'null') IN ('null','false')
       AND COALESCE(json_extract(r.person,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
       THEN 1 ELSE 0 END verified,
   r.evidence_capacity capacity
 FROM held_raw r
),
waiting_raw AS (
 SELECT m.cid,m.generation,COALESCE(p.body,json_extract(t.world_body,'$.people."'||m.uid||'"')) person
 FROM target t JOIN world63_bus_wait w ON w.route=t.route_key
 JOIN world63_bus_motion m ON m.receipt=w.receipt AND m.world_epoch=t.world_epoch
   AND m.revision=t.revision AND m.topology=t.geometry_digest
   AND m.lease IS NULL AND m.seq>0
   AND m.x=w.x AND m.y=w.y AND m.motion_ms=w.motion_ms AND m.world_ms=w.world_ms
 LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=m.uid AND p.revision<=t.world_version
 WHERE w.motion_ms<=t.motion_ms AND w.world_ms<=t.world_ms
),
waiting AS (
 SELECT count(*) n FROM waiting_raw w WHERE json_extract(w.person,'$.cid')=w.cid
 AND COALESCE(json_extract(w.person,'$.generation'),1)=w.generation
 AND COALESCE(json_extract(w.person,'$.deceased'),0)<>1
 AND COALESCE(json_extract(w.person,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_type(w.person,'$.incident'),'null') IN ('null','false')
 AND COALESCE(json_extract(w.person,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
)
SELECT t.frame_body,t.surface_body,
 COALESCE((SELECT json_group_array(json_object('seat',seat,'cycle',cycle,'verified',verified,'capacity',capacity)) FROM held),'[]') held_json,
 (SELECT n FROM waiting) waiting_count
FROM target t
`;
function exactFrame(body,p,s){
 if(!body||!s||body.source!=='committed-vehicle-frame'||body.surfaceToken!==p.surfaceToken||
   body.epoch!==p.epoch||body.vehicleId!==p.vehicleId||body.route!==p.route||body.cycle!==p.cycle||
   body.version!==p.worldVersion||body.revision!==p.revision||
   body.motionMs!==p.motionMs||body.worldMs!==p.worldMs||body.surfaceVersion!==p.surfaceVersion||
   s.route!==p.route||s.cycle!==p.cycle||
   !['vehicles','parked','pedestrians','closures'].every(k=>s.coverage?.[k]===true)||
   typeof body.safe!=='boolean'||typeof body.doorOpen!=='boolean')return false;
 return !body.doorOpen||body.safe;
}
function heldRows(a,p){
 if(!Array.isArray(a)||a.length>512)return null;
 const ids=new Set();
 let same=0,carryover=0;
 for(const r of a){
  if(r?.verified!==1||!text(r.seat,64)||ids.has(r.seat)||!nonneg(r.cycle)||
     r.cycle>p.cycle||!Number.isSafeInteger(r.capacity)||r.capacity<1||r.capacity>512)return null;
  ids.add(r.seat);
  if(r.cycle===p.cycle)same++;else carryover++;
 }
 return {ids,same,carryover};
}
function readInventory(inv,held){
 if(!inv||inv.model!=='v-city'||!Number.isSafeInteger(inv.capacity)||inv.capacity<1||inv.capacity>512||
   !nonneg(inv.reserved)||inv.reserved>inv.capacity||!Array.isArray(inv.external)||!Array.isArray(inv.seats))return null;
 const universe=new Set(Array.from({length:inv.capacity},(_,i)=>inv.model+':'+(i+1)));
 const ext=new Set(inv.external),eligible=new Set(inv.seats);
 if(ext.size!==inv.external.length||eligible.size!==inv.seats.length||
   ext.size+eligible.size+inv.reserved!==inv.capacity||
   [...ext,...eligible,...held.ids].some(id=>!universe.has(id))||
   [...ext].some(id=>eligible.has(id)||held.ids.has(id)))return null;
 return {universe,ext,eligible};
}
// Call only after the same private owner has authenticated its actor and
// returned its current committed frame seal; never use network/client pins.
// A missing/partial/stale owner yields unknown, not an empty vehicle.
// Capacity includes only exact registered model inventory. Synthetic scheduled
// reservations constrain the pre-existing gate but are NOT observed passengers.
// Reuse this exact read and decoder inside a larger statement when another
// owner must be observed at the same SQLite snapshot. Server-side reads only.
export function passengerAuthorityBindings(pin){
 return [pin.geometryDigest,pin.epoch,pin.vehicleId,pin.captureId,pin.surfaceToken,
   pin.worldVersion,pin.revision,pin.groundRevision,pin.surfaceVersion,pin.motionMs,pin.worldMs,pin.route,pin.cycle];
}
export async function readConfirmedPassengerLoad(db,input){
 const pin=input&&Object.freeze({...input});
 if(!db||typeof db.prepare!=='function'||!pinValid(pin))return unavailable();
 let row;
 try{
   row=await db.prepare(passengerAuthoritySql).bind(...passengerAuthorityBindings(pin)).first();
 }catch{return unavailable()}
 return decodeConfirmedPassengerLoad(row,pin);
}
export function decodeConfirmedPassengerLoad(row,pin){
 if(!pinValid(pin))return unavailable();
 if(!row)return unavailable();
 let frame,surface,rows;
 try{frame=JSON.parse(row.frame_body);surface=JSON.parse(row.surface_body);rows=JSON.parse(row.held_json)}catch{return unavailable()}
 if(!exactFrame(frame,pin,surface)||!nonneg(row.waiting_count))return unavailable();
 const held=heldRows(rows,pin);
 if(!held)return unavailable();
 const result={ok:true,status:'confirmed-seat-records-only',protocol:'confirmed-owner-seat-readout-v1',
   serviceRun:{vehicleId:pin.vehicleId,route:pin.route,cycle:pin.cycle,revision:pin.revision,motionMs:pin.motionMs,worldVersion:pin.worldVersion},...nulls(),
   confirmedSameRun:held.same,confirmedCarryoverHeld:held.carryover,waitingAtRoutePlatform:row.waiting_count,
   boardingGate:frame.doorOpen?'unavailable':'not-open'};
 // At an in-motion frame the old owner deliberately has no seat inventory.
 // Its known exact claims remain reportable; full capacity is still unknown.
 if(surface.inventory==null)return result;
 const inventory=surface.inventory,inv=readInventory(inventory,held);
 if(!inv||rows.some(r=>r.capacity!==inventory.capacity))return result;
 const knownHeld=held.ids.size+inv.ext.size;
 if(knownHeld>inventory.capacity)return result;
 // Anonymous scheduled reservations may not be counted as actual passengers
 // or called proven physical vacancies. The owner publishes eligible seats
 // after reservation; intersect with active leases, including older cycles,
 // to describe the already existing allocation gate only.
 const eligible=[...inv.eligible].filter(s=>!held.ids.has(s)).length;
 return {...result,status:'sealed-owner-inventory',physicalSeatCapacity:inventory.capacity,
   externalOccupiedSeatCount:inv.ext.size,knownHeldSeatCount:knownHeld,
   unverifiedScheduledReservations:inventory.reserved,
   availableConfirmedCapacity:inventory.reserved===0?inventory.capacity-knownHeld:null,
   boardableSeatCount:frame.doorOpen?eligible:null,
   boardingGate:frame.doorOpen?(eligible===0?'full':'space'):'not-open'};
}
