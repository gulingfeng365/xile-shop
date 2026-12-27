// Read/validate a sealed clock-and-attendance ledger for the isolated payroll
// rehearsal. The caller must read records from the trusted shift/service
// owner. No browser-provided samples, supervisor labels, or timer estimates
// are accepted as authority. This module does not implement official capture.
export const payrollEvidenceScope='isolated-world63-payroll-evidence-v1';
export const payrollServiceBySector=Object.freeze({1:'police-case',4:'clinic',5:'lesson',8:'bus-run'});
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const key=v=>typeof v==='string'&&/^[A-Za-z0-9._:-]{1,120}$/.test(v);
const link=['epoch','shiftId','assignmentId','cid','generation','employerId','roleKey','startMs','endMs'];
const identityOk=h=>h&&link.slice(0,7).filter(n=>n!=='generation').every(n=>key(h[n]))&&
 int(h.generation,1)&&(h.employerContractRevision==null||int(h.employerContractRevision,1))&&int(h.startMs)&&int(h.endMs,h.startMs+1)&&h.endMs-h.startMs<=86400000;
// Some legacy, isolated import fixtures have no contract version. When the
// current owner issued one, a record, span or service from another contract
// cannot be reused even if every identity and clock field happens to match.
const same=(a,b)=>Boolean(a&&link.every(k=>a[k]===b[k])&&
 (b.employerContractRevision==null||a.employerContractRevision===b.employerContractRevision));
const fail=reason=>({ok:false,reason,formal:false});
// Exact beginning of an actual checked-in window. Merely being scheduled
// or already on the way is not evidence of a funded start.
export function verifiedIsolatedShiftStart(hold,checkin,now){
 return Boolean(identityOk(hold)&&checkin?.scope===payrollEvidenceScope&&same(checkin,hold)&&
  checkin.source==='isolated-employer-attendance'&&checkin.kind==='confirmed-shift-start'&&
  int(checkin.checkedInAt,hold.startMs,now)&&int(now,hold.startMs,hold.endMs-1)&&
  checkin.confirmedOnDuty===true&&checkin.scheduledOnly===false);
}
// A hold describes the booked job and payee, not evidence of attendance.
// The sealed record's spans are already measured, complete server intervals,
// not two point samples or extrapolation across missing heartbeats.
export function confirmIsolatedFullShift(hold,{record,service=null,now}={}){
 if(!identityOk(hold)||!int(now,hold.endMs))return fail('shift-not-complete-yet');
 if(record?.scope!==payrollEvidenceScope||record.source!=='isolated-attendance-owner'||
    record.kind!=='sealed-work-intervals'||record.immutable!==true||record.formal!==false||
    !same(record,hold)||!key(record.receiptId)||!int(record.sealedAt,hold.endMs,now)||
    !Array.isArray(record.intervals)||!int(record.intervals.length,1,2880))
  return fail('shift-completion-not-confirmed');
 const seen=new Set();
 let cursor=hold.startMs,worldVersion=0,clockRevision=0;
 for(const i of record.intervals){
  if(!key(i?.receiptId)||seen.has(i.receiptId)||!same(i,hold)||i.start!==cursor||
    !int(i.end,cursor+1,hold.endMs)||i.end-i.start>600000||
    !int(i.observedAt,i.end,record.sealedAt)||!int(i.worldVersion,Math.max(1,worldVersion))||
    !int(i.clockRevision,Math.max(1,clockRevision))||i.paused!==false||i.fullCoverage!==true||
    !['confirmed-work',...(hold.paidStandby===true?['confirmed-paid-standby']:[])].includes(i.status))
   return fail('attendance-gap-or-unverified-interval');
  seen.add(i.receiptId);cursor=i.end;worldVersion=i.worldVersion;clockRevision=i.clockRevision;
 }
 if(cursor!==hold.endMs)return fail('attendance-gap-or-unverified-interval');
 if(hold.requiredService!=null){
  const e=service?.verifiedEvent;
  if(service?.scope!==payrollEvidenceScope||service.source!=='isolated-service-owner'||
     service.formal!==false||!same(service,hold)||!key(service.receiptId)||
     e?.ok!==true||e.service!==hold.requiredService||e.completedShift!==false||
     e.payable!==false||!int(e.performedAt,hold.startMs,hold.endMs-1))
   return fail('required-service-event-not-verified');
 }
 return {ok:true,formal:false,completion:{kind:'confirmed-full-shift',receiptId:record.receiptId,
  ...Object.fromEntries(link.map(k=>[k,hold[k]])),elapsedMs:cursor-hold.startMs,completedAt:record.sealedAt,performed:true}};
}

// Optional adapter for an independently recorded D1 duty check-in. It reads
// an isolated persisted historical observation, NEVER current scene presence
// or complete worked hours. Caller supplies scheduled window from the bound
// approved employer; no path converts a service event into a check-in.
export function payrollStartFromD1Observation(assignment,observed,{shiftId,startMs,endMs}={}){
 const a=assignment,o=observed;
 const contractRevision=a?.employerContractRevision??a?.employerRevision;
 const hold={epoch:a?.epoch,assignmentId:a?.assignmentId,shiftId,cid:a?.cid,generation:a?.generation,employerContractRevision:contractRevision,
  employerId:a?.employerId,roleKey:a?.roleKey,startMs,endMs};
 if(!identityOk(hold)||a?.formal!==false||a.active!==true||a.employerOpen!==true||
    o?.scope!=='private-pop-duty-d1-v1'||o.formal!==false||o.epoch!==hold.epoch||
    o.kind!=='checkin'||o.confirmedOnDutyAtCheckIn!==true||o.confirmedOnDuty!==false||o.scheduledOnly!==false||
    o.completedShift!==false||o.payable!==false||o.cid!==hold.cid||o.generation!==hold.generation||
    o.assignmentId!==hold.assignmentId||o.assignmentRevision!==a.assignmentRevision||
    o.employerId!==hold.employerId||o.employerRevision!==contractRevision||o.roleKey!==hold.roleKey||
    o.shiftStart!==startMs||o.checkedInAt!==o.performedAt||!int(o.checkedInAt,startMs,endMs-1)||
    !key(o.proofKey))return null;
 return {...hold,scope:payrollEvidenceScope,source:'isolated-employer-attendance',kind:'confirmed-shift-start',
  checkedInAt:o.checkedInAt,confirmedOnDuty:true,scheduledOnly:false,pastCheckInOnly:true};
}
