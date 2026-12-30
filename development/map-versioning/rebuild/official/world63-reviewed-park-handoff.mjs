// Structural equality for scene snapshots and transport records. This
// contract only admits JSON trees. No node:util flag is needed in Workers.
function sameRecord(a,b) {
 if(Object.is(a,b))return true;
 if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return false;
 const p=Object.getPrototypeOf(a);
 if(p!==Object.getPrototypeOf(b))return false;
 if(Array.isArray(a)){
  if(!Array.isArray(b)||a.length!==b.length)return false;
 }else if(p!==Object.prototype&&p!==null)return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameRecord(a[k],b[k]));
}

const same=sameRecord;

const readRegisteredParkExit=(()=>{
// Private read adapter for the registered-car owner. An asset's parked
// position is not the driver's position. No HTTP route or movement grant.
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>natural(n)&&n>0;
const text=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const digest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const sql=`SELECT p.revision actorRevision,json_extract(p.body,'$.caravan') car,
 r.request_id requestId,r.command command,r.delta delta,r.version eventVersion,r.world_ms worldMs
 FROM society_entities p JOIN society_receipts r ON r.actor=p.entity_id AND
 r.request_id=json_extract(p.body,'$.caravan.vehicleParking.footHead.receiptId')
 WHERE p.kind='people' AND p.entity_id=?1 AND json_extract(p.body,'$.cid')=?2
 AND coalesce(json_extract(p.body,'$.generation'),1)=?3 AND p.revision=?4
 AND NOT EXISTS (SELECT 1 FROM society_receipts n WHERE n.actor=p.entity_id AND n.version>r.version AND (CASE WHEN json_valid(n.command) THEN
 CASE WHEN json_extract(n.command,'$.request')=n.request_id AND n.world_ms>=r.world_ms AND
 ((json_extract(n.command,'$.type')='shop' AND n.delta<0) OR
 (json_extract(n.command,'$.type') IN ('divideMeal','eat','eatServing') AND n.delta=0) OR
 (json_extract(n.command,'$.type')='stride' AND json_type(n.command,'$.run')='false' AND n.delta=0
 AND (SELECT count(*) FROM json_each(n.command))=3)) THEN 0 ELSE 1 END ELSE 1 END)=1)
 LIMIT 1`;
function parsed(raw){try{return JSON.parse(raw)}catch{return null}}
// A caller must already open the authenticated original role. Return only
// that role's last committed *park* egress, and never either the browser's
// position, the vehicle centre, an old egress after an unproved/nonneutral action, a
// rail-origin parking-foot head, a nearby parking bay or an in-motion feed.
async function readRegisteredParkExit(db,actor){
 if(!db?.prepare||!text(actor?.user)||!digest(actor.scope)||!text(actor.cid)||!positive(actor.generation)||
    !text(actor.epochId)||!natural(actor.epochAt)||!positive(actor.revision))return null;
 const row=await db.prepare(sql).bind(actor.user,actor.cid,actor.generation,actor.revision).first();
 if(!row||row.actorRevision!==actor.revision||!positive(row.eventVersion)||row.eventVersion>actor.revision||
    !text(row.requestId)||row.delta!==0||!natural(row.worldMs)||row.worldMs<actor.epochAt)return null;
 const car=parsed(row.car),command=parsed(row.command),p=car?.vehicleParking,h=p?.footHead;
 if(!text(car?.vehicleInstanceId)||!text(car.plate)||!natural(car.purchased)||!natural(car.model)||!natural(car.city)||
    !p||p.status!=='parked'||!['marked-street','depot'].includes(p.kind)||!text(p.key)||p.pickup||
    !positive(p.revision)||p.at!==row.worldMs||h?.seq!==0||!point(h.position)||!natural(h.realMs)||
    h.parkingRevision!==p.revision||h.receiptId!==row.requestId||h.epochId!==actor.epochId||
    h.epochAt!==actor.epochAt||!digest(h.topologyHash)||
    h.title!==JSON.stringify([actor.cid,actor.generation,car.vehicleInstanceId,car.plate,car.purchased,car.model,car.city])||
    command?.type!=='vehicleParking'||command.op!=='park'||command.request!==row.requestId||
    command.scope!==actor.scope||command.plate!==car.plate||command.purchased!==car.purchased)return null;
 // Deliberately not a readArrival() proof: native topology is not the
 // reviewed map pin and a wall timestamp is not its motion clock.
 return {source:'original-registered-parking-egress',receiptId:row.requestId,receiptVersion:row.eventVersion,
   vehicleId:car.vehicleInstanceId,parkingRevision:p.revision,epochId:actor.epochId,epochAt:actor.epochAt,
   topologyHash:h.topologyHash,position:[...h.position],authorizesMapHandoff:false};
}

return readRegisteredParkExit;
})();
// Private bridge between the pre-existing registered parking and map owners.
// Installation is by the shared authenticated Worker only; HTTP bodies never
// contain scene checkpoints, clock values, release pins or positions here.
const owners=new WeakMap(),ok=n=>Number.isSafeInteger(n)&&n>=0,digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const mapPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function installRegisteredParkMap(db,provider){if(db&&typeof provider==='function')owners.set(db,provider)}
const validClock=c=>c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&ok(c.motionMs)&&ok(c.revision);
// Original native ordinary drivers can retain their actual physical
// location without obtaining a parking title, a new entitlement or a
// formal-motion receipt. Every observation comes through the existing
// authenticated presence owner. The private outfit field is not exported.
const nativePositionWindow=5000,nativeArrivalWindow=30000;
const nativePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const nativeParse=s=>{try{return JSON.parse(s??'null')}catch{return null}};
function nativeTitle(car,now,geo){
 return car&&typeof car.plate==='string'&&ok(car.purchased)&&car.purchased<=now&&
   Number.isSafeInteger(car.model)&&geo.fleet[car.model]&&!geo.specialPermit(car.model)&&
   ok(car.condition)&&car.condition>0&&!['wading','stalled','rescue-requested'].includes(car.waterIncident?.stage)&&!car.waterIncident?.recoveryDeparturePending&&
   (car.rentedUntil!==undefined?ok(car.rentedUntil)&&car.rentedUntil>now:ok(car.insuredUntil)&&car.insuredUntil>now)&&
   car.vehicleParking?.status!=='driving'&&!car.vehicleParking?.lastPickupProof?.mapDeparture?
   JSON.stringify([car.vehicleInstanceId??null,car.plate,car.purchased,car.model,car.city,car.rentedUntil??null]):null;
}
function nativeLife(w,own,title){return w&&w.v===1&&w.cid===own.cid&&w.generation===own.generation&&w.title===title&&
  typeof w.cid==='string'&&w.cid.length>0&&Number.isSafeInteger(w.generation)&&w.generation>0&&ok(w.seen)&&
  ok(w.epochAt)&&typeof w.epochId==='string'&&digest(w.pin)&&digest(w.key)&&ok(w.version)&&ok(w.seq)&&nativePoint(w.origin)}
function nativeCarPrevious(w,own,stamp){
 return nativePoint(w.pose)&&w.seen===own.seen&&own.oldRoom==='street'&&own.oldVehicle===1&&
  w.pose[0]===own.oldX&&w.pose[1]===own.oldY&&stamp>=w.seen&&stamp-w.seen<=nativePositionWindow&&Number.isFinite(w.angle);
}
const nearNative=(a,b,t)=>nativePoint(a)&&nativePoint(b)&&Math.hypot(a[0]-b[0],a[1]-b[1])<=t;
function nativeSide(p,heading,foot,geo,style){
 const dim=geo.models[style];
 if(!dim||!nativePoint(p)||!nativePoint(foot)||!Number.isFinite(heading))return false;
 // Verify the actual side-door geometry, not traffic-zoning or bay rights.
 // The preceding server-accepted vehicle observations prove the position;
 // the current point may be on a roadway and must not be rejected for it.
 return !!geo.vehicleDoor({x:p[0],y:p[1],heading},...foot,{halfWidth:dim[1],walkable:()=>true,clear:()=>true});
}
function nativePositionSweep(previous,current,heading,geo,style){
 const dist=Math.hypot(current[0]-previous.pose[0],current[1]-previous.pose[1]);
 const turn=Math.atan2(Math.sin(heading-previous.angle),Math.cos(heading-previous.angle));
 // The original drive solver deliberately bounds a microstep at 40
 // units. A real accepted 240ms heartbeat can contain many microsteps.
 // Validate the whole observed sweep using that same solver, never just
 // its endpoints, without dropping ordinary faster valid driving.
 const count=Math.max(1,Math.ceil(dist/32),Math.ceil(Math.abs(turn)/.8));
 let at={x:previous.pose[0],y:previous.pose[1],heading:previous.angle};
 for(let i=1;i<=count;i++){
  const q=i/count,next={x:previous.pose[0]+(current[0]-previous.pose[0])*q,y:previous.pose[1]+(current[1]-previous.pose[1])*q,heading:previous.angle+turn*q};
  if(!geo.sweptDriveGround(at,next,(x,y,h)=>geo.clearDriveHull(geo.world,geo.models[style],x,y,h)))return false;
  at=next;
 }
 return true;
}
export async function nativePositionObservation(env,user,own,a,detail,stamp,worldMs,geo){
 if(!env||!own||!ok(stamp)||!ok(worldMs)||!geo||!owners.has(env.XILE_DB))return null;
 const rawDrive=nativeParse(own.nativePositionDrive),rawArrival=nativeParse(own.nativePositionArrival);
 const car=nativeParse(own.caravan),title=nativeTitle(car,worldMs,geo),style=geo.fleet[car?.model]?.[4];
 const current=[a.x,a.y];
 if(!nativePoint(current)||a.room!=='street'||!title)return rawDrive||rawArrival?{}:null;
 const nativeVehicle=a.vehicle===true&&a.parkingDriving===true&&detail.style===style&&geo.world;
 if(nativeVehicle){
  if(!Number.isFinite(detail.angle)||!geo.models[style]||!geo.clearDriveHull(geo.world,geo.models[style],...current,detail.angle))return rawDrive||rawArrival?{}:null;
  if(nativeLife(rawDrive,own,title)&&nativeCarPrevious(rawDrive,own,stamp)){
   const d=Math.hypot(current[0]-rawDrive.pose[0],current[1]-rawDrive.pose[1]),elapsed=stamp-rawDrive.seen;
   if(d>Math.min(2400,(geo.fleet[car.model][1]*1.15+20)*elapsed/1000+12)||
     !nativePositionSweep(rawDrive,current,detail.angle,geo,style))return {};
   return {nativePositionDrive:{...rawDrive,pose:current,angle:detail.angle,seen:stamp}};
  }
  // Start only from the actual authenticated signed foot beside this same
  // original ordinary car. A historically observed remote cabin cannot
  // create a driving origin simply by reconnecting its browser.
  if(own.oldRoom!=='street'||own.oldVehicle!==0||!ok(own.seen)||stamp-own.seen<0||stamp-own.seen>nativePositionWindow)return rawDrive||rawArrival?{}:null;
  const ctx=await owners.get(env.XILE_DB)(env,user),g=ctx?.record?.ground?.pose;
  if(!ctx||g?.scene!=='street'||!nativePoint(g.point)||ctx.subject.cid!==own.cid||ctx.subject.generation!==own.generation||
    !digest(ctx.key)||!digest(ctx.pin.manifestDigest)||!ok(ctx.version)||!ok(g.seq)||
    !nearNative(g.point,[own.oldX,own.oldY],2)||!nativeSide(current,detail.angle,g.point,geo,style))return rawDrive||rawArrival?{}:null;
  return {nativePositionDrive:{v:1,cid:ctx.subject.cid,generation:ctx.subject.generation,epochId:ctx.subject.epochId,
    epochAt:ctx.subject.epochAt,pin:ctx.pin.manifestDigest,key:ctx.key,version:ctx.version,seq:g.seq,
    origin:[...g.point],title,pose:current,angle:detail.angle,seen:stamp}};
 }
 if(a.vehicle===true)return rawDrive||rawArrival?{}:null;
 if(nativeLife(rawDrive,own,title)&&nativeCarPrevious(rawDrive,own,stamp)){
  const observed=nativePoint(a.nativeArrivalFoot)?a.nativeArrivalFoot:current;
  if(!nativeSide(rawDrive.pose,rawDrive.angle,observed,geo,style)||
     !nearNative(current,observed,Math.min(160,12+240*(stamp-rawDrive.seen)/1000)))return {};
  return {nativePositionArrival:{...rawDrive,point:[...observed],at:stamp,expires:stamp+nativeArrivalWindow}};
 }
 if(nativeLife(rawArrival,own,title)&&nativePoint(rawArrival.point)&&ok(rawArrival.expires)&&rawArrival.expires>stamp&&own.oldVehicle===0)
   return {nativePositionArrival:rawArrival};
 return rawDrive||rawArrival?{}:null;
}
export async function commitNativePositionObservation(env,user,proof){
 try{
  if(!env||!proof||!nativePoint(proof.point)||!ok(proof.expires)||proof.expires<Date.now())return false;
  const ctx=await owners.get(env.XILE_DB)?.(env,user);
  if(!ctx||ctx.key!==proof.key||ctx.subject.cid!==proof.cid||ctx.subject.generation!==proof.generation||
    ctx.subject.epochId!==proof.epochId||ctx.subject.epochAt!==proof.epochAt||ctx.pin.manifestDigest!==proof.pin)return false;
  // The actual ordinary map owner alone can prove and advance its exact
  // original ground. Do not overwrite a newer owner point from another tab.
  const staged=await ctx.stageNativePositionFoot?.(proof);
  if(!staged)return false;
  const result=await staged.statement.first();
  if(result?.seq!==staged.version)return false;
  await env.XILE_DB.prepare("UPDATE society_outfits SET detail=json_remove(detail,'$.nativePositionArrival') WHERE actor=? AND json_extract(detail,'$.nativePositionArrival')=?")
    .bind(user,JSON.stringify(proof)).run();
  return true;
 }catch{return false}
}
export const reviewedMapFootSource='server-owned-reviewed-map-foot';
function checkpointFence(ctx,g,expiresAt=null){
 return {sql:`EXISTS(SELECT 1 FROM world63_map_journeys_v1 j WHERE j.scope=? AND j.revision=? AND j.seq=?
 AND json_extract(j.state_json,'$.ground.pose.seq')=?
 AND json_extract(j.state_json,'$.ground.pose.motionMs')=?
 AND json_extract(j.state_json,'$.ground.revision')=?
 AND json_extract(j.state_json,'$.ground.pose.scene')='street'
 AND json_extract(j.state_json,'$.ground.pose.point[0]')=?
 AND json_extract(j.state_json,'$.ground.pose.point[1]')=?
 AND json_extract(j.state_json,'$.pin.manifestDigest')=?)`+
 (expiresAt===null?'':" AND CAST(unixepoch('subsec')*1000 AS INTEGER)<=?"),
 bind:[ctx.key,ctx.pin.revision,ctx.version,g.seq,g.motionMs,ctx.record.ground.revision,...g.point,ctx.pin.manifestDigest,...(expiresAt===null?[]:[expiresAt])]};
}
// Exact same approved formal parking scope and original topology. A map
// checkpoint is its own durable record, never a fabricated formal-motion head.
// Separate, revocable ordinary licensed-driver rollout: never grants a formal
// encounter/NPC observer, role, new car, balance or generic location writes.
function reusableRoadside(car,prior){
 const m=prior?.footHead?.mapArrival,d=prior?.lastPickupProof?.mapDeparture,h=prior?.footHead;
 return !!car?.vehicleInstanceId&&prior?.status==='stopped'&&prior.kind==='roadside-stop'&&prior.key===null&&
   !!m&&!!d&&d.signedOrdinaryDriver===true&&m.v===1&&d.v===1&&m.vehicleId===car.vehicleInstanceId&&d.vehicleId===car.vehicleInstanceId&&
   m.departure===d.departure&&m.receiptId===h.receiptId&&m.parkRevision===prior.revision&&h.parkingRevision===prior.revision&&
   h.epochId===m.epochId&&h.epochAt===m.epochAt&&m.scope===d.scope&&same(m.pin,d.pin);
}
const nativePolicyDecision=Symbol('original-licensed-driver-request');
function signedDriverGrant(env,uid,person,finishing=false,prior=person?.caravan?.vehicleParking,recover=false){
 let g;try{g=JSON.parse(env?.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE)}catch{return null}
 const now=Date.now();
 // Server release policy, never a client-supplied subject, coordinate, or credential.
 // The existing native request already authenticates UID and loads this UID's own actor,
 // car title, insurance/lease and permitted model. Both original owners validate and
 // fence these again, including signed scope, active epoch, authoritative point and CAS.
 if(g?.v===2&&Object.keys(g).length===2&&Object.hasOwn(g,'mode')&&
    ['native-licensed-driver-v1','drain-existing-v1'].includes(g.mode)){
  if(typeof uid!=='string'||!uid||typeof person?.cid!=='string'||!person.cid||
     !Number.isSafeInteger(person.generation)||person.generation<1||
     typeof person.caravan?.vehicleInstanceId!=='string'||!person.caravan.vehicleInstanceId||
     typeof person.caravan.plate!=='string'||!person.caravan.plate)return null;
  const v=prior?.lastPickupProof?.mapDeparture;
  if(g.mode==='drain-existing-v1'&&!(finishing&&v?.signedOrdinaryDriver===true&&v.vehicleId===person.caravan.vehicleInstanceId||
    recover&&reusableRoadside(person.caravan,prior)))return null;
  // Short request-local lease only. No public ID, special role, persisted grant or
  // wildcard exists. Issuance is not permission to touch this or another person's car.
  return {[nativePolicyDecision]:true,uid,cid:person.cid,generation:person.generation,expiresAt:now+30000}
 }
 return g&&g.v===1&&(Object.keys(g).length===5||Object.keys(g).length===6&&(finishing&&prior?.lastPickupProof?.mapDeparture?.signedOrdinaryDriver===true&&(g.finishOnly===true||g.retireExisting===true)||recover&&g.retireExisting===true&&reusableRoadside(person?.caravan,prior)))&&typeof uid==='string'&&uid&&g.uid===uid&&
 typeof person?.cid==='string'&&person.cid&&g.cid===person.cid&&Number.isSafeInteger(g.generation)&&g.generation>=1&&g.generation===person.generation&&
 Number.isSafeInteger(g.expiresAt)&&g.expiresAt>now&&g.expiresAt-now<=7200000?g:null
}
export const ordinarySeatRecoveryAvailable=(env,user,person)=>!!signedDriverGrant(env,user,person);
export function mayStopOrdinaryCar(env,user,person){
 const grant=signedDriverGrant(env,user,person,true);
 return !!grant&&person?.caravan?.vehicleParking?.lastPickupProof?.mapDeparture?.signedOrdinaryDriver===true
}
export async function readReviewedMapParkingFoot(env,user,command,person,clock,nativeContext,fenceOps){
 try{
  if(!['preparePickup','depart'].includes(command?.op)||!validClock(clock)||!nativeContext||typeof fenceOps?.combineParkingFences!=='function'||typeof fenceOps?.parkingContextFence!=='function')return null;
  const q=nativeContext,ordinaryGrant=signedDriverGrant(env,user,person,false,person?.caravan?.vehicleParking,true);
  let a=null;try{if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE==='owner-approved-formal-encounter-v1')a=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE)}catch{}
  if(ordinaryGrant)a={uid:user,cid:person.cid,generation:person.generation,epochId:q.epochId,epochAt:q.epochAt,topologyHash:q.topologyHash};
  if(!a)return null;
  if(!digest(q.topologyHash)||a?.uid!==user||q.uid!==user||
    a.cid!==person?.cid||a.cid!==q.actorCid||a.generation!==person?.generation||a.generation!==q.actorGeneration||
    a.epochId!==q.epochId||a.epochAt!==q.epochAt||a.topologyHash!==q.topologyHash||!q.clockRunning)return null;
  const read=owners.get(env.XILE_DB);if(!read)return null;
  const ctx=await read(env,user),g=ctx?.record?.ground?.pose;
  if(!ctx||!digest(ctx.key)||ctx.scope!==command.scope||!ok(ctx.version)||ctx.version<1||
    ctx.subject?.cid!==a.cid||ctx.subject.generation!==a.generation||
    ctx.subject.epochId!==a.epochId||ctx.subject.epochAt!==a.epochAt||
    !digest(ctx.pin?.manifestDigest)||!g||g.scene!=='street'||g.seq<1||!ok(g.seq)||!ok(g.motionMs)||
    g.motionMs>clock.motionMs||ctx.record.ground.revision!==clock.revision||!mapPoint(g.point)||!same(g.pin,ctx.pin)||
    ctx.record.transit?.saved||ctx.record.air?.trip||ctx.record.link?.trip)return null;
  // Bind the actual stored map cursor and point, not a caller-specified ID.
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(
   ['reviewed-map-ground-v1',ctx.key,ctx.pin.manifestDigest,g.seq,g.motionMs,g.point])));
  const receiptId='map-ground:'+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  const expiresAt=command.op==='depart'?person.caravan?.vehicleParking?.pickup?.expiresAtReal:null;
  if(expiresAt!==null&&!ok(expiresAt))return null;
  const proof={source:reviewedMapFootSource,uid:user,actorCid:a.cid,actorGeneration:a.generation,
   room:'street',position:g.point.slice(),epochId:a.epochId,epochAt:a.epochAt,topologyHash:a.topologyHash,
   receiptRevision:g.seq,receiptId,...(q.staticMotionFence?{staticMotionFence:q.staticMotionFence}:{})};
  return {proof,allowSeatedAnchor:!!ordinaryGrant&&command.op==='preparePickup'&&command.resumeSeated===true,fence:fenceOps.combineParkingFences(checkpointFence(ctx,g,ordinaryGrant?Math.min(expiresAt??ordinaryGrant.expiresAt,ordinaryGrant.expiresAt):expiresAt),fenceOps.parkingContextFence(proof))};
 }catch{return null}
}
const equalPoint=(x,y)=>mapPoint(x)&&mapPoint(y)&&x[0]===y[0]&&x[1]===y[1];
// Runs ONLY after original act() has accepted depart/park, before the
// source owner's existing atomic receipt + entity transaction. Absence of
// an eligible map checkpoint does not invent or change a parking grant.
export async function stagedParkingMapWitness(env,user,p,before,command,clock){
 const db=env?.XILE_DB,provider=db&&owners.get(db),car=p?.caravan,after=car?.vehicleParking;
 const ordinaryGrant=signedDriverGrant(env,user,p,command?.op==='park',before,command?.op==='depart');
 // A revoked admission must never complete just the car half of a signed
 // ordinary trip at a marked bay. A bounded same-owner finishOnly grant
 // can drain this existing receipt, but cannot start a new trip.
 if(command?.op==='park'&&before?.lastPickupProof?.mapDeparture?.signedOrdinaryDriver===true&&!ordinaryGrant)
   throw Error('existing ordinary drive requires its active completion scope');
 let approved=null;try{if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE==='owner-approved-formal-encounter-v1')approved=JSON.parse(env?.WORLD63_FORMAL_ENCOUNTER_SCOPE??'null')}catch{}
 let ordinaryEligible=false;
 if(ordinaryGrant){
  const dep=command?.op==='depart'&&before?.pickup?.proof?.source===reviewedMapFootSource?before.pickup.proof:
    command?.op==='park'&&before?.lastPickupProof?.mapDeparture?.signedOrdinaryDriver===true?before.lastPickupProof.mapDeparture:null;
  if(dep){ordinaryEligible=true;approved={uid:user,cid:p.cid,generation:p.generation,epochId:dep.epochId,epochAt:dep.epochAt,topologyHash:dep.nativeTopology??dep.topologyHash}}
 }
 if(after?.status==='stopped'&&!ordinaryEligible)throw Error('ordinary roadside scope not current');
 if(approved?.uid!==user||approved.cid!==p?.cid||approved.generation!==p?.generation||!digest(approved.topologyHash))return null;
 let grant=ordinaryEligible?ordinaryGrant:null;if(!grant)try{grant=JSON.parse(env.WORLD63_ATOMIC_REGISTERED_EGRESS_SCOPE??'null')}catch{}
 const strictAtomic=command?.op==='park'&&!!before?.lastPickupProof?.mapDeparture&&grant&&
  (ordinaryEligible&&grant[nativePolicyDecision]===true||grant.v===1&&(Object.keys(grant).length===5||ordinaryEligible&&Object.keys(grant).length===6&&(grant.finishOnly===true||grant.retireExisting===true)))&&grant.uid===approved.uid&&grant.cid===approved.cid&&grant.generation===approved.generation&&
  Number.isSafeInteger(grant.expiresAt)&&grant.expiresAt>Date.now()&&grant.expiresAt-Date.now()<=7200000;
 // A qualified opt-in trip must not silently fall through to a split write
 // after a conflicting map reread or mixed server module.
 if(after?.status==='stopped'&&!strictAtomic)throw Error('roadside foot needs its original atomic map owner');
 const requiredDeparture=command?.op==='depart'&&ordinaryEligible&&grant?.[nativePolicyDecision]===true;
 const unavailable=()=>{if(strictAtomic||requiredDeparture)throw Error('approved native park map egress unavailable');return null};
 if(!provider||!car?.vehicleInstanceId||!before||!after||!validClock(clock)||
    command?.type!=='vehicleParking'||!['depart','park'].includes(command.op)||
    !ok(before.revision)||after.revision!==before.revision+1)return unavailable();
 // This optional adapter must never block a legal native parking operation
 // if the map is offline or there is not yet a supported authored save.
 let ctx;try{ctx=await provider(env,user)}catch{return unavailable()}
 if(!ctx||!digest(ctx.key)||ctx.scope!==command.scope||p.cid!==ctx.subject.cid||
   (p.generation??1)!==ctx.subject.generation||!ok(ctx.version)||ctx.version<1||
   !digest(ctx.pin?.manifestDigest)||typeof ctx.pin.revision!=='string'||
   !ctx.record?.ground?.pose||ctx.record.transit?.saved||ctx.record.air?.trip||ctx.record.link?.trip)return unavailable();
 const g=ctx.record.ground.pose;
 if(g.scene!=='street'||!mapPoint(g.point)||!ok(g.seq)||!ok(g.motionMs)||g.motionMs>clock.motionMs||!same(g.pin,ctx.pin))return unavailable();
 const {epochId,epochAt}=ctx.subject;
 if(epochId!==approved.epochId||epochAt!==approved.epochAt)return unavailable();
 const identity=h=>h?.epochId===epochId&&h.epochAt===epochAt;
 const fields={v:1,vehicleId:car.vehicleInstanceId,scope:ctx.scope,pin:ctx.pin,groundSeq:g.seq,
  groundMotion:g.motionMs,origin:g.point,epochId,epochAt,clockRevision:clock.revision};
 let target,name,value;
 if(command.op==='depart'){
  const permit=before.pickup,proof=permit?.proof;
  if(after.status!=='driving'||!after.lastPickupProof||permit?.id!==command.pickupId||
    !proof||!['server-owned-parking-foot','server-owned-motion-receipt',reviewedMapFootSource].includes(proof.source)||
    !identity(proof)||proof.uid!==user||proof.actorCid!==p.cid||proof.actorGeneration!==ctx.subject.generation||
    !equalPoint(proof.position,g.point)||proof.topologyHash!==approved.topologyHash||after.lastPickupProof.receiptId!==proof.receiptId)return unavailable();
  target=after.lastPickupProof;name='mapDeparture';value={...fields,departure:command.request,carRevision:after.revision,
    nativeTopology:proof.topologyHash,motionMs:clock.motionMs,...ordinaryEligible?{signedOrdinaryDriver:true}:{}};
 }else{
  const dep=before.lastPickupProof?.mapDeparture,h=after.footHead;
  if(before.status!=='driving'||(after.status!=='parked'&&!(ordinaryEligible&&strictAtomic&&after.status==='stopped'&&after.kind==='roadside-stop'&&after.key===null))||!dep||!h||h.seq!==0||h.parkingRevision!==after.revision||
     h.receiptId!==command.request||!point(h.position)||!identity(h)||h.topologyHash!==approved.topologyHash||
     h.topologyHash!==dep.nativeTopology||dep.carRevision!==before.revision||!ok(dep.motionMs)||dep.motionMs>clock.motionMs||
     !Object.keys(fields).every(k=>same(fields[k],dep[k])))return unavailable();
  target=h;name='mapArrival';value={...fields,departure:dep.departure,departureMotion:dep.motionMs,
    receiptId:command.request,parkRevision:after.revision,nativeTopology:h.topologyHash,motionMs:clock.motionMs};
 }
 // Source receipt insert is subject to this fence INSIDE the original D1
 // transaction; its existing conflict trigger rolls everything back on loss.
 const fence={sql:`EXISTS(SELECT 1 FROM world63_map_journeys_v1 j WHERE j.scope=? AND j.revision=? AND j.seq=?
 AND json_extract(j.state_json,'$.ground.pose.seq')=? AND json_extract(j.state_json,'$.ground.pose.motionMs')=?
 AND json_extract(j.state_json,'$.ground.pose.scene')='street' AND json_extract(j.state_json,'$.ground.pose.point[0]')=?
 AND json_extract(j.state_json,'$.ground.pose.point[1]')=? AND json_extract(j.state_json,'$.pin.manifestDigest')=?)`,
 bind:[ctx.key,ctx.pin.revision,ctx.version,g.seq,g.motionMs,...g.point,ctx.pin.manifestDigest]};
 target[name]=structuredClone(value);
 // The optional rollout is a single owner-approved original test identity.
 // No unauthenticated input, new public right or global production switch.
 if(strictAtomic){
   if(typeof ctx.stageParkFoot!=='function')return unavailable();
   const staged=await ctx.stageParkFoot(target.position,clock,after.status==='stopped'&&ordinaryEligible);
   if(!staged||staged.version!==ctx.version+1||!equalPoint(staged.ground?.pose?.point,target.position))throw Error('approved native park map egress unavailable');
   // This fence is read directly after the prepared original-map UPDATE
   // inside the original parking transaction. A lost CAS makes the original
   // receipt guard abort and rolls back both (there is no half-write).
   return {staged:staged.statement,sql:`changes()=1 AND EXISTS(SELECT 1 FROM world63_map_journeys_v1 j
    WHERE j.scope=? AND j.revision=? AND j.seq=? AND json_extract(j.state_json,'$.pin.manifestDigest')=?
    AND json_extract(j.state_json,'$.ground')=json(?) AND CAST(unixepoch('subsec')*1000 AS INTEGER)<?)`,bind:[ctx.key,ctx.pin.revision,staged.version,
    ctx.pin.manifestDigest,JSON.stringify(staged.ground),grant.expiresAt]};
 }
 return fence;
}
export const originalParkStillCurrent=` AND EXISTS(SELECT 1 FROM society_receipts z WHERE z.actor=p.entity_id
 AND z.request_id=json_extract(p.body,'$.caravan.vehicleParking.footHead.receiptId') AND NOT EXISTS
 (SELECT 1 FROM society_receipts n WHERE n.actor=z.actor AND n.version>z.version AND (CASE WHEN json_valid(n.command) THEN
 CASE WHEN json_extract(n.command,'$.request')=n.request_id AND n.world_ms>=z.world_ms AND
 ((json_extract(n.command,'$.type')='shop' AND n.delta<0) OR
 (json_extract(n.command,'$.type') IN ('divideMeal','eat','eatServing') AND n.delta=0) OR
 (json_extract(n.command,'$.type')='stride' AND json_type(n.command,'$.run')='false' AND n.delta=0
 AND (SELECT count(*) FROM json_each(n.command))=3)) THEN 0 ELSE 1 END ELSE 1 END)=1))`;
// Called only by an original authenticated map owner, not a route returning
// its private evidence. The map owner still verifies the geometrical endpoint.
export async function readParkMapArrival(db,actor,ground,clock){
 if(!validClock(clock)||ground?.scene!=='street')return null;
 const out=await readRegisteredParkExit(db,actor);if(!out)return null;
 const r=await db.prepare(`SELECT json_extract(body,'$.caravan.vehicleParking.footHead.mapArrival') stamp
 FROM society_entities WHERE kind='people' AND entity_id=? AND revision=? AND json_extract(body,'$.cid')=?
 AND json_extract(body,'$.caravan.vehicleParking.footHead.receiptId')=?`).bind(actor.user,actor.revision,actor.cid,out.receiptId).first();
 let m;try{m=JSON.parse(r?.stamp??'null')}catch{return null}
 if(!m||m.v!==1||m.scope!==actor.scope||m.vehicleId!==out.vehicleId||m.parkRevision!==out.parkingRevision||
    m.receiptId!==out.receiptId||typeof m.departure!=='string'||!m.departure||m.departure===out.receiptId||
    m.nativeTopology!==out.topologyHash||m.epochId!==actor.epochId||m.epochAt!==actor.epochAt||
    m.clockRevision!==clock.revision||!same(m.pin,ground.pin)||m.groundSeq!==ground.seq||
    m.groundMotion!==ground.motionMs||!equalPoint(m.origin,ground.point)||!ok(m.departureMotion)||
    !ok(m.motionMs)||ground.motionMs>m.departureMotion||m.departureMotion>m.motionMs||m.motionMs>clock.motionMs)return null;
 return {verified:true,scope:actor.scope,subject:{cid:actor.cid,generation:actor.generation,epochId:actor.epochId,epochAt:actor.epochAt},
   pin:m.pin,fromSeq:m.groundSeq,motionMs:m.motionMs,position:out.position,receiptId:out.receiptId};
}
