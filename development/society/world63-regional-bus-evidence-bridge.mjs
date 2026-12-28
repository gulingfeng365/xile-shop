// Internal bridge for an already-authorized current formal role. No HTTP,
// INSERT, position grant, seat grant, route publication or coverage assertion.
// Reuse exact existing motion receipt and original private bus seat owner.
import {readConfirmedPassengerLoad} from './world63-passenger-authority.mjs';
export const regionalBusEvidenceAuthority=Symbol('verified regional bus evidence');
const N=v=>Number.isSafeInteger(v)&&v>=0;const H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const S=(v,max=200)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const route=/^apricot-city-v2\/[1-8]\/\d{1,2}(?:\/back)?$/;
const tableNames=['world63_bus_motion','world63_bus_vehicle_frames','world63_bus_surfaces','world63_confirmed_bus_rides','world63_bus_board_evidence','world63_bus_wait','world63_bus_arrival_windows'];
const scopeKeys=['uid','cid','generation','epochId','epochAt','worldVersion','clockRevision','topologyHash','groundRevision'];
const validScope=s=>s&&S(s.uid)&&S(s.cid)&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(s.epochId)&&N(s.epochAt)&&s.epochAt>0&&N(s.generation)&&s.generation>0&&N(s.worldVersion)&&s.worldVersion>0&&N(s.worldMs)&&s.worldMs>=s.epochAt&&N(s.clockRevision)&&N(s.motionMs)&&H(s.topologyHash)&&N(s.groundRevision)&&N(s.serverRealMs);
const equalScope=(a,b)=>validScope(b)&&scopeKeys.every(k=>a[k]===b[k])&&b.serverRealMs>=a.serverRealMs&&b.serverRealMs-a.serverRealMs<=250&&b.motionMs>=a.motionMs&&b.motionMs-a.motionMs<=100&&b.worldMs>=a.worldMs&&b.worldMs-a.worldMs<=5050;
const result=(status,more={})=>Object.freeze({ok:false,status,formalFootObserved:false,vehicleFrameObserved:false,publicTransitCoverage:false,sweptCoverage:false,mayBoard:false,mayWrite:false,writes:0,...more});
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
export const regionalExistingFootSql=`
SELECT h.x,h.y,h.seq,h.real_ms,h.world_ms,h.world_version,h.topology_hash,h.last_request,
 r.kind,r.payload_hash,p.revision,CASE WHEN COALESCE(json_type(p.body,'$.railJourney'),'null') NOT IN ('null','false') OR COALESCE(json_type(p.body,'$.metro2Journey'),'null') NOT IN ('null','false') OR COALESCE(json_type(p.body,'$.busRide'),'null') NOT IN ('null','false') OR COALESCE(json_type(p.body,'$.ride'),'null') NOT IN ('null','false') OR COALESCE(json_type(p.body,'$.tram'),'null') NOT IN ('null','false') OR COALESCE(json_type(p.body,'$.serverDrive'),'null') NOT IN ('null','false') OR COALESCE(json_type(p.body,'$.coastRide'),'null') NOT IN ('null','false') OR COALESCE(json_type(p.body,'$.flight'),'null') NOT IN ('null','false') OR COALESCE(json_extract(p.body,'$.caravan.vehicleParking.status'),'')='driving' OR COALESCE(json_extract(p.body,'$.swimming.active'),0)=1 THEN 1 ELSE 0 END role_unavailable
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r
 ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key
 AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq
 AND r.x=h.x AND r.y=h.y AND r.real_ms=h.real_ms AND r.world_ms=h.world_ms
 AND r.world_version=h.world_version AND r.topology_hash=h.topology_hash
 JOIN users u ON u.id=h.subject_key
 JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id AND p.revision<=?
 JOIN society_world w ON w.singleton=1 AND w.version=h.world_version AND json_extract(w.body,'$.format')=2
 CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world'
  AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e
 WHERE h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=?
 AND h.epoch_id=e.request_id AND h.epoch_at=e.world_ms AND h.epoch_id=? AND h.epoch_at=?
 AND h.world_version=? AND json_extract(w.body,'$.now')<=? AND h.world_ms<=?
 AND h.topology_hash=? AND h.seq>0 AND r.kind IN ('walk','hold')
 AND h.real_ms BETWEEN ? AND ?
 AND json_type(p.body,'$.cid')='text' AND json_extract(p.body,'$.cid')=h.cid
 AND json_extract(p.body,'$.generation')=h.generation AND COALESCE(json_extract(p.body,'$.deceased'),0)<>1
 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_extract(p.body,'$.suspended'),0)=0
 AND COALESCE(json_type(p.body,'$.incident'),'null') IN ('null','false')
 AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1 a WHERE a.epoch_id=h.epoch_id AND a.epoch_at=h.epoch_at
  AND a.revision=(SELECT MAX(z.revision) FROM world63_formal_motion_static_revision_v1 z WHERE z.epoch_id=a.epoch_id AND z.epoch_at=a.epoch_at)
  AND (a.topology_hash<>h.topology_hash OR json_extract(w.body,'$.works') IS NOT a.works OR json_extract(w.body,'$.development') IS NOT a.development OR (SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0) IS NOT a.fronts))
`;
const ownerTableSql='SELECT name FROM sqlite_schema WHERE type=\'table\' AND name IN (SELECT value FROM json_each(?)) ORDER BY name';
const occupiedSql=`SELECT EXISTS(SELECT 1 FROM world63_bus_motion WHERE uid=? AND generation=? AND world_epoch=?) AS cursor,
 EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE uid=? AND generation=? AND world_epoch=? AND delivered_motion_ms IS NULL) AS ride`;
const existingBusOwner=(db,s)=>db.prepare(occupiedSql).bind(s.uid,s.generation,s.epochId+':'+s.epochAt,s.uid,s.generation,s.epochId+':'+s.epochAt).first();
const frameSql=`
SELECT f.body frame,s.body surface FROM world63_bus_vehicle_frames f
 JOIN world63_bus_surfaces s ON s.world_epoch=f.world_epoch AND s.vehicle_id=f.vehicle_id
 AND s.revision=f.revision AND s.world_version=f.world_version AND s.motion_ms=f.motion_ms AND s.surface_version=f.surface_version
 AND s.token=json_extract(f.body,'$.surfaceToken')
 JOIN society_world w ON w.singleton=1 AND w.version=f.world_version
 WHERE f.world_epoch=? AND f.vehicle_id=? AND f.capture_id=? AND s.token=?
 AND f.revision=? AND f.world_version=? AND f.world_ms=? AND f.motion_ms=? AND f.surface_version=? AND f.ground_revision=?`;
const currentFoot=(db,s)=>db.prepare(regionalExistingFootSql).bind(s.worldVersion,s.uid,s.cid,s.generation,s.epochId,s.epochAt,s.worldVersion,s.worldMs,s.worldMs,s.topologyHash,Math.max(0,s.serverRealMs-2000),s.serverRealMs).first();
const sameFoot=(a,b)=>!!b&&['x','y','seq','real_ms','world_ms','world_version','topology_hash','last_request','kind','payload_hash','revision','role_unavailable'].every(k=>a[k]===b[k]);
function legalFoot(row){
 if(!row||!Number.isSafeInteger(row.x)||!Number.isSafeInteger(row.y)||!H(row.payload_hash)||!S(row.last_request))return false;
 return row.role_unavailable===0;
}
function validStop(stop,s,selection){
 return stop&&stop.route===selection.route&&stop.station===selection.station&&route.test(stop.route)&&S(stop.station)&&H(stop.geometryDigest)&&stop.groundRevision===s.groundRevision&&
 [stop.footX,stop.footY,stop.doorX,stop.doorY].every(Number.isFinite)&&Math.hypot(stop.footX-stop.doorX,stop.footY-stop.doorY)>0&&Math.hypot(stop.footX-stop.doorX,stop.footY-stop.doorY)<44;
}
function validPin(pin,s,stop){
 return pin&&pin.epoch===s.epochId+':'+s.epochAt&&pin.route===stop.route&&pin.worldVersion===s.worldVersion&&pin.revision===s.clockRevision&&pin.groundRevision===s.groundRevision&&pin.geometryDigest===stop.geometryDigest&&
 [pin.motionMs,pin.worldMs,pin.surfaceVersion,pin.cycle].every(N)&&pin.motionMs<=s.motionMs&&s.motionMs-pin.motionMs<=100&&pin.worldMs<=s.worldMs&&S(pin.vehicleId)&&S(pin.captureId)&&S(pin.surfaceToken);
}
function exactFrame(row,pin,stop){
 const f=parse(row?.frame),s=parse(row?.surface);
 return f&&s&&f.source==='committed-vehicle-frame'&&f.surfaceToken===pin.surfaceToken&&f.epoch===pin.epoch&&f.version===pin.worldVersion&&f.revision===pin.revision&&f.worldMs===pin.worldMs&&f.motionMs===pin.motionMs&&f.surfaceVersion===pin.surfaceVersion&&f.route===pin.route&&f.vehicleId===pin.vehicleId&&f.cycle===pin.cycle&&
 f.safe===true&&f.doorOpen===true&&f.speed===0&&f.atStop===stop.station&&f.doorX===stop.doorX&&f.doorY===stop.doorY&&[f.x,f.y,f.angle].every(Number.isFinite)&&s.route===pin.route&&s.cycle===pin.cycle&&['vehicles','parked','pedestrians','closures'].every(k=>s.coverage?.[k]===true)?f:null;
}
// All callbacks are private server-side owners, never request-derived
// coordinates or map proof. Even a positive result is a read observation,
// not a durable transfer, motion cursor, public-transit swept coverage or seat.
// The owner table absence short-circuits before any candidate bus reads.
export function createRegionalBusEvidenceReader({db,readScope,surveyStop,clearPath,currentVehiclePin,projectBusHull},authority){
 if(authority!==regionalBusEvidenceAuthority||!db?.prepare||![readScope,surveyStop,clearPath,currentVehiclePin,projectBusHull].every(f=>typeof f==='function'))return null;
 return async selection=>{
  try{
   if(!selection||Object.keys(selection).length!==2||!S(selection.route)||!route.test(selection.route)||!S(selection.station))return result('selection-invalid');
   const s=await readScope();if(!validScope(s))return result('scope-unavailable');
   const foot=await currentFoot(db,s);if(!legalFoot(foot))return result('formal-foot-unavailable');
   const stop=await surveyStop(s,selection);if(!validStop(stop,s,selection)||Math.hypot(foot.x-stop.footX,foot.y-stop.footY)>12||await clearPath(s,{x:foot.x,y:foot.y},{x:stop.doorX,y:stop.doorY})!==true)return result('formal-foot-not-at-stop');
   // Never expose the source person/body, UID or coordinate in diagnostic output.
   const {results:tables}=await db.prepare(ownerTableSql).bind(JSON.stringify(tableNames)).all();
   const missing=tableNames.filter(n=>!tables?.some(t=>t.name===n));
   const still=async(pin)=>{const next=await readScope();return equalScope(s,next)&&(!pin||validPin(pin,next,stop))&&sameFoot(foot,await currentFoot(db,next))};
   if(missing.length){if(!await still())return result('scope-changed');return result('formal-foot-observed-bus-owner-missing',{formalFootObserved:true,busOwnerSchemaMissing:Object.freeze(missing)})}
   const busOwner=await existingBusOwner(db,s);
   if(!busOwner||![0,1].includes(busOwner.cursor)||![0,1].includes(busOwner.ride))return result('bus-cursor-unavailable');
   if(busOwner.cursor||busOwner.ride)return result('existing-bus-motion-owner');
   // A trusted pin is returned by the already authorized original bus owner;
   // direct caller pins are never accepted. Its persisted exact frame/surface
   // and original confirmed seat owner must agree on the same snapshot.
   const pin=await currentVehiclePin(s,stop);if(!validPin(pin,s,stop))return result('formal-foot-observed-vehicle-unavailable',{formalFootObserved:true});
   const bind=[pin.epoch,pin.vehicleId,pin.captureId,pin.surfaceToken,pin.revision,pin.worldVersion,pin.worldMs,pin.motionMs,pin.surfaceVersion,pin.groundRevision];
   const f=exactFrame(await db.prepare(frameSql).bind(...bind).first(),pin,stop);
   if(!f)return result('formal-foot-observed-frame-unavailable',{formalFootObserved:true});
   // This original Apricot city-bus service uses the current published 240×60
   // city bus ground body (not a coach). Other geometry is unknown.
   const hull=await projectBusHull(s,f);if(!hull||![hull.x,hull.y,hull.c,hull.s,hull.halfLength,hull.halfWidth].every(Number.isFinite)||hull.x!==f.x||hull.y!==f.y||Math.abs(hull.c*hull.c+hull.s*hull.s-1)>.0001||Math.abs(hull.c-Math.cos(f.angle))>1e-6||Math.abs(hull.s-Math.sin(f.angle))>1e-6||hull.halfLength!==120||hull.halfWidth!==30)return result('formal-foot-observed-hull-unavailable',{formalFootObserved:true});
   const passenger=await readConfirmedPassengerLoad(db,pin);
   // Final owner context and exact DB frame/cursor reread. Never convert this
   // to a lease; transfer consumption still needs one atomic owner transaction.
   const currentBusOwner=await existingBusOwner(db,s);
   if(!await still(pin)||!currentBusOwner||currentBusOwner.cursor!==0||currentBusOwner.ride!==0||!exactFrame(await db.prepare(frameSql).bind(...bind).first(),pin,stop))return result('scope-changed');
   return result('paired-owner-observation-only',{ok:true,formalFootObserved:true,vehicleFrameObserved:true,seatStatus:passenger.ok?passenger.status:'unavailable',
    boardableSeatCount:passenger.ok&&N(passenger.boardableSeatCount)?passenger.boardableSeatCount:null,confirmedSameRun:passenger.ok&&N(passenger.confirmedSameRun)?passenger.confirmedSameRun:null});
  }catch{return result('owner-unavailable')}
 };
}
