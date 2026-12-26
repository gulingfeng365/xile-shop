import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campusFixture,students} from './xl32-g08-academic-campus-fixture.mjs';
import {attachCampusDuty} from '../development/society/world63-academic-service-campus-duty.mjs';
import {civicWorksite} from '../development/society/world63-occupation-duty-scene.mjs';
import {readPilotLocalIdentity} from '../development/society/world63-occupation-pilot-identity-d1.mjs';

const workplaces=await import(process.env.XILE_WORKPLACE_MODULE??'../development/society/world63-workplace-space.mjs');
assert.equal(process.env.CITY_NATIONAL,'1');
test('non-district handoff requires a current external duty view, single witnessed check-in and matching physical permission',async t=>{
 const f=await campusFixture(t,workplaces,students[1]);
 const {scope,map,slot,site}=f,db=f.f.db;
 const id=await readPilotLocalIdentity(db,{...scope,localId:f.instructor.v.localId});
 const assigned=await f.one("SELECT json_extract(body,'$.assignments[0].id') ref FROM pop_pilot_economy_head");
 assert.ok(assigned.ref);assert.ok(id.ok);
 assert.equal(civicWorksite(map,{city:site.city,sector:5,plotId:site.plotId,floor:1}),null);
 // This is a contract double, never a check-in by the shared scene owner.
 // Reuse the actual hired actor and the two independently walked poses.
 const {duty:first}=await f.scene(),proofKey='fixture-receipt';
 const performedAt=Math.max(first.shiftStart,f.instructor.arrivedAt);
 const example={kind:'checkin',formal:false,actorIndex:id.actorIndex,cid:id.cid,generation:id.generation,
  scope:'private-pop-duty-d1-v1',epoch:scope.epoch,assignmentId:assigned.ref,assignmentRevision:first.assignmentRevision,
  employerId:first.employerId,employerRevision:first.employerRevision,roleKey:first.roleKey,shiftStart:first.shiftStart,
  performedAt,checkedInAt:performedAt,confirmedOnDuty:false,confirmedOnDutyAtCheckIn:true,proofKey,
  scheduledOnly:false,completedShift:false,payable:false};
 const build=({checkins=[example],view={},permit={},learner={},after}={})=>attachCampusDuty({
  db,scope,slotId:slot.id,map,workplaces,dutyOwner:{
   async view(index){
    assert.equal(index,id.actorIndex);
    return {...(await f.scene()).duty,paid:0,payable:false,formal:false,...view};
   },
   async observations(index,limit){
    assert.equal(index,id.actorIndex);assert.equal(limit,48);return checkins;
   }
  },
  async readSession(h,q){
   assert.equal(q.teacher.cid,id.cid);assert.equal(q.slotId,slot.id);
   const {authority,learner:l,attendance}=await f.scene();
   await after?.();
   return {authority:{...authority,assignmentId:assigned.ref,stationId:site.staff.id,seat:site.student.id,
    shiftId:'fixture-shift',checkInProofKey:proofKey,worldVersion:h.worldVersion,sceneRevision:h.sceneRevision,
    sampleWorldMs:h.worldMs,...permit},learner:{...l,...learner},attendance};
  }});
 assert.equal((await build().view()).next,'begin');
 for(const bad of [{checkins:[]},{checkins:[example,example]},{checkins:[{...example,epoch:'wrong'}]},
   {checkins:[{...example,checkedInAt:slot.startMs+1,performedAt:slot.startMs+1}]},
   {checkins:[{...example,assignmentRevision:99}]},{checkins:[{...example,generation:2}]},
   {view:{confirmedOnDuty:false}},{view:{x:420}},{view:{worldVersion:1}},{view:{formal:true}},
   {permit:{assignmentId:'wrong'}},{permit:{stationId:site.student.id}},{permit:{checkInProofKey:'wrong'}},
   {permit:{seat:'wrong'}},{permit:{funded:false}},{permit:{qualified:false}},{learner:{guardian:null}}]){
  assert.equal((await build(bad).view()).ok,false,JSON.stringify(bad));
 }
 assert.equal((await f.one('SELECT count(*) n FROM pop_pilot_campus_receipt')).n,0);
 const request={requestId:'capacity-begin',action:'begin',revision:0};
 assert.equal((await build().act(request)).ok,true);
 await f.attend();
 assert.equal((await build().act({requestId:'capacity-end',action:'attend',revision:1})).ok,true);
 assert.equal((await build().view()).phase,'homework');
 assert.equal((await build({after:()=>f.advance(1)}).view()).ok,false);
 assert.equal((await f.one('SELECT count(*) n FROM pop_pilot_duty_receipt')).n,0);
 assert.equal((await f.one('SELECT count(*) n FROM pop_pilot_campus_receipt')).n,2);
});
