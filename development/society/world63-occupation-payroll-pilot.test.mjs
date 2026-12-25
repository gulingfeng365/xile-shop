import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {processWorld} from './worker.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {createSyntheticNpcIdentityPilot} from './world63-occupation-identity-pilot.mjs';
import {readOfficialOccupationEmployerShadow} from './world63-occupation-economy-shadow.mjs';
import {openIsolatedOccupationEconomy,occupationEconomyScope as scope} from './world63-occupation-economy.mjs';
import {payrollEvidenceScope} from './world63-occupation-payroll-evidence.mjs';
import {readCareerPilotEvidence,prepareSyntheticCareerPilot,careerPilotScope,pilotEconomyPlan,evaluatePilotHire,
 pilotHireCommand,pilotNamedAttachCommand} from './world63-career-pilot.mjs';
import {readDutySceneMember} from './world63-occupation-duty-scene.mjs';
import {readOccupationServiceEvent,clinicEvent} from './world63-occupation-service-event.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address,shiftMs,jobAt} from '../../site/city2d-jobs.js';
import {byCity} from '../../site/city2d-employment.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const epoch='synthetic.payroll-clinic01',sourceEpoch='national-initial-world.formal.v1',
  city=0,sector=4,firmId=4,roleKey='base:0',districtId=byCity[city][0].id,
  market=byCity[city].find(x=>x.id===districtId&&x.sector===sector),startMs=Date.UTC(2026,11,25,0),
  endMs=startMs+shiftMs,shiftId='clinic-one-shift',id=4005,assignmentId='synthetic-doctor',
  sourceSite=address(city,sector),room=sourceSite.id+':1',map=expand(region(simulate(city)),city,()=>{});

test('saved district, verified hire + named assignment, mapped clinic work, full shift and conserved isolated pay',async t=>{
 const db=new DatabaseSync(':memory:'),env=sandbox(),proofs=new Map();
 const civil=createSyntheticNpcIdentityPilot({authorization:'synthetic-npc-identity-only',epochId:epoch,worldVersion:20});
 t.after(()=>{db.close();env.db.close();civil.close()});
 let now=startMs;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,paused:false,rate:50});
 const patient=await guest(env.db,100);
 const state=create(now);
 state.people[patient.id]={...newBlankPlayer(),health:50};
 const officialFirm=state.firms[firmId];officialFirm.stock=3;
 state.labour={[market.key]:[1,-3]};state.seeking={[districtId]:3};
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',
   sourceEpoch,'initial-national-world',0,1,now);
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 const source=await readCareerPilotEvidence(env.XILE_DB,{city,districtId,firmIds:[firmId],epochId:sourceEpoch,expectedVersion:1});
 assert.ok(source.ok,source.reason);assert.equal(source.source.savedSimulation.seeking,3);assert.equal(source.formalGate.mayApply,false);
 const quote=await readOfficialOccupationEmployerShadow(env.XILE_DB,{firmId,expectedWorldVersion:1});
 assert.ok(quote.ok,quote.reason);assert.equal(quote.writeAdmitted,false);
 const wage=quote.roles.find(r=>r.key===roleKey).wagePerShift;
 assert.equal(wage,jobAt(officialFirm,0).pay);
 const opt={scope:careerPilotScope,formal:false,id:'hospital-e2e',nonPlayerSynthetic:true,epochId:sourceEpoch,
   worldVersion:1,city,districtId,count:1,workingAge:18,retirementAge:65,cohort:{id:'pilot:hospital-e2e',
   count:1,status:'unemployed',job:null,age:28,education:3,experience:8,minWage:wage,
   certificates:[],preferences:Array(12).fill(0)}};
 const pilot=prepareSyntheticCareerPilot(source,opt);assert.ok(pilot.ok,pilot.reason);
 const plan=pilotEconomyPlan(occupationCapacityPlan(),pilot);
 const person={epochId:epoch,index:id,id:'civic-'+id,kind:'npc'},fixtureFirmId=801;
 assert.ok(civil.enrollNpc({...person,source:'synthetic-fixture-npc',city,sector,firmId:fixtureFirmId,
  revision:7,workplaceDistrictId:districtId}).ok);
 assert.ok(civil.recordCivilEvidence({...person,source:'synthetic-independent-civil-register',proofId:'doctor-proof',
   proofRevision:1,npcRevision:7,generation:1,homeDistrictId:districtId,homeCity:city,residenceSource:'synthetic-residence-register'}).ok);
 const live=civil.activate({authorization:'synthetic-npc-identity-only',epochId:epoch,index:id,proofId:'doctor-proof',
   proofRevision:1,requestId:'doctor-civil',expectedVersion:20,expectedNpcRevision:7});
 assert.ok(live.ok,live.code);
 const {cid,generation}=live.record,employerId='pilot:hospital-e2e:hospital';
 const tag={scope,formal:false},funds=100,walletId='clinical-rehearsal-wallet';
 const bank=openIsolatedOccupationEconomy(db,{requestedScope:scope,epoch,plan,readAuthority:k=>proofs.get(k),
  readClock:()=>({scope,epoch,worldMs:now,paused:false}),seed:{...tag,epoch,groups:[pilot.group],
   employers:[{...tag,id:employerId,city,districtId,sector,revision:1,capacity:2,open:true,hiring:true,
    institution:'public',existing:true,funding:{kind:'appropriation',isolated:true,approved:true,sourceRef:'clinic-grant',amount:funds},
    roles:[{key:roleKey,capacity:2,verifiedIncumbents:0,wagePerShift:wage,currency:'联邦币',requiredService:'clinic'}]}],
   members:[{...tag,cid,generation,wallet:walletId}],wallets:[{...tag,id:walletId,balance:0}]}});
 const props=key=>({principal:'qa-operator',requestId:key,authorityId:'approve:'+key});
 const authorize=(req,kind,extra={})=>{
  const {requestId,authorityId,...intent}=req;
  proofs.set(authorityId,{scope,id:authorityId,epoch,kind,intent,approved:true,...extra});
 };
 const chosen=evaluatePilotHire(bank,pilot,[{id:employerId,city,districtId,sector,capacity:2,open:true,syntheticOnly:true,
  roles:[{roleKey,policy:{minAge:18,minEducation:2,minExperience:3,rank:1,openings:2,capacity:2,certificates:[]}}]}],{epoch});
 assert.ok(chosen.ok,chosen.reason);
 const hire=pilotHireCommand(pilot,chosen,props('hire'));
 authorize(hire,'transition',{eligibilityVerified:true,qualificationVerified:true,materializedInSource:0});
 assert.equal(bank.transition(hire).moneyMoved,0);assert.equal(bank.wallet(walletId),0);
 const bind=pilotNamedAttachCommand(bank,civil,pilot,chosen,{...props('bind'),assignmentId,
  mapping:{approved:true,syntheticOnly:true,approvalId:pilot.approvalId,index:id,epochId:epoch,worldVersion:live.worldVersion,
   cid,generation,identityRevision:live.record.revision,fixtureFirmId,sector,employerId,roleKey}});
 assert.ok(bind);authorize(bind,'attach',{qualificationVerified:true,assignmentAuthorized:true});
 assert.ok(bank.attach(bind).ok);
 const view=(worldVersion,checked=true)=>{
  const a=bank.readAssignmentForPilot(assignmentId),subject={id:person.id,cid,generation},stamp={epochId:epoch,worldVersion};
  const r={readIdentity:()=>({...stamp,...subject,ok:true,index:id,revision:live.record.revision,blocked:false}),
   readAssignment:()=>({...stamp,...subject,confirmed:true,active:true,identityRevision:live.record.revision,
    revision:a.assignmentRevision,employerId,employerRevision:a.employerRevision,roleKey,city,sector,shiftGroup:0,
    verifiedHomeRoom:'test-home',homeCity:city}),
   readEmployer:()=>({...stamp,id:employerId,revision:a.employerRevision,open:true,roles:[roleKey],city,sector,
    shifts:[{startMinute:480,durationMinutes:240}],site:{city,sector,plotId:sourceSite.id,floor:1}}),
   readPresence:()=>({...stamp,...subject,source:'authoritative-scene',sampleWorldMs:now,sceneRevision:4,city,room,position:[350,270]}),
   readAttendance:()=>checked?({...stamp,...subject,source:'employer-attendance',active:true,employerId,
    assignmentRevision:a.assignmentRevision,employerRevision:a.employerRevision,shiftStart:startMs,checkedInAt:startMs}):null,
   readJourney:()=>null};
  return readDutySceneMember(map,{index:id,epochId:epoch,expectedVersion:worldVersion,worldMs:now},r);
 };
 const hold={epoch,shiftId,assignmentId,cid,generation,employerId,roleKey,startMs,endMs};
 const reserve={...props('reserve-shift'),assignmentId,shiftId,startMs,endMs,expectedEmployerRevision:3};
 const startProof=verified=>({...hold,scope:payrollEvidenceScope,source:'isolated-employer-attendance',
  kind:'confirmed-shift-start',checkedInAt:startMs,confirmedOnDuty:verified,scheduledOnly:!verified});
 const queued=view(1,false);assert.equal(queued.state,'arrived-not-checked-in');
 authorize(reserve,'reserve',{attendance:startProof(queued.confirmedOnDuty)});
 assert.equal(bank.reserveShift(reserve).reason,'shift-start-not-confirmed');
 const arrived=view(1,true);assert.equal(arrived.confirmedOnDuty,true);
 authorize(reserve,'reserve',{attendance:startProof(arrived.confirmedOnDuty)});
 assert.equal(bank.reserveShift(reserve).held,wage);
 assert.equal(bank.funding(employerId).balance,funds);assert.equal(bank.wallet(walletId),0);
 // Genuine model and D1-like worker execution; the patient isn't a doctor.
 // The synthetic attendant link below comes from the isolated test authority,
 // not from the patient or from pretending both databases share a live world.
 now+=120000;
 const clinical={type:'clinic',firm:firmId,request:'isolated-clinic-visit'};
 await processWorld(env,patient.id,clinical);
 const inner=env.db.prepare('SELECT * FROM society_receipts WHERE request_id=?').get(clinical.request);
 assert.ok(inner);assert.equal(inner.delta,-12);
 const scene=view(inner.version),evt=clinicEvent(inner,{firmIndex:firmId,sector,id:employerId,city,room,
  confirmed:true,receiptId:inner.request_id});
 assert.ok(evt);assert.equal(scene.confirmedOnDuty,true);
 const stamp={epochId:epoch,worldVersion:inner.version};
 const testedEvent=await readOccupationServiceEvent(scene,'clinic',{
  readHead:()=>({...stamp,sceneRevision:scene.sceneRevision,worldMs:now}),
  readPerformer:()=>({...stamp,id:scene.id,cid,generation,source:'service-owner',principalKind:'npc',employerId,
   roleKey,assignmentRevision:scene.assignmentRevision,employerRevision:scene.employerRevision,
   shiftStart:startMs,kind:'clinic',reference:evt.reference,receiptId:'clinic-performed',performedAt:now,participation:'clinician'}),
  readEvent:()=>({...stamp,source:'service-owner',event:evt})});
 assert.ok(testedEvent.ok,testedEvent.code);assert.equal(testedEvent.payable,false);
 const serviceRecord={...hold,scope:payrollEvidenceScope,source:'isolated-service-owner',formal:false,
  receiptId:'clinic-performer-proof',verifiedEvent:testedEvent};
 const settlement={...props('settle-shift'),shiftId,expectedEmployerRevision:4};
 authorize(settlement,'settle',{serviceRecord});
 assert.equal(bank.settleShift(settlement).reason,'shift-not-complete-yet');
 // This is a sealed synthetic coverage fixture, not an assertion that
 // endpoints or one observed clinic treatment prove live whole-shift work.
 const intervals=[];
 for(let start=startMs;start<endMs;start+=600000){
  const end=start+600000;
  intervals.push({...hold,start,end,receiptId:'observed-'+intervals.length,observedAt:end,
   worldVersion:inner.version+intervals.length,clockRevision:1,paused:false,fullCoverage:true,status:'confirmed-work'});
 }
 now=endMs;assert.equal(bank.settleShift(settlement).reason,'shift-completion-not-confirmed');
 const attendanceRecord={...hold,scope:payrollEvidenceScope,source:'isolated-attendance-owner',formal:false,
  kind:'sealed-work-intervals',immutable:true,receiptId:'clinic-full-intervals',sealedAt:now,intervals};
 authorize(settlement,'settle',{serviceRecord,attendanceRecord});
 const before=env.db.prepare('SELECT total_changes() n').get().n;
 const paid=bank.settleShift(settlement);assert.ok(paid.ok,paid.reason);assert.equal(paid.paid,wage);
 assert.equal(bank.settleShift(settlement).replayed,true);
 assert.equal(bank.funding(employerId).balance,funds-wage);assert.equal(bank.wallet(walletId),wage);
 assert.equal(bank.population(city,districtId).counts.unemployed,2);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE delta>0').get().n,0);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(patient.id).deposit,88);
 assert.equal(env.db.prepare('SELECT total_changes() n').get().n,before);
 if(process.env.XILE_POP_PILOT_JSON==='1')console.log(JSON.stringify({
  scope:'xile-isolated-payroll-pilot-report-v1',formal:false,nativeClinicCommandVerified:true,actualSiteMatched:true,
  completedSyntheticShift:true,verifiedIntervals:intervals.length,syntheticWagesPaid:wage,
  currency:'联邦币',replayPaidAgain:false,sourcePayrollWrites:0,formalPayrollWrites:0
 }));
});
