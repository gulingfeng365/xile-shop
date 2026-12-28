// Integration checkout also needs #443 synthetic civil authority. No fallback
// with a made-up ID: if the dependency isn't installed, this test must fail.
import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address} from '../../site/city2d-jobs.js';
import {createSyntheticNpcIdentityPilot} from './world63-occupation-identity-pilot.mjs';
import {clinicEvent,readOccupationServiceEvent} from './world63-occupation-service-event.mjs';
import {create,act} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {openFixedDutyPilot} from './world63-occupation-fixed-duty-pilot.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const auth='synthetic-fixed-duty-only',ca='synthetic-npc-identity-only',epochId='synthetic.fixedshift',map=expand(region(simulate(0)),0,()=>{}),worldMs=Date.UTC(2026,11,25,1),district='YD-XL-XLC-YX';
function setup(t,sector,slot=0){
 const index=sector*5+slot,id='civic-'+index,roleKey='base:'+slot,firmId=sector,city=0,room=address(city,sector).id+':1';
 const civil=createSyntheticNpcIdentityPilot({authorization:ca,epochId,worldVersion:20});t.after(()=>civil.close());
 const common={id,index,kind:'npc',epochId};
 assert.ok(civil.enrollNpc({...common,source:'synthetic-fixture-npc',firmId,sector,city,revision:7,workplaceDistrictId:district}).ok);
 assert.ok(civil.recordCivilEvidence({...common,source:'synthetic-independent-civil-register',generation:2,proofId:'fixture.identity',proofRevision:1,npcRevision:7,
  residenceSource:'synthetic-residence-register',homeDistrictId:'YD-XL-02-D01',homeCity:1}).ok);
 const identity=civil.activate({authorization:ca,epochId,index,proofId:'fixture.identity',proofRevision:1,expectedNpcRevision:7,expectedVersion:20,requestId:'activate'});assert.ok(identity.ok,identity.code);
 const p=civil.read(index),h={...civil.head(),scope:auth,worldMs,sceneRevision:55,paused:false},stamp={epochId,worldVersion:h.worldVersion},who={id,cid:p.cid,generation:p.generation};
 const e={scope:auth,source:'existing-fixed-unit',...stamp,id:'fixed:firm:'+firmId,open:true,revision:7,firmId,city,sector,districtId:district,
  site:{city,sector,plotId:address(city,sector).id,floor:1},desk:{source:'mapped-default-service-point',room,position:[420,250]},reservedSeats:5,roles:[roleKey],shifts:[{startMinute:480,durationMinutes:480}]};
 const a={scope:auth,source:'existing-fixed-appointment',...stamp,...who,approved:true,workingEligible:true,qualificationVerified:true,
  revision:4,identityRevision:p.revision,appointmentId:'fixture.fixed.'+index,employerId:e.id,employerRevision:e.revision,firmId,slot,roleKey,shiftGroup:0};
 const loc={scope:auth,source:'authoritative-scene',...stamp,...who,sceneRevision:h.sceneRevision,sampleWorldMs:h.worldMs,room,city,position:[420,250]};
 const d={scope:auth,source:'synthetic-local-desk',...stamp,...who,sceneRevision:h.sceneRevision,appointmentId:a.appointmentId,appointmentRevision:a.revision,
  employerId:e.id,employerRevision:e.revision,proofId:'desk:test',room,city,position:[...loc.position],shiftStart:worldMs-3600000,checkedAt:worldMs};
 const options={authorization:auth,epochId,map,civil,readClock:()=>h,readUnit:()=>e,readAppointment:()=>a,readPresence:()=>loc,readCheckIn:()=>d};
 const lease=openFixedDutyPilot(options);t.after(()=>lease.close());return {index,h,a,e,d,p,loc,lease,options,civil};
}
test('same registered CID+generation crosses from a reserved workplace slot to a real mapped indoor desk, without creating a new job or wage',t=>{
 for(const sector of [1,4,5,8]){
  const {index,p,loc,lease,civil}=setup(t,sector);assert.ok(p.cid.startsWith('npc-pilot:'));assert.equal(p.generation,2);
  assert.equal(lease.view(index).ok,false);assert.ok(lease.persist(index).ok);assert.ok(lease.persist(index).replayed);
  loc.room='street';assert.equal(lease.checkIn(index).ok,false);assert.equal(lease.view(index).confirmedOnDuty,false);
  loc.room=address(0,sector).id+':1';assert.equal(lease.view(index).state,'arrived-not-checked-in');
  assert.ok(lease.checkIn(index).ok);assert.ok(lease.checkIn(index).replayed);
  const confirmed=lease.view(index);assert.equal(confirmed.state,'working');assert.equal(confirmed.cid,p.cid);assert.equal(confirmed.generation,2);assert.equal(confirmed.formal,false);assert.equal(confirmed.dispatchEligible,false);assert.equal(confirmed.payable,false);
  assert.deepEqual(lease.counts(),{bound:1,checkIns:1,createdJobs:0,moneyMoved:0});
  assert.equal(civil.read(index).assignmentVerified,false);assert.equal(civil.head().worldVersion,21);
 }
});
test('no authority or wrong seat cannot claim a fixed reservation; never silently bind a replacement',t=>{
 const {index,lease,a,e}=setup(t,4,2);
 for(const [o,k,v] of [[a,'approved',false],[a,'generation',1],[a,'qualificationVerified',false],[a,'slot',1],[e,'reservedSeats',6],[e,'open',false],[e,'districtId','elsewhere']]){
  const prior=o[k];o[k]=v;assert.equal(lease.persist(index).ok,false);o[k]=prior;
 }
 assert.ok(lease.persist(index).ok);a.revision++;assert.equal(lease.view(index).ok,false);assert.equal(lease.persist(index).ok,false);
 a.revision--;a.released=true;assert.equal(lease.view(index).ok,false);
 assert.equal(lease.persist(3780).ok,false);assert.equal(lease.counts().createdJobs,0);
});
test('same city or room alone is not a desk visit; wrong generation, stale snapshot, expiry and cash permissions all fail closed',t=>{
 const {index,lease,loc,d,h,a,e,options}=setup(t,5);assert.ok(lease.persist(index).ok);
 for(const [o,k,v] of [[d,'source','schedule'],[d,'generation',99],[d,'room','school:3'],[d,'proofId',''],[d,'shiftStart',1],[d,'sceneRevision',1],[d,'checkedAt',0],[d,'employerRevision',0],[loc,'position',[421,251]],[e,'desk',null]]){
  const prior=o[k];o[k]=v;assert.equal(lease.checkIn(index).ok,false);o[k]=prior;
 }
 loc.position=d.position=[20,20];assert.equal(lease.checkIn(index).ok,false);
 loc.position=d.position=[420,250];assert.equal(lease.checkIn(index).ok,true);
 h.worldMs+=9*3600000;loc.sampleWorldMs=h.worldMs;assert.equal(lease.view(index).state,'leaving-work');
 a.calendar={onLeave:true};assert.equal(lease.view(index).confirmedOnDuty,false);
 for(const v of [{...options,path:'formal.db'},{...options,epochId:'formal'},{...options,authorization:'admin'}])assert.throws(()=>openFixedDutyPilot(v));
 assert.equal(lease.counts().moneyMoved,0);
});
test('registered clinic staff at mapped station + existing service transaction + independent performer attribution; no full-shift payout',async t=>{
 const {index,lease,p,h,a,e}=setup(t,4);assert.ok(lease.persist(index).ok);assert.ok(lease.checkIn(index).ok);
 const duty=lease.view(index),society=create(h.worldMs),patient='isolated-patient',cmd={type:'clinic',firm:e.firmId,request:'fixture.treatment'};
 society.people[patient]={...newBlankPlayer(),health:50};society.firms[cmd.firm].stock=3;
 const delta=act(society,patient,cmd,null,null);assert.equal(delta,-12);assert.equal(society.people[patient].health,85);
 const event=clinicEvent({command:JSON.stringify(cmd),request_id:cmd.request,world_ms:h.worldMs,version:h.worldVersion,delta,actor:patient},{id:e.id,sector:4,city:0,firmIndex:cmd.firm,confirmed:true,receiptId:cmd.request,room:duty.room});
 let proof=null;const readers={readHead:()=>h,readEvent:()=>({...h,source:'service-owner',event}),readPerformer:()=>proof};
 assert.equal((await readOccupationServiceEvent(duty,'clinic',readers)).code,'performer-not-proven');
 proof={...h,id:p.id,cid:p.cid,generation:p.generation,source:'service-owner',principalKind:'npc',kind:'clinic',participation:'clinician',receiptId:'synthetic.performer',
  employerId:e.id,roleKey:a.roleKey,assignmentRevision:a.revision,employerRevision:e.revision,shiftStart:duty.shiftStart,reference:cmd.request,performedAt:h.worldMs};
 const attributed=await readOccupationServiceEvent(duty,'clinic',readers);assert.equal(attributed.ok,true);assert.equal(attributed.label,'接诊');assert.equal(attributed.completedShift,false);assert.equal(attributed.payable,false);
 proof.generation++;assert.equal((await readOccupationServiceEvent(duty,'clinic',readers)).ok,false);assert.equal(lease.counts().moneyMoved,0);
});
for(const operation of ['persist','view','checkIn'])test('in-place clock advances during '+operation+' discard the mixed frame without recording duty',t=>{
 const {index,h,a,d,loc,options}=setup(t,4);
 let advancing=false;
 const pilot=openFixedDutyPilot({...options,
  readAppointment(){if(advancing&&operation==='persist')h.sceneRevision++;return a},
  readPresence(){if(advancing&&operation==='view')loc.sampleWorldMs=++h.worldMs;return loc},
  readCheckIn(){if(advancing&&operation==='checkIn')d.checkedAt=++h.worldMs;return d}
 });
 t.after(()=>pilot.close());
 if(operation!=='persist')assert.ok(pilot.persist(index).ok);
 advancing=true;
 assert.equal(pilot[operation](index).ok,false);
 assert.deepEqual(pilot.counts(),{bound:operation==='persist'?0:1,checkIns:0,createdJobs:0,moneyMoved:0});
 advancing=false;
 loc.sceneRevision=d.sceneRevision=h.sceneRevision;
 loc.sampleWorldMs=d.checkedAt=h.worldMs;
 assert.ok(pilot.persist(index).ok);
 assert.ok(pilot.checkIn(index).ok);
 assert.equal(pilot.counts().checkIns,1);
});
