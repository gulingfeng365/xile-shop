// Shared protected service entry for one separately enabled fixed pilot.
// Reuses existing authenticated career coordinator, scene owner, D1 scope
// marker and gateway request validation. Never modifies the R472 gateway.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {createPrivateClinicOwner} from './world63-occupation-clinic-pilot.mjs';
import {createPrivateCleaningOwner} from './world63-occupation-cleaning-pilot.mjs';
import {serviceManifest,serviceRealmSql} from './world63-occupation-service-pilot-bootstrap.mjs';
export const occupationServicePilotPath='/api/world/world63/pop-service-pilot';
const mode='isolated-nonplayer-v1',no=reason=>({ok:false,scope:mode,formal:false,reason,capabilities:[]});
const hidden=()=>Response.json({error:'独立职业服务试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'}});
const basic=Object.freeze({'seek-work':'seek','start-commute':'startCommute','advance-commute':'advanceCommute','wait-for-shift':'waitForShift','check-in':'checkIn'});
const clinicOps=Object.freeze({'patient-start':'startPatient','patient-step':'advancePatient','care':'performCare'});
const cleaningOps=Object.freeze({'cleaning-start':'start','cleaning-walk':'advance','cleaning-clean':'clean','cleaning-return':'startDisposal','cleaning-return-walk':'advanceDisposal','cleaning-dispose':'dispose'});
const validScope=(s,m)=>s?.mode===mode&&s.pilotId===m.pilotId&&s.epoch===m.epoch;
const numeric=x=>Number.isFinite(x)&&x>=0;
const safeText=x=>typeof x==='string'&&x.length>0&&x.length<=180;
function safeScene(q){
 if(!q||q.formal!==false||typeof q.phase!=='string'||!safeText(q.room)||![q.x,q.y,q.walkedMetres,q.routeMetres,q.waitMs,q.seq,q.crossedDoors,q.worldMs,q.motionMs,q.sceneRevision].every(numeric))return null;
 return {phase:q.phase,room:q.room,position:[q.x,q.y],walkedMetres:q.walkedMetres,routeMetres:q.routeMetres,waitMs:q.waitMs,seq:q.seq,crossedDoors:q.crossedDoors,
  sceneRevision:q.sceneRevision,worldMs:q.worldMs,motionMs:q.motionMs,confirmedOnDuty:q.confirmedOnDuty===true,waitingForShift:q.waitingForShift===true,scheduledNow:q.scheduledNow===true,
  clock:'private-discrete-test-clock',formal:false,externalTrafficSimulated:false};
}
function clinicDTO(v,m){
 if(v?.ok!==true||v.formal!==false||v.doctor?.localId!==m.selection||!v.doctor.confirmedOnDuty||
  v.patient?.localId!=='local-10631-10692-0'||v.unit?.employerId!==m.employerId||v.unit.currency!=='联邦币'||v.unit.ledger!=='isolated-clinic-only'||
  ![v.unit.stock,v.unit.cash,v.patient.health,v.patient.energy,v.patient.balance,v.patient.walkedMetres,v.doctor.x,v.doctor.y].every(numeric)||
  v.patient.health>100||v.patient.energy>100||!['not-started','home-interior','street','work-interior','arrived'].includes(v.patient.phase))return null;
 const p=v.patient,patientReady=p.phase==='arrived'&&p.room===m.desk.room&&p.x===420&&p.y===290;
 if(p.phase!=='not-started'&&(!safeText(p.room)||![p.x,p.y].every(Number.isFinite)))return null;
 const s=v.service;
 if(s!=null&&(s.label!=='接诊'||s.price!==12||s.paidWage!==false||s.completedShift!==false))return null;
 return {ok:true,replayed:v.replayed===true,formal:false,clock:'private-discrete-test-clock',doctor:{localId:m.selection,room:v.doctor.room,x:v.doctor.x,y:v.doctor.y,confirmedOnDuty:true},
  patient:{localId:p.localId,phase:p.phase,room:p.room,x:p.x,y:p.y,walkedMetres:p.walkedMetres,health:p.health,energy:p.energy,balance:p.balance},unit:{employerId:m.employerId,stock:v.unit.stock,cash:v.unit.cash,currency:'联邦币',ledger:'isolated-clinic-only'},
  service:s??null,careReady:v.careReady===true&&patientReady&&p.balance>=12&&v.unit.stock>0};
}
function cleaningDTO(v,m){
 if(v?.ok!==true||v.formal!==false||v.worker?.localId!==m.selection||v.worker.role!=='保洁员'||v.worker.actualWorkplace!==true||
  v.job?.ledger!=='isolated-cleaning-only'||v.job.room!==m.desk.room||!safeText(v.job.workOrder)||
  ![v.worker.x,v.worker.y,v.job.dirt,v.job.clothCharges,v.job.bags,v.job.wasteHeld,v.job.wasteCollected].every(numeric)||
  !Array.isArray(v.job.patch)||!Array.isArray(v.job.collectionPoint)||v.job.patch[0]!==300||v.job.patch[1]!==420||v.job.collectionPoint[0]!==205||v.job.collectionPoint[1]!==245)return null;
 const w=v.worker,j=v.job,s=v.service;
 if(s!=null&&(s.label!=='清洁及废弃物交接'||s.completedShift!==false||s.payable!==false))return null;
 return {ok:true,replayed:v.replayed===true,formal:false,clock:'private-discrete-test-clock',worker:{localId:m.selection,phase:w.phase,room:w.room,x:w.x,y:w.y,role:'保洁员',actualWorkplace:true},
  job:{workOrder:j.workOrder,room:j.room,dirt:j.dirt,clothCharges:j.clothCharges,bags:j.bags,wasteHeld:j.wasteHeld,wasteCollected:j.wasteCollected,completed:j.completed===true,patch:[300,420],collectionPoint:[205,245],collectionPointKind:'approved-synthetic-point-near-mapped-counter',ledger:'isolated-cleaning-only'},service:s??null};
}
function capsClinic(v){
 if(!v)return [];
 if(v.patient.phase==='not-started')return ['patient-start'];
 if(['home-interior','street','work-interior'].includes(v.patient.phase))return ['patient-step'];
 return v.careReady?['care']:[];
}
function capsCleaning(v){
 if(!v||v.job.completed)return [];
 const {phase}=v.worker,j=v.job;
 if(phase==='arrived')return ['cleaning-start'];
 if(phase==='cleaning-transit')return ['cleaning-walk'];
 if(phase==='cleaning-ready'&&j.dirt>0&&j.clothCharges>0)return ['cleaning-clean'];
 if(phase==='patch-clean'&&j.dirt===0&&j.wasteHeld>0)return ['cleaning-return'];
 if(phase==='disposal-transit')return ['cleaning-return-walk'];
 if(phase==='disposal-ready'&&j.wasteHeld>0&&j.bags>0)return ['cleaning-dispose'];
 return [];
}
function shared(db,scope,m){
 const proofs=new Map(),plan=occupationCapacityPlan();
 const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId:m.pilotId,epoch:m.epoch,plan,
  serverPrincipal:m.policy.principal,additionalRoles:m.catalog,readAuthority:id=>proofs.get(id)});
 const coordinator=createPilotOccupationCoordinator({openEconomy:()=>economy,readPilotIdentity:readPilotLocalIdentity,readApprovedConfig:()=>structuredClone(m.policy),
  authorizeTransition:async(_db,_scope,{person,config,decision,command})=>{
   if(person.localId!==m.selection||config.approvalId!==m.policy.approvalId||decision?.ok!==true||command?.named?.localId!==m.selection||
    command?.target?.employerId!==m.employerId||command.target.roleKey!==m.roleKey)return false;
   const {requestId,authorityId,...intent}=command;
   proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch:m.epoch,kind:'transition',approved:true,intent,
    eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});return true;
  }});
 const scene=createPilotSceneOwner(db,scope,{economyOptions:{plan,additionalRoles:m.catalog}});
 const service=m.kind==='clinic'?createPrivateClinicOwner(db,scope):createPrivateCleaningOwner(db,scope);
 return {economy,coordinator,scene,service};
}
function envelope(m){return {scope:mode,formal:false,synthetic:true,kind:m.kind,...(m.kind==='clinic'?{doctorSelection:m.selection,carePrice:12}:{workerSelection:m.selection})}}
export function createProtectedOccupationServicePilot({enabled=false,kind,authorize}={}){
 const m=serviceManifest(kind);
 // The server chooses exactly one manifest at construction; no client role,
 // price, position, proof, clock, database binding or alternate selection.
 if(enabled!==true||!m||typeof authorize!=='function')return async()=>hidden();
 const ops=m.kind==='clinic'?clinicOps:cleaningOps,project=m.kind==='clinic'?clinicDTO:cleaningDTO,serviceCaps=m.kind==='clinic'?capsClinic:capsCleaning;
 async function readView(db,scope){
  if(!validScope(scope,m))return no('service-pilot-unavailable');
  try{
   if(!(await db.prepare('SELECT 1 AS ok WHERE '+serviceRealmSql(m.kind)).first())?.ok)return no('service-pilot-unavailable');
   const x=shared(db,scope,m),p=await x.coordinator.careerOptions(db,scope,m.selection);
   if(!p?.ok||p.localId!==m.selection||p.formal!==false)return no('service-career-unavailable');
   const career={localId:m.selection,name:p.name,state:p.state,roleLabel:m.roleLabel,offer:p.offer??null,actualWagesPaid:0};
   let scene=null,sv=null,caps=[];
   if(p.state==='eligible-offer')caps.push('seek-work');
   if(p.state==='employed-in-pilot'){
    const v=await x.scene.view(m.selection);if(!v?.ok)return no('service-scene-unavailable');
    if(v.scene===null)caps.push('start-commute');
    else{
     scene=safeScene(v.scene);if(!scene)return no('service-scene-unavailable');
     if(['home-interior','street','work-interior'].includes(scene.phase))caps.push('advance-commute');
     else if(scene.phase==='arrived'&&!scene.confirmedOnDuty&&scene.waitingForShift)caps.push('wait-for-shift');
     else if(scene.phase==='arrived'&&!scene.confirmedOnDuty&&scene.scheduledNow)caps.push('check-in');
     if(scene.confirmedOnDuty||scene.phase.startsWith('cleaning-')||['patch-clean','disposal-transit','disposal-ready'].includes(scene.phase)){
      sv=project(await x.service.view(m.selection),m);
      if(sv)caps.push(...serviceCaps(sv));
     }
    }
   }
   return {ok:true,...envelope(m),career,scene,[m.kind]:sv,capabilities:caps};
  }catch{return no('service-pilot-unavailable')}
 }
 async function action(op,db,scope,input){
  if(!validScope(scope,m)||input.selection!==m.selection)return no('service-action-not-authorized');
  try{
   if(!(await db.prepare('SELECT 1 AS ok WHERE '+serviceRealmSql(m.kind)).first())?.ok)return no('service-action-not-authorized');
   const x=shared(db,scope,m);
   if(Object.hasOwn(basic,op)){
    const result=op==='seek-work'?await x.coordinator.seekWork(db,scope,input):await x.scene[basic[op]](input),current=await readView(db,scope);
    return {ok:result?.ok===true,...envelope(m),replayed:result?.replayed===true||result?.replay===true,reason:result?.ok?null:result?.code??result?.reason??'service-action-unavailable',
     career:current.career??null,scene:current.scene??null,[m.kind]:current[m.kind]??null,capabilities:current.capabilities};
   }
   if(!Object.hasOwn(ops,op))return no('service-action-unavailable');
   // The service owner itself requires actual current appointment, check-in,
   // movement, ledger CAS, service credentials and exact request replay.
   const result=await x.service[ops[op]](input),sv=project(result,m);
   if(!result?.ok||!sv)return {ok:false,...envelope(m),reason:result?.code??'service-action-unavailable'};
   return {ok:true,...envelope(m),[m.kind]:sv};
  }catch{return no('service-action-unavailable')}
 }
 const actions=Object.fromEntries([...Object.keys(basic),...Object.keys(ops)].map(op=>[op,(db,scope,input)=>action(op,db,scope,input)]));
 return async(request,env)=>{
  const url=new URL(request.url),db=env?.POP_SERVICE_PILOT_DB;
  if(url.pathname!==occupationServicePilotPath||env?.WORLD63_POP_SERVICE_ACTIVE!==mode||
   env.WORLD63_POP_SERVICE_ID!==m.pilotId||env.WORLD63_POP_SERVICE_EPOCH!==m.epoch||!db?.prepare||db===env.XILE_DB||db===env.POP_PILOT_DB||typeof env.WORLD63_POP_SERVICE_UID!=='string'||!env.WORLD63_POP_SERVICE_UID)return hidden();
  // Same exact guard as existing POP route. Rebase only URL, preserving user
  // authorization on ORIGINAL request/environment. Existing primary POP DB
  // is never passed to this adapter.
  const rebase=new URL(url);rebase.pathname=occupationPilotPath;
  const guarded=occupationPilotGateway({authorize:()=>authorize(request,env),readView,actions});
  const response=await guarded(new Request(rebase,request),{XILE_DB:env.XILE_DB,POP_PILOT_DB:db,
   WORLD63_POP_PILOT_ID:m.pilotId,WORLD63_POP_PILOT_EPOCH:m.epoch,WORLD63_POP_PILOT_ACTIVE:mode,WORLD63_POP_PILOT_UID:env.WORLD63_POP_SERVICE_UID});
  if(response.status!==200)return response;
  // Existing gateway wraps pilot; the separately authorized service UI's
  // documented contract is the same already-redacted direct DTO.
  try{const body=await response.json();const headers=new Headers(response.headers);headers.delete('Content-Length');return Response.json(body.pilot,{status:200,headers});}catch{return hidden()}
 }
}
