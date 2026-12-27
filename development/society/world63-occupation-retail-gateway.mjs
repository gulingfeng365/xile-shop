import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {createPrivateRetailOwner} from './world63-occupation-retail-pilot.mjs';
import {retailManifest,retailRealmSql} from './world63-occupation-retail-bootstrap.mjs';
export const retailPilotPath='/api/world/world63/pop-retail-pilot';
const m=retailManifest(),mode='isolated-nonplayer-v1';
const validScope=s=>s?.mode===mode&&s.pilotId===m.pilotId&&s.epoch===m.epoch;
const no=reason=>({ok:false,formal:false,synthetic:true,reason,capabilities:[]});
const hidden=()=>Response.json({error:'独立零售试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'}});
const basic=Object.freeze({'seek-work':'seek','start-commute':'startCommute','advance-commute':'advanceCommute','wait-for-shift':'waitForShift','check-in':'checkIn'});
const extra=Object.freeze({'customer-start':'startCustomer','customer-step':'advanceCustomer','checkout':'performCheckout'});
export function retailBinding(env){
 const db=env?.POP_RETAIL_PILOT_DB,uid=env?.WORLD63_POP_RETAIL_UID;
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_POP_RETAIL_ACTIVE!==mode||env.WORLD63_POP_RETAIL_ID!==m.pilotId||env.WORLD63_POP_RETAIL_EPOCH!==m.epoch||typeof uid!=='string'||!uid||!db?.prepare||!db?.batch||!env.XILE_DB?.prepare||
 ['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB','POP_LIFECYCLE_DB','POP_MARKET_PILOT_DB'].some(k=>db===env[k]))return null;
 return {db,uid};
}
export function retailPage(url,env,uid){
 const q=url?.searchParams;return url?.pathname==='/open-world'&&q.getAll('pop-retail-pilot').length===1&&q.get('pop-retail-pilot')==='1'&&
 !['pop-pilot','pop-service-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-lifecycle-pilot','pop-market-pilot'].some(k=>q.has(k))&&typeof uid==='string'&&retailBinding(env)?.uid===uid;
}
function shared(db,scope){
 const proofs=new Map(),plan=occupationCapacityPlan(),economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId:m.pilotId,epoch:m.epoch,plan,serverPrincipal:m.policy.principal,readAuthority:id=>proofs.get(id)});
 const coordinator=createPilotOccupationCoordinator({openEconomy:()=>economy,readPilotIdentity:readPilotLocalIdentity,readApprovedConfig:()=>structuredClone(m.policy),
 authorizeTransition:async(_db,_scope,{person,config,decision,command})=>{
  if(person.localId!==m.selection||config.approvalId!==m.policy.approvalId||decision?.ok!==true||command?.named?.localId!==m.selection||command?.target?.employerId!==m.employerId||command.target.roleKey!==m.roleKey)return false;
  const {requestId,authorityId,...intent}=command;proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch:m.epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});return true;
 }});
 return {coordinator,scene:createPilotSceneOwner(db,scope,{economyOptions:{plan}}),service:createPrivateRetailOwner(db,scope)};
}
const isN=x=>Number.isFinite(x)&&x>=0;
function projectScene(v){
 if(v?.formal!==false||![v.x,v.y,v.walkedMetres,v.routeMetres,v.waitMs,v.seq,v.crossedDoors,v.worldMs,v.motionMs,v.sceneRevision].every(isN)||typeof v.room!=='string')return null;
 return {phase:v.phase,room:v.room,position:[v.x,v.y],walkedMetres:v.walkedMetres,routeMetres:v.routeMetres,waitMs:v.waitMs,crossedDoors:v.crossedDoors,worldMs:v.worldMs,motionMs:v.motionMs,confirmedOnDuty:v.confirmedOnDuty===true,waitingForShift:v.waitingForShift===true,scheduledNow:v.scheduledNow===true,formal:false};
}
function projectService(v){
 const c=v?.customer,u=v?.unit,s=v?.service;
 if(v?.ok!==true||v.formal!==false||v.cashier?.localId!==m.selection||!v.cashier.confirmedOnDuty||c?.localId!==m.customerId||u?.employerId!==m.employerId||u.currency!=='联邦币'||u.ledger!=='isolated-retail-only'||![c.meals,c.balance,c.walkedMetres,u.stock,u.cash].every(isN)||!['not-started','home-interior','street','work-interior','arrived'].includes(c.phase))return null;
 if(s&&(s.label!=='收银交付营养餐'||s.price!==24||s.completedShift!==false||s.paidWage!==false))return null;
 return {ok:true,formal:false,cashier:{localId:m.selection,room:v.cashier.room,x:v.cashier.x,y:v.cashier.y,confirmedOnDuty:true},customer:{localId:c.localId,phase:c.phase,room:c.room,x:c.x,y:c.y,walkedMetres:c.walkedMetres,meals:c.meals,balance:c.balance},unit:{stock:u.stock,cash:u.cash,currency:'联邦币'},service:s??null,checkoutReady:v.checkoutReady===true&&c.phase==='arrived'&&c.balance>=24&&u.stock>0};
}
export function createProtectedRetailPilot({authorize}={}){
 if(typeof authorize!=='function')return async()=>hidden();
 const read=async(db,scope)=>{
  if(!validScope(scope)||!(await db.prepare('SELECT 1 AS ok WHERE '+retailRealmSql).first())?.ok)return no('retail-isolation-required');
  const x=shared(db,scope),c=await x.coordinator.careerOptions(db,scope,m.selection);if(!c?.ok||c.formal!==false||c.localId!==m.selection)return no('career-unavailable');
  const career={localId:m.selection,name:c.name,state:c.state,roleLabel:m.roleLabel,offer:c.offer??null,actualWagesPaid:0};
  let scene=null,retail=null,capabilities=[];
  if(c.state==='eligible-offer')capabilities=['seek-work'];
  if(c.state==='employed-in-pilot'){
   const v=await x.scene.view(m.selection);if(!v?.ok)return no('scene-unavailable');
   if(v.scene===null)capabilities=['start-commute'];
   else{
    scene=projectScene(v.scene);if(!scene)return no('scene-unavailable');
    if(['home-interior','street','work-interior'].includes(scene.phase))capabilities=['advance-commute'];
    else if(scene.phase==='arrived'&&!scene.confirmedOnDuty&&scene.waitingForShift)capabilities=['wait-for-shift'];
    else if(scene.phase==='arrived'&&!scene.confirmedOnDuty&&scene.scheduledNow)capabilities=['check-in'];
    if(scene.confirmedOnDuty){
     retail=projectService(await x.service.view(m.selection));if(!retail)return no('retail-state-unavailable');
     if(retail.customer.phase==='not-started')capabilities=['customer-start'];
     else if(['home-interior','street','work-interior'].includes(retail.customer.phase))capabilities=['customer-step'];
     else if(retail.checkoutReady)capabilities=['checkout'];
    }
   }
  }
  return {ok:true,formal:false,synthetic:true,clock:'private-discrete-test-clock',career,scene,retail,capabilities,selection:m.selection};
 };
 async function run(op,db,scope,input){
  if(!validScope(scope)||input.selection!==m.selection||!(await db.prepare('SELECT 1 AS ok WHERE '+retailRealmSql).first())?.ok)return no('retail-action-not-authorized');
  const x=shared(db,scope);
  const result=op==='seek-work'?await x.coordinator.seekWork(db,scope,input):Object.hasOwn(basic,op)?await x.scene[basic[op]](input):await x.service[extra[op]](input);
  if(!result?.ok)return no(result?.code??result?.reason??'retail-action-rejected');
  const current=await read(db,scope);return {...current,replayed:result.replayed===true||result.replay===true};
 }
 const actions=Object.fromEntries([...Object.keys(basic),...Object.keys(extra)].map(op=>[op,(db,scope,input)=>run(op,db,scope,input)]));
 return async(request,env)=>{
  const u=new URL(request.url),b=retailBinding(env);if(u.pathname!==retailPilotPath||!b)return hidden();
  u.pathname=occupationPilotPath;
  return occupationPilotGateway({authorize:()=>authorize(request,env),readView:read,actions})(new Request(u,request),{XILE_DB:env.XILE_DB,POP_PILOT_DB:b.db,WORLD63_POP_PILOT_ID:m.pilotId,WORLD63_POP_PILOT_EPOCH:m.epoch,WORLD63_POP_PILOT_ACTIVE:mode,WORLD63_POP_PILOT_UID:b.uid});
 }
}
