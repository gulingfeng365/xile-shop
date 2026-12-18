import {readAuthority} from './authority-read.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {readWorld63Epoch,world63VisualReturnScope} from './world63-visual-return.mjs';
import {readRecordedParking} from './world63-parking-read.mjs';
import {isolatedParkingInstanceKey} from './world63-parking-instance-key.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleet,permitted} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull,pickupDoorPoint,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

const fail=code=>({ok:false,code});
const validClock=c=>c?.protocol===dualPhaseV1&&c.rate===1.5&&!c.paused&&Number.isSafeInteger(c.motionMs);
const angleGap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const finitePose=p=>[p?.x,p?.y,p?.heading].every(Number.isFinite);
const actualParking=(v,pose,instance)=>v?.kind==='registered-parked'&&v.vehicleInstanceId===instance&&
 v.level==='surface'&&v.speed===0&&finitePose(v)&&Math.hypot(v.x-pose.x,v.y-pose.y)<.01&&angleGap(v.heading,pose.heading)<.001;
const level=v=>['surface','underpass','elevated'].includes(v);
const solid=v=>finitePose(v)&&level(v.level)&&[v.halfLength,v.halfWidth].every(n=>Number.isFinite(n)&&n>0);

// No route/registration or open-door action. This consumes an existing
// committed pose and an independent owner-controlled current scene frame.
export function isolatedRegisteredPickup({enabled=false,env,world,owner,readParkedScene,finderSnapshot=false}={}){
 const available=enabled===true&&!!owner&&typeof owner==='object'&&env?.XILE_DB&&
  typeof world?.at==='function'&&typeof readParkedScene==='function';
 return async function inspect(actor,caller){
  if(!available||owner!==caller||typeof actor!=='string'||!actor)return fail('pickup-authority-unavailable');
  try {
  const db=env.XILE_DB;
  const auth=await readAuthority(env,actor);
  if(!auth.ok||!validClock(auth.clock))return fail('pickup-authority-unavailable');
  const [row,epoch]=await Promise.all([
   db.prepare(`SELECT p.body,f.body AS firm FROM society_entities p
    LEFT JOIN society_entities f ON f.kind='firms' AND f.entity_id=json_extract(p.body,'$.firm')
    WHERE p.kind='people' AND p.entity_id=?`).bind(actor).first(),
   readWorld63Epoch(db)
  ]);
  if(!row?.body||!epoch)return fail('pickup-authority-unavailable');
  const me=JSON.parse(row.body),firm=row.firm?JSON.parse(row.firm):null;
  const title=activeDepotTitle({me,now:auth.clock.worldMs},index=>permitted(index,me,firm));
  if(!title||!isolatedParkingInstanceKey(me,title)||me.suspended||me.incident)return fail('no-current-registration');
  const shape=fleet[title.model]?.[4],model=models[shape],instance=me.caravan.vehicleInstanceId;
  if(!model||!['sedan','compact','wagon','suv'].includes(shape))return fail('no-current-registration');
  const scope=await world63VisualReturnScope(db,actor,me,epoch);
  const lookup={user:actor,scope,me,clock:auth.clock,version:auth.world.version,requireVehicleInstance:true};
  const read=await readRecordedParking(db,lookup);
  if(!read?.pose)return fail('no-recorded-location');
  const scopeKey=JSON.stringify([epoch.request_id,epoch.world_ms]);
  const request={actor,cid:me.cid,generation:me.generation,worldEpoch:scopeKey,vehicleInstanceId:instance,
   version:auth.world.version,clockRevision:auth.clock.revision,motionMs:auth.clock.motionMs};
  const frame=await readParkedScene(request);
  if(frame?.source!=='isolated-authoritative-parked-scene-v1'||frame.complete!==true||
     Object.keys(request).some(k=>frame[k]!==request[k])||
     !Array.isArray(frame.vehicles)||frame.vehicles.length>160||
     !Array.isArray(frame.obstacles)||frame.obstacles.length>128||!frame.obstacles.every(solid)||
     frame.driver?.actor!==actor||frame.driver.level!=='surface'||frame.driver.mode!=='foot'||
     ![frame.driver.x,frame.driver.y].every(Number.isFinite))return fail('pickup-scene-unverified');
  const matches=frame.vehicles.filter(v=>v?.vehicleInstanceId===instance);
  if(finderSnapshot===true&&(!Number.isSafeInteger(frame.frameRevision)||frame.frameRevision<0||
     frame.driver.motionMs!==request.motionMs||frame.driver.frameRevision!==frame.frameRevision||
     matches.some(v=>v.motionMs!==request.motionMs||v.frameRevision!==frame.frameRevision)))
   return fail('pickup-scene-unverified');
  if(matches.length!==1||!actualParking(matches[0],read.pose,instance))return fail('vehicle-not-at-recorded-location');

  // Camera-offscreen does not decide ownership; the physically confirmed
  // pose, real streets and legal door are the only placement inputs.
  const clear=(x,y,a)=>{
   const tile=world.at(x,y);
   return !!tile&&!tile.lake&&!tile.network?.tunnel&&clearDriveHull(world,model,x,y,a);
  };
  const solidBodies=frame.obstacles.filter(v=>v.level==='surface').map(v=>({
   ...v,c:Math.cos(v.heading),s:Math.sin(v.heading)
  }));
  const walkable=(x,y)=>!blocker('street',x,y,world,true)&&!solidBodies.some(v=>stationaryRoadOverlap(
   {x,y,c:1,s:0,halfLength:5,halfWidth:5,level:'surface'},v));
  const guard={clear,walkable,halfWidth:model[1]};
  if(!clear(read.pose.x,read.pose.y,read.pose.heading))return fail('vehicle-not-at-recorded-location');
  const body={...roadVehicleFootprint({...read.pose,angle:read.pose.heading,shape}),level:'surface'};
  if(solidBodies.some(v=>stationaryRoadOverlap(body,v)))return fail('vehicle-location-obstructed');
  const {x,y}=frame.driver;
  const door=vehicleDoor(read.pose,x,y,guard);
  const target=door?null:pickupDoorPoint(read.pose,x,y,guard);
  if(!door&&!target)return fail('no-walkable-door');
  // Re-read after the trusted scene consultation. A role mutation or changed
  // parked pose is not permission to use the stale choice.
  const fresh=await readAuthority(env,actor);
  if(!fresh.ok||!validClock(fresh.clock)||fresh.world.version!==auth.world.version||
     fresh.clock.revision!==auth.clock.revision||fresh.clock.motionMs!==auth.clock.motionMs)
   return fail('pickup-scene-unverified');
  const [latest,latestRole,latestEpoch]=await Promise.all([
   readRecordedParking(db,lookup),
   db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").bind(actor).first(),
   readWorld63Epoch(db)
  ]);
  if(latestRole?.body!==row.body||JSON.stringify([latestEpoch?.request_id,latestEpoch?.world_ms])!==scopeKey||
     !latest?.pose||['x','y','heading'].some(k=>latest.pose[k]!==read.pose[k]))return fail('pickup-scene-unverified');
  const result=door?{ok:true,state:'at-verified-door'}:
   {ok:true,state:'walk-to-parked-door',waypoint:{x:target.x,y:target.y,side:target.side}};
  // Navigation offer only. Does not expose drive admission or a saved car pose.
  return finderSnapshot===true?{...result,scope,clockRevision:auth.clock.revision,motionMs:auth.clock.motionMs}:result;
  }catch{return fail('pickup-authority-unavailable')}
 };
}
