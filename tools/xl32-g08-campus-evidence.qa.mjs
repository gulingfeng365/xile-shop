// Additional assertions on the existing walked commute and actual course,
// without bootstrapping a second appointment or creating synthetic grades.
import assert from 'node:assert/strict';
import {readCampusEvidence} from '../development/society/world63-academic-service-campus-evidence.mjs';

export async function verifyCampusEvidence(f,workplaces,view){
 const {scope,map,site,slot,pupil,one}=f,db=f.f.db;
 const {learner:l,attendance}=await f.scene();
 const grant=(h,target)=>({...h,...target,id:l.id,cid:l.cid,generation:l.generation,enrollmentProof:l.enrollmentProof,
  revision:1,approved:true,formal:false,synthetic:true,guardianApproved:l.guardian?.approved===true,
  guardianReceipt:l.guardian?.receipt,guardianExpiresAt:l.guardian?.expiresAt,
  receipt:'review-'+l.id,expiresAt:h.worldMs+60000});
 const arrival={...l,receiptId:l.arrivalReceipt,station:site.student.id,at:pupil.arrivedAt,immutable:true};
 const readSceneArchive=async(h,want)=>{
  assert.equal(h.epochId,scope.epoch);assert.equal(want.id,l.id);assert.equal(want.receipt,arrival.receiptId);
  assert.equal(want.slot,slot.id);assert.deepEqual(want.intervals,attendance.map(s=>s.receiptId));
  return {arrival,attendance};
 };
 const read=(extra={})=>readCampusEvidence({db,scope,map,slotId:slot.id,workplaces,
  readPermit:grant,readSceneArchive,purpose:'school-record',...extra});
 const snapshot=()=>one(`SELECT world_version,scene_rev,world_ms,motion_ms,
  (SELECT revision FROM pop_pilot_economy_head) econ,(SELECT revision FROM pop_pilot_campus_slot) school,
  (SELECT count(*) FROM pop_pilot_duty_receipt) duty,(SELECT count(*) FROM pop_pilot_campus_receipt) actions,
  (SELECT count(*) FROM pop_pilot_scene_receipts) motion FROM pop_pilot_duty_head`);
 const before=await snapshot(),r=await read();
 assert.ok(r);assert.equal(r.course.minutes,site.minutes);assert.equal(r.course.kind,site.kind);
 assert.equal(r.scene.instructor.checkIn,'campus-checkin');assert.equal(r.scene.instructor.duty,'campus-first-lesson');
 assert.equal(r.scene.learner.arrival,arrival.receiptId);assert.equal(r.scene.intervals.length,attendance.length);
 assert.equal(attendance.reduce((ms,v)=>ms+v.endMs-v.startMs,0),site.minutes*60000);
 assert.equal(r.scene.instructor.station,site.staff.id);assert.equal(r.scene.learner.station,site.student.id);
 assert.equal(r.grantsJob||r.grantsLicense||r.grantsExperience||r.formal||r.payable,false);
 assert.equal(r.paid,0);assert.equal(Object.isFrozen(r.scene.intervals),true);
 assert.equal(/"answer"|"question"|homePlotId|guardian|enrollmentProof|salary/.test(JSON.stringify(r)),false);
 f.f.open?.();assert.deepEqual(await read(),r);
 const practice=await read({purpose:'internship-review'}),qualification=await read({purpose:'qualification-review'});
 assert.equal(!!practice,site.major!=null);assert.equal(!!qualification,view.graduated);
 if(practice){
  assert.equal(practice.practice.grade,100);assert.equal(practice.practice.subject,site.major);
  assert.equal(practice.practice.supervisorDuty,r.scene.instructor.duty);
  assert.notEqual(practice.practice.opened,practice.practice.completed);
 }
 if(qualification){
  assert.equal(qualification.qualification.score,view.eligibility.score);
  assert.equal(qualification.qualification.completed,r.course.completed);
 }
 for(const change of [{approved:false},{formal:true},{synthetic:false},{generation:18},{id:'other'},{cid:'other'},
  {enrollmentProof:'other'},{sceneRevision:0},{slot:'other'},{purpose:'qualification-review'},{expiresAt:0},
  ...l.age<18?[{guardianApproved:false},{guardianExpiresAt:0},{guardianReceipt:''}]:[]]){
  assert.equal(await read({readPermit:(h,t)=>({...grant(h,t),...change})}),null);
 }
 let n=0;
 assert.equal(await read({readPermit:(h,t)=>({...grant(h,t),revision:++n})}),null);assert.equal(n,2);
 for(const change of [{x:l.x+1},{station:site.staff.id},{age:l.age<18?18:17},{epochId:'other'},
  {at:slot.startMs+1},{receiptId:'other'},{immutable:false},...l.age<18?[{guardian:null}]:[]]){
  assert.equal(await read({readSceneArchive:()=>({arrival:{...arrival,...change},attendance})}),null);
 }
 assert.equal(await read({readSceneArchive:()=>({arrival,attendance:attendance.slice(1)})}),null);
 assert.equal(await read({readSceneArchive:()=>({arrival,attendance:attendance.map((v,i)=>i?v:{...v,receiptId:'changed'})})}),null);
 assert.equal(await read({scope:{...scope,pilotId:'trial-research-city1'}}),null);
 assert.equal(await read({purpose:'auto-hire'}),null);assert.deepEqual(await snapshot(),before);
 return {reviewed:true,internship:!!practice,qualification:!!qualification};
}
