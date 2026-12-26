// Local integration fixture only. Each approved test role starts in a
// separate empty file with a copied district aggregate. The school service
// never constructs these inputs itself and cannot grant an appointment.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openCampusD1Store} from '../development/society/world63-academic-service-campus-d1.mjs';
import {academicFixture} from './xl32-g08-academic-fixture.mjs';
import {campusVenue,campusIndoorRoute} from '../development/society/world63-academic-service-campus-places.mjs';
import {createCampusService} from '../development/society/world63-academic-service-campus.mjs';
import {prepareTrialCity2Bootstrap} from '../development/society/world63-occupation-trial-city2-bootstrap.mjs';
import {readLocalResidentEvidence} from '../development/society/world63-occupation-local-identity.mjs';
import {createPilotOccupationCoordinator} from '../development/society/world63-occupation-coordinator.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity}
 from '../development/society/world63-occupation-pilot-identity-d1.mjs';
import {academicBootstrap,registerApprovedPilotStudent} from '../development/society/world63-occupation-pilot-academic.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from '../development/society/world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from '../development/society/world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from '../development/society/world63-occupation-roster.mjs';
import {pilotEconomyPlan} from '../development/society/world63-career-pilot.mjs';
import {planAcademicUnit,academicCatalog} from '../development/society/world63-academic-service-plan.mjs';
import {pilotSceneAdvance,pilotScenePath,stepMs} from '../development/society/world63-occupation-pilot-scene.mjs';
import {scheduleIntent} from '../development/society/world63-occupation-duty-scene.mjs';
import {schooling} from '../development/society/qualifications.mjs';
import {identity,locate} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';
import {schools,tracks} from '../site/city2d-schools.js';
import {districtSites,develop,settleSites,developmentEntrance} from '../site/city2d-development.js';
import {expand} from '../site/city2d-roam.js';
import {simulate,region} from '../site/city2d-region.js';

export const students=[
 ['kindergarten',null,5,'local-8349-10845-0','local-8351-10846-23'],
 ['primary',38,8,'local-8344-10865-0','local-8343-10864-22'],
 ['secondary',39,13,'local-8356-10865-0','local-8355-10864-19'],
 ['secondary',44,16,'local-8344-10877-0','local-8343-10876-19'],
 ['vocational',44,17,'local-8344-10877-0','local-8343-10876-19'],
 ['research',51,25,'local-8356-10889-0','local-8355-10888-21']
];
const city=2,sector=5,slotStart=Date.UTC(2026,11,25,1,0),morning=slotStart-7200000;
const passed=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
const check=(ok,reason)=>assert.ok(ok,reason);
export function campusMap(){
 const map=expand(region(simulate(0)),0,()=>{});
 return map;
}
export function preparePreschoolMap(map){
 const p=districtSites.find(q=>q.city===city&&q.phase==='vacant');
 const cityModel={now:morning,firms:[{city,sector:9,open:true,stock:1,cash:0,name:'合成演练营造社'}]};
 const [fee]=develop(cityModel,{id:p.id,kind:3},developmentEntrance(p.id),check);
 assert.equal(fee,-320);assert.equal(cityModel.firms[0].cash,320);assert.equal(cityModel.firms[0].stock,0);
 assert.ok(settleSites(cityModel,morning+1800000));
 map.syncSites(cityModel.development);return p;
}
export function courseFor([kind,index]){
 const campus=schools[index]??districtSites.find(q=>q.city===city&&q.phase==='vacant');
 return {kind,city,plotId:campus.id,schoolIndex:index,preschoolApproved:kind==='kindergarten',
  major:kind==='research'?7:kind==='vocational'?tracks[campus.track].subjects[0]:undefined};
}
function route(map,workplaces,course,site,id,role,others,body){
 const home=passed(readLocalResidentEvidence({city,localId:id}));
 assert.equal(home.mapIdentity.student,role==='student');
 const rest=locate(map,identity(id),home.routineProof.sampleWorldMs,[],{},false);
 assert.equal(rest.room,home.home.room);
 const gate=workplaces.workplaceSpace(map,site.plotId,1);
 const landing={room:gate.room,position:gate.landing};
 const positions=others.map(v=>({room:v.room,position:v.position}));
 const indoors=campusIndoorRoute(map,workplaces,course,landing,role,positions);
 assert.ok(indoors?.length);
 const from=[rest.x,rest.y];
 const legs=[pilotScenePath(map,home.home.room,city,from,[420,490]),
  pilotScenePath(map,'street',city,home.home.door,site.entrance)];
 assert.ok(legs.every(Boolean));
 let worldMs=morning+(role==='staff'?2100000:3600000),motionMs=worldMs-morning;
 let v={localId:id,city,room:home.home.room,position:from,seq:0,walked:0,waitMs:0,visitedRooms:[home.home.room],crossedDoors:0};
 function travel(segments){
  assert.ok(segments.every(Boolean));
  assert.equal(v.room,segments[0].room);assert.deepEqual(v.position,segments[0].pts[0]);
  v={...v,segments,phase:'work-interior',segment:0,cursor:0};
  for(let n=0;n<150&&v.phase!=='arrived';n++){
   v=pilotSceneAdvance(map,v,positions,{worldMs,motionMs});
   worldMs+=stepMs;motionMs+=stepMs;
  }
  assert.equal(v.phase,'arrived');
 }
 if(role==='student'&&site.major!=null){
  const desk=gate.stations.find(s=>s.key==='student');
  travel([...legs,workplaces.workplaceRoute(map,{plotId:site.plotId,floor:1,from:landing,target:desk.id,others:positions})]);
  assert.deepEqual(v.position,desk.position);
  schooling({now:worldMs},body,{op:'attend',person:'self'},{room:v.room,x:v.position[0],y:v.position[1]},check);
  // Continue from the actual seat, not a second artificial landing.
  const stairs=workplaces.workplaceRoute(map,{plotId:site.plotId,floor:1,from:v,target:'stairs',others:positions});
  travel([stairs,indoors[1]]);
 }else travel([...legs,...indoors]);
 assert.ok(worldMs<slotStart);assert.equal(v.crossedDoors,site.floor+1);
 assert.deepEqual(v.position,site[role].position);assert.equal(v.room,site.room);
 assert.ok(!blocker(v.room,...v.position,map,true));
 return {v,arrivedAt:worldMs,home};
}

export async function hire(f,scope,site,teacher,student){
 const {db}=f,{pilotId,epoch}=scope,principal='server:'+pilotId,employerId='pilot:'+pilotId+':school';
 const source=passed(prepareTrialCity2Bootstrap()),group=source.pilot.group;
 const districtId=source.modelCopyDistrictId;
 const info={kind:site.kind,population:group.population,pupilDemand:8121,eligibleLearners:1,studentSeats:1,trainingSeats:1,
  staffStations:4,shiftBudget:100,districtVacancies:group.jobs[sector]-group.counts['employed:'+sector]};
 const plan=planAcademicUnit({...info,approvedRoles:planAcademicUnit(info).posts.map(p=>p.key)});
 assert.equal(plan.plannedSeats,1);assert.ok(plan.cost<=100);
 const role=plan.posts.find(r=>r.key===site.roleKey);assert.equal(role.count,1);
 const proof={...source.proofs[0],proofId:pilotId+':staff',localId:teacher.id,homePlotId:teacher.home.plotId,
  certificates:role.policy.certificates};
 passed(await registerApprovedPilotLocalProof(db,scope,proof,approvedPilotIdentityBootstrap));
 const r=passed(await activatePilotLocalIdentity(db,{...scope,localId:proof.localId,proofId:proof.proofId,proofRevision:1,
  expectedRevision:0,requestId:pilotId+':staff-activate'})).record;
 assert.equal(r.employmentStatus,'unemployed');
 const tagged={scope:occupationEconomyScope,formal:false},wallet=pilotId+':wallet';
 const member={...tagged,localId:teacher.id,cid:r.cid,generation:r.generation,identityRevision:r.identityRevision,wallet};
 const employer={...tagged,id:employerId,city,districtId,sector,revision:1,existing:true,capacity:1,open:true,hiring:true,
  institution:'public',worksite:{city,sector,plotId:site.plotId,floor:site.floor},
  desk:{source:'mapped-default-service-point',room:site.room,
   position:pilotId.startsWith('trial-campus-duty-')?site.staff.position.slice():[420,250]},
  funding:{kind:'appropriation',sourceRef:pilotId+':grant',amount:100,isolated:true,approved:true},
  roles:[{key:role.key,capacity:1,verifiedIncumbents:0,wagePerShift:role.wage,currency:role.currency,requiredService:'lesson'}],
  shifts:[{startMinute:480,durationMinutes:240}]};
 group.pinned={...group.counts,unemployed:0};
 const economyOptions={requestedScope:occupationEconomyScope,pilotId,epoch,additionalRoles:academicCatalog};
 passed(await initializeD1OccupationPilot(db,{...economyOptions,plan:pilotEconomyPlan(occupationCapacityPlan(),source.pilot),
  seed:{...tagged,epoch,groups:[group],employers:[employer],members:[member],wallets:[{...tagged,id:wallet,balance:0}]}}));
 const permits=new Map(),economy=createD1OccupationEconomy(db,{...economyOptions,serverPrincipal:principal,readAuthority:id=>permits.get(id)});
 const career=createPilotOccupationCoordinator({openEconomy:()=>economy,readPilotIdentity:readPilotLocalIdentity,
  readApprovedConfig:()=>({approvalId:pilotId,principal,workingAge:18,retirementAge:65,syntheticOnly:true,
   employers:[{id:employerId,city,districtId,sector,capacity:1,open:true,syntheticOnly:true,roleCatalog:academicCatalog,
    roles:[{roleKey:role.key,policy:role.policy}]}]}),
  authorizeTransition:async(_db,_scope,{person,decision,command})=>{
   if(!decision.ok||person.localId!==teacher.id||person.homePlotId!==teacher.home.plotId||
     command.target.employerId!==employerId||command.target.roleKey!==role.key||command.named?.localId!==teacher.id)return false;
   const {authorityId,requestId,...intent}=command;
   permits.set(authorityId,{scope:occupationEconomyScope,id:authorityId,epoch,kind:'transition',intent,approved:true,
    eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
   return true;
  }});
 passed(await career.seekWork(db,scope,{selection:teacher.id,requestId:'select_academic_role_0001'}));
 const appointment=await economy.readAssignmentForSubject(member);
 assert.equal(appointment.roleKey,role.key);assert.equal(appointment.site.plotId,site.plotId);
 const status=passed(await economy.readTrial());assert.equal(status.assigned,1);assert.equal(status.wagesPaid,0);
 await db.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,1,1,?,0)').bind(epoch,'private-pop-duty-d1-v1',morning).run();
 passed(await registerApprovedPilotStudent(db,scope,{source:'approved-synthetic-course-enrollment',formal:false,
  localId:student.id,city,homePlotId:student.home.plotId,generation:1,proofRevision:1,proofId:pilotId+':learner'},academicBootstrap));
 const learner=await db.prepare('SELECT local_id id,cid,generation,proof_id enrollmentProof FROM pop_pilot_academic_student').first();
 return {appointment,learner,member,economy};
}

export async function campusFixture(t,workplaces,row,localNativeStore=null,runDuty=null,work=null){
 const [kind,index,age,teacherId,studentId]=row,course=courseFor(row),map=campusMap();
 if(kind==='kindergarten')preparePreschoolMap(map);
 const site=campusVenue(map,workplaces,course);
 assert.ok(site,kind);
 const pilotId='trial-campus-'+(runDuty?'duty-':'')+kind+'-'+(index??'K'),epoch='synthetic.'+pilotId+'.v1';
 const scope={pilotId,epoch,mode:'isolated-nonplayer-v1'};
 const template=academicFixture(t,scope,work?.template);
 template.sql.exec(readFileSync(new URL('../development/society/world63-academic-service-campus-schema.sql',import.meta.url),'utf8'));
 if(work){
  assert.ok(runDuty&&scope.pilotId.startsWith('trial-campus-duty-'));
  template.sql.exec(work.guards());
 }
 const f=localNativeStore?await localNativeStore(template,scope):template;
 const evidence=id=>passed(readLocalResidentEvidence({city,localId:id}));
 const {appointment:a,learner:enrollment,member,economy}=await hire(f,scope,site,evidence(teacherId),evidence(studentId));
 // Intake uses synthetic prior schooling for an admitted transfer pupil.
 // Any new attendance, homework, practical paper and diploma is earned below.
 const person={energy:90};
 if(index!=null&&site.stage>0)person.students={self:{school:index,mastery:35,diplomas:[]}};
 const id='class-'+pilotId;
 const instructor=runDuty?await runDuty({f,scope,map,workplaces,site,course,teacherId,morning,slotId:id,appointment:a}):
  route(map,workplaces,course,site,teacherId,'staff',[],null);
 if(runDuty)assert.ok(instructor.arrivedAt<=morning+3600000);
 const pupil=route(map,workplaces,course,site,studentId,'student',[instructor.v],person);
 const slot={id,revision:0,startMs:slotStart,closeMs:slotStart+10800000,course,employerId:a.employerId,open:true,approved:true,
  seat:site.student.id,staff:site.staff.id,approvedCapacity:1,authorizedRole:a.roleKey,room:site.room,
  finalExamApproved:kind!=='kindergarten',book:{phase:'open',seats:1,notebooks:1,placements:Number(site.major!=null)}};
 let attendance=[];
 const pose=v=>({room:v.room,x:v.position[0],y:v.position[1]});
 const subject={id:teacherId,cid:a.cid,generation:a.generation},child={id:studentId,cid:enrollment.cid,generation:enrollment.generation};
 const asJSON=JSON.stringify;
 const statement=(q,args)=>args.length?f.db.prepare(q).bind(...args):f.db.prepare(q);
 const run=(q,...args)=>statement(q,args).run(),one=(q,...args)=>statement(q,args).first();
 await run("INSERT INTO pop_pilot_campus_slot VALUES(?,?,?,0,?,?,?,?,NULL)",pilotId,epoch,id,enrollment.cid,a.cid,asJSON(slot),asJSON(person));
 if(!work)await run('UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=?,motion_ms=?',slotStart,slotStart-morning);
 const head=async()=>({...await one(`SELECT epoch_id epochId,world_version worldVersion,scene_rev sceneRevision,
  world_ms worldMs,motion_ms motionMs FROM pop_pilot_duty_head`),paused:false});
 const stamp=h=>({epochId:epoch,worldVersion:h.worldVersion,sceneRevision:h.sceneRevision,sampleWorldMs:h.worldMs});
 // A local, synthetic workplace reader for the multi-site handoff.
 // The shared district owner currently rejects non-district campus plots.
 // Do not create a shared check-in or payroll receipt on its behalf.
 const scene=async()=>{
  const contract=await economy.readAssignmentForSubject(member),h=await head();
  assert.ok(contract?.active&&contract.employerOpen);
  const shift=scheduleIntent(contract.shifts,contract.shiftGroup,h.worldMs);
  const duty={...stamp(h),...subject,...pose(instructor.v),ok:true,employerId:contract.employerId,city,sector,
   roleKey:contract.roleKey,assignmentRevision:contract.assignmentRevision,employerRevision:contract.employerContractRevision,
   shiftStart:shift.shiftStart,shiftEnd:shift.shiftStart+14400000,intent:shift.intent,state:'working',
   confirmedOnDuty:shift.scheduled&&instructor.v.phase==='arrived'&&instructor.arrivedAt<=h.worldMs};
  const learner={...stamp(h),...enrollment,...pose(pupil.v),ok:true,city,age,revision:h.sceneRevision,
   slot:id,active:pupil.v.phase==='arrived'&&pupil.arrivedAt<=h.worldMs,admitted:true,
   source:'authoritative-scene',arrivalReceipt:'arrived:'+studentId+':'+pupil.v.seq,
   guardian:age>=18?null:{...child,approved:true,epochId:epoch,receipt:'consent:'+studentId,slot:id,expiresAt:slotStart+14400000}};
  const authority={approved:true,formal:false,scope:scope.mode,epochId:epoch,slot:id,revision:contract.identityRevision,
   roleKey:contract.roleKey,assignmentRevision:contract.assignmentRevision,employerRevision:contract.employerContractRevision,
   employerId:contract.employerId,staffCid:contract.cid,generation:contract.generation,
   qualified:true,registered:contract.active,funded:contract.wagePerShift>0};
  const actual=runDuty?await instructor.duty.view(instructor.v.actorIndex):null;
  if(runDuty)assert.equal(actual?.confirmedOnDuty,true);
  return {learner,duty:runDuty?{...actual,shiftEnd:duty.shiftEnd}:duty,authority,attendance:structuredClone(attendance)};
 };
 const {read,receipt,commit,transcript}=openCampusD1Store(f.db,scope,id,scene);
 function advance(ms){
  return run('UPDATE pop_pilot_duty_head SET world_ms=world_ms+?,world_version=world_version+1,scene_rev=scene_rev+1',ms);
 }
 async function attend(measure=null){
  const frame=await read(),b=frame.slot.book;
  assert.equal(b.phase,'attending');
  const spans=[];
  // For the payroll rehearsal only the original work owner advances time.
  // Validate both occupants before each measured stationary interval.
  assert.equal(!!measure,!!work);
  for(let minute=0;minute<site.minutes;minute+=measure?10:1){
   const begin=await head();
   for(const [who,station] of [[instructor.v,site.staff],[pupil.v,site.student]]){
    assert.equal(who.phase,'arrived');assert.equal(who.room,station.room);
    assert.deepEqual(who.position,station.position);
    assert.ok(!blocker(who.room,...who.position,map,true));
   }
   assert.ok(scheduleIntent(a.shifts,a.shiftGroup,begin.worldMs).scheduled);
   if(runDuty){
    const actual=await instructor.duty.view(instructor.v.actorIndex);
    assert.equal(actual.confirmedOnDuty,true);assert.equal(actual.worldVersion,begin.worldVersion);
    assert.equal(actual.room,site.room);assert.deepEqual([actual.x,actual.y],site.staff.position);
   }
   if(measure)await measure.step();else await advance(60000);
   const h=await head();
   assert.equal(h.worldMs-begin.worldMs,measure?600000:60000);
   spans.push({source:'employer-attendance',epochId:epoch,slot:id,lesson:b.lesson,
    confirmed:true,immutable:true,receiptId:measure?null:'fixture:'+id+':'+minute,startMs:begin.worldMs,
    endMs:Math.min(h.worldMs,b.startMs+site.minutes*60000),
    worldVersion:h.worldVersion,sceneRevision:h.sceneRevision,learner:{...child,...pose(pupil.v)},
    instructor:{...subject,...pose(instructor.v)},shiftStart:frame.duty.shiftStart,employerId:a.employerId,
    assignmentRevision:a.assignmentRevision,employerRevision:a.employerContractRevision,roleKey:a.roleKey});
  }
  if(measure){
   const records=await measure.intervals();
   assert.equal(records?.length,spans.length);
   for(const [i,actual] of records.entries()){
    for(const key of ['startMs','endMs','worldVersion','sceneRevision'])assert.equal(actual[key],spans[i][key]);
    spans[i].receiptId=actual.receiptId;
   }
  }
  attendance=spans;
 }
 const api=(transform=x=>x)=>createCampusService({map,workplaces,read:async()=>transform(await read()),receipt,commit});
 return {api,f,read,one,run,attend,advance,site,instructor,pupil,slot,scope,scene,map,transcript,head};
}
