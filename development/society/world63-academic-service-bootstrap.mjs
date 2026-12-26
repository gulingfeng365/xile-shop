// Standalone service pilot, never a migration of the deployed teacher trial.
// The pre-existing teacher and student map proofs are checked unchanged.
import {prepareTrialCity2Bootstrap} from './world63-occupation-trial-city2-bootstrap.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {academicStudentCandidate} from './world63-occupation-pilot-academic-orchestration.mjs';
import {academicBootstrap,registerApprovedPilotStudent} from './world63-occupation-pilot-academic.mjs';
import {initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {pilotEconomyPlan} from './world63-career-pilot.mjs';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {width,originY} from '../../site/city2d-region.js';
import {academicCatalog,academicScope as scope,academicDistrict,academicEmployer,academicSite,academicMarker,
 faculty,office,teacher,planAcademicUnit,researchCampus} from './world63-academic-service-plan.mjs';

export const academicOperator=Symbol('new-synthetic-academic-database-only');
const {pilotId,epoch}=scope,initialTime=Date.UTC(2026,11,24,23,35);
const no=reason=>({ok:false,formal:false,reason});
const tables=['identity_proofs','identity_records','identity_receipts','economy_head','economy_receipts','economy_assert',
 'duty_head','duty_binding','duty_receipt','scene_state','scene_receipts','academic_student','academic_actions',
 'academic_lessons','academic_course','academic_post','academic_log','academic_frame','work_interval'];

export async function initializeAcademicService(db,authority){
 if(authority!==academicOperator||!db?.prepare||!db.batch)return no('operator-required');
 try{
  const blank=tables.map(t=>'NOT EXISTS(SELECT 1 FROM pop_pilot_'+t+')').join(' AND ');
  if(!await db.prepare('SELECT 1 AS ok WHERE '+academicMarker+' AND '+blank).first())return no('fresh-academic-database-required');
  const source=prepareTrialCity2Bootstrap(),campus=researchCampus(),map=pilotSceneMap();
  if(!source.ok||!campus||source.proofs[0].localId!==teacher||source.modelCopyDistrictId!==academicDistrict||
   source.physicalMapWorksite.room!==office||academicStudentCandidate.teacherLocalId!==teacher)return no('approved-academic-source-changed');
  const tile=map.at(campus.i*width,originY(campus.j)),lot=map.venues.get(campus.id);
  if(lot?.use!=='education'||lot.schoolIndex!==campus.index||lot.city!==campus.city||lot.closed||!tile.stops[campus.id])return no('campus-unavailable');
  const group=source.pilot.group;
  if(group.population!==50461||group.counts.unemployed!==faculty.length||group.counts.unclassified<1)return no('model-envelope-changed');
  // D04 has 8,121 model pupils, not 8,121 admitted research students. Only
  // one seat and one final-year visiting student are authorized in this run.
  const plan=planAcademicUnit({kind:'university',population:group.population,pupilDemand:8121,eligibleLearners:1,
   studentSeats:1,trainingSeats:1,staffStations:faculty.length,shiftBudget:100,
   districtVacancies:group.jobs[5]-group.counts['employed:5'],approvedRoles:faculty.map(r=>r.key)});
  if(!plan||plan.posts.some(p=>p.count!==1)||!plan.plannedSeats||!plan.internshipCapacity)return no('unfunded-faculty');
  group.counts.unclassified--;group.counts.otherInactive++;
  group.pinned={...group.counts,unemployed:0,otherInactive:0};
  const tagged={scope:occupationEconomyScope,formal:false},members=[],wallets=[];
  for(const p of faculty){
   const role=plan.posts.find(r=>r.key===p.key),original=source.proofs.find(r=>r.localId===p.localId);
   const proof={...(original??source.proofs[0]),proofId:pilotId+':staff:'+p.slot,
    actorIndex:original?.actorIndex??(5300+p.slot),localId:p.localId,homePlotId:p.homePlotId,certificates:role.policy.certificates};
   const reg=await registerApprovedPilotLocalProof(db,scope,proof,approvedPilotIdentityBootstrap);
   if(!reg.ok||reg.replay)return no(reg.code??'existing-faculty-proof');
   const active=await activatePilotLocalIdentity(db,{...scope,localId:p.localId,expectedRevision:0,
    proofId:proof.proofId,proofRevision:1,requestId:pilotId+':admit:'+p.slot});
   const r=active.record;
   if(!active.ok||r?.employmentStatus!=='unemployed'||r.formal!==false||r.localId!==p.localId||r.homePlotId!==p.homePlotId)
    return no(active.code??'invalid-faculty-member');
   const wallet=pilotId+':wallet:'+p.slot;
   wallets.push({...tagged,id:wallet,balance:0});
   members.push({...tagged,localId:p.localId,cid:r.cid,generation:r.generation,identityRevision:r.identityRevision,wallet});
  }
  const employer={...tagged,id:academicEmployer,city:2,districtId:academicDistrict,sector:5,revision:1,existing:true,
   capacity:faculty.length,open:true,hiring:true,institution:'public',worksite:academicSite,desk:source.physicalMapWorksite.desk,
   funding:{kind:'appropriation',sourceRef:pilotId+':appropriation',amount:100,isolated:true,approved:true},
   roles:plan.posts.map(p=>({key:p.key,capacity:1,verifiedIncumbents:0,wagePerShift:p.wage,currency:p.currency,
    ...(p.key==='base:0'?{requiredService:'lesson'}:{})})),
   shifts:faculty.map(p=>({startMinute:p.startMinute,durationMinutes:240}))};
  const init=await initializeD1OccupationPilot(db,{requestedScope:occupationEconomyScope,pilotId,epoch,
   plan:pilotEconomyPlan(occupationCapacityPlan(),source.pilot),additionalRoles:academicCatalog,
   seed:{...tagged,epoch,groups:[group],employers:[employer],members,wallets}});
  if(!init.ok)return no(init.reason);
  const head=await db.prepare('INSERT INTO pop_pilot_duty_head SELECT ?,?,1,1,?,0 WHERE '+academicMarker+' RETURNING world_version')
   .bind(epoch,'private-pop-duty-d1-v1',initialTime).first();
  if(!head)return no('missing-academic-clock');
  const {teacherLocalId:_,...proof}=academicStudentCandidate;
  const approved=await registerApprovedPilotStudent(db,scope,{...proof,proofId:pilotId+':student'},academicBootstrap);
  if(!approved.ok||approved.replayed)return no(approved.code??'existing-student');
  // Synthetic incoming researcher profile, not an official degree or a
  // default for any other student. No credit, attendance or diploma yet.
  const transfer={admission:{age:25,education:19,school:campus.index,mastery:35,proofId:pilotId+':transfer'}};
  const course=await db.prepare(`INSERT INTO pop_pilot_academic_course
   (pilot_id,epoch,student_cid,school_id,seats,notebooks,placements,body)
   SELECT pilot_id,epoch,cid,?,1,1,1,? FROM pop_pilot_academic_student
   WHERE pilot_id=? AND epoch=? AND local_id=? AND `+academicMarker+' RETURNING revision')
   .bind(campus.index,JSON.stringify(transfer),pilotId,epoch,proof.localId).first();
  return course?.revision===0?{ok:true,formal:false,unemployed:members.length,hired:0,admitted:0,paid:0,
   population:group.population,isolatedBudget:100,plannedShiftCost:plan.cost,initialTime}:no('course-unavailable');
 }catch{return no('academic-bootstrap-failed')}
}
