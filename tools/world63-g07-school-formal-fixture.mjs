// TEST ONLY. Synthetic data in a disposable Native Workerd D1 with the original society CAS.
import {readState,writeState} from '../development/society/storage.mjs';
import {prepareNamedSchoolCapacityCommand,applyPreparedSchoolCapacityPatch,classifyNamedSchoolCommand,schoolCapacityScope} from '../development/society/world63-g07-school-capacity-formal.mjs';
import {expand} from '../site/city2d-roam.js';import {region,simulate} from '../site/city2d-region.js';
const map=expand(region(simulate(0)),0,()=>{}),school='road-964043736',room=school+':1',seat=room+'/student',service=room+'/service',teacherStation=room+'/teacher';
const response=(x,status=200)=>Response.json(x,{status}),min=60000;
export const start=Date.UTC(2026,11,21,0);
const birth=age=>Date.UTC(2026-age,5,1);
export function initialFixture(){
 const people={},actors={};for(const [uid,age] of [['one',7],['two',9],['three',8],['toddler',4]]){people[uid]={cid:'synthetic-parent-'+uid,generation:1,energy:100};actors[uid]={studentCid:'synthetic-child-'+uid,studentGeneration:1,age,birthMs:birth(age),station:'service',guardianApproved:true,consent:true,attendance:false}}
 return {format:2,now:start,tick:1,people,firms:[],npcs:[],cases:[],projects:[],__fixtureSchool:{actors,teacher:true,registrar:true,stale:false,capacity:true,teacherGeneration:1,teacherAssignmentRevision:1}};
}
function pos(cid,generation,station,version,worldMs){const xy=station==='student'?[193,248]:station==='teacher'?[359,153]:station==='registration-staff'?[420,274]:station==='registration-guardian'?[396,250]:station==='lesson-guardian'?[193,274]:[420,250];return {source:'authoritative-school-presence-v1',cid,generation,room,stationId:room+'/'+station,x:xy[0],y:xy[1],worldVersion:version,sampleWorldMs:worldMs}}
async function authority({state,actor,person,version,worldMs}){
 const f=state.__fixtureSchool,x=f?.actors?.[actor],p=state.people?.[actor];if(!x||!p||person!=='child')return null;
 const student={cid:x.studentCid,generation:x.studentGeneration,age:x.age,birthMs:x.birthMs,bookOwnerUid:actor,bookPerson:'child',schoolCity:0};
 const guardian={cid:p.cid,generation:p.generation,studentCid:student.cid,studentGeneration:student.generation,active:x.guardianApproved,relationshipReceipt:'synthetic-guardian-'+actor};
 const consent={source:'formal-guardian-consent-v1',approved:x.consent,school,receiptId:'synthetic-consent-'+actor,student,guardian,approvedAt:start,expiresAt:start+86400000};
 const on=(kind,active,station,cid,generation,revision)=>({source:'formal-school-duty-owner-v1',kind,school,stationId:room+'/'+station,cid,generation,assignmentId:'synthetic-'+kind+'-assignment',assignmentRevision:revision,shiftId:'synthetic-school-shift',receiptId:'synthetic-'+kind+'-duty-receipt',roleKey:kind==='teacher'?'extra:primary-teacher':'extra:campus-administrator',active,onDuty:active,qualified:active,worldVersion:version,sampleWorldMs:worldMs,startsAt:start,endsAt:start+8*60*min,presence:pos(cid,generation,station,version,worldMs)});
 const teacher=on('teacher',f.teacher,'teacher','synthetic-current-teacher',f.teacherGeneration,f.teacherAssignmentRevision),registrar=on('registrar',f.registrar,'registration-staff','synthetic-current-registrar',1,1);
 const lesson=state.namedPrimarySchoolCapacity?.entries.find(r=>r.student.cid===student.cid&&r.student.generation===student.generation)?.lesson;
 return {source:schoolCapacityScope,formal:true,school,worldVersion:f.stale?version-1:version,worldMs,rosterRevision:1,actor:{uid:actor,cid:p.cid,generation:p.generation},student,guardian,consent,capacityApproved:f.capacity,capacityReceipt:'synthetic-capacity-owner',seats:[seat],studentPresence:pos(student.cid,student.generation,x.station,version,worldMs),actorPresence:pos(p.cid,p.generation,x.station==='student'?'lesson-guardian':'registration-guardian',version,worldMs),teacher,registrar,
  ...(x.attendance&&lesson?{lessonAttendance:{source:'formal-school-attendance-owner-v1',school,seatId:seat,student,teacher,shiftId:teacher.shiftId,assignmentId:teacher.assignmentId,assignmentRevision:teacher.assignmentRevision,startsAt:lesson.startsAt,endsAt:lesson.endsAt,worldVersion:version,confirmed:true,receiptId:'synthetic-attendance-'+actor}}:{})};
}
async function commit(db,state,version,previous,actor,request,command){
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(actor,request,JSON.stringify(command),0,version+1,state.now),...writeState(db,state,version+1,previous)]);
}
async function run(db,actor,command){for(let retry=0;retry<5;retry++){
 const row=await readState(db);if(!row?.state||!row.state.people?.[actor])return response({ok:false,reason:'fixture-auth-required'},403);
 const classification=classifyNamedSchoolCommand(row.state,actor,command);
 if(['legacy-attendance-blocked','capacity-transition-required'].includes(classification))return response({ok:false,reason:classification},409);
 if(classification!=='capacity')return response({ok:false,reason:'fixture-not-capacity'},409);
 const previousReceipt=await db.prepare('SELECT actor,request_id,command,delta,version FROM society_receipts WHERE actor=? AND request_id=?').bind(actor,command.request).first();
 const prepared=await prepareNamedSchoolCapacityCommand(row.state,actor,command,{enabled:true,worldVersion:row.version,readAuthority:authority,map,previousReceipt});
 if(!prepared.ok)return response(prepared,409);if(prepared.replayed)return response({ok:true,replayed:true,view:prepared.view});
 try{applyPreparedSchoolCapacityPatch(row.state,prepared,row.version);await commit(db,row.state,row.version,row.previous,actor,command.request,prepared.receiptCommand);return response({ok:true,replayed:false,view:prepared.view})}catch(e){if(/society_conflict|UNIQUE constraint/.test(e.message))continue;throw e}
 }return response({ok:false,reason:'cas-retry-exhausted'},409)
}
export default {async fetch(req,env){
 const url=new URL(req.url),actor=req.headers.get('x-fixture-actor');if(url.hostname!=='formal-school-fixture.invalid')return response({ok:false},403);
 if(url.pathname==='/fixture/school'&&req.method==='POST')return run(env.XILE_DB,actor,await req.json());
 if(url.pathname==='/fixture/advance'&&req.method==='POST'){
  const a=await req.json(),row=await readState(env.XILE_DB),s=row.state,f=s.__fixtureSchool;
  if(a.now!=null){if(!Number.isSafeInteger(a.now)||a.now<s.now)throw Error('fixture-time');s.now=a.now}
  if(a.actor&&f.actors[a.actor])Object.assign(f.actors[a.actor],a.actorPatch??{});
  if(a.actor&&a.ownerPatch)Object.assign(s.people[a.actor],a.ownerPatch);
  if(a.duty)Object.assign(f,a.duty);
  await commit(env.XILE_DB,s,row.version,row.previous,'fixture-control',crypto.randomUUID(),{fixture:true});return response({ok:true});
 }
 return response({ok:false},404)
}};
