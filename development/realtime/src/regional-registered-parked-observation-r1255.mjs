// Private R1255 original registered parked positive source.
// The real original title tables and signed map geometry are queried; a
// missing/ambiguous/stale/saturated record is never an empty clearance.
// No writer, regional watermark, public route, historical collision or grant.
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
export const parkedReadSQL=Object.freeze({player:`WITH candidates AS (
 SELECT 'player' kind,e.entity_id actor,e.revision actorRevision,json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation,
 json_extract(e.body,'$.caravan.vehicleInstanceId') vehicleId,json_object('vehicleInstanceId',json_extract(e.body,'$.caravan.vehicleInstanceId'),'city',json_extract(e.body,'$.caravan.city'),'model',json_extract(e.body,'$.caravan.model'),'plate',json_extract(e.body,'$.caravan.plate'),'purchased',json_extract(e.body,'$.caravan.purchased'),'vehicleParking',json_object('status',json_extract(e.body,'$.caravan.vehicleParking.status'),'revision',json_extract(e.body,'$.caravan.vehicleParking.revision'),'at',json_extract(e.body,'$.caravan.vehicleParking.at'),'kind',json_extract(e.body,'$.caravan.vehicleParking.kind'),'key',json_extract(e.body,'$.caravan.vehicleParking.key'),'pose',json_object('x',json_extract(e.body,'$.caravan.vehicleParking.pose.x'),'y',json_extract(e.body,'$.caravan.vehicleParking.pose.y'),'angle',json_extract(e.body,'$.caravan.vehicleParking.pose.angle')))) title
 FROM society_entities e INDEXED BY world63_family_vehicle_grid_v1
 WHERE e.kind='people' AND json_extract(e.body,'$.caravan.vehicleParking.pose.x') IS NOT NULL
 AND json_extract(e.body,'$.caravan.vehicleParking.pose.y') IS NOT NULL
 AND CAST(json_extract(e.body,'$.caravan.vehicleParking.pose.x') AS INTEGER)/256 IN (SELECT value FROM json_each(?))
 AND CAST(json_extract(e.body,'$.caravan.vehicleParking.pose.y') AS INTEGER)/256 BETWEEN ? AND ?
 AND json_type(e.body,'$.caravan.vehicleParking.pose.x')='integer'
 AND json_type(e.body,'$.caravan.vehicleParking.pose.y')='integer'
 AND json_extract(e.body,'$.caravan.vehicleParking.pose.x') BETWEEN ? AND ?
 AND json_extract(e.body,'$.caravan.vehicleParking.pose.y') BETWEEN ? AND ?
 AND json_extract(e.body,'$.caravan.vehicleParking.status')='parked'
 AND json_type(e.body,'$.caravan.vehicleInstanceId')='text'
 ORDER BY CAST(json_extract(e.body,'$.caravan.vehicleParking.pose.x') AS INTEGER)/256,
 CAST(json_extract(e.body,'$.caravan.vehicleParking.pose.y') AS INTEGER)/256,e.entity_id LIMIT 129
 ) SELECT q.*,l.stage familyStage,l.owner familyOwner,(SELECT COUNT(*) FROM (SELECT 1 FROM society_entities e2 INDEXED BY world63_family_vehicle_instance_v1
 WHERE e2.kind='people' AND json_extract(e2.body,'$.caravan.vehicleInstanceId') IS NOT NULL
 AND json_extract(e2.body,'$.caravan.vehicleInstanceId')=q.vehicleId LIMIT 2))
 +(SELECT COUNT(*) FROM (SELECT 1 FROM society_npc_economic_principals n2 INDEXED BY world63_family_vehicle_npc_instance_v1
 WHERE json_extract(n2.actor_json,'$.caravan.vehicleInstanceId') IS NOT NULL
 AND json_extract(n2.actor_json,'$.caravan.vehicleInstanceId')=q.vehicleId LIMIT 2)) AS ownerCopies
 FROM candidates q LEFT JOIN world63_family_vehicle_live_v1 l ON l.vehicle_id=q.vehicleId ORDER BY q.actor`,npc:`WITH candidates AS (
 SELECT 'npc' kind,n.principal_key actor,n.actor_revision actorRevision,n.epoch_id epochId,n.epoch_at epochAt,n.ordinal,n.cid,n.generation,n.member_revision memberRevision,
 json_extract(n.actor_json,'$.cid') actorCid,json_extract(n.actor_json,'$.generation') actorGeneration,
 json_extract(n.actor_json,'$.caravan.vehicleInstanceId') vehicleId,json_object('vehicleInstanceId',json_extract(n.actor_json,'$.caravan.vehicleInstanceId'),'city',json_extract(n.actor_json,'$.caravan.city'),'model',json_extract(n.actor_json,'$.caravan.model'),'plate',json_extract(n.actor_json,'$.caravan.plate'),'purchased',json_extract(n.actor_json,'$.caravan.purchased'),'vehicleParking',json_object('status',json_extract(n.actor_json,'$.caravan.vehicleParking.status'),'revision',json_extract(n.actor_json,'$.caravan.vehicleParking.revision'),'at',json_extract(n.actor_json,'$.caravan.vehicleParking.at'),'kind',json_extract(n.actor_json,'$.caravan.vehicleParking.kind'),'key',json_extract(n.actor_json,'$.caravan.vehicleParking.key'),'pose',json_object('x',json_extract(n.actor_json,'$.caravan.vehicleParking.pose.x'),'y',json_extract(n.actor_json,'$.caravan.vehicleParking.pose.y'),'angle',json_extract(n.actor_json,'$.caravan.vehicleParking.pose.angle')))) title
 FROM society_npc_economic_principals n INDEXED BY world63_family_vehicle_npc_grid_v1
 WHERE n.epoch_id=? AND n.epoch_at=? AND json_extract(n.actor_json,'$.caravan.vehicleParking.pose.x') IS NOT NULL
 AND json_extract(n.actor_json,'$.caravan.vehicleParking.pose.y') IS NOT NULL
 AND CAST(json_extract(n.actor_json,'$.caravan.vehicleParking.pose.x') AS INTEGER)/256 IN (SELECT value FROM json_each(?))
 AND CAST(json_extract(n.actor_json,'$.caravan.vehicleParking.pose.y') AS INTEGER)/256 BETWEEN ? AND ?
 AND json_type(n.actor_json,'$.caravan.vehicleParking.pose.x')='integer'
 AND json_type(n.actor_json,'$.caravan.vehicleParking.pose.y')='integer'
 AND json_extract(n.actor_json,'$.caravan.vehicleParking.pose.x') BETWEEN ? AND ?
 AND json_extract(n.actor_json,'$.caravan.vehicleParking.pose.y') BETWEEN ? AND ?
 AND json_extract(n.actor_json,'$.caravan.vehicleParking.status')='parked'
 AND json_type(n.actor_json,'$.caravan.vehicleInstanceId')='text'
 ORDER BY CAST(json_extract(n.actor_json,'$.caravan.vehicleParking.pose.x') AS INTEGER)/256,
 CAST(json_extract(n.actor_json,'$.caravan.vehicleParking.pose.y') AS INTEGER)/256,n.principal_key LIMIT 129
 ) SELECT q.*,m.cid memberCid,m.generation memberGeneration,m.source_kind memberKind,m.revision currentMemberRevision,m.world_version memberWorldVersion,m.last_world_ms memberWorldMs,
 l.stage familyStage,l.owner familyOwner,(SELECT COUNT(*) FROM (SELECT 1 FROM society_entities e2 INDEXED BY world63_family_vehicle_instance_v1
 WHERE e2.kind='people' AND json_extract(e2.body,'$.caravan.vehicleInstanceId') IS NOT NULL
 AND json_extract(e2.body,'$.caravan.vehicleInstanceId')=q.vehicleId LIMIT 2))
 +(SELECT COUNT(*) FROM (SELECT 1 FROM society_npc_economic_principals n2 INDEXED BY world63_family_vehicle_npc_instance_v1
 WHERE json_extract(n2.actor_json,'$.caravan.vehicleInstanceId') IS NOT NULL
 AND json_extract(n2.actor_json,'$.caravan.vehicleInstanceId')=q.vehicleId LIMIT 2)) AS ownerCopies
 FROM candidates q LEFT JOIN society_pop_members m ON m.epoch_id=q.epochId AND m.epoch_at=q.epochAt AND m.ordinal=q.ordinal
 LEFT JOIN world63_family_vehicle_live_v1 l ON l.vehicle_id=q.vehicleId ORDER BY q.actor`});
export function originalParkedStatements(db,scope,rect){
 if(!db?.prepare||!K(scope?.epochId)||!N(scope?.epochAt,1)||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isSafeInteger)||
   rect[0]>rect[2]||rect[1]>rect[3]||rect[2]-rect[0]>720||rect[3]-rect[1]>720)throw Error('invalid private parked window');
 // Use the exact original registered-parked invalidation padding, but do
 // not claim it covers unknown/oversized hulls. SQLite integer division
 // truncates toward zero (also for negative map rows).
 const [x0,y0,x1,y1]=rect,coords=[x0-1024,x1+1024,y0-1024,y1+1024];
 if(!coords.every(Number.isSafeInteger))throw Error('invalid parked bounds');
 const [gx0,gx1,gy0,gy1]=coords.map(n=>Math.trunc(n/256));
 if(gx1-gx0>11||gy1-gy0>11)throw Error('parked window cell cap');
 // Enumerated X equality + Y range makes the installed 2-D grid index
 // constrain both axes, rather than scanning an entire national X stripe.
 const columns=Array.from({length:gx1-gx0+1},(_,i)=>gx0+i);
 const args=[JSON.stringify(columns),gy0,gy1,...coords];
 return [db.prepare(parkedReadSQL.player).bind(...args),db.prepare(parkedReadSQL.npc).bind(scope.epochId,scope.epochAt,...args)];
}
function titleRow(row,scope){
 const car=parse(row?.title),park=car?.vehicleParking;
 if(!row||!['player','npc'].includes(row.kind)||!K(row.actor)||!N(row.actorRevision)||!K(row.cid)||!N(row.generation,1)||
   !car||!K(row.vehicleId)||car.vehicleInstanceId!==row.vehicleId||row.ownerCopies!==1||!N(car.city)||car.city>=63||
   !N(car.model)||!K(car.plate)||!N(car.purchased)||car.purchased>scope.worldMs||
   park?.status!=='parked'||!N(park.revision,1)||!N(park.at)||park.at>scope.worldMs||!pose(park.pose)||
   !['depot','marked-street'].includes(park.kind)||!K(park.key))return null;
 // A reserved original household cabin may still be parked. A driving
 // cabin for this instance conflicts with the stationary claim. Never
 // discard a vehicle solely because insurance/health/driver rights ended:
 // a physical parked car can remain an obstacle.
 if(row.familyStage!=null&&(row.familyStage!=='reserved'||row.familyOwner!==row.actor))return null;
 if(row.kind==='npc'&&(row.epochId!==scope.epochId||row.epochAt!==scope.epochAt||!N(row.ordinal,1)||row.ordinal>25000000||
   row.actorCid!==row.cid||row.actorGeneration!==row.generation||row.memberCid!==row.cid||row.memberGeneration!==row.generation||
   !['legacy-npc','generated-npc'].includes(row.memberKind)||!N(row.memberRevision,1)||row.currentMemberRevision!==row.memberRevision||
   !N(row.memberWorldVersion,1)||row.memberWorldVersion>scope.worldVersion||!N(row.memberWorldMs)||row.memberWorldMs>scope.worldMs))return null;
 return {row,car,park,pose:park.pose};
}
export function originalParkedCandidates(playerRows,npcRows,scope){
 if(!Array.isArray(playerRows)||!Array.isArray(npcRows)||playerRows.length>128||npcRows.length>128)
  return {rows:[],saturated:true};
 return {rows:[...playerRows,...npcRows].map(r=>titleRow(r,scope)).filter(Boolean),saturated:false};
}
export function verifyOriginalParked(candidate,scope,parkingRuntime,signedWorld){
 if(!candidate||!signedWorld?.at||typeof parkingRuntime?.nativePositionGeometry!=='function'||
   typeof parkingRuntime?.legalRegisteredPark!=='function')return null;
 const {car,park,pose:p}=candidate;
 const geo=parkingRuntime.nativePositionGeometry(signedWorld),style=geo?.fleet?.[car.model]?.[4],dim=geo?.models?.[style];
 if(geo?.world!==signedWorld||!style||!Array.isArray(dim)||!Number.isFinite(dim[0])||!Number.isFinite(dim[1])||dim[0]<=0||dim[1]<=0||
   typeof geo.specialPermit!=='function'||geo.specialPermit(car.model))return null;
 // Exact native hull, side-door clearance, marked bay/depot and key must
 // be re-proven on this signed current map, not the old stored coordinates.
 const actual=parkingRuntime.legalRegisteredPark(signedWorld,car,p);
 if(!actual||actual.kind!==park.kind||actual.key!==park.key)return null;
 const radius=Math.ceil(Math.hypot(dim[0],dim[1]));
 const bounds=[p.x-radius,p.y-radius,p.x+radius,p.y+radius];
 if(!bounds.every(Number.isSafeInteger))return null;
 return {bounds}; // private bounded shape only; never emit identities/poses
}
