// Formal duty extension only. No new command, money, employment status,
// scene or clock. The caller's completed dispatch remains untouched.
import {motionClock,onReturnStreet,policeStation,sameDispatch} from './world63-public-safety-return-walk.mjs';

const natural=n=>Number.isSafeInteger(n) && n>=0;
const request=id=>typeof id==='string' && /^[-a-zA-Z0-9]{8,64}$/.test(id);
const ordered=times=>times.every((t,i)=>natural(t) && (!i || t>=times[i-1]));
const timeline=r=>r && natural(r.number) && r.number>0 && natural(r.city) && r.city<63 &&
  natural(r.role) && r.role<=4 && request(r.resolution) &&
  ordered([r.at,r.dispatchAt,r.departedAt,r.arrivedAt,r.resolvedAt]);
const stages=r=>({number:r.number,city:r.city,role:r.role,at:r.at,dispatchAt:r.dispatchAt,
  departedAt:r.departedAt,arrivedAt:r.arrivedAt,resolvedAt:r.resolvedAt});

// Only a new successful resolveCall can create an anchor on that work
// object. In particular, never infer a return from a historical call.
export function beginPoliceReturn(person,call,spot,clock,city,resolution) {
  const d=call.dispatch;
  if (!motionClock(clock) || d.resolvedAt!==clock.worldMs || d.departure?.revision!==clock.revision ||
      d.departure.motionMs>clock.motionMs || !request(resolution) || !person.work ||
      !Array.isArray(d.actorScope) || spot?.room!=='street') return;
  const anchor={number:call.number,city,role:person.role,at:call.at,dispatchAt:d.dispatchAt,
    departedAt:d.departedAt,arrivedAt:d.arrivedAt,resolvedAt:d.resolvedAt,scope:d.actorScope.slice(),
    until:d.resolvedAt+(d.until-d.dispatchAt),motionMs:clock.motionMs,revision:clock.revision,
    x:spot.x,y:spot.y,resolution};
  if (timeline(anchor) && natural(anchor.until)) person.work.policeReturn=anchor;
}
function current(p,city,now,sameIdentity) {
  const r=p?.work?.policeReturn;
  return city!=null && timeline(r) && r.city===city && p.role===r.role &&
    sameIdentity(p,r.scope) && ordered([r.resolvedAt,now,r.until]) && !p.work.policeDispatch &&
    !(p.work.post?.until>now) ? r : null;
}
function observation(r,spot,now) {
  if (!r || !spot?.policeTrace || spot.vehicle!==0) return null;
  let v;
  try {v=JSON.parse(spot.policeTrace);} catch {return null;}
  return sameDispatch(r,v) && v.seen===spot.seen && natural(v.seen) && spot.room===v.room &&
    v.x===spot.x && v.y===spot.y && ordered([r.resolvedAt,v.worldMs,now]) &&
    ordered([r.motionMs,v.motionMs]) && natural(v.samples) && natural(v.units) ? v : null;
}
export function returningOnFoot(p,city,now,spot,sameIdentity) {
  const anchor=current(p,city,now,sameIdentity);
  const v=observation(anchor,spot,now);
  return !!(v && v.room==='street' && !v.enteredAt && onReturnStreet(anchor,v));
}

// Called by the ordinary foreground heartbeat, only while the original
// shift and role are still eligible. A later shift never inherits a claim.
export function acceptPoliceReturn(p,city,now,spot,clock,proof,sameIdentity) {
  const r=current(p,city,now,sameIdentity);
  const v=observation(r,spot,now);
  if (!v || !motionClock(clock) || clock.worldMs!==now || clock.revision!==v.revision ||
      !ordered([r.resolvedAt,v.enteredAt,v.worldMs]) || v.enteredAt===r.resolvedAt ||
      clock.motionMs<v.motionMs || clock.motionMs-v.motionMs>5000 || !natural(v.streetMs) ||
      v.streetMs<160 || v.streetMs>v.motionMs-r.motionMs || v.samples<2 || v.units<18 ||
      v.units>v.streetMs*0.116+4 || v.room!==policeStation(city)?.room ||
      !request(proof) || proof===r.resolution || p.privatePoliceService?.number===r.number) return;
  // One private receipt, with two keys to existing zero-delta entries. No
  // caller, location history, allocation or bank information is retained.
  p.privatePoliceService={...stages(r),scope:r.scope,resolution:r.resolution,proof,
    samples:v.samples,units:v.units,enteredAt:v.enteredAt,returnedAt:now};
  delete p.work.policeReturn;
}

// Use the original society_guard and writeState batch. If presence changed
// between the pulse read and the transaction, make the version comparison
// fail and let the existing bounded owner retry from a fresh snapshot.
export function guardedReturnPulse(db,actor,command,version,now,spot,record) {
  return db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN EXISTS(
    SELECT 1 FROM society_presence p JOIN society_outfits o USING(actor)
      JOIN society_receipts r ON r.actor=p.actor
    WHERE p.actor=? AND p.room=? AND p.x=? AND p.y=? AND p.vehicle=0 AND p.seen=?
      AND json_extract(o.detail,'$.policeTrace')=?
      AND r.request_id=? AND r.world_ms=? AND r.delta=0 AND r.version<?
      AND json_extract(r.command,'$.type')='legal' AND json_extract(r.command,'$.op')='resolveCall'
      AND json_extract(r.command,'$.request')=r.request_id AND json_extract(r.command,'$.number')=?
    ) THEN ? ELSE 0 END,?)`).bind(actor,command.request,JSON.stringify(command),actor,spot.room,spot.x,spot.y,
      spot.seen,spot.policeTrace,record.resolution,record.resolvedAt,version,record.number,version,now);
}
async function verified(db,id,r) {
  try {
    const rows=(await db.prepare(`SELECT request_id,command,version,world_ms FROM society_receipts
      WHERE actor=? AND delta=0 AND request_id IN (?,?)`).bind(id,r.resolution,r.proof).all()).results;
    const a=rows.find(v=>v.request_id===r.resolution), b=rows.find(v=>v.request_id===r.proof);
    if (rows.length!==2 || a?.world_ms!==r.resolvedAt || b?.world_ms!==r.returnedAt ||
        !(a.version<b.version)) return false;
    const done=JSON.parse(a.command), pulse=JSON.parse(b.command);
    return done.type==='legal' && done.op==='resolveCall' && done.number===r.number &&
      done.request===a.request_id && pulse.type==='pulse' && pulse.request===b.request_id;
  } catch {return false;}
}
export async function policeReturnView(db,p,id,city,now,sameIdentity) {
  const due=current(p,city,now,sameIdentity),r=p?.privatePoliceService;
  const view=due ? {returnAssignment:{number:due.number,city:due.city,resolvedAt:due.resolvedAt,
    stage:'returning'}} : {};
  if (timeline(r) && sameIdentity(p,r.scope) && request(r.proof) && natural(r.samples) && r.samples>=2 &&
      natural(r.units) && r.units>=18 && ordered([r.resolvedAt,r.enteredAt,r.returnedAt,now]) &&
      r.enteredAt>r.resolvedAt && await verified(db,id,r)) {
    view.returnReceipt={...stages(r),stage:'returned',floor:1,enteredAt:r.enteredAt,
      returnedAt:r.returnedAt,streetSamples:r.samples,observedMetres:Math.floor(r.units*10/24)/10,payable:false};
  }
  return view;
}
