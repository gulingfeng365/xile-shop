// #627 future formal reservation owner contract. The currently runnable
// constructor is expressly isolated-only. No production binding or HTTP route.
// No title/permit/payment creation; no new wallet, no mirrored vehicle registry.
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
export const cabOwnerCandidateScope='isolated-cab-owner-reservation-v1';
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:/-]{1,180}$/.test(x);
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const stamps=['epochId','version','worldMs','motionMs'];
const subject=['uid','cid','generation'];
const denied=code=>Object.freeze({ok:false,code,formal:false,paymentAllowed:false,boardAllowed:false});
const allowed=(code,result={})=>Object.freeze({ok:true,code,formal:false,paymentAllowed:false,boardAllowed:false,...result});
const current=(o,h)=>o?.readOnly===true&&same(o,h,stamps)&&key(o.ref)&&int(o.revision,1);
const alive=(x,h)=>int(x.validFrom)&&int(x.validUntil,x.validFrom+1)&&h.worldMs>=x.validFrom&&h.worldMs<x.validUntil;
function actor(a){return key(a?.uid)&&key(a?.cid)&&int(a.generation,1)}
function frame(h){return key(h?.epochId)&&h.epochId.startsWith('synthetic.')&&int(h.version,1)&&int(h.worldMs)&&int(h.motionMs)&&h.paused===false}
export function verifyCabOwnerEvidence(h,b,{passenger,mode,vehicleId}={}){
 // For the candidate all sources MUST be explicitly synthetic, rather than
 // relabeling nonexistent formal registrations as if real. Future formal
 // activation must wire actual owner readers and a single atomic owner fence.
 if(!frame(h)||b?.scope!==cabOwnerCandidateScope||b.synthetic!==true||!actor(passenger)||
    !['taxi','ridehail'].includes(mode)||!vehicleInstanceId(vehicleId))return null;
 const {identity,operator,title,assignment,parking,movement,route}=b;
 if(![identity,operator,title,assignment,parking,movement,route].every(o=>current(o,h)))return null;
 if(identity.source!=='authenticated-passenger-owner'||!same(identity,passenger,subject)||identity.active!==true||identity.inJourney!==false)return null;
 if(operator.source!=='business-licence-owner'||!key(operator.operatorId)||operator.mode!==mode||operator.status!=='active'||!alive(operator,h)||!int(operator.city,0,62))return null;
 if(title.source!=='original-vehicle-title-owner'||title.vehicleId!==vehicleId||title.ownerKind!=='enterprise'||title.ownerId!==operator.operatorId||
    title.city!==operator.city||title.tenure!=='owned'||title.serviceable!==true||title.duplicate!==false||!int(title.seats,1,20))return null;
 if(assignment.source!=='attendance-and-driver-assignment-owner'||assignment.operatorId!==operator.operatorId||assignment.vehicleId!==vehicleId||
    !actor(assignment.driver)||assignment.mode!==mode||assignment.city!==operator.city||assignment.onDuty!==true||assignment.qualified!==true||!alive(assignment,h)||
    assignment.driver.uid===passenger.uid)return null;
 // Same physical vehicle, same exact current geometry context and current
 // motion owner receipt; a registered title/nominal marker isn't a pose.
 if(parking.source!=='parking-owner'||parking.vehicleId!==vehicleId||parking.city!==operator.city||parking.available!==true||
    !key(parking.mapRevision)||!key(parking.spaceRef)||parking.legal!==true)return null;
 if(movement.source!=='dynamic-vehicle-motion-owner'||movement.vehicleId!==vehicleId||movement.operatorId!==operator.operatorId||
    movement.city!==operator.city||movement.mapRevision!==parking.mapRevision||movement.spaceRef!==parking.spaceRef||
    movement.atActualBay!==true||movement.freeSeats<1||movement.freeSeats>title.seats||!int(movement.freeSeats,1,20)||movement.unoccupied!==true||
    !int(movement.sampleMotionMs)||movement.sampleMotionMs!==h.motionMs)return null;
 if(route.source!=='surveyed-current-route-owner'||route.city!==operator.city||route.mapRevision!==parking.mapRevision||
    route.fullHull!==true||route.pickupDoor!==true||route.exitDoor!==true||route.from===route.to||!key(route.from)||!key(route.to))return null;
 return Object.freeze({operatorId:operator.operatorId,operatorLicenceRef:operator.ref,titleRef:title.ref,driverAssignmentRef:assignment.ref,
  parkingRef:parking.ref,movementRef:movement.ref,routeRef:route.ref});
}
const keys=['reservation_id','actor_uid','actor_cid','actor_generation','vehicle_id','mode','operator_id','operator_licence_ref','title_ref','driver_assignment_ref','movement_ref','parking_ref','route_ref','epoch_id','owner_version','created_ms','expires_ms','status'];
// head guard uses the existing world head; isolated marker is a test-only
// value. All actual formal owners must share its eventual CAS fence; a
// cross-database or delayed owner source cannot satisfy that requirement.
const guard=`EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND
 json_extract(body,'$.cabOwnerCandidateScope')=? AND json_extract(body,'$.cabOwnerCandidateEpoch')=? AND
 json_extract(body,'$.now')=? AND json_extract(body,'$.cabOwnerCandidateMotionMs')=? AND
 json_type(body,'$.cabOwnerCandidatePaused')='false')`;
const marker=(h)=>[h.version,cabOwnerCandidateScope,h.epochId,h.worldMs,h.motionMs];
const placeholders=n=>Array(n).fill('?').join(',');
export function openCabOwnerReservationCandidate({scope,db,formalDb,readHead,readAuthority}={}){
 // Never allow same known formal DB object, no mode fallback, no activation.
 // The SQL fixture marker is another independent guard.
 if(scope!==cabOwnerCandidateScope||!db?.prepare||!formalDb||db===formalDb||typeof readHead!=='function'||typeof readAuthority!=='function')throw new Error('isolated candidate only');
 const first=(sql,...args)=>db.prepare(sql).bind(...args).first();
 const currentHead=async()=>{const h=await readHead();return frame(h)?Object.freeze({...h}):null};
 const proof=async h=>await first('SELECT 1 ok WHERE '+guard,...marker(h));
 function match(r,q){return !!r&&r.actor_uid===q.passenger.uid&&r.actor_cid===q.passenger.cid&&r.actor_generation===q.passenger.generation&&r.vehicle_id===q.vehicleId&&r.mode===q.mode}
 // Match all protected references in the same statement as the world
 // fence. A SELECT followed by an unrelated head check can acknowledge a
 // reservation already closed by a concurrent cancellation at that head.
 const exactOwner=`reservation_id=? AND actor_uid=? AND actor_cid=? AND actor_generation=?
  AND vehicle_id=? AND mode=? AND operator_id=? AND operator_licence_ref=? AND title_ref=?
  AND driver_assignment_ref=? AND movement_ref=? AND parking_ref=? AND route_ref=? AND epoch_id=?
  AND status='waiting' AND created_ms<=? AND owner_version<=?`;
 const references=(q,e,h)=>[q.id,q.passenger.uid,q.passenger.cid,q.passenger.generation,q.vehicleId,q.mode,
  e.operatorId,e.operatorLicenceRef,e.titleRef,e.driverAssignmentRef,e.movementRef,e.parkingRef,e.routeRef,h.epochId];
 const checked=(q,e,h)=>[...references(q,e,h),h.motionMs,h.version];
 async function reserve(q){
  q=q&&{...q,passenger:q.passenger&&{...q.passenger}};
  if(!key(q?.id)||!actor(q.passenger)||!vehicleInstanceId(q.vehicleId)||!['taxi','ridehail'].includes(q.mode))return denied('invalid-request');
  try{
   const h=await currentHead();if(!h||!await proof(h))return denied('head-unverified');
   // replay is the same passenger, vehicle, mode-linked route and proof only;
   // closed or expired reservations never appear available automatically.
   const b=await readAuthority({passenger:{...q.passenger},vehicleId:q.vehicleId,mode:q.mode},h);
   const e=verifyCabOwnerEvidence(h,b,q);if(!e)return denied('owner-evidence-unavailable');
   const h2=await currentHead();if(!same(h,h2,stamps))return denied('head-changed');
   const replay=async()=>!!await first(
    'SELECT 1 ok FROM cab_owner_candidate_reservations WHERE '+exactOwner+' AND expires_ms>? AND '+guard,
    ...checked(q,e,h),h.motionMs,...marker(h));
   const old=await first('SELECT 1 ok FROM cab_owner_candidate_reservations WHERE reservation_id=?',q.id);
   if(old)return await replay()?allowed('replayed',{reservationId:q.id}):denied('request-conflict');
   if(!int(h.motionMs+90000))return denied('clock-overflow');
   const values=[...references(q,e,h),h.version,h.motionMs,h.motionMs+90000,'waiting'];
   const r=await first('INSERT OR IGNORE INTO cab_owner_candidate_reservations('+keys.join(',')+') SELECT '+placeholders(values.length)+' WHERE '+guard+' RETURNING reservation_id',...values,...marker(h));
   if(r?.reservation_id===q.id)return allowed('reserved',{reservationId:q.id});
   return await replay()?allowed('replayed',{reservationId:q.id}):denied('conflict-or-head-changed');
  }catch{return denied('candidate-unavailable')}
 }
 async function release(q){
  q=q&&{...q,passenger:q.passenger&&{...q.passenger}};
  if(!key(q?.id)||!actor(q.passenger)||!vehicleInstanceId(q.vehicleId)||!['taxi','ridehail'].includes(q.mode)||!['cancel','expire'].includes(q.op))return denied('invalid-request');
  try{
   const h=await currentHead();if(!h||!await proof(h))return denied('head-unverified');
   const row=await first('SELECT * FROM cab_owner_candidate_reservations WHERE reservation_id=?',q.id);
   if(!match(row,q)||row.epoch_id!==h.epochId||row.status!=='waiting'||(q.op==='expire'&&row.expires_ms>h.motionMs))return denied('reservation-conflict');
   const b=await readAuthority({passenger:{...q.passenger},vehicleId:q.vehicleId,mode:q.mode},h);
   const e=verifyCabOwnerEvidence(h,b,q);
   // No automatic freeing of a possibly moving/occupied or changed-owner car.
   if(!e||e.operatorId!==row.operator_id||e.titleRef!==row.title_ref||e.parkingRef!==row.parking_ref)return denied('owner-reconciliation-required');
   if(!same(h,await currentHead(),stamps))return denied('head-changed');
   const final=q.op==='cancel'?'cancelled':'expired';
   const due=q.op==='expire'?' AND expires_ms<=?':'';
   const r=await first('UPDATE cab_owner_candidate_reservations SET status=? WHERE '+exactOwner+due+' AND '+guard+' RETURNING reservation_id',
    final,...checked(q,e,h),...(due?[h.motionMs]:[]),...marker(h));
   return r?.reservation_id===q.id?allowed(final):denied('conflict-or-head-changed');
  }catch{return denied('candidate-unavailable')}
 }
 // Existing formal society_receipts / bank CAS owns atomic charge + board.
 // Candidate cannot settle independently or mark riding after external debit.
 const board=()=>denied('original-formal-fare-cas-and-board-atomic-connection-required');
 return Object.freeze({reserve,release,board});
}
