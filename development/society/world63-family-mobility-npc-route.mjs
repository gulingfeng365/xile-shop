// Private traffic-owner contract. The request selects a verified activity
// and a previously issued parking right. Only the route provider supplies
// the planned path. A plan has no effect on actual location or attendance.
import {address} from '../../site/city2d-jobs.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {metre} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch-clock.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {staticMotionContextFence} from './world63-static-motion-release-adapter.mjs';
import {familyCivilFence,readFamily} from './world63-family-mobility-roster.mjs';
import {readFamilyLicence,readUsableFamilyParking} from './world63-family-mobility-rights.mjs';
import {familyRightsFence} from './world63-family-mobility-fence.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {routes,crossings,cancellations} from './world63-family-mobility-npc-road-schema.mjs';
export const familyRouteOffice=Symbol('approved NPC physical route owner');
export const familyNpcDriver=Symbol('NPC motion pass');
export const safeCode=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,79}$/.test(x);
export const guard=(v,msg='出行凭证已失效')=>{if(!v)throw Error(msg)};
export const first=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
export const checksum=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(data)))),v=>v.toString(16).padStart(2,'0')).join('');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const match=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
export function sameParkingPose(p,b){
 if(!match(p,b,['x','y']))return false;
 const turn=p.angle-b.angle;
 return Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<1e-6;
}
const validPose=p=>nat(p?.x)&&nat(p.y)&&Number.isFinite(p.angle)&&Math.abs(p.angle)<=Math.PI*2;
const fields=['epochId','epochAt','ordinal','cid','generation'];
export function roadFence(s){
 const {db,family,q,licence,right,v}=s;
 const civil=familyCivilFence(db,family),rights=familyRightsFence(q,right.depot?[licence.evidence]:[licence.evidence,right.ref]);
 const map=staticMotionContextFence(q)??{sql:'1',bind:[]};
 return {sql:`(${civil.sql}) AND (${rights.sql}) AND (${map.sql}) AND EXISTS(
  SELECT 1 FROM society_npc_economic_principals WHERE principal_key=? AND actor_revision=?)`,
 bind:[...civil.bind,...rights.bind,...map.bind,v.principalKey,v.actorRevision]};
}
async function assignment(db,q,v,car,activity,right,family){
 const {purpose,receipt,city,sector,siteId}=activity;
 guard(safeCode(receipt)&&city===right.city&&v.current.attendance?.duty!=='on-duty');
 if(purpose==='parking'){
  if(right.depot){
   const row=await first(db,"SELECT body FROM society_entities WHERE kind='firms' AND entity_id=? AND revision<=?",
    String(city*12+8),q.worldVersion);
   const dealer=JSON.parse(row?.body??'null');
   guard(dealer?.open&&!dealer.sealed&&dealer.city===city&&dealer.sector===8);
  }
  return;
 }
 if(purpose==='home'){
  guard(v.current.homeId===siteId&&safeCode(siteId)&&activity.residenceVerified===true);
  return;
 }
 guard(['work','school','shopping','escort','long-distance'].includes(purpose)&&nat(sector)&&sector<12);
 const firm=city*12+sector,site=address(city,sector);
 guard(site.id===siteId);
 const row=await first(db,"SELECT body FROM society_entities WHERE kind='firms' AND entity_id=? AND revision<=?",
  String(firm),q.worldVersion);
 const employer=JSON.parse(row?.body??'null');
 guard(employer?.open&&!employer.sealed&&employer.city===city&&employer.sector===sector);
 const door=q.map.at(site.i*width,originY(site.j))?.stops?.[siteId];
 guard(door&&Math.hypot(right.pose.x-door[0],right.pose.y-door[1])<=250*metre);
 if(purpose==='work'){
  const job=v.current.occupation,a=v.current.attendance;
  guard(job?.employerId==='formal-unit:'+await checksum([q.epochId,q.epochAt,String(firm)])&&
   job.sector===sector&&job.assignmentId===activity.assignmentId&&a?.assignmentId===job.assignmentId&&
   a.siteId===siteId&&a.duty==='off-duty','原工作岗位已变更');
 }else if(purpose==='school')guard(sector===5);
 else if(purpose==='shopping')guard(sector===6);
 else if(purpose==='escort')guard(family.members.some(m=>m.cid!==v.cid&&m.cid===activity.passengerCid&&
  m.generation===activity.passengerGeneration&&m.lifeState==='active'));
 else guard(nat(activity.originCity)&&activity.originCity<63&&activity.originCity!==city);
}
// Returning to the vehicle's own original dealer uses the same canonical
// loading bay as the initial sale. Its existence never reserves it. Every
// departure, sample and arrival still runs the live collision checks.
function dealerReturn(q,car,activity,destination){
 guard(activity.purpose==='parking'&&activity.city===car.city&&activity.siteId===address(car.city,8).id&&
  safeCode(activity.receipt)&&activity.receptionApproved===true);
 const bay=chooseRegisteredDepotBay(q.map,car).pickup;
 guard(bay&&bay.key===destination);
 const pose={x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading};
 const at=legalRegisteredPark(q.map,car,pose);
 guard(at?.kind==='depot'&&at.key===bay.key);
 return {depot:true,city:car.city,key:bay.key,pose,ref:'depot:'+activity.receipt,until:car.insuredUntil};
}
async function context(env,manifestId,record,activity){
 const db=env.XILE_DB,pin=await readDispatchPin(env,manifestId,familyDispatchAuthority);
 guard(pin&&record.manifestId===manifestId&&match(pin,record,['epochId','epochAt']));
 const {ordinal,householdId}=record;
 const q={...pin,ordinal,householdId,city:activity.city};
 const [topology,v,family]=await Promise.all([readFormalSceneTopology(env,pin,formalMotionContextAuthority),
  readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority),readFamily(db,q)]);
 guard(topology&&v.ok&&v.nativeMarketAccount&&match(v,record,fields)&&match(v,pin,['worldVersion','worldMs']));
 Object.assign(q,topology,{world:topology.map,cid:v.cid,generation:v.generation});
 const m=family?.members.find(m=>m.ordinal===ordinal&&m.cid===v.cid&&m.generation===v.generation);
 const car=v.actor.caravan;
 guard(m&&m.sourceKind==='generated-npc'&&m.lifeState==='active'&&m.age>=18&&car?.vehicleInstanceId===record.vehicleId&&
  privatePassenger(car.model)&&registeredOwner(car)?.role==='own'&&car.condition>0&&car.insuredUntil>pin.worldMs&&
  !v.actor.incident&&!v.actor.suspended&&!v.actor.ride);
 const [licence,right]=await Promise.all([readFamilyLicence(db,q,m),activity.returnToDealer===true?
  dealerReturn(q,car,activity,record.destination):readUsableFamilyParking(db,q,record.destination,car.model)]);
 guard(licence&&right,'驾驶资格或目的停车权不可用');
 return {db,q,v,family,m,car,licence,right,activity};
}
export async function approveNpcRoute(env,manifestId,proof,authority){
 guard(authority===familyRouteOffice&&proof?.verified===true&&proof.consent===true&&proof.trafficApproved===true&&
  safeCode(proof.route)&&proof.activity&&nat(proof.firstMs)&&nat(proof.until)&&proof.until>proof.firstMs&&
  Array.isArray(proof.path)&&proof.path.length>=1&&proof.path.length<=4096);
 const {route,path,activity,firstMs,until}=proof;
 const s=await context(env,manifestId,proof,activity);
 const {db,q,v,car,family,licence,right}=s;
 if(proof.memberRevision!==undefined)guard(v.memberRevision===proof.memberRevision&&v.memberHash===proof.stateHash);
 guard(match(q,proof,['worldMs','worldVersion','topologyHash'])&&q.worldMs<=firstMs&&
  until<=Math.min(car.insuredUntil,right.until,licence.until)&&car.vehicleParking?.status==='parked'&&
  car.vehicleParking.key!==right.key);
 await assignment(db,q,v,car,activity,right,family);
 const itinerary=path.map(p=>{guard(validPose(p));return {x:p.x,y:p.y,angle:Math.atan2(Math.sin(p.angle),Math.cos(p.angle))}});
 guard(sameParkingPose(itinerary.at(-1),right.pose));
 itinerary.at(-1).angle=right.pose.angle;
 const f=roadFence(s);
 const values=[route,v.principalKey,car.vehicleInstanceId,manifestId,family.householdId,q.topologyHash,
  car.vehicleParking.revision,car.vehicleParking.key,right.key,licence.evidence,right.ref,firstMs,until,
  activity.purpose,JSON.stringify(activity),JSON.stringify(itinerary)];
 try{
  const row=await first(db,`INSERT INTO ${routes} VALUES(CASE WHEN ${f.sql} THEN ? END,${values.slice(1).map(()=>'?').join(',')})
   RETURNING route`,...f.bind,...values);
  guard(row);return {ok:true,replayed:false};
 }catch(error){
  const old=await first(db,'SELECT * FROM '+routes+' WHERE route=?',route);
  if(old&&JSON.stringify(Object.values(old))===JSON.stringify(values))return {ok:true,replayed:true};
  throw error;
 }
}
export async function readNpcRoute(env,manifestId,route,authority){
 guard(authority===familyNpcDriver&&safeCode(route));
 const row=await first(env.XILE_DB,`SELECT j.*,p.epoch_id epochId,p.epoch_at epochAt,p.ordinal,p.cid,p.generation,
   j.manifest_id manifestId,j.household_id householdId,j.vehicle_id vehicleId,
   EXISTS(SELECT 1 FROM ${crossings} t WHERE t.route=j.route AND phase='depart') departed,
   EXISTS(SELECT 1 FROM ${crossings} t WHERE t.route=j.route AND phase='park') finished
   FROM ${routes} j JOIN society_npc_economic_principals p ON p.principal_key=j.actor
   WHERE j.route=? AND j.manifest_id=? AND NOT EXISTS(SELECT 1 FROM ${cancellations} c WHERE c.route=j.route)`,route,manifestId);
 guard(row);
 if(row.finished)return {finished:true};
 const s=await context(env,manifestId,row,JSON.parse(row.activity));
 const {q,right,licence,car}=s;
 guard(q.topologyHash===row.topology&&q.worldMs>=row.first_ms);
 if(!row.departed){
  guard(q.worldMs<row.until_ms&&right.ref===row.permit&&licence.evidence===row.licence&&
   car.vehicleParking.key===row.origin&&car.vehicleParking.revision===row.parking_revision);
  await assignment(s.db,q,s.v,car,s.activity,right,s.family);
 }else guard(car.vehicleParking.status==='driving'&&car.vehicleParking.revision===row.parking_revision+1);
 // Once underway, an appointment expiring cannot move or erase the car.
 // The licence and the same legal destination remain mandatory.
 return {...s,row,path:JSON.parse(row.path)};
}

// Withdraw only before departure. An in-flight car stays at its real pose.
export async function cancelNpcRoute(env,manifestId,{route,evidence},authority){
 guard(authority===familyRouteOffice&&safeCode(route)&&safeCode(evidence));
 const db=env.XILE_DB;
 const row=await first(db,`INSERT INTO ${cancellations} SELECT route,? FROM ${routes} j WHERE j.route=? AND manifest_id=?
   AND NOT EXISTS(SELECT 1 FROM ${crossings} WHERE route=j.route)
   AND NOT EXISTS(SELECT 1 FROM ${cancellations} WHERE route=j.route) RETURNING route`,evidence,route,manifestId);
 if(row)return {ok:true,replayed:false};
 guard(await first(db,`SELECT 1 FROM ${cancellations} JOIN ${routes} USING(route)
  WHERE route=? AND evidence=? AND manifest_id=?`,route,evidence,manifestId));
 return {ok:true,replayed:true};
}
