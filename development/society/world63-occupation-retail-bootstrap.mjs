// Standalone explicit synthetic cashier/customer population pilot. No formal
// identity, employment, asset, business, shop income or world clock writes.
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope,occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {initializePrivateRetailPilot,retailPilotBootstrap} from './world63-occupation-retail-pilot.mjs';
import {pilotSceneMap,pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
export const approvedRetailBootstrap=Symbol('operator-only-approved-retail-pilot-initialization');
const mode='isolated-nonplayer-v1',city=1,sector=6,districtId='YD-XL-02-D01',initialClock=Date.UTC(2026,11,24,23,30);
const pilotId='trial-retail-city1',epoch='synthetic.pop.retail.city1.v1',selection='local-10633-10690-0',homePlotId='road-890730574',customerId='local-10631-10691-0',customerHome='road-890813881',roleKey='base:1',roleLabel='收银员',employerId='pilot:trial-retail-city1:bakery';
const no=reason=>({ok:false,reason,formal:false}),tag={scope:occupationEconomyScope,formal:false};
export const retailRealmSql="NOT EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_academic_*')";
const marker="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions')) AND "+retailRealmSql;
export function retailManifest(){
 const scope={pilotId,epoch,mode},catalog=[],plotId='district-'+city+'-'+sector;
 const policy={approvalId:pilotId,principal:'server:'+pilotId,workingAge:18,retirementAge:65,syntheticOnly:true,
 employers:[{id:employerId,city,districtId,sector,capacity:1,open:true,syntheticOnly:true,roleCatalog:catalog,
 roles:[{roleKey,policy:{minAge:18,minEducation:0,minExperience:1,rank:1,openings:1,capacity:1,certificates:['pilot-cashier']}}]}]};
 return {kind:'retail',pilotId,epoch,selection,customerId,scope,city,districtId,sector,roleKey,roleLabel,employerId,catalog,policy,initialClock,formal:false,syntheticOnly:true,
 site:{city,sector,plotId,floor:1},desk:{source:'mapped-default-service-point',room:plotId+':1',position:[420,250]}};
}
export function prepareRetailPilot(){
 try{
 const m=retailManifest(),plan=occupationCapacityPlan(),base=populationGroup(plan,city,districtId);
 if(!base||base.counts.unclassified<1)return no('local-population-unavailable');
 const group=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:1,otherInactive:0,unclassified:base.counts.unclassified-1});
 if(!group)return no('local-group-unavailable');group.pinned={...group.counts,unemployed:0};
 const worker=readLocalResidentEvidence({city,localId:selection}),customer=readLocalResidentEvidence({city,localId:customerId}),map=pilotSceneMap(),adr=address(city,sector),door=map.at(adr.i*width,originY(adr.j)).stops[adr.id]?.slice(0,2);
 if(!worker.ok||worker.mapIdentity.student||worker.home.plotId!==homePlotId||!customer.ok||customer.mapIdentity.student||customer.home.plotId!==customerHome||!door)return no('local-geometry-unavailable');
 const path=pilotScenePath(map,'street',city,worker.home.door,door),customerPath=pilotScenePath(map,'street',city,customer.home.door,door);
 if(!path||!customerPath)return no('local-route-unavailable');
 const proof={source:'synthetic-independent-civil-register',localId:selection,proofId:pilotId+':worker',proofRevision:1,actorIndex:4300,generation:1,city,districtId,homePlotId,originDistrictId:null,age:31,education:12,experience:3,minWage:12,certificates:['pilot-cashier'],preferences:Array.from({length:12},(_,i)=>i===sector?1000:0),employmentStatus:'unemployed'};
 const serviceProof={formal:false,source:'approved-synthetic-customer-and-retail-unit',customer:{localId:customerId,city,homePlotId:customerHome,proofId:pilotId+':customer',proofRevision:1,generation:1,balance:100},unit:{city,employerId,proofId:pilotId+':retail-unit',stock:2,cash:0}};
 const employer={...tag,id:employerId,city,districtId,sector,revision:1,capacity:1,open:true,hiring:true,existing:true,institution:'enterprise',
 funding:{kind:'operating',sourceRef:pilotId+':isolated-funding',amount:100,isolated:true},roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:14,currency:occupationCurrency}],
 worksite:m.site,desk:m.desk,shifts:[{startMinute:480,durationMinutes:240}],shiftMs:14400000};
 return {ok:true,...m,proof,serviceProof,group,employer,workerStreetDistanceMetres:path.distance/24,customerStreetDistanceMetres:customerPath.distance/24,physicalMapWorksite:{...m.site,door}};
 }catch{return no('prepare-retail-unavailable')}
}
export async function bootstrapRetailPilot(db,approval,authority){
 const m=prepareRetailPilot();if(!m.ok)return m;
 if(authority!==approvedRetailBootstrap||approval?.approved!==true||approval?.pilotId!==pilotId||approval.epoch!==epoch||approval.mode!==mode||approval.selection!==selection||typeof approval.proofId!=='string'||!db?.prepare)return no('retail-bootstrap-not-authorized');
 try{
 const base=[pilotId,epoch],get=(sql,...values)=>db.prepare(sql).bind(...values).first();
 if(!(await get('SELECT 1 AS ok WHERE '+marker,...base))?.ok)return no('retail-private-marker-unavailable');
 for(const table of ['pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_duty_head','pop_pilot_duty_binding','pop_pilot_duty_receipt','pop_pilot_scene_state','pop_pilot_scene_receipts','pop_pilot_retail_unit','pop_pilot_retail_customer','pop_pilot_retail_actions']){
  if((await get('SELECT count(*) AS n FROM '+table)).n!==0)return no('retail-pilot-not-empty');
 }
 const reg=await registerApprovedPilotLocalProof(db,m.scope,m.proof,approvedPilotIdentityBootstrap);if(!reg.ok)return no(reg.code);
 const admitted=await activatePilotLocalIdentity(db,{...m.scope,localId:selection,proofId:m.proof.proofId,proofRevision:m.proof.proofRevision,expectedRevision:0,requestId:pilotId+':civil-admit'});if(!admitted.ok)return no(admitted.code);
 const person=await readPilotLocalIdentity(db,{...m.scope,localId:selection});if(!person.ok||person.employmentStatus!=='unemployed'||person.formal!==false)return no('worker-not-admitted');
 const wallet='pilot-wallet:'+selection,seed={...tag,epoch,groups:[m.group],employers:[m.employer],wallets:[{...tag,id:wallet,balance:0}],members:[{...tag,localId:selection,cid:person.cid,generation:person.generation,identityRevision:person.revision,wallet}]};
 const init=await initializeD1OccupationPilot(db,{requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:m.policy.principal,seed});if(!init.ok)return no(init.reason);
 const h=await get('INSERT INTO pop_pilot_duty_head SELECT ?,?,?,?,?,? WHERE '+marker+' RETURNING world_version',epoch,'private-pop-duty-d1-v1',1,1,initialClock,0,...base);
 if(h?.world_version!==1)return no('retail-head-unavailable');
 const seeded=await initializePrivateRetailPilot(db,m.scope,m.serviceProof,retailPilotBootstrap);if(!seeded.ok)return no(seeded.code);
 return {ok:true,formal:false,scope:m.scope,selection,initialClock,seededEmployment:0,seededAttendance:0,seededService:0};
 }catch{return no('retail-bootstrap-unavailable')}
}
