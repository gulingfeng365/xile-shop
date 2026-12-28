// Owner-side adapter for #1262. Read-only, no route or default activation.
// Only server-side integration may supply independently authenticated evidence readers.
// Legacy books, model ages, candidate job choices and street encounters are not authority.
import {schoolCapacityScope} from './world63-g07-school-capacity-formal.mjs';
import {readNamedPrimarySchoolMappedCapacity,primarySchoolPlot,primarySchoolIndex} from './world63-g07-school-capacity-read.mjs';
export const namedSchoolAuthorityInstallation=Symbol('named-school-owner-installation');
const room=primarySchoolPlot+':1',seat=room+'/student',teacherDesk=room+'/teacher',service=room+'/service',registration=room+'/registration-staff',regGuardian=room+'/registration-guardian',lessonGuardian=room+'/lesson-guardian';
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>nat(x)&&x>0;
const identity=x=>validId(x?.cid)&&positive(x?.generation);
const same=(a,b)=>identity(a)&&identity(b)&&a.cid===b.cid&&a.generation===b.generation;
const current=x=>identity(x)&&x.deceased!==true&&!['dead','deceased'].includes(x.lifeStatus)&&!['dead','deceased'].includes(x.incident?.stage);
const ageAt=(birth,now)=>{if(!nat(birth)||birth>now)return -1;const b=new Date(birth+28800000),n=new Date(now+28800000);return n.getUTCFullYear()-b.getUTCFullYear()-Number(n.getUTCMonth()<b.getUTCMonth()||n.getUTCMonth()===b.getUTCMonth()&&n.getUTCDate()<b.getUTCDate())};
const snapshot=(p,q)=>p?.school===primarySchoolPlot&&p.worldVersion===q.version&&p.worldMs===q.worldMs;
const source=(p,s,q)=>p?.source===s&&snapshot(p,q);
const exactStation=(p,station)=>p?.room===room&&p.stationId===station;
function location(p,principal,q){return p?.source==='authoritative-school-presence-v1'&&same(p,principal)&&p.worldVersion===q.version&&p.sampleWorldMs===q.worldMs&&p.room===room&&[seat,teacherDesk,service,registration,regGuardian,lessonGuardian].includes(p.stationId)&&Number.isFinite(p.x)&&Number.isFinite(p.y);}
function actualSite(f){
 return f?.sector===5&&f.city===0&&f.closed!==true&&(f.worksite?.plotId===primarySchoolPlot||f.worksite?.siteId===primarySchoolPlot||
 (Array.isArray(f.sites)&&f.sites.some(s=>s?.siteId===primarySchoolPlot||s?.plotId===primarySchoolPlot))||
 (Array.isArray(f.formalPopPosts)&&f.formalPopPosts.some(s=>s?.siteId===primarySchoolPlot)));
}
export async function readNamedSchoolCommittedOwner(db,q){
 if(!db?.prepare||!validId(q?.actor)||!['self','child'].includes(q.person)||q.school!==primarySchoolPlot||!nat(q.version)||!nat(q.worldMs)||q.state?.now!==q.worldMs)return null;
 const row=await db.prepare(`SELECT h.version, e.revision, e.body FROM society_world h JOIN users u ON u.id=? JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 WHERE h.singleton=1 AND h.version=? AND json_extract(h.body,'$.format')=2 AND json_extract(h.body,'$.now')=?`).bind(q.actor,q.version,q.worldMs).first();
 if(!row||!positive(row.revision))return null;
 const person=JSON.parse(row.body),local=q.state.people?.[q.actor];
 if(!current(person)||!same(person,local)||!current(local)||JSON.stringify(person.students?.[q.person]??null)!==JSON.stringify(local.students?.[q.person]??null))return null;
 return {identity:{uid:q.actor,cid:person.cid,generation:person.generation},revision:row.revision,book:person.students?.[q.person]??null};
}
export async function readNamedSchoolCommittedFirm(db,q,firmId){
 if(!validId(firmId))return null;
 const row=await db.prepare(`SELECT e.revision,e.body FROM society_world h JOIN society_entities e ON e.kind='firms' AND e.entity_id=? WHERE h.singleton=1 AND h.version=? AND json_extract(h.body,'$.format')=2 AND json_extract(h.body,'$.now')=?`).bind(firmId,q.version,q.worldMs).first();
 if(!row||!positive(row.revision)||!actualSite(JSON.parse(row.body)))return null;
 return {firmId,revision:row.revision};
}
function staffDuty(d,s,q,firm,kind,position){
 return source(d,'formal-school-duty-owner-v1',q)&&d.kind===kind&&identity(d)&&d.active===true&&d.onDuty===true&&d.qualified===true&&d.firmId===firm.firmId&&d.firmRevision===firm.revision&&validId(d.assignmentId)&&positive(d.assignmentRevision)&&validId(d.shiftId)&&validId(d.receiptId)&&nat(d.startsAt)&&d.startsAt<=q.worldMs&&nat(d.endsAt)&&d.endsAt>q.worldMs&&d.sampleWorldMs===q.worldMs&&d.stationId===position&&location(d.presence,d,q)&&exactStation(d.presence,position)&&source(s,'formal-current-school-employment-owner-v1',q)&&same(s,d)&&s.active===true&&s.qualified===true&&s.sector===5&&s.firmId===firm.firmId&&s.firmRevision===firm.revision&&s.assignmentId===d.assignmentId&&s.assignmentRevision===d.assignmentRevision&&s.shiftId===d.shiftId&&s.roleKey===d.roleKey&&s.siteId===primarySchoolPlot&&(kind==='teacher'?d.roleKey==='extra:primary-teacher':s.registrationAuthorized===true&&d.roleKey==='extra:campus-administrator');
}
// Readers are explicit owner capabilities; no request/body supplied proof is passed through.
// Until the civil birth/guardian/registration/duty/indoor owner exists, leave these absent.
export function createNamedSchoolFormalAuthority({db,map,owners}={},installation){
 return async q=>{
  try{
   if(installation!==namedSchoolAuthorityInstallation||!owners)return null;
   const needed=['capacity','studentIdentity','guardianConsent','staffDuty','currentEmployment','indoorPresence'];
   if(!needed.every(k=>typeof owners[k]==='function'))return null;
   const committed=await readNamedSchoolCommittedOwner(db,q);if(!committed)return null;
   const geometry=readNamedPrimarySchoolMappedCapacity(map);if(!geometry.ok||geometry.mapped.verifiedSeatsLowerBound<1)return null;
   const scope=Object.freeze({actor:q.actor,actorIdentity:Object.freeze({...committed.identity}),person:q.person,school:q.school,version:q.version,worldMs:q.worldMs,operation:q.operation});
   const cap=await owners.capacity(scope);
   if(!source(cap,'formal-named-school-capacity-owner-v1',q)||cap.approved!==true||!validId(cap.receiptId)||!positive(cap.rosterRevision)||!positive(cap.firmRevision)||!Array.isArray(cap.seats)||cap.seats.length!==1||cap.seats[0]!==seat)return null;
   const firm=await readNamedSchoolCommittedFirm(db,q,cap.firmId);if(!firm||firm.revision!==cap.firmRevision)return null;
   const student=await owners.studentIdentity(scope);
   if(!source(student,'formal-school-birth-identity-owner-v1',q)||!current(student)||student.birthVerified!==true||!validId(student.birthReceipt)||student.age!==ageAt(student.birthMs,q.worldMs)||student.age<6||student.age>11||student.schoolCity!==0||student.bookOwnerUid!==q.actor||student.bookPerson!==q.person||q.person==='self'&&!same(student,committed.identity))return null;
   // An existing old book is not a student identity. Retain it only if the durable capacity owner already bound it.
   if(committed.book&&(!q.state.namedPrimarySchoolCapacity?.entries?.some(x=>x.ownerUid===q.actor&&x.person===q.person&&same(x.student,student)&&same(x.actor,committed.identity)&&x.retainedAcademicBook===true)||committed.book.school!==primarySchoolIndex))return null;
   const gc=await owners.guardianConsent(scope,student);
   const {guardian,consent}=gc??{};
   if(!source(gc,'formal-guardian-relation-owner-v1',q)||!current(guardian)||guardian.active!==true||guardian.studentCid!==student.cid||guardian.studentGeneration!==student.generation||!validId(guardian.relationshipReceipt)||q.person==='child'&&!same(guardian,committed.identity)||consent?.source!=='formal-guardian-consent-v1'||consent.school!==primarySchoolPlot||consent.approved!==true||!validId(consent.receiptId)||!same(consent.student,student)||!same(consent.guardian,guardian)||!nat(consent.approvedAt)||consent.approvedAt>q.worldMs||!nat(consent.expiresAt)||consent.expiresAt<=q.worldMs)return null;
   const [studentPresence,actorPresence,teacher,registrar]=await Promise.all([owners.indoorPresence(scope,student),owners.indoorPresence(scope,committed.identity),owners.staffDuty(scope,firm,'teacher'),owners.staffDuty(scope,firm,'registrar')]);
   if(!location(studentPresence,student,q)||!location(actorPresence,committed.identity,q))return null;
   const validDuty=async(d,kind,pos)=>d&&staffDuty(d,await owners.currentEmployment(scope,firm,d,kind),q,firm,kind,pos)?d:null;
   const t=await validDuty(teacher,'teacher',teacherDesk),r=await validDuty(registrar,'registrar',registration);
   if(['enroll','withdraw'].includes(q.operation)?!r:!t)return null;
   // Exact replay of an already committed completion must not require a new
   // interval. This is not an authorization for a new command: the original
   // CAS owner must independently compare the exact persisted receipt binding.
   let replayedCompletion=false,lessonAttendance=null;
   if(q.operation==='complete-lesson'){
    const prior=validId(q.request)?await db.prepare('SELECT actor,request_id,command,delta,version FROM society_receipts WHERE actor=? AND request_id=?').bind(q.actor,q.request).first():null;
    if(prior&&prior.delta===0&&positive(prior.version)&&prior.version<=q.version){
     const wire=JSON.parse(prior.command),b=wire.schoolCapacity;
     replayedCompletion=wire.type==='school'&&wire.op==='complete-lesson'&&wire.person===q.person&&wire.target===primarySchoolIndex&&wire.request===q.request&&b?.scope===schoolCapacityScope&&b.school===q.school&&b.actorUid===q.actor&&b.actorCid===committed.identity.cid&&b.actorGeneration===committed.identity.generation&&b.studentCid===student.cid&&b.studentGeneration===student.generation&&b.guardianCid===guardian.cid&&b.guardianGeneration===guardian.generation;
    }
    if(!replayedCompletion){if(typeof owners.continuousAttendance!=='function')return null;lessonAttendance=await owners.continuousAttendance(scope,student,t);if(!lessonAttendance||lessonAttendance.source!=='formal-school-attendance-owner-v1'||lessonAttendance.confirmed!==true)return null;}
   }
   // Verify snapshot still exists after asynchronous private owner reads.
   const end=await readNamedSchoolCommittedOwner(db,q),endFirm=await readNamedSchoolCommittedFirm(db,q,cap.firmId);
   if(!end||end.revision!==committed.revision||!endFirm||endFirm.revision!==firm.revision)return null;
   return {source:schoolCapacityScope,formal:true,school:q.school,worldVersion:q.version,worldMs:q.worldMs,rosterRevision:cap.rosterRevision,actor:committed.identity,student,guardian,consent,capacityApproved:true,capacityReceipt:cap.receiptId,seats:[seat],studentPresence,actorPresence,teacher:t&&{...t,sampleWorldMs:q.worldMs},registrar:r&&{...r,sampleWorldMs:q.worldMs},lessonAttendance};
  }catch{return null}
 };
}
