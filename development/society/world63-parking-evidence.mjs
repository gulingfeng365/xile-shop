import {isolatedParkingInstanceKey} from './world63-parking-instance-key.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {readAuthority} from './authority-read.mjs';
import {readWorld63Epoch,world63VisualReturnScope} from './world63-visual-return.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet,permitted} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {clearDriveHull,sweptDriveGround,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {blocker} from '../../site/city2d-geometry.js';
import {roadVehicleContact,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

const id=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const pos=p=>[p?.x,p?.y,p?.heading].every(Number.isFinite)&&Math.abs(p.heading)<=2*Math.PI;
const time=s=>Number.isSafeInteger(s)&&s>=0;
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const deny=reason=>({ok:false,reason});
const MAX_WORLD_AGE=125000; // 2.5 real s on the current authoritative 50x clock
const settleMs=15000; // 0.3 real s between legacy stable samples
const modernClock=c=>c?.protocol===dualPhaseV1&&c.rate===1.5&&time(c.motionMs)&&time(c.revision);
function currentMotion(record,frames,clock,actor,me,epochKey){
 if(record.source!=='isolated-authoritative-drive-terminal-v1'||
    record.cid!==me.cid||!id(me.cid)||record.generation!==me.generation||!time(me.generation)||me.generation===0||
    record.worldEpoch!==epochKey||record.vehicleInstanceId!==me.caravan.vehicleInstanceId||
    !frames.every((p,i)=>time(p.motionMs)&&time(p.frameRevision)&&(i===0||
      p.frameRevision>frames[i-1].frameRevision&&p.motionMs>frames[i-1].motionMs)))return false;
 const [approach,halt,exit]=frames,e=record.driverOnFoot;
 return exit.motionMs<=clock.motionMs&&clock.motionMs-approach.motionMs<=2500&&
  exit.motionMs-halt.motionMs>=300&&e?.actor===actor&&e.motionMs===exit.motionMs&&
  e.frameRevision===exit.frameRevision&&e.level==='surface';
}

// Laboratory adapter only, deliberately not imported by the official router.
// The future authority must supply one mutually consistent and complete
// terminal movement frame (including competing dynamic obstacles) from its
// own simulation. No client frame, presence row, or possession claim is input.
const epochPredicate=`EXISTS(SELECT 1 FROM (
 SELECT request_id,world_ms,command FROM society_receipts WHERE actor='' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 WHERE e.request_id=? AND e.world_ms=? AND e.command='initial-national-world')`;
const endAccess=(world,model)=>(x,y,heading)=>{
 const tile=world.at(x,y);
 return !!(tile&&!tile.lake&&!tile.network?.tunnel&&clearDriveHull(world,model,x,y,heading));
};
const actualBody=(shape)=>(p)=>({...roadVehicleFootprint({...p,angle:p.heading,shape}),level:'surface'});
const recordedBox=(p,L,W)=>({x:p.x,y:p.y,c:Math.cos(p.heading),s:Math.sin(p.heading),halfLength:L,halfWidth:W,level:'surface'});
export function isolatedParkingEnd({env,world,observeEnding,observeDeparture,observeRetirement,requireMotionOwner=false}={}){
 if(!env?.XILE_DB||typeof world?.at!=='function'||typeof observeEnding!=='function')
  throw new TypeError('A server-owned parking evidence provider is required');
 const db=env.XILE_DB;
 const persist=async function persistObservedEnd(actor,endId){
  if(!id(actor)||!id(endId))return deny('identity-required');
  const auth=await readAuthority(env,actor);
  if(!auth.ok||auth.clock.paused||!time(auth.clock.revision)||
     (requireMotionOwner?!modernClock(auth.clock):auth.clock.rate!==50))return deny('clock-unavailable-or-paused');
  const state=await db.prepare(`SELECT p.body, f.body AS firm
     FROM society_entities p LEFT JOIN society_entities f ON f.kind='firms' AND f.entity_id=json_extract(p.body,'$.firm')
     WHERE p.kind='people' AND p.entity_id=?`).bind(actor).first();
  if(!state?.body)return deny('identity-missing');
  const me=JSON.parse(state.body),firm=state.firm?JSON.parse(state.firm):null;
  const title=activeDepotTitle({me,now:auth.clock.worldMs},model=>permitted(model,me,firm));
  if(!title||me.suspended||me.incident)return deny('title-unavailable');
  const epoch=await readWorld63Epoch(db);
  const scope=await world63VisualReturnScope(db,actor,me,epoch);
  if(!scope)return deny('epoch-unavailable');
  const epochKey=JSON.stringify([epoch.request_id,epoch.world_ms]);
  const durableTitle=requireMotionOwner?isolatedParkingInstanceKey(me,title):title.key;
  if(!durableTitle)return deny('registered-instance-unavailable');
  const record=await observeEnding(endId); // no poses accepted from an action/fetch body
  if(!record||record.actor!==actor||record.scope!==scope||record.titleKey!==title.key||record.endId!==endId||
     record.clockRevision!==auth.clock.revision||record.worldVersion!==auth.world.version||record.complete!==true)
   return deny('no-verified-driving-end');
  const {approach,halt,exit,dynamic}=record;
  if(![approach,halt,exit].every(p=>pos(p)&&time(p.worldMs))||!Array.isArray(dynamic)||dynamic.length>128||
     dynamic.some(q=>!pos(q)||!Number.isFinite(q.halfLength)||q.halfLength<=0||
      !Number.isFinite(q.halfWidth)||q.halfWidth<=0||!['surface','underpass'].includes(q.level)))
   return deny('incomplete-terminal-frame');
  if(requireMotionOwner&&!currentMotion(record,[approach,halt,exit],auth.clock,actor,me,epochKey))
   return deny('no-same-instance-terminal-motion');
  if(exit.worldMs>auth.clock.worldMs||exit.worldMs<epoch.world_ms||
     (!requireMotionOwner&&auth.clock.worldMs-approach.worldMs>MAX_WORLD_AGE)||
     approach.worldMs>=halt.worldMs||halt.worldMs>=exit.worldMs||(!requireMotionOwner&&exit.worldMs-halt.worldMs<settleMs)||
     approach.driver!==actor||halt.driver!==actor||exit.driver!==null||
     !time(halt.speed)||halt.speed!==0||!time(exit.speed)||exit.speed!==0||
     Math.hypot(exit.x-halt.x,exit.y-halt.y)>1||Math.abs(angle(exit.heading,halt.heading))>.02||
     Math.hypot(approach.x-halt.x,approach.y-halt.y)<2)
   return deny('not-stopped-and-exited');
  const bay=chooseRegisteredDepotBay(world,title);
  if(!bay.ok||bay.pickup.key!==record.bayKey)return deny('no-certified-bay');
  const {pickup}=bay,shape=fleet[title.model][4],model=models[shape];
  const x=Math.round(exit.x),y=Math.round(exit.y),heading=exit.heading;
  const rotation=angle(heading,pickup.heading),c=Math.cos(pickup.heading),s=Math.sin(pickup.heading);
  const u=x-pickup.x,v=y-pickup.y;
  if(Math.abs(u*c+v*s)+model[0]*Math.abs(Math.cos(rotation))+model[1]*Math.abs(Math.sin(rotation))+2>pickup.length/2||
     Math.abs(v*c-u*s)+model[0]*Math.abs(Math.sin(rotation))+model[1]*Math.abs(Math.cos(rotation))+2>pickup.width/2)
   return deny('outside-certified-bay');
  const clear=endAccess(world,model),body=actualBody(shape);
  const obstacles=dynamic.map(q=>({...q,c:Math.cos(q.heading),s:Math.sin(q.heading)}));
  const finish={x,y,heading};
  if(!clear(approach.x,approach.y,approach.heading)||!sweptDriveGround(approach,halt,clear)||
     !sweptDriveGround(halt,finish,clear)||[approach,halt,finish].map(body).some(p=>obstacles.some(q=>stationaryRoadOverlap(p,q)))||
     roadVehicleContact(obstacles,body(approach),body(halt))||roadVehicleContact(obstacles,body(halt),body(finish)))
   return deny('vehicle-contact');
  const e=record.driverOnFoot;
  if(!e||![e.x,e.y].every(Number.isFinite)||!vehicleDoor(finish,e.x,e.y,{halfWidth:model[1],clear,
   walkable:(u,v)=>!blocker('street',u,v,world,true)}))return deny('no-physical-door-exit');
  // No updates to identity/title, vehicle ownership, driving permissions or
  // bank state. SQLite's single statement and fixture unique index arbitrate
  // both sessions; never 'move' a title until its earlier bay was vacated.
  // A release marker fences off previously concurrent but late arrivals.
  const fresh=await readAuthority(env,actor);
  if(!fresh.ok||fresh.clock.paused||(requireMotionOwner?!modernClock(fresh.clock):fresh.clock.rate!==50)||
     fresh.clock.revision!==auth.clock.revision||fresh.world.version!==auth.world.version||
     fresh.clock.worldMs<auth.clock.worldMs||
     (requireMotionOwner?fresh.clock.motionMs<auth.clock.motionMs||
      fresh.clock.motionMs-approach.motionMs>2500:fresh.clock.worldMs-approach.worldMs>MAX_WORLD_AGE)||
     activeDepotTitle({me,now:fresh.clock.worldMs},m=>permitted(m,me,firm))?.key!==title.key)
   return deny('authority-changed');
  const result=await db.prepare(`INSERT INTO world63_parked_pose_fixture
   (actor,scope,title_key,x,y,heading,record_version,world_ms,epoch_key,bay_key,occupied)
   SELECT ?,?,?,?,?,?,?,?,?,?,1 FROM society_entities p JOIN society_world w ON w.singleton=1
   WHERE p.kind='people' AND p.entity_id=? AND p.body=? AND w.version=? AND ${epochPredicate}
   AND NOT EXISTS(SELECT 1 FROM world63_parked_pose_fixture v WHERE v.epoch_key=? AND v.bay_key=?
     AND ((v.occupied=1 AND (v.actor<>? OR v.scope<>? OR v.title_key<>?))
       OR (v.occupied=0 AND v.world_ms>=?)))
   AND NOT EXISTS(SELECT 1 FROM world63_parked_pose_fixture a WHERE a.actor=? AND a.scope=? AND a.title_key=?
     AND a.bay_key<>? AND (a.occupied=1 OR a.world_ms>=?))
   ON CONFLICT(actor,scope,title_key,bay_key) DO UPDATE SET x=excluded.x,y=excluded.y,heading=excluded.heading,
    record_version=excluded.record_version,world_ms=excluded.world_ms,epoch_key=excluded.epoch_key,
    bay_key=excluded.bay_key,occupied=1
   WHERE world63_parked_pose_fixture.occupied=0 AND excluded.world_ms>world63_parked_pose_fixture.world_ms
   RETURNING world_ms`).bind(actor,scope,durableTitle,x,y,heading,auth.world.version,exit.worldMs,epochKey,pickup.key,
      actor,state.body,auth.world.version,epoch.request_id,epoch.world_ms,epochKey,pickup.key,
      actor,scope,durableTitle,exit.worldMs,actor,scope,durableTitle,pickup.key,exit.worldMs).first();
  return result?{ok:true,worldMs:result.world_ms}:deny('replayed-occupied-or-authority-changed');
 };
 // Isolated departure receipt: no opening a door, entering, moving a car or
 // changing claims here. The observation attests actual swept movement that
 // already occurred under the future authoritative driving system.
 persist.release=async function releaseObservedDeparture(actor,endId){
  if(!id(actor)||!id(endId)||typeof observeDeparture!=='function')return deny('no-departure-provider');
  const auth=await readAuthority(env,actor);
  if(!auth.ok||auth.clock.paused||!time(auth.clock.revision)||
     (requireMotionOwner?!modernClock(auth.clock):auth.clock.rate!==50))return deny('clock-unavailable-or-paused');
  const person=await db.prepare(`SELECT body FROM society_entities WHERE kind='people' AND entity_id=?`).bind(actor).first();
  const epoch=await readWorld63Epoch(db);
  if(!person||!epoch)return deny('no-existing-occupant');
  const me=JSON.parse(person.body),scope=await world63VisualReturnScope(db,actor,me,epoch);
  const title=activeDepotTitle({me,now:auth.clock.worldMs},()=>true);
  // Leaving only clears already verified occupancy; it does not authorize
  // driving or expand who may have occupied the original title.
  if(!title||!scope)return deny('no-existing-occupant');
  const epochKey=JSON.stringify([epoch.request_id,epoch.world_ms]);
  const durableTitle=requireMotionOwner?isolatedParkingInstanceKey(me,title):title.key;
  if(!durableTitle)return deny('registered-instance-unavailable');
  const row=await db.prepare(`SELECT * FROM world63_parked_pose_fixture WHERE actor=? AND scope=? AND title_key=? AND epoch_key=? AND occupied=1`)
   .bind(actor,scope,durableTitle,epochKey).first();
  if(!row)return deny('no-existing-occupant');
  const record=await observeDeparture(endId);
  if(!record||record.actor!==actor||record.endId!==endId||record.complete!==true||record.titleKey!==title.key||
     record.bayKey!==row.bay_key||record.scope!==scope||record.parkedWorldMs!==row.world_ms||
     record.clockRevision!==auth.clock.revision||record.worldVersion!==auth.world.version)
   return deny('no-verified-departure');
  const {frames}=record;
  if(!Array.isArray(frames)||frames.length<3||frames.length>8||frames.some(p=>!pos(p)||!time(p.worldMs)||p.driver!==actor))
   return deny('incomplete-departure');
  const first=frames[0],last=frames.at(-1);
  if(requireMotionOwner&&(
    record.source!=='isolated-authoritative-drive-departure-v1'||record.clearance!=='committed-swept-movement-v1'||
    record.cid!==me.cid||record.generation!==me.generation||!time(me.generation)||me.generation===0||
    record.worldEpoch!==epochKey||record.vehicleInstanceId!==me.caravan.vehicleInstanceId||
    !time(record.driveControlRevision)||!frames.every((p,i)=>p.level==='surface'&&
      p.vehicleInstanceId===record.vehicleInstanceId&&p.driveControlRevision===record.driveControlRevision&&
      time(p.motionMs)&&time(p.frameRevision)&&(i===0||p.motionMs>frames[i-1].motionMs&&p.frameRevision>frames[i-1].frameRevision))||
    last.motionMs>auth.clock.motionMs||auth.clock.motionMs-first.motionMs>2500))
   return deny('no-same-instance-clear-departure');
  if(Math.hypot(first.x-row.x,first.y-row.y)>1||Math.abs(angle(first.heading,row.heading))>.02||
    first.worldMs<=row.world_ms||last.worldMs>auth.clock.worldMs||!requireMotionOwner&&auth.clock.worldMs-first.worldMs>MAX_WORLD_AGE||
    frames.some((p,i)=>i&&p.worldMs<=frames[i-1].worldMs))return deny('departure-not-current');
  const bay=chooseRegisteredDepotBay(world,title);
  if(!bay.ok||bay.pickup.key!==row.bay_key)return deny('no-certified-bay');
  const shape=fleet[title.model][4],model=models[shape],clear=endAccess(world,model),body=actualBody(shape);
  if(!clear(first.x,first.y,first.heading)||frames.some((p,i)=>i&&!sweptDriveGround(frames[i-1],p,clear))||
    stationaryRoadOverlap(body(last),recordedBox(bay.pickup,bay.pickup.length/2+2,bay.pickup.width/2+2)))
   return deny('vehicle-not-clear-of-bay');
  const fresh=await readAuthority(env,actor);
  if(!fresh.ok||fresh.clock.paused||(requireMotionOwner?!modernClock(fresh.clock):fresh.clock.rate!==50)||
     fresh.clock.revision!==auth.clock.revision||fresh.clock.worldMs<auth.clock.worldMs||
     (requireMotionOwner?fresh.clock.motionMs<auth.clock.motionMs||
      fresh.clock.motionMs-first.motionMs>2500:fresh.clock.worldMs-first.worldMs>MAX_WORLD_AGE)||
     fresh.world.version!==auth.world.version||
     activeDepotTitle({me,now:fresh.clock.worldMs},()=>true)?.key!==title.key)return deny('authority-changed');
  const result=await db.prepare(`UPDATE world63_parked_pose_fixture SET occupied=0, world_ms=?, record_version=?
    WHERE actor=? AND scope=? AND title_key=? AND epoch_key=? AND bay_key=? AND occupied=1 AND world_ms=?
    AND EXISTS(SELECT 1 FROM society_entities p JOIN society_world w ON w.singleton=1
      WHERE p.kind='people' AND p.entity_id=? AND p.body=? AND w.version=?)
    AND ${epochPredicate} RETURNING world_ms`).bind(last.worldMs,auth.world.version,actor,scope,durableTitle,
     epochKey,row.bay_key,row.world_ms,actor,person.body,auth.world.version,epoch.request_id,epoch.world_ms).first();
  return result?{ok:true,worldMs:result.world_ms}:deny('replayed-or-authority-changed');
 };
 // Receipt/state alone never proves a physical vehicle has been removed.
 // A retired title can be invisible to this actor while the bay still held.
 // Only the isolated scene authority, corroborated by canonical receipt and
 // person state, can retire the old occupancy. No HTTP binding exists.
 persist.releaseRetired=async function releaseRetired(actor,request){
  if(requireMotionOwner||!id(actor)||!id(request)||typeof observeRetirement!=='function')return deny('no-retirement-provider');
  const auth=await readAuthority(env,actor);
  if(!auth.ok||auth.clock.paused||auth.clock.rate!==50||!time(auth.clock.revision))return deny('clock-unavailable-or-paused');
  const row=await db.prepare(`SELECT p.body,p.revision,r.command,r.version,r.world_ms
    FROM society_entities p JOIN society_receipts r ON p.entity_id=r.actor
    WHERE p.kind='people' AND p.entity_id=? AND r.request_id=?`).bind(actor,request).first();
  if(!row||!time(row.version)||!time(row.revision)||!time(row.world_ms)||row.version<=0||
     row.version>row.revision||row.revision>auth.world.version||row.world_ms>auth.clock.worldMs)
   return deny('no-committed-title-or-life-change');
  let command,me;
  try{command=JSON.parse(row.command);me=JSON.parse(row.body)}catch{return deny('no-committed-title-or-life-change')}
  if(command?.request!==request||!['sellCar','returnCar','continueLife'].includes(command.type))
   return deny('no-committed-title-or-life-change');
  const epoch=await readWorld63Epoch(db);
  if(!epoch||row.world_ms<epoch.world_ms)return deny('no-committed-title-or-life-change');
  const proof=await observeRetirement(request);
  if(!proof||proof.actor!==actor||proof.request!==request||proof.complete!==true||
     proof.status!=='vehicle-removed-by-authority'||proof.receiptVersion!==row.version||
     proof.worldVersion!==auth.world.version||proof.clockRevision!==auth.clock.revision||
     !time(proof.oldGeneration)||proof.oldGeneration<1||!time(proof.vacatedWorldMs)||
     proof.vacatedWorldMs<row.world_ms||proof.vacatedWorldMs>auth.clock.worldMs||
     !id(proof.bayKey)||typeof proof.titleKey!=='string'||proof.titleKey.length>300||!time(proof.parkedWorldMs))
   return deny('no-verified-scene-removal');
  const currentGeneration=me.generation??1;
  if(command.type==='continueLife'?
     currentGeneration!==proof.oldGeneration+1:
     currentGeneration!==proof.oldGeneration||me.caravan?.plate===command.plate)
   return deny('identity-or-title-unchanged');
  let oldTitle;
  try{oldTitle=JSON.parse(proof.titleKey)}catch{return deny('no-verified-scene-removal')}
  if(!Array.isArray(oldTitle)||oldTitle.length!==5||command.type!=='continueLife'&&
     (typeof command.plate!=='string'||oldTitle[3]!==command.plate||
      (command.type==='returnCar')!==(oldTitle[4]!==null)))
   return deny('identity-or-title-unchanged');
  const oldScope=await world63VisualReturnScope(db,actor,{generation:proof.oldGeneration},epoch);
  const fresh=await readAuthority(env,actor);
  if(!oldScope||!fresh.ok||fresh.clock.paused||fresh.clock.rate!==50||fresh.clock.revision!==auth.clock.revision||
     fresh.clock.worldMs<auth.clock.worldMs||fresh.clock.worldMs-proof.vacatedWorldMs>MAX_WORLD_AGE||
     fresh.world.version!==auth.world.version)return deny('authority-changed');
  const found=await db.prepare(`UPDATE world63_parked_pose_fixture SET occupied=0,world_ms=?,record_version=?
    WHERE actor=? AND scope=? AND title_key=? AND epoch_key=? AND bay_key=? AND occupied=1
    AND world_ms=? AND world_ms<? AND record_version<?
    AND EXISTS(SELECT 1 FROM society_entities p JOIN society_world w ON w.singleton=1
      JOIN society_receipts r ON r.actor=p.entity_id
      WHERE p.kind='people' AND p.entity_id=? AND p.revision=? AND p.body=? AND w.version=?
      AND r.request_id=? AND r.version=? AND r.command=? AND r.world_ms=?)
    AND ${epochPredicate} RETURNING world_ms`).bind(proof.vacatedWorldMs,auth.world.version,
     actor,oldScope,proof.titleKey,JSON.stringify([epoch.request_id,epoch.world_ms]),proof.bayKey,
     proof.parkedWorldMs,row.world_ms,row.version,actor,row.revision,row.body,auth.world.version,
     request,row.version,row.command,row.world_ms,epoch.request_id,epoch.world_ms).first();
  return found?{ok:true,worldMs:found.world_ms}:deny('replayed-or-authority-changed');
 };
 return persist;
}
