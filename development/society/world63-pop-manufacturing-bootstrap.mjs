// Trusted operator helper; no HTTP endpoint, D1 provisioning or default migration.
import {scope,employerId,site,desk,operator,inspector,seedUnit,seedAuthority} from './world63-pop-manufacturing-pilot.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {createD1OccupationEconomy,initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {industries} from '../../site/city2d-jobs.js';
const members=[operator,inspector],roles=['base:0','base:2'],districtId='YD-XL-02-D01',tag={scope:occupationEconomyScope,formal:false},principal='server:trial-mfg-city1';
const seedGuard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode=?) AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) IN ('users','accounts','bank_accounts','society_world','society_entities','society_receipts','sessions') OR lower(name) GLOB 'pop_pilot_retail_*' OR lower(name) GLOB 'pop_pilot_academic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_clinic_*')";
export async function initializeManufacturing(db,authority){
 if(authority!==seedAuthority||!(await db.prepare('SELECT 1 AS ok WHERE '+seedGuard).bind(scope.pilotId,scope.epoch,scope.mode).first())?.ok)return {ok:false,reason:'unapproved-realm'};
 if((await db.prepare('SELECT count(*) AS n FROM pop_pilot_mfg_unit').first()).n)return {ok:false,reason:'already-seeded'};
 const plan=occupationCapacityPlan(),c=populationGroup(plan,1,districtId),group=populationGroup(plan,1,districtId,{minor:0,retired:0,unemployed:2,otherInactive:0,unclassified:c.counts.unclassified-2});
 group.pinned={...group.counts,unemployed:0};
 const people=[];
 for(const [n,localId] of members.entries()){
  const home=readLocalResidentEvidence({city:1,localId});if(!home?.ok||home.mapIdentity.student)return {ok:false,reason:'missing-map-resident'};
  const proof={source:'synthetic-independent-civil-register',localId,proofId:'mfg:person:'+n,proofRevision:1,actorIndex:4380+n,generation:1,city:1,districtId,homePlotId:home.home.plotId,originDistrictId:null,age:30+n,education:12,experience:3,minWage:12,certificates:['mill-role-'+n],preferences:Array.from({length:12},(_,i)=>i===7?1000:0),employmentStatus:'unemployed'};
  const r=await registerApprovedPilotLocalProof(db,scope,proof,approvedPilotIdentityBootstrap);if(!r.ok)return r;
  const p=await activatePilotLocalIdentity(db,{...scope,localId,proofId:proof.proofId,proofRevision:1,expectedRevision:0,requestId:'mfg:admit:'+n});if(!p.ok)return p;
  const i=await readPilotLocalIdentity(db,{...scope,localId});people.push({...tag,localId,cid:i.cid,generation:i.generation,identityRevision:i.revision,wallet:'pilot-wallet:'+localId});
 }
 const employer={...tag,id:employerId,city:1,districtId,sector:7,revision:1,capacity:2,open:true,hiring:true,existing:true,institution:'enterprise',funding:{kind:'operating',sourceRef:'mfg:isolated-wage-budget',amount:60,isolated:true},roles:roles.map((key,n)=>({key,capacity:1,verifiedIncumbents:0,wagePerShift:industries[7].jobs[n?2:0].pay,currency:'联邦币'})),worksite:site,desk,shifts:[{startMinute:480,durationMinutes:240}],shiftMs:14400000};
 const seed={...tag,epoch:scope.epoch,groups:[group],employers:[employer],members:people,wallets:people.map(p=>({...tag,id:p.wallet,balance:0}))};
 const e=await initializeD1OccupationPilot(db,{requestedScope:occupationEconomyScope,...scope,serverPrincipal:principal,seed});if(!e.ok)return e;
 await db.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').bind(scope.epoch,'private-pop-duty-d1-v1',1,1,Date.UTC(2026,11,24,23,30),0).run();return seedUnit(db,seedAuthority);
}
export function manufacturingCareer(db){
 const plan=occupationCapacityPlan(),proofs=new Map(),economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,...scope,plan,serverPrincipal:principal,readAuthority:k=>proofs.get(k)});
 const coordinator=createPilotOccupationCoordinator({openEconomy:()=>economy,readPilotIdentity:readPilotLocalIdentity,
  readApprovedConfig:(_db,_scope,p)=>{const n=members.indexOf(p.localId);return n<0?null:{approvalId:scope.pilotId,principal,workingAge:18,retirementAge:65,syntheticOnly:true,employers:[{id:employerId,city:1,districtId,sector:7,capacity:2,open:true,syntheticOnly:true,roleCatalog:[],roles:[{roleKey:roles[n],policy:{minAge:18,minEducation:0,minExperience:1,rank:n?2:0,openings:1,capacity:1,certificates:['mill-role-'+n]}}]}]};},
  authorizeTransition:async(_db,_scope,{person,decision,command})=>{const n=members.indexOf(person.localId);if(n<0||!decision?.ok||command.named?.localId!==person.localId||command.target?.roleKey!==roles[n]||command.target.employerId!==employerId)return false;
   const {authorityId,requestId,...intent}=command;proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch:scope.epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});return true;}
 });
 return {seek:input=>coordinator.seekWork(db,scope,input),scene:createPilotSceneOwner(db,scope,{economyOptions:{plan}})};
}
