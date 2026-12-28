// #1095: closed-by-default durable named-primary-school contract.
// This is a candidate for the existing processWorld CAS owner, not a deployed route.
// No direct D1 writes, no additional academic or financial ledger, no synthetic fallback.
import {schooling} from './qualifications.mjs';
import {localDay} from '../../site/city2d-leisure.js';
import {readNamedPrimarySchoolMappedCapacity,primarySchoolPlot,primarySchoolIndex} from './world63-g07-school-capacity-read.mjs';
export const schoolCapacityScope='formal-named-school-capacity-v1';
const room=primarySchoolPlot+':1',seatId=room+'/student',teacherStation=room+'/teacher',serviceStation=room+'/service',registrationStation=room+'/registration-staff',registrationGuardian=room+'/registration-guardian',lessonGuardian=room+'/lesson-guardian';
const minute=60000,lessonMinutes=20,operations=new Set(['enroll','start-lesson','complete-lesson','withdraw']);
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0;
const key=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(s);
const commandRequest=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{16,96}$/.test(s);
const same=(a,b)=>a?.cid===b?.cid&&a?.generation===b?.generation;
const identity=x=>x&&key(x.cid)&&positive(x.generation);
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const fail=reason=>({ok:false,reason});
const clone=x=>structuredClone(x);
const near=(p,station,xy)=>p?.room===room&&p.stationId===station&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(p.x-xy[0],p.y-xy[1])<=28;
const ageAt=(birth,now)=>{const b=new Date(birth+8*60*minute),n=new Date(now+8*60*minute);if(!Number.isFinite(b.getTime())||birth>now)return -1;return n.getUTCFullYear()-b.getUTCFullYear()-Number(n.getUTCMonth()<b.getUTCMonth()||n.getUTCMonth()===b.getUTCMonth()&&n.getUTCDate()<b.getUTCDate())};
const dayOpen=now=>{const day=localDay(now),mins=Math.floor((now+8*60*minute)/minute)-day*1440;return [1,2,3,4,5].includes((day+4)%7)&&mins>=480&&mins<960};
const actorPerson=(state,actor,person)=>state.people?.[actor]?.students?.[person];
export function classifyNamedSchoolCommand(state,actor,command){
 if(command?.type!=='school'||!['self','child'].includes(command.person))return 'unrelated';
 const existing=actorPerson(state,actor,command.person);
 // A successful original exam answer can transfer/graduation; the integration owner
 // must atomically release the active seat or keep this transition closed, never bypass.
 if(command.op==='answer'&&existing?.school===primarySchoolIndex&&state.namedPrimarySchoolCapacity?.entries?.some(r=>r.ownerUid===actor&&r.person===command.person&&r.status==='enrolled'))return 'capacity-transition-required';
 if(command.op==='enroll'&&command.target===primarySchoolIndex)return 'capacity';
 if(['attend','start-lesson','complete-lesson','withdraw'].includes(command.op)&&existing?.school===primarySchoolIndex)return command.op==='attend'?'legacy-attendance-blocked':'capacity';
 // The existing model must not bypass capacity on any explicitly named operation.
 if(['start-lesson','complete-lesson','withdraw'].includes(command.op)&&command.target===primarySchoolIndex)return 'capacity';
 return 'unrelated';
}
function exactWire(command){
 if(!plain(command)||command.type!=='school'||!operations.has(command.op)||!['self','child'].includes(command.person)||command.target!==primarySchoolIndex||!commandRequest(command.request)||Object.keys(command).sort().join(',')!=='op,person,request,target,type')return null;
 return {type:'school',op:command.op,person:command.person,target:primarySchoolIndex,request:command.request};
}
function duty(x,proof,kind,station,xy,now){
 return x?.source==='formal-school-duty-owner-v1'&&x.kind===kind&&x.school===primarySchoolPlot&&x.stationId===station&&
  identity(x)&&key(x.roleKey)&&key(x.assignmentId)&&positive(x.assignmentRevision)&&key(x.shiftId)&&key(x.receiptId)&&x.active===true&&x.onDuty===true&&x.qualified===true&&x.worldVersion===proof.worldVersion&&x.sampleWorldMs===now&&
  nat(x.startsAt)&&nat(x.endsAt)&&x.startsAt<=now&&now<x.endsAt&&near(x.presence,station,xy)&&same(x,x.presence)&&
  (kind==='teacher'?x.roleKey==='extra:primary-teacher':x.roleKey==='extra:campus-administrator');
}
function validate(state,actor,wire,ctx){
 const proof=ctx?.proof,owner=state.people?.[actor],now=state.now,version=ctx?.worldVersion;
 if(ctx?.enabled!==true||typeof ctx?.readAuthority!=='function'||!nat(version)||!nat(now)||!owner||!identity(owner)||!proof||proof.source!==schoolCapacityScope||proof.formal!==true||proof.school!==primarySchoolPlot||proof.worldVersion!==version||proof.worldMs!==now||!positive(proof.rosterRevision)||proof.actor?.uid!==actor||!same(proof.actor,owner))return null;
 const student=proof.student,guardian=proof.guardian,consent=proof.consent;
 if(!identity(student)||student.bookOwnerUid!==actor||student.bookPerson!==wire.person||!nat(student.birthMs)||student.age!==ageAt(student.birthMs,now)||student.age<6||student.age>11||student.schoolCity!==0)return null;
 if(wire.person==='self'&&!same(student,owner))return null;
 if(!identity(guardian)||guardian.studentCid!==student.cid||guardian.studentGeneration!==student.generation||guardian.active!==true||!key(guardian.relationshipReceipt))return null;
 if(wire.person==='child'&&!same(guardian,owner))return null;
 if(consent?.source!=='formal-guardian-consent-v1'||consent.approved!==true||!key(consent.receiptId)||consent.school!==primarySchoolPlot||!same(consent.student,student)||!same(consent.guardian,guardian)||!nat(consent.approvedAt)||!nat(consent.expiresAt)||consent.approvedAt>now||consent.expiresAt<=now)return null;
 const geometry=readNamedPrimarySchoolMappedCapacity(ctx.map);
 if(!geometry.ok||geometry.mapped.verifiedSeatsLowerBound<1||!Array.isArray(proof.seats)||proof.seats.length!==1||proof.seats[0]!==seatId||proof.capacityApproved!==true||!key(proof.capacityReceipt))return null;
 const pos=proof.studentPresence;
 if(!same(pos,student)||pos?.source!=='authoritative-school-presence-v1'||pos.worldVersion!==version||pos.sampleWorldMs!==now||
   proof.actorPresence?.source!=='authoritative-school-presence-v1'||!same(proof.actorPresence,owner)||proof.actorPresence.worldVersion!==version||proof.actorPresence.sampleWorldMs!==now)return null;
 return {student,guardian,consent,proof,pos,actorPos:proof.actorPresence,owner,now,version};
}
const subjectKey=s=>s.cid+'@'+s.generation;
function capacityState(state){const s=state.namedPrimarySchoolCapacity;
 if(s==null)return {scope:schoolCapacityScope,school:primarySchoolPlot,sequence:0,entries:[]};
 if(!plain(s)||s.scope!==schoolCapacityScope||s.school!==primarySchoolPlot||!nat(s.sequence)||!Array.isArray(s.entries))throw Error('capacity-state-unverified');
 const ids=new Set(),seats=new Set(),orders=new Set();for(const r of s.entries){if(!identity(r.student)||!identity(r.actor)||!['self','child'].includes(r.person)||!key(r.ownerUid)||!['enrolled','waitlisted','withdrawn'].includes(r.status)||!positive(r.order)||r.order>s.sequence||orders.has(r.order)||ids.has(subjectKey(r.student)))throw Error('capacity-state-unverified');ids.add(subjectKey(r.student));orders.add(r.order);if(r.status==='enrolled'){if(r.retainedAcademicBook!==true||r.seatId!==seatId||seats.has(r.seatId))throw Error('capacity-state-unverified');seats.add(r.seatId)}}
 return clone(s);
}
function owns(row,a,actor,wire){return row.ownerUid===actor&&row.person===wire.person&&same(row.actor,a.owner)}
function receiptBinding(wire,a,actor){return {...wire,schoolCapacity:{scope:schoolCapacityScope,school:primarySchoolPlot,actorUid:actor,actorCid:a.owner.cid,actorGeneration:a.owner.generation,studentCid:a.student.cid,studentGeneration:a.student.generation,guardianCid:a.guardian.cid,guardianGeneration:a.guardian.generation}}}
function rowView(s,row,owner,person){const book=owner.students?.[person];return {scope:schoolCapacityScope,school:primarySchoolPlot,own:row?{status:row.status,mastery:book?.mastery??null,attendance:book?.coursework?.[0]?.attend??0,lessonEndsAt:row.lesson?.endsAt??null}:null,capacity:{approvedSeats:1,enrolled:s.entries.filter(r=>r.status==='enrolled').length,waitlisted:s.entries.filter(r=>r.status==='waitlisted').length}}}
function check(ok,msg){if(!ok)throw Error(msg)}
// The existing processWorld owner must pass the actual readState snapshot, current CAS version
// and an injected authority reader which is itself bound to that same committed version.
// No proof, caller-provided fields, missing role or previous identity can open enrollment.
export async function prepareNamedSchoolCapacityCommand(state,actor,command,ctx={}){
 const wire=exactWire(command);if(!wire||ctx.enabled!==true||typeof ctx.readAuthority!=='function')return fail('school-capacity-closed');
 let a,s;try{
  const proof=await ctx.readAuthority({state,actor,person:wire.person,school:primarySchoolPlot,version:ctx.worldVersion,worldMs:state.now,operation:wire.op,request:wire.request});
  a=validate(state,actor,wire,{...ctx,proof});if(!a)return fail('school-authority-unverified');s=capacityState(state)
 }catch{return fail('school-authority-unverified')}
 const owner=clone(a.owner),id=subjectKey(a.student),index=s.entries.findIndex(r=>subjectKey(r.student)===id);let row=index<0?null:s.entries[index];
 if(row&&!owns(row,a,actor,wire))return fail('enrollment-owner-conflict');
 const binding=receiptBinding(wire,a,actor);
 // Existing receipt comparison is made by processWorld before any modification; stored
 // command is this server-bound internal command, not an untrusted client identity.
 if(ctx.previousReceipt){
  let saved;try{saved=JSON.parse(ctx.previousReceipt.command)}catch{return fail('request-conflict')}
  if(ctx.previousReceipt.actor!==actor||ctx.previousReceipt.request_id!==wire.request||ctx.previousReceipt.delta!==0||!positive(ctx.previousReceipt.version)||ctx.previousReceipt.version>ctx.worldVersion||JSON.stringify(saved)!==JSON.stringify(binding)||!row)return fail('request-conflict');
  return {ok:true,replayed:true,receiptCommand:binding,view:rowView(s,row,owner,wire.person)};
 }
 if(!dayOpen(a.now))return fail('school-closed');
 const teacher=duty(a.proof.teacher,a.proof,'teacher',teacherStation,[359,153],a.now);
 const registrar=duty(a.proof.registrar,a.proof,'registrar',registrationStation,[420,274],a.now);
 const book=owner.students?.[wire.person];
 const nearService=near(a.pos,serviceStation,[420,250])&&(wire.person==='self'?near(a.actorPos,serviceStation,[420,250]):near(a.actorPos,registrationGuardian,[396,250]));
 const nearSeat=near(a.pos,seatId,[193,248])&&(wire.person==='self'?near(a.actorPos,seatId,[193,248]):near(a.actorPos,lessonGuardian,[193,274]));
 if(wire.op==='enroll'||wire.op==='withdraw'){
  if(!nearService||!registrar)return fail('registration-duty-or-presence-unverified');
  if(wire.op==='withdraw'){
   if(!row||!['enrolled','waitlisted'].includes(row.status))return fail('enrollment-required');
   if(row.status==='enrolled'&&(!book||book.school!==primarySchoolIndex))return fail('enrollment-book-unverified');
   row.status='withdrawn';row.lesson=null;row.seatId=null;
  }else{
   if(row?.status==='enrolled')return fail('already-enrolled');
   if(book&&(!row||row.retainedAcademicBook!==true||book.school!==primarySchoolIndex))return fail('legacy-enrollment-review-required');
   if(!row||row.status==='withdrawn'){const next={student:{cid:a.student.cid,generation:a.student.generation},actor:{cid:a.owner.cid,generation:a.owner.generation},ownerUid:actor,person:wire.person,order:++s.sequence,status:'waitlisted',seatId:null,lesson:null,retainedAcademicBook:row?.retainedAcademicBook===true};if(index<0)s.entries.push(next);else s.entries[index]=next;row=next}
   const first=s.entries.filter(r=>r.status==='waitlisted').sort((x,y)=>x.order-y.order)[0];
   if(teacher&&!s.entries.some(r=>r.status==='enrolled')&&first===row){
    if(!book){try{schooling(state,owner,{op:'enroll',person:wire.person,target:primarySchoolIndex},a.pos,check)}catch{return fail('schooling-owner-rejected')}}
    row.status='enrolled';row.seatId=seatId;row.retainedAcademicBook=true;
   }
  }
 }else{
  if(!teacher||!nearSeat)return fail('teaching-duty-or-presence-unverified');
  if(!row||row.status!=='enrolled'||row.seatId!==seatId||book?.school!==primarySchoolIndex||book.graduated||book.finished)return fail('enrollment-book-unverified');
  const day=localDay(a.now);
  if(book.attend===day)return fail('already-attended-today');
  if(wire.op==='start-lesson'){
   if(row.lesson?.day===day)return fail('lesson-in-progress');
   const endsAt=a.now+lessonMinutes*minute;
   if(!dayOpen(endsAt)||a.proof.teacher.endsAt<=endsAt)return fail('insufficient-lesson-time');
   row.lesson={day,startsAt:a.now,endsAt,studentCid:a.student.cid,studentGeneration:a.student.generation,seatId,teacherCid:a.proof.teacher.cid,teacherGeneration:a.proof.teacher.generation,teacherAssignment:a.proof.teacher.assignmentId,assignmentRevision:a.proof.teacher.assignmentRevision,shiftId:a.proof.teacher.shiftId};
  }else{
   const q=row.lesson,t=a.proof.teacher;
   if(q?.day!==day||q.studentCid!==a.student.cid||q.studentGeneration!==a.student.generation||q.seatId!==seatId||q.teacherCid!==t.cid||q.teacherGeneration!==t.generation||q.teacherAssignment!==t.assignmentId||q.assignmentRevision!==t.assignmentRevision||q.shiftId!==t.shiftId||!nat(q.startsAt)||q.endsAt!==q.startsAt+lessonMinutes*minute)return fail('lesson-proof-unverified');
   if(a.now<q.endsAt)return fail('lesson-in-progress');
   const attendance=a.proof.lessonAttendance;
   if(attendance?.source!=='formal-school-attendance-owner-v1'||attendance.school!==primarySchoolPlot||attendance.seatId!==seatId||!same(attendance.student,a.student)||!same(attendance.teacher,t)||attendance.shiftId!==t.shiftId||attendance.assignmentId!==t.assignmentId||attendance.assignmentRevision!==t.assignmentRevision||attendance.startsAt!==q.startsAt||attendance.endsAt!==q.endsAt||attendance.worldVersion!==a.version||attendance.confirmed!==true||!key(attendance.receiptId))return fail('continuous-attendance-unverified');
   try{schooling(state,owner,{op:'attend',person:wire.person},a.pos,check)}catch{return fail('schooling-owner-rejected')}
   row.lesson=null;
  }
 }
 // The one existing world CAS + society_receipts batch is the only allowed committer.
 // No changes are made here to the input state. Caller applies this prepared patch immediately
 // within its existing version-fenced commit; stale version means recompute authority and retry.
 return {ok:true,replayed:false,receiptCommand:binding,patch:{worldVersion:a.version,worldMs:a.now,actor,ownerBefore:JSON.stringify(a.owner),capacityBefore:JSON.stringify(state.namedPrimarySchoolCapacity??null),owner,namedPrimarySchoolCapacity:s},view:rowView(s,row,owner,wire.person)};
}
export function applyPreparedSchoolCapacityPatch(state,prepared,worldVersion){
 const p=prepared?.patch;if(prepared?.ok!==true||prepared.replayed||!p||p.worldVersion!==worldVersion||state.now!==p.worldMs||!same(state.people?.[p.actor],p.owner)||JSON.stringify(state.people[p.actor])!==p.ownerBefore||JSON.stringify(state.namedPrimarySchoolCapacity??null)!==p.capacityBefore)throw Error('school-capacity-cas-required');
 state.people[p.actor]=p.owner;state.namedPrimarySchoolCapacity=p.namedPrimarySchoolCapacity;return state;
}
