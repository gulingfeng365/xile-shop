// Fresh isolated synthetic municipal shift. Reuses #528 compiler, original
// named career/scene/duty, work interval and economy settlement owners.
// Not a change to #515/#526, #528 DB, or formal worker/wallet/budget.
import {compileCatalogStaffing,staffingScope} from './world63-pop-catalog-staffing-bridge.mjs';
import {address,resident,shiftMs} from '../../site/city2d-jobs.js';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {occupationEconomyScope as scope,occupationCurrency,popPilotMode} from './world63-occupation-economy-contract.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {createPilotPayrollCoordinator,payrollPilotScope} from './world63-occupation-pilot-payroll.mjs';
export const pilotId='admin-payroll-v1',epoch='synthetic.admin-payroll.v1',mode=popPilotMode,selection='local-10631-10693-0',principal='server:admin-payroll-v1';
export const endpoint='/api/world/world63/pop-admin-payroll';
export const adminPayrollBootstrapApproval=Symbol('approved-synthetic-admin-budget');
const city=1,sector=0,districtId='YD-XL-02-D01',roleKey='base:1',plotId='district-1-0',desk={source:'mapped-default-service-point',room:plotId+':1',position:[420,250]},base={pilotId,epoch,mode},tag={scope,formal:false};
const no=reason=>({ok:false,reason,formal:false}),key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{8,45}$/.test(x),context={requestedScope:scope,pilotId,epoch,serverPrincipal:principal};
const getter=db=>(q,...args)=>db.prepare(q).bind(...args).first();
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger') AND NOT((type='table' AND name IN ('pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_economy_assert','pop_pilot_duty_head','pop_pilot_duty_binding','pop_pilot_duty_receipt','pop_pilot_scene_state','pop_pilot_scene_receipts','pop_pilot_work_interval','pop_pilot_meta','pop_pilot_admin_payroll_case')) OR (type='view' AND name IN ('pop_pilot_identity_attested','pop_pilot_identity_employable','pop_pilot_work_held','pop_pilot_work_desk','pop_pilot_work_classroom','pop_pilot_work_position','pop_pilot_work_external_span','pop_pilot_work_academic_event','pop_pilot_work_verified_event','pop_pilot_work_span')) OR (type='trigger' AND name IN ('pop_pilot_identity_proofs_insert_guard','pop_pilot_identity_proofs_update_guard','pop_pilot_identity_proofs_delete_guard','pop_pilot_identity_records_insert_guard','pop_pilot_identity_records_update_guard','pop_pilot_identity_records_delete_guard','pop_pilot_identity_receipts_insert_guard','pop_pilot_identity_receipts_update_guard','pop_pilot_identity_receipts_delete_guard','pop_pilot_economy_begin','pop_pilot_economy_finish','pop_pilot_scene_check','pop_pilot_scene_apply','pop_pilot_scene_proof_insert','pop_pilot_scene_proof_update','pop_pilot_scene_proof_delete','pop_pilot_scene_identity_insert','pop_pilot_scene_identity_update','pop_pilot_scene_identity_delete','pop_pilot_scene_economy_insert','pop_pilot_scene_economy_update','pop_pilot_scene_economy_delete','pop_pilot_work_validate','pop_pilot_work_commit','pop_pilot_work_no_rewrite','pop_pilot_work_no_delete')) OR (type='table' AND (lower(name) IN ('_cf_kv','_cf_metadata') OR name GLOB 'sqlite_*'))))";
export const caseSchema="CREATE TABLE pop_pilot_admin_payroll_case(pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,shift_id TEXT NOT NULL,assignment_id TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,contract_rev INTEGER NOT NULL,local_id TEXT NOT NULL,request_id TEXT NOT NULL UNIQUE,performed_at INTEGER NOT NULL,kind TEXT NOT NULL CHECK(kind='training-registration-accepted'),body TEXT NOT NULL CHECK(json_valid(body)),PRIMARY KEY(pilot_id,epoch,shift_id))";
export const schemaFiles=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-work-pilot.sql'];
const plan=()=>occupationCapacityPlan();
export function approvedManifest(budget='funded'){
 if(!['funded','insufficient'].includes(budget))return null;
 const firmIndex=city*12+sector,adr=address(city,sector),firms=[],amount=budget==='funded'?60:12;
 const f={city,sector,name:adr.name,form:null,open:true,hiring:true,sealed:0,staff:[],crew:Array.from({length:5},(_,r)=>({...resident(firmIndex,r),index:firmIndex*5+r}))};
 firms[firmIndex]=f;
 const compiled=compileCatalogStaffing({pilotId,epoch,city,districtId,workingAge:18,retirementAge:67,revision:1,firms,books:[{scope:staffingScope,formal:false,syntheticOnly:true,...base,city,districtId,sector,firmIndex,firmName:f.name,form:null,revision:1,institution:'public',additionalPosts:1,
  funding:{sourceRef:'approved-admin-training-budget:'+budget,kind:'appropriation',currency:occupationCurrency,amount,retained:10,isolated:true,approved:true},
  shifts:[{startMinute:480,durationMinutes:shiftMs/60000}],posts:[{roleKey,capacity:2,incumbents:1,incumbentsConfirmed:true,wagePerShift:14,
   requirements:{minAge:18,minEducation:4,minExperience:1,rank:1,certificates:['admin-payroll-training']}}]}]});
 if(!compiled.ok)return null;
 const employer={...compiled.employers[0],desk,worksite:{city,sector,plotId,floor:1}};
 const policy={approvalId:pilotId,principal,workingAge:compiled.approval.workingAge,retirementAge:compiled.approval.retirementAge,syntheticOnly:true,
  employers:[{...compiled.approval.employers[0],capacity:employer.capacity,open:true,syntheticOnly:true,roleCatalog:[]}]};
 return {employer,policy,compiled,budget,amount};
}
export async function bootstrapAdminPayroll(db,approval,authority){
 if(authority!==adminPayrollBootstrapApproval||approval?.approved!==true||!['funded','insufficient'].includes(approval.budget)||!db?.batch)return no('bootstrap-not-approved');
 const m=approvedManifest(approval.budget),get=getter(db);if(!m||!(await get('SELECT 1 AS ok WHERE '+guard,pilotId,epoch))?.ok)return no('wrong-realm');
 const map=readLocalResidentEvidence({city,localId:selection});if(!map.ok||map.mapIdentity.student)return no('verified-map-resident-unavailable');
 const proof={source:'synthetic-independent-civil-register',proofId:'admin-payroll-proof',proofRevision:1,actorIndex:6100,localId:selection,generation:1,city,districtId,homePlotId:map.home.plotId,originDistrictId:null,age:31,education:12,experience:3,minWage:14,certificates:['admin-payroll-training'],preferences:Array.from({length:12},(_,i)=>i===0?1000:0),employmentStatus:'unemployed'};
 const b=await registerApprovedPilotLocalProof(db,base,proof,approvedPilotIdentityBootstrap);if(!b.ok)return b;
 const a=await activatePilotLocalIdentity(db,{...base,localId:selection,proofId:proof.proofId,proofRevision:1,expectedRevision:0,requestId:'admin-payroll-admit'});if(!a.ok)return a;
 const i=await readPilotLocalIdentity(db,{...base,localId:selection});if(!i.ok)return i;
 const p=plan(),old=populationGroup(p,city,districtId),g=populationGroup(p,city,districtId,{minor:0,retired:0,unemployed:1,otherInactive:0,unclassified:old.counts.unclassified-1});
 if(!g)return no('group-unavailable');g.pinned={...g.counts,unemployed:0};
 const seed={...tag,epoch,groups:[g],members:[{...tag,localId:selection,cid:i.cid,generation:i.generation,identityRevision:i.identityRevision,wallet:'admin-payroll-wallet'}],
 wallets:[{...tag,id:'admin-payroll-wallet',balance:0}],employers:[m.employer]};
 const init=await initializeD1OccupationPilot(db,{...context,plan:p,seed});if(!init.ok)return init;
 const head=await get("INSERT INTO pop_pilot_duty_head SELECT ?,?,?,?,?,? WHERE "+guard+" RETURNING world_version",epoch,'private-pop-duty-d1-v1',1,1,Date.UTC(2026,11,24,23,30),0,pilotId,epoch);
 return head?{ok:true,formal:false,seededEmployment:0,seededAttendance:0,seededWage:0}:no('clock-unavailable');
}
function services(db){
 const m=approvedManifest(),get=getter(db),proofs=new Map(),p=plan(),economy=createD1OccupationEconomy(db,{...context,plan:p,readAuthority:id=>proofs.get(id)});
 const coordinator=createPilotOccupationCoordinator({openEconomy:()=>economy,readPilotIdentity:readPilotLocalIdentity,readApprovedConfig:()=>structuredClone(m.policy),
  authorizeTransition:async(_db,_scope,{person,config,decision,command})=>{
   if(person.localId!==selection||config.approvalId!==pilotId||!decision?.ok||command.named?.localId!==selection||command.target?.roleKey!==roleKey||command.target.employerId!==m.employer.id)return false;
   const {requestId,authorityId,...intent}=command;proofs.set(authorityId,{scope,epoch,id:authorityId,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});return true;
  }});
 const scene=createPilotSceneOwner(db,base,{economyOptions:{plan:p}});
 const actualCase=()=>get("SELECT c.* FROM pop_pilot_admin_payroll_case c JOIN pop_pilot_economy_head h ON h.pilot_id=c.pilot_id AND h.epoch=c.epoch JOIN json_each(h.body,'$.shifts') s ON json_extract(s.value,'$.shiftId')=c.shift_id AND json_extract(s.value,'$.assignmentId')=c.assignment_id AND json_extract(s.value,'$.cid')=c.cid AND json_extract(s.value,'$.generation')=c.generation AND json_extract(s.value,'$.employerContractRevision')=c.contract_rev WHERE c.pilot_id=? AND c.epoch=? AND c.local_id=? AND json_extract(c.body,'$.formalPermit')=0 AND json_extract(c.body,'$.form')='registration-training' AND json_extract(c.body,'$.applicantLocalId')='local-10631-10692-0' AND json_extract(c.body,'$.residencePlot')='road-890897197' AND c.performed_at>=json_extract(s.value,'$.startMs') AND c.performed_at<json_extract(s.value,'$.endMs')",pilotId,epoch,selection);
 const payroll=createPilotPayrollCoordinator(db,{...base,localIds:[selection],serverPrincipal:principal,clockMode:'approved-isolated-test-clock',
  authorize:async t=>t?.scope===payrollPilotScope&&t.pilotId===pilotId&&t.epoch===epoch&&t.selection===selection&&
   (t.action==='hold-shift'||t.action==='advance-work'||t.action==='settle-wage'&&!!await actualCase())});
 return {economy,coordinator,scene,payroll,actualCase,get};
}
export function adminPayrollOwner(db){
 async function view(){
  if(!(await getter(db)('SELECT 1 AS ok WHERE '+guard,pilotId,epoch))?.ok)return no('wrong-realm');
  const x=services(db),career=await x.coordinator.careerOptions(db,base,selection),summary=await x.economy.readTrial();
  if(!career.ok||!summary.ok)return no('career-unavailable');
  const scene=career.state==='employed-in-pilot'?await x.scene.view(selection):null,payroll=scene?.ok?await x.payroll.view(selection):null,c=await x.actualCase();
  return {ok:true,formal:false,synthetic:true,clock:'approved-isolated-test-clock',naturalElapsed:false,career,scene:scene?.scene??null,payroll,case:c?{approvedTrainingOnly:true,performedAt:c.performed_at,formalPermit:false}:null,wagesPaid:summary.wagesPaid,currency:occupationCurrency};
 }
 async function act(action,requestId){
  if(!key(requestId)||!['seek-work','start-commute','advance-commute','wait-for-shift','check-in','hold-shift','advance-work','settle-wage','review-training-registration'].includes(action))return no('invalid-request');
  if(!(await getter(db)('SELECT 1 AS ok WHERE '+guard,pilotId,epoch))?.ok)return no('wrong-realm');
  const x=services(db),q={requestId,selection};
  if(action==='seek-work')return x.coordinator.seekWork(db,base,q);
  if(['start-commute','advance-commute','wait-for-shift','check-in'].includes(action))return x.scene[{'start-commute':'startCommute','advance-commute':'advanceCommute','wait-for-shift':'waitForShift','check-in':'checkIn'}[action]](q);
  if(['hold-shift','advance-work','settle-wage'].includes(action))return x.payroll.operate({...q,action});
  const old=await x.actualCase();if(old)return old.request_id===requestId?{ok:true,formal:false,replayed:true}:no('training-case-already-recorded');
  // Server-owned fixed sample proof: complete registration form and address
  // evidence. A persisted actual desk + funded shift is prerequisites. No
  // formal permit, typed client case data, wage input, or clock advancement.
  const dossier=Object.freeze({form:'registration-training',applicantLocalId:'local-10631-10692-0',residencePlot:'road-890897197',formalPermit:false});
  const residence=readLocalResidentEvidence({city,localId:dossier.applicantLocalId});
  if(!residence.ok||residence.home.plotId!==dossier.residencePlot||residence.mapIdentity.student!==false)return no('training-dossier-map-mismatch');
  try{
   const row=await x.get('INSERT INTO pop_pilot_admin_payroll_case SELECT pilot_id,epoch,shift_id,assignment_id,cid,generation,contract_rev,local_id,?,world_ms,\'training-registration-accepted\',? FROM pop_pilot_work_position WHERE pilot_id=? AND epoch=? AND local_id=? AND role_key=? AND world_ms>=shift_start AND world_ms<shift_end AND '+guard+' RETURNING request_id',requestId,JSON.stringify(dossier),pilotId,epoch,selection,roleKey,pilotId,epoch);
   return row?{ok:true,formal:false,trainingOnly:true}:no('funded-desk-and-shift-required');
  }catch{const c=await x.actualCase();return c?.request_id===requestId?{ok:true,replayed:true,formal:false}:no('training-case-unavailable');}
 }
 return {view,act};
}
export function createAdminPayrollGateway({authorize}={}){
 return async(req,env)=>{
  const hide=()=>new Response(null,{status:404,headers:{'Cache-Control':'private,no-store'}}),url=new URL(req.url),db=env?.POP_ADMIN_PAYROLL_DB;
  if(url.pathname!==endpoint||url.search||typeof authorize!=='function'||env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_POP_ADMIN_PAYROLL_ACTIVE!==mode||
    typeof env.WORLD63_POP_ADMIN_PAYROLL_UID!=='string'||!env.WORLD63_POP_ADMIN_PAYROLL_UID||!db?.prepare||!db.batch||!env.XILE_DB?.prepare||Object.entries(env).some(([k,v])=>k!=='POP_ADMIN_PAYROLL_DB'&&v===db))return hide();
  if(await authorize(req,env)!==env.WORLD63_POP_ADMIN_PAYROLL_UID||req.headers.get('X-Xile-Map-Mode')!=='national-63')return hide();
  try{const own=adminPayrollOwner(db);if(req.method==='GET')return Response.json(await own.view(),{headers:{'Cache-Control':'private,no-store'}});
   if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return Response.json(no('invalid-request'),{status:403});
   if(Number(req.headers.get('content-length')||0)>512)return Response.json(no('invalid-request'),{status:413});
   const raw=await req.text();if(raw.length>512)return Response.json(no('invalid-request'),{status:413});const q=JSON.parse(raw);
   if(!q||Object.keys(q).sort().join(',')!=='action,requestId')return Response.json(no('invalid-request'),{status:400});
   const r=await own.act(q.action,q.requestId);return Response.json(r,{status:r.ok?200:409,headers:{'Cache-Control':'private,no-store'}});
  }catch{return Response.json(no('pilot-unavailable'),{status:503});}
 };
}
