// Server only. An existing appointment, approved shift, scheduler wave,
// independent owner approval and actual station evidence are distinct.
import {isNationalScheduler} from './world63-national-scheduler.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {createBakeryCommuteOwner,bakeryCommuteAuthority} from './world63-npc-bakery-commute-owner.mjs';

export const nationalWorkDispatchAuthority=Symbol('server-approved work owner handoff only');
const handoff=Symbol('revalidated attendance handoff');
const key=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const flags={authorizesPay:false,authorizesEmployment:false,authorizesMovement:false};
const no=code=>({ok:false,code,...flags});
const time=(a,now)=>Number.isSafeInteger(a.issuedAt)&&Number.isSafeInteger(a.expiresAt)&&a.issuedAt<=now&&now<a.expiresAt;
const identity=['epochId','epochAt','ordinal','cid','generation'];
const assignment=['assignmentId','employerId','sector','roleKey'];

// Pin supplied by an independently authorized workplace, never computed from
// a queue result. This adapter cannot place, walk, reserve, produce or pay.
export function createBakeryDutyOwner(db,options,authority){
 if(authority!==nationalWorkDispatchAuthority||!db?.batch||!Object.isFrozen(options?.pin)||!options?.pin||
  !key(options.ownerId)||typeof options.readApprovedTrip!=='function')return null;
 const {pin,ownerId,readApprovedTrip}=options;
 if(pin.roleKey!=='base:0'||!key(pin.firmKey)||!key(pin.siteId)||!key(pin.subjectHash))return null;
 const owner=createBakeryCommuteOwner(db,{...options,pin},bakeryCommuteAuthority);
 if(!owner)return null;
 return Object.freeze({ownerId,async checkIn(q,approval,permission){
  if(permission!==handoff||approval.ownerId!==ownerId||q.sector!==6||!same(pin,q,['epochId','epochAt','ordinal','roleKey','siteId'])||
   approval.subjectHash!==pin.subjectHash||!key(approval.reservationId)||!key(approval.choiceId))return no('bakery-scope');
  const principal=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  if(!principal.ok||!principal.nativeMarketAccount||!same(principal,q,[...identity,'worldVersion','worldMs','memberRevision'])||
   !same(principal.current.occupation,q,assignment))return no('bakery-account-or-job');
  const {reservationId,choiceId}=approval;
  const job=await db.prepare(`SELECT j.shift_start,j.shift_end,t.approval_digest FROM world63_npc_wage_reservations r
   JOIN world63_formal_job_choice_receipts j ON j.epoch_id=r.epoch_id AND j.epoch_at=r.epoch_at AND j.ordinal=r.ordinal
    AND j.cid=r.cid AND j.generation=r.generation AND j.request_id=r.choice_id AND j.firm_key=r.firm_key
    AND j.site_id=r.site_id AND j.shift_start=r.shift_start AND j.shift_end=r.shift_end AND j.wage_quote=r.amount
   JOIN world63_npc_bakery_commute_trips t ON t.reservation_id=r.reservation_id
   WHERE r.reservation_id=? AND r.choice_id=? AND r.principal_key=? AND r.assignment_id=? AND r.firm_key=? AND r.site_id=?
    AND j.employer_id=? AND j.role_key=? AND j.outcome='candidate-selected'
    AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id)`)
   .bind(reservationId,choiceId,principal.principalKey,q.assignmentId,pin.firmKey,q.siteId,q.employerId,q.roleKey).first();
  const trip=await readApprovedTrip({epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,reservationId});
  // #762 owns the check-in window. An early arrival is usable only
  // when that existing window AND the independent duty approval explicitly
  // cover it. The signed trip and reservation retain their actual shift.
  if(!job||job.shift_start<q.worldMs||job.shift_start>=job.shift_end||job.shift_end!==q.to||
   job.shift_start>q.worldMs&&(approval.allowEarlyCheckIn!==true||approval.checkInFrom!==q.from||
    approval.shiftStart!==job.shift_start||q.from>q.worldMs)||
   trip?.policy?.shiftStart!==job.shift_start||trip.policy.shiftEnd!==job.shift_end||job.approval_digest!==approval.tripDigest||
   trip?.approvalDigest!==job.approval_digest||trip.revoked!==false||!same(trip.policy,q,identity))return no('bakery-reservation-or-trip');
  // The original owner checks the signed route, issuer, current motion head
  // and actual indoor station and performs the atomic receipt/event CAS.
  return owner.attendance({epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,reservationId,choiceId},'on-duty');
 }});
}

export function createNationalWorkDispatch(env,scheduler,options={},authority){
 const db=env?.XILE_DB,{readDutyApproval,verifyDutyApproval,resolveDutyOwner,now=Date.now}=options;
 if(authority!==nationalWorkDispatchAuthority||!isNationalScheduler(scheduler,db)||options.enabled!==true||
  ![readDutyApproval,verifyDutyApproval,resolveDutyOwner,now].every(x=>typeof x==='function'))return null;
 const readMember=q=>readFormalPopMember(db,q,formalPopDurableAuthority);
 async function permit(q,old){
  const a=await readDutyApproval(q);
  if(!a||a.source!=='formal-work-check-in-owner-v1'||!key(a.approvalId)||!key(a.ownerId)||a.revoked!==false||
   !same(a.scope,q,Object.keys(q))||!time(a,now())||old&&!same(a,old,['approvalId','ownerId','issuedAt','expiresAt','tripDigest','subjectHash','choiceId','reservationId','allowEarlyCheckIn','checkInFrom','shiftStart'])||
   await verifyDutyApproval(a,q)!==true||!time(a,now())||a.revoked!==false||options.enabled!==true||env.XILE_DB!==db)return null;
  return Object.freeze({...a,scope:q});
 }
 async function dispatchOne(wave,initial,due,proofs){
  const {epochId,epochAt,worldVersion,processedWorldMs:worldMs}=initial.head;
  const m=await readMember({epochId,epochAt,ordinal:due.ordinal});
  if(!m||m.sourceKind!=='generated-npc'||m.overlayRevision!==due.memberRevision||m.current.lifeState!=='active'||
   m.current.attendance?.duty==='on-duty'||m.current.occupation?.assignmentId!==due.assignmentId)return no('member-changed');
  const q=Object.freeze({...due,...m.current.occupation,epochId,epochAt,worldVersion,worldMs,cid:m.registeredCid,generation:m.registeredGeneration,
   jobId:initial.jobId,originDistrict:initial.originDistrict,waveId:initial.waveId,scopeDigest:wave.scopeDigest,clockRevision:initial.head.clockRevision});
  const a=await permit(q);
  if(!a)return no('independent-approval-required');
  const owner=await resolveDutyOwner(a.ownerId,q);
  if(!owner||owner.ownerId!==a.ownerId||typeof owner.checkIn!=='function')return no('work-owner-unavailable');
  const fresh=await scheduler.readAfterAttendance(wave,proofs);
  if(!fresh.ok||fresh.waveId!==q.waveId||!fresh.dueWork.some(x=>same(x,due,Object.keys(due))))return no('shift-no-longer-due');
  const approved=await permit(q,a);
  if(!approved)return no('approval-changed');
  // Never retry on an ambiguous transport result. Confirm the actual durable
  // attendance and the current wave even if the owner response was lost.
  let response;
  try{response=await owner.checkIn(q,approved,handoff)}catch{}
  const updated=await readMember(q),att=updated?.current.attendance;
  if(!updated||updated.registeredCid!==q.cid||updated.registeredGeneration!==q.generation||updated.overlayRevision!==q.memberRevision+1||
   !same(updated.current.occupation,q,assignment)||att?.duty!=='on-duty'||att.revision!==updated.overlayRevision||
   !same(att,q,['assignmentId','siteId','worldMs'])||!key(att.proofReceipt))return no('attendance-unconfirmed');
  const proof={ordinal:q.ordinal,receiptId:q.receiptId,memberRevision:q.memberRevision,siteId:q.siteId,
   assignmentId:q.assignmentId,proofReceipt:att.proofReceipt};
  proofs.push(proof);
  const after=await scheduler.readAfterAttendance(wave,proofs);
  if(!after.ok||after.waveId!==q.waveId||after.dueWork.some(x=>x.ordinal===q.ordinal)||!await permit(q,a))
   return {...no('recorded-revalidation-failed'),proof};
  return {ok:true,code:'attendance-confirmed',proof,recovered:response?.ok!==true,replayed:response?.replayed===true,...flags};
 }
 // Cursors sign traversal only. Every continuation re-reads the underlying
 // wave and attendance proofs. A server can supply a persistent HMAC key
 // across restarts, otherwise cursors are local to this dispatcher instance.
 let cursorKey=options.cursorKey;
 async function cursorTag(review,position){
  const bytes=new TextEncoder().encode(JSON.stringify(['approved-work-traversal-v1',review.jobId,review.waveId,
   review.originDistrict,position.receiptId,position.ordinal]));
  const mac=await crypto.subtle.sign('HMAC',await cursorKey,bytes);
  return Array.from(new Uint8Array(mac),n=>n.toString(16).padStart(2,'0')).join('');
 }
 let running=false;
 async function run(input,prior=[]){
  if(running||options.enabled!==true||!Array.isArray(input)||input.length<1||input.length>8||!Array.isArray(prior)||prior.length>8)return no('disabled-busy-or-invalid-waves');
  running=true;
  try{
   const waves=structuredClone(input),resume=structuredClone(prior),receipts=[],outcomes=[],failures=[],seen=new Set();
   cursorKey??=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign']);
   if(cursorKey.type!=='secret'||cursorKey.algorithm?.name!=='HMAC'||cursorKey.algorithm.hash?.name!=='SHA-256'||
    !cursorKey.usages?.includes('sign'))return no('cursor-key-unavailable');
   let hasMore=false;
   if(new Set(waves.map(w=>w?.jobId)).size!==waves.length||new Set(resume.map(r=>r?.jobId)).size!==resume.length)
    return no('duplicate-wave');
   for(const wave of waves){
    let review;
    const saved=resume.find(x=>x.jobId===wave?.jobId);
    const proofs=saved?.proofs??[];
    try{review=saved?await scheduler.readAfterAttendance(wave,proofs):await scheduler.readCommitted(wave)}catch{}
    if(!review?.ok){
     failures.push(review?.code??'wave-unavailable');
     if(saved)receipts.push(saved)
     continue;
    }
    if(saved&&saved.waveId!==review.waveId){failures.push('resume-wave-mismatch');continue}
    let cursor=saved?.cursor;
    if(cursor&&(!review.partitions.some(p=>p.receiptId===cursor.receiptId&&p.plans.some(m=>m.ordinal===cursor.ordinal))||
      cursor.tag!==await cursorTag(review,cursor))){
     failures.push('invalid-dispatch-cursor');receipts.push({jobId:review.jobId,waveId:review.waveId,proofs});continue;
    }
    for(const due of review.dueWork.sort((a,b)=>a.ordinal-b.ordinal)){
     if(cursor&&due.ordinal<=cursor.ordinal)continue;
     if(outcomes.length>=16){hasMore=true;break}
     const id=JSON.stringify([review.head.epochId,review.head.epochAt,due.ordinal]);
     if(seen.has(id))continue;
     seen.add(id);
     // Denied and failed attempts also consume a page position, preventing
     // a repeatedly denied prefix from starving the rest of the district.
     cursor={receiptId:due.receiptId,ordinal:due.ordinal};
     let result;
     try{result=await dispatchOne(wave,review,due,proofs)}catch{result=no('owner-or-recheck-unavailable')}
     outcomes.push({originDistrict:review.originDistrict,ordinal:due.ordinal,...result});
    }
    if(cursor)cursor.tag=await cursorTag(review,cursor);
    if(proofs.length||cursor)receipts.push({jobId:review.jobId,waveId:review.waveId,proofs,cursor});
   }
   if(hasMore)failures.push('person-limit');
   else for(const item of receipts)if(!resume.includes(item))delete item.cursor;
   return {receipts,hasMore,ok:!failures.length&&outcomes.every(x=>x.ok),failures,outcomes,confirmed:outcomes.filter(x=>x.ok).length,...flags};
  }catch{return no('invalid-waves')}
  finally{running=false}
 }
 return Object.freeze({run});
}
