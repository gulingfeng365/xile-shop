// Server only. Consume the next approved waypoint, never a client pose.
// Cold resume always reads the actual typed title and the shared live row.
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {verifiedFamilyCabin,verifiedFamilyTurn} from './world63-family-mobility-driving.mjs';
import {familyTrip} from './world63-family-mobility.mjs';
import {registeredParkingMotion} from './world63-vehicle-parking.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {clearVehicleBays} from './world63-family-mobility-bay-fence.mjs';
import {npcScene} from './world63-family-mobility-npc-walk.mjs';
import {crossings,holds,live} from './world63-family-mobility-npc-road-schema.mjs';
import {readNpcRoute,sameParkingPose as isSame,familyNpcDriver,roadFence,guard,first,checksum,safeCode} from './world63-family-mobility-npc-route.mjs';
const keys='world63_family_vehicle_keys_v1',ends='world63_family_vehicle_ends_v1';
const atHead=(db,q)=>first(db,`SELECT * FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=?
 AND subject_kind='generated-npc' AND subject_key=? AND cid=? AND generation=? AND topology_hash=?`,
 q.epochId,q.epochAt,String(q.ordinal),q.cid,q.generation,q.topologyHash);
const body=(m)=>({cid:m.cid,generation:m.generation,ordinal:m.ordinal,revision:m.revision});
const pickup=j=>'vehicle-out-'+j.route;
const park=j=>'vehicle-in-'+j.route;
const motionReceipt=(db,values,digest)=>db.prepare('INSERT INTO world63_formal_motion_receipts VALUES('+
 values.map(()=>'?').join(',')+',?)').bind(...values,digest);
const context=q=>({epochId:q.epochId,epochAt:q.epochAt,topologyHash:q.topologyHash});
const driving=(s,p,seen)=>({...p,room:'street',vehicle:true,driving:true,seen,serverNow:seen,
 style:fleet[s.car.model][4],parkingContext:context(s.q)});
const self=(s,car)=>({...s.v.actor,...body(s.m),caravan:car});
const validTime="CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN ?-50 AND ?+2000";
function frame(s,car,spot,people={}){
 const uid=s.v.principalKey;
 return {family:s.family,owner:s.m,driver:self(s,car),caravan:car,people:{...people,[uid]:self(s,car)},uid,
  world:s.q.map,now:s.q.worldMs,spot,peers:[],kind:'private',licensed:true,
  activity:{purpose:s.row.purpose,destinationBay:s.row.destination}};
}
async function nearby(s,pose){
 const {state,version}=await familyFleetSnapshot(s.db,[s.v.principalKey],[],()=>({spaces:[{pose}]}));
 guard(version===s.q.worldVersion);
 delete state.people[s.v.principalKey];
 for(const d of state.districts)for(const c of d.preowned??[]){
  const p=c.vehicleParking?.pose;
  if(p)guard(Math.hypot(pose.x-p.x,pose.y-p.y)>100,'车行库存在场');
 }
 return state.people;
}
function clear(s,pose){
 const m=models[fleet[s.car.model][4]];
 return clearVehicleBays(s.q,[{pose,radius:Math.ceil(Math.hypot(m[0],m[1])*2+2)}],s.car.vehicleInstanceId);
}
async function holdAtDoor(s){
 const {db,q,row}=s;
 const scene=await npcScene(db,{...q,nowMs:Date.now()});
 const h=await atHead(db,q);
 guard(h?.seq===scene.seq&&h.last_request===scene.lastRequest);
 const old=s.car.vehicleParking.footHead;
 if(old)guard(old.position[0]===h.x&&old.position[1]===h.y&&old.topologyHash===h.topology_hash);
 const id=crypto.randomUUID(),now=Date.now();
 guard(now>h.real_ms);
 const values=[q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,id,h.seq,
  'hold',q.worldVersion,q.worldMs,now,q.topologyHash,h.x,h.y,h.x,h.y,'direction:hold'];
 const digest=await checksum([row.route,...values]),f=roadFence(s);
 await db.batch([
  db.prepare(`INSERT INTO ${holds} VALUES(CASE WHEN (${f.sql}) AND ${validTime} THEN ? END,?,?)`)
   .bind(...f.bind,now,now,id,row.route,digest),motionReceipt(db,values,digest)
 ]);
 const current=await atHead(db,q);
 guard(current?.seq===h.seq+1&&current.last_request===id&&current.x===h.x&&current.y===h.y);
 return current;
}

function transition(s,phase,car,h,step,now){
 const {db,v,q,row}=s;
 const request=phase==='depart'?pickup(row):park(row);
 const f=roadFence(s),space=clear(s,car.vehicleParking.pose);
 return [
  db.prepare(`INSERT INTO ${crossings} VALUES(CASE WHEN (${f.sql}) AND (${space.sql}) THEN ? END,?,?,?,?,?,?,?,?,?,?)`)
   .bind(...f.bind,...space.bind,v.principalKey,request,row.route,phase,v.actorRevision,q.worldVersion,now,
    h.seq,h.last_request,step,JSON.stringify(car.vehicleParking)),
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,0,?,?)')
   .bind(v.principalKey,request,'npc-vehicle-'+phase,q.worldVersion+1,q.worldMs)
 ];
}
function proof(q,v,h,preview=false){
 return {...context(q),actorCid:q.cid,actorGeneration:q.generation,uid:v.principalKey,
  source:preview?'server-owned-motion-preview':'server-owned-motion-receipt',room:'street',position:[h.x,h.y],
  receiptRevision:h.seq,receiptId:h.last_request};
}
// Preflight only. Verify every hull and edge under the original parking
// reducer. Its hypothetical timestamps never enter the live row.
function routeValid(s,car){
 let previous=car.familyTrip.motion;
 for(const point of s.path){
  const distance=verifiedFamilyTurn(previous,point,fleet[car.model][4]);
  guard(distance<=96&&distance>0,'单步路线超出范围');
  const seen=previous.seen+1000;
  const next=registeredParkingMotion(car,s.m,previous,{...driving(s,point,seen),worldMs:s.q.worldMs},s.q.map);
  guard(next?.seen===seen,'规划路线经过不可行驶地面');previous=next;
 }
 guard(isSame(previous.pose,s.right.pose),'路线终点与可停泊位置不一致');
}
async function depart(s){
 const {db,q,v,car,row}=s;
 const p=car.vehicleParking.pose,people=await nearby(s,p);
 const h=await holdAtDoor(s),now=Date.now(),uid=v.principalKey;
 const walk={parkingContext:context(q),serverNow:now,footAuthority:proof(q,v,h),x:h.x,y:h.y,
  vehicle:false,room:'street',seen:h.real_ms};
 const reserved=familyTrip({...frame(s,car,walk,people),request:pickup(row)},'preparePickup');
 const spot={...driving(s,p,now),footAuthority:proof(q,v,h,true)};
 const out=familyTrip({...frame(s,reserved,spot,people),request:pickup(row),
  pickupId:reserved.vehicleParking.pickup.id},'depart');
 const moving=familyTrip(frame(s,out,spot),'motion');
 routeValid(s,moving);
 const binding={...context(q),householdId:q.householdId,id:car.vehicleInstanceId,model:car.model,plate:car.plate,
  purchased:car.purchased,city:car.city,revision:moving.vehicleParking.revision,owner:body(s.m),driver:body(s.m)};
 const detail={binding,trip:moving.familyTrip,leg:0,route:row.route,expires:row.until_ms,previousMotion:null};
 await db.batch([
  ...transition(s,'depart',moving,h,0,now),
  db.prepare(`INSERT INTO ${keys}(owner,request,driver,vehicle_id,binding,expires,consumed) VALUES(?,?,?,?,?,?,?)`)
   .bind(uid,pickup(row),uid,car.vehicleInstanceId,JSON.stringify(binding),row.until_ms,pickup(row)),
  db.prepare(`INSERT INTO ${live} VALUES(?,?,?,?,'driving',0,?)`)
   .bind(car.vehicleInstanceId,uid,uid,pickup(row),JSON.stringify(detail))
 ]);
 return {status:'driving',seq:0,leg:0,pose:p};
}
async function cabin(s){
 const {db,car,v,row}=s;
 const hold=await first(db,`SELECT seq,detail FROM ${live} WHERE vehicle_id=? AND owner=? AND driver=? AND stage='driving'
  AND grant_request=?`,car.vehicleInstanceId,v.principalKey,v.principalKey,pickup(row));
 guard(hold,'缺少在途原车');
 const detail=JSON.parse(hold.detail),b=detail.binding;
 guard(b.id===car.vehicleInstanceId&&b.revision===car.vehicleParking.revision&&b.plate===car.plate&&
  b.driver.cid===v.cid&&b.driver.generation===v.generation&&b.topologyHash===s.q.topologyHash&&
  detail.route===row.route&&Number.isSafeInteger(detail.leg)&&detail.leg>=0&&detail.leg<=s.path.length);
 const current={...car,familyTrip:detail.trip},m=detail.trip.motion;
 const position=detail.leg===0?car.vehicleParking.pose:s.path[detail.leg-1];
 guard(isSame(m.pose,position),'行驶位置无法恢复');
 verifiedFamilyCabin(s.q,current,s.m,m,hold.seq);
 return {car:current,detail,seq:hold.seq,m};
}
async function finish(s,c){
 const {q,v,db,row}=s;
 const people=await nearby(s,c.m.pose);
 const h=await atHead(db,q);
 const now=Date.now();
 guard(h&&now>h.real_ms&&now>=c.m.seen&&now-c.m.seen<=2000);
 const spot={...driving(s,c.m.pose,c.m.seen),serverNow:now};
 const request=park(row);
 const parked=familyTrip({...frame(s,c.car,spot,people),request},'park');
 const parking=parked.vehicleParking;
 guard(parked.lastFamilyTrip?.arrived&&parking.key===s.right.key&&isSame(parking.pose,s.right.pose));
 const values=[q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,request,h.seq,
  'verified-arrival-anchor',q.worldVersion+1,q.worldMs,now,q.topologyHash,h.x,h.y,...parking.footHead.position,request];
 const digest=await checksum([s.row.route,c.seq,...values]);
 const uid=v.principalKey,id=parked.vehicleInstanceId;
 await db.batch([
  ...transition(s,'park',parked,h,c.seq,now),
  motionReceipt(db,values,digest),
  db.prepare(`DELETE FROM ${live} WHERE vehicle_id=? AND owner=? AND driver=? AND grant_request=? AND seq=?`)
   .bind(id,uid,uid,pickup(row),c.seq),
  db.prepare(`INSERT INTO ${ends} VALUES(CASE WHEN NOT EXISTS(SELECT 1 FROM ${live} WHERE vehicle_id=?)
   AND EXISTS(SELECT 1 FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind='generated-npc'
   AND subject_key=? AND last_request=? AND seq=?) THEN ? END,?,?,?,?,?,?)`)
   .bind(id,q.epochId,q.epochAt,String(q.ordinal),request,h.seq+1,uid,request,uid,pickup(row),id,q.worldMs,
    JSON.stringify({trip:parked.lastFamilyTrip,parkingRevision:parking.revision,route:row.route}))
 ]);
 return {status:'parked',arrived:true,seq:c.seq,pose:parking.pose};
}
async function step(s,c){
 const {db,q,car}=s,{m,detail,seq}=c;
 const now=Date.now(),elapsed=now-m.seen,finished=detail.leg===s.path.length;
 const previous={...m.pose,seen:m.seen};
 if(finished&&m.seen-m.stationarySince>=250&&elapsed<=2000)return finish(s,c);
 // Old motion is resumed in place first. No catch-up or skipped points.
 const moving=!finished&&elapsed<=5000;
 const next=moving?s.path[detail.leg]:m.pose;
 const distance=verifiedFamilyTurn(m,next,fleet[car.model][4]);
 const minimum=moving?Math.max(100,Math.ceil(distance*1000/fleet[car.model][1])):250;
 if(elapsed<minimum)return {status:'waiting',seq,leg:detail.leg,pose:m.pose};
 const spot=driving(s,next,now);
 const checked=familyTrip(frame(s,c.car,spot),'motion');
 const updated={...detail,trip:checked.familyTrip,previousMotion:previous,leg:detail.leg+Number(moving)};
 const fence=roadFence(s),space=clear(s,next);
 const after=await first(db,`UPDATE ${live} SET seq=seq+1,detail=?
  WHERE vehicle_id=? AND stage='driving' AND grant_request=? AND driver=? AND owner=? AND seq=?
   AND json_extract(detail,'$.trip.motion.seen')=? AND (${fence.sql}) AND (${space.sql})
   AND ${validTime} RETURNING seq`,
  JSON.stringify(updated),car.vehicleInstanceId,pickup(s.row),s.v.principalKey,s.v.principalKey,seq,m.seen,
  ...fence.bind,...space.bind,now,now);
 guard(after?.seq===seq+1,'位置或路况已变化');
 return {status:moving?'driving':'stationary',seq:after.seq,leg:updated.leg,pose:checked.familyTrip.motion.pose};
}
async function position(env,manifestId,route){
 const s=await readNpcRoute(env,manifestId,route,familyNpcDriver);
 if(s.finished)return {status:'parked',arrived:true};
 if(!s.row.departed)return {status:'ready',seq:-1,pose:s.car.vehicleParking.pose};
 const c=await cabin(s);
 return {status:'driving',seq:c.seq,leg:c.detail.leg,pose:c.m.pose};
}
export function createNpcRoad({manifestId}={},authority){
 if(authority!==familyNpcDriver||!manifestId)return null;
 return Object.freeze({
  current:(env,route)=>position(env,manifestId,route),
  async advance(env,input){
   guard(input&&Object.keys(input).length===2&&safeCode(input.route)&&Number.isSafeInteger(input.seq)&&input.seq>=-1);
   const {route,seq}=input;
   try{
    const s=await readNpcRoute(env,manifestId,route,authority);
    if(s.finished)return {status:'parked',arrived:true,replayed:true};
    if(!s.row.departed){guard(seq===-1);return await depart(s)}
    const c=await cabin(s);
    if(seq<c.seq)return {status:'driving',seq:c.seq,leg:c.detail.leg,pose:c.m.pose,replayed:true};
    guard(c.seq===seq);return await step(s,c);
   }catch(error){
    const prior=await position(env,manifestId,route).catch(()=>null);
    if(prior&&(prior.arrived||prior.seq>seq))return {...prior,replayed:true};
    throw error;
   }
  }
 });
}
