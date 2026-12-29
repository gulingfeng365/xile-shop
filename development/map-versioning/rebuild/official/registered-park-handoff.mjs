// Private bridge between the pre-existing registered parking and map owners.
// Installation is by the shared authenticated Worker only; HTTP bodies never
// contain scene checkpoints, clock values, release pins or positions here.
import {sameRecord as same} from '../json-equal.mjs';
import {readRegisteredParkExit} from './registered-park-exit.mjs';
import {combineStaticMotionFences,staticMotionContextFence} from '../../../society/world63-static-motion-release-adapter.mjs';
const owners=new WeakMap(),ok=n=>Number.isSafeInteger(n)&&n>=0,digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const mapPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function installRegisteredParkMap(db,provider){if(db&&typeof provider==='function')owners.set(db,provider)}
const validClock=c=>c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&ok(c.motionMs)&&ok(c.revision);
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
export async function readReviewedMapParkingFoot(env,user,command,person,clock,nativeContext){
 try{
  if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1'||
    !['preparePickup','depart'].includes(command?.op)||!validClock(clock)||!nativeContext)return null;
  const a=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE),q=nativeContext;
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
  return {proof,fence:combineStaticMotionFences(checkpointFence(ctx,g,expiresAt),staticMotionContextFence(proof))};
 }catch{return null}
}
const equalPoint=(x,y)=>mapPoint(x)&&mapPoint(y)&&x[0]===y[0]&&x[1]===y[1];
// Runs ONLY after original act() has accepted depart/park, before the
// source owner's existing atomic receipt + entity transaction. Absence of
// an eligible map checkpoint does not invent or change a parking grant.
export async function stagedParkingMapWitness(env,user,p,before,command,clock){
 const db=env?.XILE_DB,provider=db&&owners.get(db),car=p?.caravan,after=car?.vehicleParking;
 if(!provider||!car?.vehicleInstanceId||!before||!after||!validClock(clock)||
    command?.type!=='vehicleParking'||!['depart','park'].includes(command.op)||
    !ok(before.revision)||after.revision!==before.revision+1)return null;
 // This optional adapter must never block a legal native parking operation
 // if the map is offline or there is not yet a supported authored save.
 let ctx;try{ctx=await provider(env,user)}catch{return null}
 if(!ctx||!digest(ctx.key)||ctx.scope!==command.scope||p.cid!==ctx.subject.cid||
   (p.generation??1)!==ctx.subject.generation||!ok(ctx.version)||ctx.version<1||
   !digest(ctx.pin?.manifestDigest)||typeof ctx.pin.revision!=='string'||
   !ctx.record?.ground?.pose||ctx.record.transit?.saved||ctx.record.air?.trip||ctx.record.link?.trip)return null;
 const g=ctx.record.ground.pose;
 if(g.scene!=='street'||!mapPoint(g.point)||!ok(g.seq)||!ok(g.motionMs)||g.motionMs>clock.motionMs||!same(g.pin,ctx.pin))return null;
 const {epochId,epochAt}=ctx.subject;
 const identity=h=>h?.epochId===epochId&&h.epochAt===epochAt;
 const fields={v:1,vehicleId:car.vehicleInstanceId,scope:ctx.scope,pin:ctx.pin,groundSeq:g.seq,
  groundMotion:g.motionMs,origin:g.point,epochId,epochAt,clockRevision:clock.revision};
 let target,name,value;
 if(command.op==='depart'){
  const permit=before.pickup,proof=permit?.proof;
  if(after.status!=='driving'||!after.lastPickupProof||permit?.id!==command.pickupId||
    !proof||!['server-owned-parking-foot','server-owned-motion-receipt',reviewedMapFootSource].includes(proof.source)||
    !identity(proof)||proof.uid!==user||proof.actorCid!==p.cid||proof.actorGeneration!==ctx.subject.generation||
    !equalPoint(proof.position,g.point)||!digest(proof.topologyHash)||after.lastPickupProof.receiptId!==proof.receiptId)return null;
  target=after.lastPickupProof;name='mapDeparture';value={...fields,departure:command.request,carRevision:after.revision,
    nativeTopology:proof.topologyHash,motionMs:clock.motionMs};
 }else{
  const dep=before.lastPickupProof?.mapDeparture,h=after.footHead;
  if(before.status!=='driving'||after.status!=='parked'||!dep||!h||h.seq!==0||h.parkingRevision!==after.revision||
     h.receiptId!==command.request||!point(h.position)||!identity(h)||!digest(h.topologyHash)||
     h.topologyHash!==dep.nativeTopology||dep.carRevision!==before.revision||!ok(dep.motionMs)||dep.motionMs>clock.motionMs||
     !Object.keys(fields).every(k=>same(fields[k],dep[k])))return null;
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
 target[name]=structuredClone(value);return fence;
}
export const originalParkStillCurrent=` AND EXISTS(SELECT 1 FROM society_receipts z WHERE z.actor=p.entity_id
 AND z.request_id=json_extract(p.body,'$.caravan.vehicleParking.footHead.receiptId') AND NOT EXISTS
 (SELECT 1 FROM society_receipts n WHERE n.actor=z.actor AND n.version>z.version))`;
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
