// Approved empty, isolated synthetic pilot only; never imported by the runtime gateway.
import {communityScope as scope,createCommunityIntake} from './world63-health-service-community.mjs';
import {communityClinic} from './world63-health-service-community-route.mjs';
import {healthPolicies} from './world63-health-service-plan.mjs';
import {prepareServicePilot} from './world63-occupation-service-pilot-bootstrap.mjs';
import {readPilotLocalIdentity,registerApprovedPilotLocalProof,approvedPilotIdentityBootstrap,activatePilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy,initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {clinicPilotBootstrap,initializePrivateClinicPilot} from './world63-occupation-clinic-pilot.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {address} from '../../site/city2d-jobs.js';
const need=(v,message='synthetic seed mismatch')=>{if(!v)throw Error(message)};
const equal=(x,y)=>need(x===y);
const pass=r=>{need(r?.ok,JSON.stringify(r));return r};
export const city=5,districtId='YD-XL-06-D01',sector=4,catalog=roleCatalogForSector(sector),plotId='road-1041035586';
const {pilotId,epoch}=scope,principal='server:'+pilotId,offer=pilotId+':permit';
const doctor='local-11357-12498-0',guide='local-11369-12494-0',patient='local-11362-12498-0';
const clinicId='pilot:'+pilotId+':community',hospitalId='pilot:'+pilotId+':hospital';
const opening=Date.UTC(2026,11,24,23,30),appointment=opening+1500000;
const options={requestedScope:occupationEconomyScope,pilotId,epoch,additionalRoles:catalog};
const tagged={scope:occupationEconomyScope,formal:false};

export async function seedCommunity(db,venue,{places=1,forms=1}={}){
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
 equal(staff.roleKey,'extra:medical-receptionist');equal(clinician.roleKey,'base:0');
 await db.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,1,1,?,0)').bind(epoch,'private-pop-duty-d1-v1',
  opening-900000).run();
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

