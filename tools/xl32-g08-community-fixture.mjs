// All subjects and authorizations below are synthetic, on separate fresh
// stores. No fixtures, permits, coordinates or balances enter a public route.
import assert from 'node:assert/strict';
import {healthFixture} from './xl32-g08-health-fixture.mjs';
import {clinicOwnerCandidate} from './xl32-g08-clinic-shadow.mjs';
import {communityScope as scope,createCommunityIntake} from '../development/society/world63-health-service-community.mjs';
import {communityClinic,communityJourney} from '../development/society/world63-health-service-community-route.mjs';
import {healthPolicies} from '../development/society/world63-health-service-plan.mjs';
import {prepareServicePilot} from '../development/society/world63-occupation-service-pilot-bootstrap.mjs';
import {readPilotLocalIdentity,registerApprovedPilotLocalProof,approvedPilotIdentityBootstrap,
 activatePilotLocalIdentity} from '../development/society/world63-occupation-pilot-identity-d1.mjs';
import {occupationCapacityPlan,populationGroup} from '../development/society/world63-occupation-roster.mjs';
import {occupationEconomyScope} from '../development/society/world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy,initializeD1OccupationPilot} from '../development/society/world63-occupation-economy-d1.mjs';
import {createPilotOccupationCoordinator} from '../development/society/world63-occupation-coordinator.mjs';
import {clinicPilotBootstrap,initializePrivateClinicPilot,createPrivateClinicOwner} from '../development/society/world63-occupation-clinic-pilot.mjs';
import {createPilotSceneOwner,pilotSceneAdvance,stepMs} from '../development/society/world63-occupation-pilot-scene.mjs';
import {createPilotPayrollCoordinator} from '../development/society/world63-occupation-pilot-payroll.mjs';
import {roleCatalogForSector} from '../site/city2d-occupation-catalog.js';
import {address} from '../site/city2d-jobs.js';
import {developmentEntrance,develop,settleSites} from '../site/city2d-development.js';
import {expand} from '../site/city2d-roam.js';
import {simulate,region} from '../site/city2d-region.js';

export const pass=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
const city=5,districtId='YD-XL-06-D01',sector=4,catalog=roleCatalogForSector(sector),plotId='road-1041035586';
const {pilotId,epoch}=scope,principal='server:'+pilotId,offer=pilotId+':permit';
const doctor='local-11357-12498-0',guide='local-11369-12494-0',patient='local-11362-12498-0';
const clinicId='pilot:'+pilotId+':community',hospitalId='pilot:'+pilotId+':hospital';
const opening=Date.UTC(2026,11,24,23,30),appointment=opening+1500000;
const options={requestedScope:occupationEconomyScope,pilotId,epoch,additionalRoles:catalog};
const tagged={scope:occupationEconomyScope,formal:false};

function clinicMap(workplaces){
 const map=expand(region(simulate(0)),0,()=>{}),model={now:opening-7200000,
  firms:[{city,sector:9,open:true,stock:3,cash:0,name:'麦塘合成演练营造社'}]};
 const adjacent='road-1041035587';
 for(const [id,kind,cost,ms] of [[plotId,2,420,1800000],[adjacent,-1,60,600000],[adjacent,3,320,1800000]]){
  const [delta]=develop(model,{id,kind},developmentEntrance(id),(ok,r)=>assert.ok(ok,r));
  assert.equal(delta,-cost);map.syncSites(model.development);
  if(id===plotId)assert.equal(communityClinic(map,workplaces,city,id),null);
  model.now+=ms;assert.ok(settleSites(model,model.now));map.syncSites(model.development);
 }
 assert.equal(model.firms[0].stock,0);assert.equal(model.firms[0].cash,800);
 assert.ok(communityClinic(map,workplaces,city,plotId));
 return map;
}

async function seed(db,venue,{places=1,forms=1},withCounter){
 const refs=pass(prepareServicePilot('clinic')),plan=occupationCapacityPlan(),g=populationGroup(plan,city,districtId);
 g.counts.unclassified-=2;g.counts.unemployed=2;g.pinned={...g.counts,unemployed:0};
 const permits=new Map(),members=[],wallets=[],employers=[],policies=[];
 const team=[
  [guide,'road-1041035581','extra:medical-receptionist',plotId,clinicId,450,venue.reception.position],
  [doctor,'road-1041368797','base:0',address(city,4).id,hospitalId,475,[420,250]]
 ];
 for(const [localId,homePlotId,roleKey,site,id,startMinute,position] of team){
  const role=healthPolicies().find(p=>p.key===roleKey);
  const proof={...refs.proof,localId,homePlotId,proofId:pilotId+':worker:'+members.length,actorIndex:6100+members.length,
   city,districtId,certificates:role.policy.certificates};
  pass(await registerApprovedPilotLocalProof(db,scope,proof,approvedPilotIdentityBootstrap));
  pass(await activatePilotLocalIdentity(db,{...scope,localId,proofId:proof.proofId,proofRevision:1,expectedRevision:0,
   requestId:pilotId+':activate:'+members.length}));
  const member=pass(await readPilotLocalIdentity(db,{...scope,localId})),wallet=pilotId+':wallet:'+members.length;
  wallets.push({...tagged,id:wallet,balance:0});
  members.push({...tagged,localId,cid:member.cid,generation:member.generation,identityRevision:member.revision,wallet});
  employers.push({...refs.employer,id,city,districtId,worksite:{city,sector,plotId:site,floor:1},
   desk:{source:'mapped-default-service-point',room:site+':1',position},
   funding:{...refs.employer.funding,sourceRef:id+':appropriation',amount:30},
   roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:role.wage,currency:role.currency,requiredService:'clinic'}],
   shifts:[{startMinute,durationMinutes:240}]});
  policies.push({id,city,districtId,sector,capacity:1,open:true,syntheticOnly:true,roleCatalog:catalog,
   roles:[{roleKey,policy:role.policy}]});
 }
 pass(await initializeD1OccupationPilot(db,{...options,plan,seed:{...tagged,epoch,groups:[g],wallets,members,employers}}));
 const economy=createD1OccupationEconomy(db,{...options,serverPrincipal:principal,readAuthority:id=>permits.get(id)});
 const career=createPilotOccupationCoordinator({openEconomy:()=>economy,readPilotIdentity:readPilotLocalIdentity,
  readApprovedConfig:()=>({approvalId:pilotId,principal,workingAge:18,retirementAge:65,syntheticOnly:true,employers:policies}),
  authorizeTransition:async(_db,_scope,{person,decision,command})=>{
   const expected=team.find(row=>row[0]===person.localId&&row[1]===person.homePlotId);
   if(!expected||!decision.ok||command.target.employerId!==expected[4]||command.target.roleKey!==expected[2]||
     command.named?.localId!==person.localId)return false;
   const {authorityId,requestId,...intent}=command;
   permits.set(authorityId,{scope:occupationEconomyScope,id:authorityId,epoch,kind:'transition',intent,approved:true,
    eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
   return true;
  }});
 for(const [selection] of team)pass(await career.seekWork(db,scope,{selection,requestId:'approved_job_'+selection}));
 const [staff,clinician]=await Promise.all(members.map(m=>economy.readAssignmentForSubject(m)));
 assert.equal(staff.roleKey,'extra:medical-receptionist');assert.equal(clinician.roleKey,'base:0');
 await db.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,1,1,?,0)').bind(epoch,'private-pop-duty-d1-v1',
  withCounter?opening-900000:opening).run();
 const proof=refs.serviceProof;
 Object.assign(proof.patient,{localId:patient,city,homePlotId:'road-1041368817',proofId:pilotId+':patient'});
 Object.assign(proof.unit,{city,employerId:hospitalId,proofId:pilotId+':hospital'});
 pass(await initializePrivateClinicPilot(db,scope,proof,clinicPilotBootstrap));
 const p=await db.prepare('SELECT local_id localId,cid,generation,home_plot homePlotId,city FROM pop_pilot_clinic_patient').first();
 await db.prepare('INSERT INTO pop_pilot_community_slot VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(
  pilotId,epoch,offer,plotId,city,districtId,guide,doctor,p.cid,clinicId,hospitalId,forms,places,appointment,appointment+14400000,
  'road-1041202192').run();
 return {economy,staff,clinician,patient:p,guide:pass(await readPilotLocalIdentity(db,{...scope,localId:guide}))};
}

export async function communityFixture(t,workplaces,overrides={},native=null,work=null){
 const map=clinicMap(workplaces),venue=communityClinic(map,workplaces,city,plotId);
 const template=healthFixture(t,scope,work?.template),f=native?await native(template,scope):template,db=f.db;
 const subjects=await seed(db,venue,overrides,!!work);
 const one=(sql,...params)=>params.length?db.prepare(sql).bind(...params).first():db.prepare(sql).first();
 const head=()=>one('SELECT world_ms worldMs,motion_ms motionMs,world_version worldVersion,scene_rev sceneRevision FROM pop_pilot_duty_head');
 // This is the isolated fixture's shared test clock. Service code cannot adjust it.
 const advance=(elapsed,motion=elapsed)=>db.prepare('UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1,world_ms=world_ms+?,motion_ms=motion_ms+? WHERE epoch_id=?').bind(elapsed,motion,epoch).run();
 const evidence={offer,source:scope.mode,formal:false,approved:true,patientConsent:true,bookingApproved:true,
  patientCid:subjects.patient.cid,guideAssignment:subjects.staff.assignmentId,doctorAssignment:subjects.clinician.assignmentId,
  stationId:venue.reception.id,waitingId:venue.waiting.id,intervals:[],transferWait:[]};
 const service=(transform=x=>x)=>createCommunityIntake({db,map,workplaces,readScene:async(h,target)=>{
  const atDesk=work&&['queue','refer','depart'].includes(target.op);
  const active=atDesk?await work.counter():null;
  if(atDesk&&!active)return null;
  return transform(structuredClone({...evidence,...active,
   epochId:h.epochId,sampleWorldMs:h.worldMs,worldVersion:h.worldVersion,sceneRevision:h.sceneRevision}));
 }});
 async function walk(target){
  const first=await head(),person=target==='reception'?subjects.guide:subjects.patient;
  const others=target==='reception'?[]:[venue.reception];
  let v=communityJourney({map,workplaces,plotId,target,person,others});
  assert.ok(v,target);
  for(let n=0;n<120&&v.phase!=='arrived';n++){
   v=pilotSceneAdvance(map,v,others,{worldMs:first.worldMs+n*stepMs,motionMs:first.motionMs+n*stepMs});
   if(n===3)v=JSON.parse(JSON.stringify(v));
  }
  assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,2);
  await advance(v.seq*stepMs);
  const h=await head();
  const state={localId:v.localId,cid:v.cid,generation:v.generation,room:v.room,position:v.position};
  evidence[target==='reception'?'guide':'patient']=state;
  evidence[target==='reception'?'guideTrip':'trip']={...state,source:'authoritative-scene',immutable:true,epochId:epoch,
   beginMs:first.worldMs,motionMs:first.motionMs,endMs:h.worldMs,steps:v.seq,target,
   worldVersion:h.worldVersion,sceneRevision:h.sceneRevision};
  return {target,metres:v.walked/24,waitMs:v.waitMs,steps:v.seq};
 }
 async function wait(queue){
  for(let n=0;n<10;n++){
   const from=await head();
   assert.deepEqual(evidence.guide.position,venue.reception.position);
   assert.deepEqual(evidence.patient.position,venue.waiting.position);
   await advance(60000,0);
   const h=await head();
   evidence.intervals.push({source:'authoritative-scene',immutable:true,epochId:epoch,offer,queue,id:'actual-minute-'+n,
    startMs:from.worldMs,endMs:h.worldMs,worldVersion:h.worldVersion,sceneRevision:h.sceneRevision,
    guide:evidence.guide,patient:evidence.patient});
  }
 }
 return {f,db,one,map,service,head,walk,wait,evidence,subjects};
}

// Keep both bodies in the clinic while the hospital doctor actually walks
// to work. Only after check-in may the original patient owner take over.
export async function hospitalVisit(f,desk=null){
 const {db,head,evidence}=f;
 const scene=createPilotSceneOwner(db,scope,{economyOptions:{additionalRoles:catalog}});
 const owner=await clinicOwnerCandidate();
 let clinic=owner(db,scope,f.service().transfer);
 const referral=await f.one('SELECT request_id FROM pop_pilot_community_event WHERE stage=1');
 const observe=async op=>{
  const from=await head();
  const result=pass(await scene[op](cmd()));
  const h=await head();
  if(h.worldMs>from.worldMs){
   assert.deepEqual(evidence.guide.position,[107,244]);assert.deepEqual(evidence.patient.position,[420,290]);
   evidence.transferWait.push({source:'authoritative-scene',immutable:true,epochId:epoch,offer,
    queue:referral.request_id,id:'waiting-'+h.worldVersion,startMs:from.worldMs,endMs:h.worldMs,
    worldVersion:h.worldVersion,sceneRevision:h.sceneRevision,guide:evidence.guide,patient:evidence.patient});
  }
  return result.scene;
 };
 const payroll=createPilotPayrollCoordinator(db,{...scope,localIds:[doctor],serverPrincipal:principal,
  clockMode:'approved-isolated-test-clock',authorize:q=>q.pilotId===pilotId&&q.selection===doctor});
 let n=0;
 const cmd=()=>({selection:doctor,requestId:'community_service_'+(++n)});
 const work=action=>desk&&action==='advance-work'?desk.advance(cmd().requestId):payroll.operate({...cmd(),action});
 let v=await observe('startCommute');
 for(let i=0;i<120&&v.phase!=='arrived';i++)v=await observe('advanceCommute');
 assert.equal(v.phase,'arrived');const staffDistance=v.walkedMetres;
 for(let i=0;i<3&&(await head()).worldMs<appointment;i++)await observe('waitForShift');
 assert.equal((await head()).worldMs,appointment);
 const departure={op:'depart',requestId:'community_0003'};
 assert.equal((await f.service().act(departure)).ok,false);
 assert.ok(pass(await scene.checkIn(cmd())).scene.confirmedOnDuty);
 assert.equal((await f.service(p=>({...p,transferWait:[]})).act(departure)).ok,false);
 pass(await f.service().act(departure));
 assert.equal(pass(await f.service().history()).released,true);
 const held=pass(await work('hold-shift'));assert.equal(held.wageReserved,12);
 // With the original, unpatched owner a home-origin attempt must fail.
 assert.equal((await createPrivateClinicOwner(db,scope).startPatient(cmd())).ok,false);
 assert.equal((await owner(db,scope,f.service(p=>({...p,patientConsent:false})).transfer).startPatient(cmd())).ok,false);
 let q=pass(await clinic.startPatient(cmd()));
 assert.equal(q.patient.room,plotId+':1');assert.equal(q.patient.balance,100);
 assert.deepEqual([q.patient.x,q.patient.y],evidence.patient.position);
 evidence.patient=null; // the original clinic owner now holds the only moving patient
 for(let i=0;i<150&&q.patient.phase!=='arrived';i++){
  if(i===4){
   f.f.open();clinic=owner(db,scope,f.service().transfer);
   const initial=await head();
   const denied=owner(db,scope,f.service(p=>({...p,patientConsent:false})).transfer);
   assert.equal((await denied.advancePatient(cmd())).ok,false);
   assert.deepEqual(await head(),initial);
  }
  q=pass(await clinic.advancePatient(cmd()));
 }
 assert.equal(q.patient.phase,'arrived');assert.equal(q.patient.room,'district-5-4:1');
 const motion=JSON.parse((await f.one('SELECT motion FROM pop_pilot_clinic_patient')).motion);
 assert.deepEqual(motion.visitedRooms,[plotId+':1','street','district-5-4:1']);
 assert.equal(motion.crossedDoors,2);assert.equal(motion.originReceipt,departure.requestId);
 assert.equal(q.careReady,false);
 assert.equal(pass(await clinic.view(doctor)).careReady,false);
 assert.equal((await clinic.performCare(cmd())).ok,false);
 assert.equal(pass(await clinic.view(doctor)).patient.balance,100);
 const queued=(await head()).worldMs;
 for(let i=0;i<3&&(await head()).worldMs<queued+600000;i++)pass(await work('advance-work'));
 const waitMs=(await head()).worldMs-queued;assert.ok(waitMs>=600000);
 assert.equal(pass(await clinic.view(doctor)).careReady,true);
 const withdrawn=owner(db,scope,f.service(p=>({...p,patientConsent:false})).transfer);
 assert.equal((await withdrawn.view(doctor)).ok,false);
 assert.equal((await withdrawn.performCare(cmd())).ok,false);
 const request=cmd(),bill=pass(await clinic.performCare(request));
 assert.equal(bill.service.price,12);
 assert.deepEqual([bill.patient.balance,bill.unit.cash,bill.unit.stock],[88,12,1]);
 assert.equal(pass(await clinic.performCare(request)).replayed,true);
 assert.equal((await withdrawn.performCare(request)).ok,false);
 assert.equal(pass(await clinic.view(doctor)).careReady,false);
 assert.equal((await clinic.performCare(cmd())).ok,false);
 for(let i=0;i<30&&(await head()).worldMs<appointment+14400000;i++)pass(await work('advance-work'));
 assert.equal((await head()).worldMs,appointment+14400000);
 const guideWage=desk?await desk.settle():null;
 const wage=pass(await work('settle-wage'));assert.equal(wage.paid,12);
 assert.equal((await work('settle-wage')).ok,false);
 const history=pass(await f.service().history());
 assert.equal(history.originalService,true);assert.equal(history.hospitalCharge,12);
 assert.equal(history.communityFee,0);
 return {staffDistance,patientDistance:bill.patient.walkedMetres,waitMs,wage:wage.paid,...guideWage,rooms:motion.visitedRooms,
  appointments:history.steps,commands:n,balance:bill.patient.balance,cash:bill.unit.cash,stock:bill.unit.stock};
}
