// Private operator-only bootstrap for one approved service pilot per D1.
// No formal snapshot or named citizen copied; use packaged model aggregate
// and independently surveyed existing map locals. No employment assignment,
// arrival, attendance, care, cleaning or service transaction is seeded.
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope,occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {initializePrivateClinicPilot,clinicPilotBootstrap} from './world63-occupation-clinic-pilot.mjs';
import {initializePrivateCleaningPilot,cleaningPilotBootstrap,approvedProposedCleanerRole} from './world63-occupation-cleaning-pilot.mjs';
import {pilotSceneMap,pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
export const approvedServicePilotBootstrap=Symbol('operator-only-approved-service-pilot-initialization');
const mode='isolated-nonplayer-v1',city=1,districtId='YD-XL-02-D01',initialClock=Date.UTC(2026,11,24,23,30);
const no=reason=>({ok:false,reason,formal:false});
const defs=Object.freeze({
 clinic:Object.freeze({pilotId:'trial-clinic-city1',epoch:'synthetic.pop.clinic.city1.v1',selection:'local-10631-10691-0',homePlotId:'road-890813881',actorIndex:4100,sector:4,roleKey:'base:0',roleLabel:'医生',employerId:'pilot:trial-clinic-city1:hospital',certificate:'pilot-doctor'}),
 cleaning:Object.freeze({pilotId:'trial-cleaning-city1',epoch:'synthetic.pop.cleaning.city1.v1',selection:'local-10635-10690-0',homePlotId:'road-890730582',actorIndex:4200,sector:9,roleKey:'extra:cleaner',roleLabel:'保洁员',employerId:'pilot:trial-cleaning-city1:property',certificate:'pilot-cleaner'})
});
const copy=x=>structuredClone(x);
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(x);
const eq=(a,b)=>a&&b&&a.pilotId===b.pilotId&&a.epoch===b.epoch&&a.mode===b.mode;
export function serviceManifest(kind){
 const d=Object.hasOwn(defs,kind)?defs[kind]:null;if(!d)return null;
 const scope={pilotId:d.pilotId,epoch:d.epoch,mode},catalog=kind==='cleaning'?[copy(approvedProposedCleanerRole)]:[],plotId='district-'+city+'-'+d.sector;
 const policy={approvalId:d.pilotId,principal:'server:'+d.pilotId,workingAge:18,retirementAge:65,syntheticOnly:true,
  employers:[{id:d.employerId,city,districtId,sector:d.sector,capacity:1,open:true,syntheticOnly:true,roleCatalog:catalog,
   roles:[{roleKey:d.roleKey,policy:{minAge:18,minEducation:kind==='clinic'?12:0,minExperience:1,rank:1,openings:1,capacity:1,certificates:[d.certificate]}}]}]};
 return {kind,...d,scope,city,districtId,catalog,policy,initialClock,formal:false,syntheticOnly:true,
  site:{city,sector:d.sector,plotId,floor:1},desk:{source:'mapped-default-service-point',room:plotId+':1',position:[420,250]}};
}
export function prepareServicePilot(kind){
 try{
  const m=serviceManifest(kind);if(!m)return no('invalid-manifest');
  const plan=occupationCapacityPlan(),base=populationGroup(plan,city,districtId);
  if(!base||base.counts.unclassified<1)return no('local-model-population-unavailable');
  const group=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:1,otherInactive:0,unclassified:base.counts.unclassified-1});
  if(!group)return no('local-model-group-unavailable');
  group.pinned={...group.counts,unemployed:0};
  const home=readLocalResidentEvidence({city,localId:m.selection}),map=pilotSceneMap(),adr=address(city,m.sector),door=map.at(adr.i*width,originY(adr.j)).stops[adr.id]?.slice(0,2);
  if(!home.ok||home.mapIdentity.student||home.home.plotId!==m.homePlotId||!door)return no('worker-map-unavailable');
  const path=pilotScenePath(map,'street',city,home.home.door,door);
  if(!path)return no('worker-route-unavailable');
  const proof={source:'synthetic-independent-civil-register',localId:m.selection,proofId:m.pilotId+':worker',proofRevision:1,actorIndex:m.actorIndex,generation:1,city,districtId,homePlotId:m.homePlotId,originDistrictId:null,age:31,education:16,experience:5,minWage:12,certificates:[m.certificate],preferences:Array.from({length:12},(_,i)=>i===m.sector?1000:0),employmentStatus:'unemployed'};
  let serviceProof;
  if(kind==='clinic'){
   const p=readLocalResidentEvidence({city,localId:'local-10631-10692-0'});if(!p.ok||p.mapIdentity.student||p.home.plotId!=='road-890897197'||!pilotScenePath(map,'street',city,p.home.door,door))return no('patient-route-unavailable');
   serviceProof={formal:false,source:'approved-synthetic-patient-and-clinic-unit',patient:{localId:p.localId,city,homePlotId:p.home.plotId,proofId:m.pilotId+':patient',proofRevision:1,generation:1,health:50,energy:40,balance:100},unit:{city,employerId:m.employerId,proofId:m.pilotId+':clinic-unit',stock:2,cash:0}};
  }else serviceProof={formal:false,source:'approved-synthetic-cleaning-work-order',workOrder:'cleaning-floor-1',proofId:m.pilotId+':work-order',employerId:m.employerId,city,room:m.desk.room,patch:[300,420],disposal:[205,245],dirt:60,clothCharges:3,bags:1};
  const tagged={scope:occupationEconomyScope,formal:false},publicSector=kind==='clinic';
  const employer={...tagged,id:m.employerId,city,districtId,sector:m.sector,revision:1,capacity:1,open:true,hiring:true,existing:true,institution:publicSector?'public':'enterprise',
   funding:{kind:publicSector?'appropriation':'operating',sourceRef:m.pilotId+':isolated-funding',amount:100,isolated:true,...(publicSector?{approved:true}:{})},
   roles:[{key:m.roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:12,currency:occupationCurrency,...(publicSector?{requiredService:'clinic'}:{})}],worksite:m.site,desk:m.desk,shifts:[{startMinute:480,durationMinutes:240}],shiftMs:14400000};
  return {ok:true,...m,proof,serviceProof,group,employer,workerStreetDistanceMetres:path.distance/24,physicalMapHome:home.home,physicalMapWorksite:{...m.site,door},
   modelEvidence:'packaged-base-population-only; district is synthetic accounting copy, not formal demographic or resident proof'};
 }catch{return no('prepare-service-manifest-unavailable')}
}
export function serviceRealmSql(kind){
 if(kind!=='clinic'&&kind!=='cleaning')throw TypeError('unsupported service realm');
 const opposite=kind==='clinic'?'pop_pilot_cleaning_':'pop_pilot_clinic_';
 return "NOT EXISTS(SELECT 1 FROM sqlite_master WHERE substr(lower(name),1,"+opposite.length+")='"+opposite+"')";
}
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
// Called only by approved operator on a fresh, separately initialized private
// schema/marker. No HTTP path. Stops on partial failure; never resets/replaces
// a previous pilot. Operator capture can replay exact initial rows separately.
export async function bootstrapApprovedOccupationServicePilot(db,kind,approval,authority){
 if(authority!==approvedServicePilotBootstrap||approval?.approved!==true||!key(approval.proofId)||approval.kind!==kind||!db?.prepare)return no('service-bootstrap-not-authorized');
 const m=prepareServicePilot(kind);if(!m.ok||!eq(approval,m.scope)||approval.selection!==m.selection)return no('service-manifest-not-authorized');
 try{
  const {pilotId,epoch}=m.scope,base=[pilotId,epoch],get=(sql,...values)=>db.prepare(sql).bind(...values).first();
  if(!await get('SELECT 1 AS ok WHERE '+guard+' AND '+serviceRealmSql(kind),...base))return no('service-private-marker-unavailable');
  for(const table of ['pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_duty_head','pop_pilot_duty_binding','pop_pilot_duty_receipt','pop_pilot_scene_state','pop_pilot_scene_receipts',...(kind==='clinic'?['pop_pilot_clinic_unit','pop_pilot_clinic_patient','pop_pilot_clinic_actions']:['pop_pilot_cleaning_job','pop_pilot_cleaning_actions'])]){
   if((await get('SELECT count(*) AS n FROM '+table)).n!==0)return no('service-pilot-not-empty');
  }
  const registered=await registerApprovedPilotLocalProof(db,m.scope,m.proof,approvedPilotIdentityBootstrap);
  if(!registered.ok)return no(registered.code);
  const admitted=await activatePilotLocalIdentity(db,{...m.scope,localId:m.selection,proofId:m.proof.proofId,proofRevision:m.proof.proofRevision,expectedRevision:0,requestId:m.pilotId+':civil-admit'});
  if(!admitted.ok)return no(admitted.code);
  const person=await readPilotLocalIdentity(db,{...m.scope,localId:m.selection});
  if(!person.ok||person.employmentStatus!=='unemployed'||person.formal!==false)return no('worker-identity-not-admitted');
  const tagged={scope:occupationEconomyScope,formal:false},wallet='pilot-wallet:'+m.selection;
  const seed={...tagged,epoch,groups:[m.group],employers:[m.employer],wallets:[{...tagged,id:wallet,balance:0}],members:[{...tagged,localId:m.selection,cid:person.cid,generation:person.generation,identityRevision:person.revision,wallet}]};
  const init=await initializeD1OccupationPilot(db,{requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:m.policy.principal,additionalRoles:m.catalog,seed});
  if(!init.ok)return no(init.reason);
  const h=await get('INSERT INTO pop_pilot_duty_head SELECT ?,?,?,?,?,? WHERE '+guard+' AND '+serviceRealmSql(kind)+' RETURNING world_version',epoch,'private-pop-duty-d1-v1',1,1,initialClock,0,...base);
  if(h?.world_version!==1)return no('service-head-unavailable');
  const seeded=kind==='clinic'?await initializePrivateClinicPilot(db,m.scope,m.serviceProof,clinicPilotBootstrap):await initializePrivateCleaningPilot(db,m.scope,m.serviceProof,cleaningPilotBootstrap);
  if(!seeded.ok)return no(seeded.code);
  const economyRow=await get('SELECT body FROM pop_pilot_economy_head WHERE pilot_id=? AND epoch=?',...base),e=JSON.parse(economyRow.body);
  if(e.assignments?.length!==0||e.shifts?.length!==0)return no('unexpected-initial-employment');
  for(const table of ['pop_pilot_economy_receipts','pop_pilot_duty_binding','pop_pilot_duty_receipt','pop_pilot_scene_state','pop_pilot_scene_receipts',kind==='clinic'?'pop_pilot_clinic_actions':'pop_pilot_cleaning_actions'])if((await get('SELECT count(*) AS n FROM '+table)).n!==0)return no('unexpected-initial-action');
  return {ok:true,formal:false,scope:m.scope,kind,selection:m.selection,initialClock,roleLabel:m.roleLabel,workerStreetDistanceMetres:m.workerStreetDistanceMetres,seededEmployment:0,seededAttendance:0,seededService:0};
 }catch{return no('service-bootstrap-unavailable')}
}
