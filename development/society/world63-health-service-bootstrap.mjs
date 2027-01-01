// Provision only a NEW independent, empty, marked DB. No operator seed
// entry point in the HTTP module. Workers begin unemployed and at home.
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope,occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {prepareServicePilot} from './world63-occupation-service-pilot-bootstrap.mjs';
import {clinicPilotBootstrap,initializePrivateClinicPilot} from './world63-occupation-clinic-pilot.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {civicWorksite} from './world63-occupation-duty-scene.mjs';
import {pilotSceneMap,pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {healthTeam,healthScope,healthEmployer,healthDistrict,healthSite,healthRoom,healthMarker,healthPatient,planHealthUnit} from './world63-health-service-plan.mjs';

export const healthOperator=Symbol('new-synthetic-health-database-only');
const {pilotId,epoch}=healthScope;
const initialTime=Date.UTC(2026,11,24,23,20);
const no=reason=>({ok:false,formal:false,reason});
const tables=['identity_proofs','identity_records','identity_receipts','economy_head','economy_receipts','economy_assert',
 'duty_head','duty_binding','duty_receipt','scene_state','scene_receipts','clinic_unit','clinic_patient','clinic_actions',
 'health_visit','health_task','health_post','health_opening','health_frame','work_interval'];
export async function initializeHealthService(db,authority){
 if(authority!==healthOperator||!db?.prepare||!db.batch)return no('operator-required');
 try{
  const empty=tables.map(t=>'NOT EXISTS(SELECT 1 FROM pop_pilot_'+t+')').join(' AND ');
  if(!await db.prepare('SELECT 1 AS ok WHERE '+healthMarker+' AND '+empty).first())return no('fresh-health-scope-required');
  const clinic=prepareServicePilot('clinic'),map=pilotSceneMap();
  if(!clinic.ok||clinic.serviceProof.patient.localId!==healthPatient||
    civicWorksite(map,healthSite)?.room!==healthRoom||
    healthTeam.some(p=>!pilotScenePath(map,healthRoom,healthSite.city,[420,250],p.xy)))return no('hospital-map-changed');
  const plan=occupationCapacityPlan(),raw=populationGroup(plan,healthSite.city,healthDistrict);
  if(!raw||raw.counts.unclassified<healthTeam.length)return no('district-unavailable');
  // Only one part of this model district's 3,384 daily visits is allocated
  // to this synthetic 1F unit. No assertion of 60 actual patients.
  const capacity=planHealthUnit({kind:'hospital',population:raw.population,clinicDemand:3384,
   capacity:60,workplaces:healthTeam.length,shiftBudget:200,districtVacancies:raw.jobs[4]-raw.counts['employed:4'],
   authorizedRoleKeys:healthTeam.map(p=>p.roleKey)});
  if(capacity?.allocatedPosts!==healthTeam.length||capacity.posts.some(p=>p.count!==1))return no('funded-posts-unavailable');
  const group=populationGroup(plan,healthSite.city,healthDistrict,{minor:0,retired:0,unemployed:healthTeam.length,
   otherInactive:0,unclassified:raw.counts.unclassified-healthTeam.length});
  group.pinned={...group.counts,unemployed:0};
  const tagged={scope:occupationEconomyScope,formal:false},members=[],wallets=[];
  for(const p of healthTeam){
   const role=capacity.posts.find(r=>r.key===p.roleKey);
   const proof={...clinic.proof,proofId:pilotId+':worker:'+p.slot,actorIndex:5100+p.slot,localId:p.localId,
    homePlotId:p.homePlotId,certificates:role.policy.certificates};
   const registered=await registerApprovedPilotLocalProof(db,healthScope,proof,approvedPilotIdentityBootstrap);
   if(!registered.ok||registered.replay)return no(registered.code??'worker-proof-already-present');
   const activated=await activatePilotLocalIdentity(db,{...healthScope,localId:p.localId,proofId:proof.proofId,
    proofRevision:1,expectedRevision:0,requestId:pilotId+':admit:'+p.slot});
   if(!activated.ok)return no(activated.code);
   const person=await readPilotLocalIdentity(db,{...healthScope,localId:p.localId});
   if(!person?.ok||person.formal!==false||person.employmentStatus!=='unemployed')return no('not-unemployed');
   const wallet='pilot-wallet:'+p.localId;
   wallets.push({...tagged,id:wallet,balance:0});
   members.push({...tagged,localId:p.localId,cid:person.cid,generation:person.generation,identityRevision:person.revision,wallet});
  }
  const employer={...clinic.employer,id:healthEmployer,capacity:healthTeam.length,
   funding:{...clinic.employer.funding,sourceRef:pilotId+':health-appropriation',amount:200},
   // The common wage owner requires a matching duty event for each
   // contract. A clinic:team: duty is neither a charge nor a diagnosis.
   roles:capacity.posts.map(p=>({key:p.key,capacity:p.count,verifiedIncumbents:0,wagePerShift:p.wage,
    currency:occupationCurrency,requiredService:'clinic'})),
   shifts:healthTeam.map(p=>({startMinute:p.startMinute,durationMinutes:240}))};
  const init=await initializeD1OccupationPilot(db,{requestedScope:occupationEconomyScope,pilotId,epoch,plan,
   additionalRoles:roleCatalogForSector(4),seed:{...tagged,epoch,groups:[group],employers:[employer],members,wallets}});
  if(!init.ok)return no(init.reason);
  const head=await db.prepare('INSERT INTO pop_pilot_duty_head SELECT ?,?,1,1,?,0 WHERE '+healthMarker+' RETURNING world_version')
   .bind(epoch,'private-pop-duty-d1-v1',initialTime).first();
  if(!head)return no('clock-unavailable');
  const proof=clinic.serviceProof;proof.patient.proofId=pilotId+':patient';
  proof.unit={...proof.unit,proofId:pilotId+':unit',employerId:healthEmployer};
  const linked=await initializePrivateClinicPilot(db,healthScope,proof,clinicPilotBootstrap);
  if(!linked.ok||linked.replayed)return no(linked.code??'existing-clinic');
  const visit=await db.prepare(`INSERT INTO pop_pilot_health_visit
   (pilot_id,epoch,patient_cid,employer_id,forms,nursing_kits,lab_packs)
   SELECT p.pilot_id,p.epoch,p.cid,u.employer_id,1,1,1
   FROM pop_pilot_clinic_patient p JOIN pop_pilot_clinic_unit u USING(pilot_id,epoch)
   WHERE p.pilot_id=? AND p.epoch=? AND p.local_id=? AND u.employer_id=? AND `+healthMarker+' RETURNING revision')
   .bind(pilotId,epoch,healthPatient,healthEmployer).first();
  if(visit?.revision!==0)return no('visit-initialization-failed');
  return {ok:true,formal:false,initialTime,unemployed:members.length,hired:0,attendance:0,services:0,paid:0,
   modelDistrict:group.population,isolatedBudget:200,plannedShiftCost:capacity.plannedCost};
 }catch{return no('health-bootstrap-failed')}
}
