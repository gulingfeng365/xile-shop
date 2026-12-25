// Assembly for the explicitly configured dedicated POP pilot. All writes are
// confined to its separate DB, checked again by the D1 adapters.
import {occupationPilotGateway} from './world63-occupation-pilot-gateway.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';

const localId=x=>typeof x==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(x);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
const invalid=()=>({ok:false,formal:false,reason:'pilot-unavailable'});

// Never accept caller-provided manifests or authorities from a request. The
// configured manifest is an immutable server-owned approved synthetic cohort.
export function createOccupationPilotRuntime({authorize,manifest,readPilotClock}={}){
 if(typeof authorize!=='function'||!manifest?.syntheticOnly||manifest.formal!==false||
    typeof manifest.pilotId!=='string'||typeof manifest.epoch!=='string'||
    !Array.isArray(manifest.localIds)||manifest.localIds.length<1||manifest.localIds.length>4||
    new Set(manifest.localIds).size!==manifest.localIds.length||!manifest.localIds.every(localId)||
    !manifest.policy||manifest.policy.syntheticOnly!==true||typeof manifest.policy.principal!=='string')throw TypeError('approved pilot manifest required');
 const approved=structuredClone(manifest);
 let plan;
 function requestServices(db,scope){
  if(scope.mode!=='isolated-nonplayer-v1'||scope.pilotId!==approved.pilotId||scope.epoch!==approved.epoch)return null;
  plan??=occupationCapacityPlan();
  // Proofs are internal to one gateway action. Durable receipts in the D1
  // adapter implement replay; an external browser cannot mint a proof.
  const proofs=new Map();
  const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId:scope.pilotId,epoch:scope.epoch,
   plan,serverPrincipal:approved.policy.principal,readAuthority:(id)=>proofs.get(id),
   ...(typeof readPilotClock==='function'?{readClock:()=>readPilotClock(db,scope)}:{})});
  if(!economy)return null;
  const coordinator=createPilotOccupationCoordinator({openEconomy:async()=>economy,
   readPilotIdentity:readPilotLocalIdentity,readApprovedConfig:()=>structuredClone(approved.policy),
   authorizeTransition:async(_db,_scope,{person,config,decision,command})=>{
    if(!approved.localIds.includes(person.localId)||config.approvalId!==approved.policy.approvalId||
       decision?.ok!==true||command?.named?.localId!==person.localId)return false;
    const {authorityId,requestId,...intent}=command;
    proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch:scope.epoch,kind:'transition',approved:true,intent,
     eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
    return true
   }});
  return {economy,coordinator}
 }
 async function readView(db,scope){
  const s=requestServices(db,scope);if(!s)return invalid();
  const raw=await s.economy.readTrial();
  if(!raw?.ok||raw.formal!==false||![raw.revision,raw.placements,raw.assigned,raw.wagesPaid].every(nonnegative))return invalid();
  const actors=[];
  for(const id of approved.localIds){
   const p=await s.coordinator.careerOptions(db,scope,id);
   // Only explicitly selected, synthetic participants. No CID, wallet ID,
   // evidence or actor identity from the production player session.
   if(!p?.ok||p.formal!==false||p.localId!==id)return invalid();
   const caps=p.state==='eligible-offer'?['seek-work']:[];
   let scene=null,sceneReason=null;
   if(p.state==='employed-in-pilot'){
    const v=await createPilotSceneOwner(db,scope,{economyOptions:{plan}}).view(id);
    if(v?.ok&&v.formal===false){
     if(v.scene===null)caps.push('start-commute');
     else{
      scene=sceneProjection(v.scene);
      if(!scene)return invalid();
      if(scene.phase!=='arrived')caps.push('advance-commute');
      else if(!scene.confirmedOnDuty&&scene.waitingForShift)caps.push('wait-for-shift');
      else if(!scene.confirmedOnDuty&&scene.scheduledNow)caps.push('check-in');
     }
    }else sceneReason=v?.code??v?.reason??'scene-unavailable';
   }
   actors.push({ok:true,formal:false,localId:id,name:p.name,state:p.state,offer:p.offer??null,
    jobLabel:p.jobLabel??null,wageOffer:p.wageOffer??null,currency:p.currency??p.offer?.currency??'联邦币',
    populationRevision:p.populationRevision,reason:p.reason??null,actualWagesPaid:p.actualWagesPaid??0,
    capabilities:caps,scene,sceneReason})
  }
  const current=await s.economy.readTrial();
  if(!current?.ok||current.formal!==false||current.revision!==raw.revision)return invalid();
  if(new Set(actors.flatMap(a=>a.scene?[a.scene.sceneRevision]:[])).size>1)return invalid();
  return {ok:true,scope:'isolated-nonplayer-v1',formal:false,synthetic:true,actors,
   capabilities:[...new Set(actors.flatMap(a=>a.capabilities))],
   geography:approved.modelCopyDistrictId?{modelCopyDistrictId:approved.modelCopyDistrictId,
    sourceWorldVersion:approved.sourceRef?.worldVersion??null,physicalCity:approved.physicalMapWorksite?.city??null,
    physicalWorksiteName:approved.physicalMapWorksite?.name??null,physicalRoom:approved.physicalMapWorksite?.room??null,
    physicalCandidateDistrictId:approved.physicalMapWorksite?.candidateBoundary?.districtId??null,
    physicalCandidateStatus:approved.physicalMapWorksite?.candidateBoundary?.status??null,formalDistrictId:null,
    warning:'模型复制及合成民事/单位账区为新禾区 D04；实际地图住宅、大学路径与候选边界 D01 为另一证据，不证明正式 D04 人员、单位归属或跨区通勤。独立试点不写正式人口或资产。'}:null,
   summary:{revision:raw.revision,placements:raw.placements,assigned:raw.assigned,wagesPaid:raw.wagesPaid,scope:'isolated-ledger-only'}};
 }
 async function seekWork(db,scope,input){
  if(!approved.localIds.includes(input.selection))return invalid();
  const s=requestServices(db,scope);if(!s)return invalid();
  const result=await s.coordinator.seekWork(db,scope,input);
  // Return only the interface DTO; never forward a receipt, CID or authority.
  if(!result?.ok||result.formal!==false)return {ok:false,formal:false,reason:result?.reason??'pilot-unavailable'};
  return {ok:true,formal:false,state:result.state,localId:input.selection,name:result.name??null,
    replay:result.replay===true,populationRevision:result.populationRevision??null,moneyMoved:result.moneyMoved??0,
    actualWagesPaid:result.actualWagesPaid??0}
 }
 function sceneProjection(s){
  if(!s||s.formal!==false||!localId(s.localId)||typeof s.phase!=='string'||
     typeof s.room!=='string'||![s.x,s.y,s.walkedMetres,s.routeMetres,s.waitMs,s.seq,s.sceneRevision,s.crossedDoors].every(Number.isFinite))return null;
  return {localId:s.localId,phase:s.phase,room:s.room,position:[s.x,s.y],walkedMetres:s.walkedMetres,
   routeMetres:s.routeMetres,waitMs:s.waitMs,seq:s.seq,crossedDoors:s.crossedDoors,sceneRevision:s.sceneRevision,
   confirmedOnDuty:s.confirmedOnDuty===true,waitingForShift:s.waitingForShift===true,scheduledNow:s.scheduledNow===true,clock:'private-discrete-test-clock',formal:false,
   externalTrafficSimulated:s.externalTrafficSimulated===true}
 }
 async function sceneAction(op,db,scope,input){
  if(!approved.localIds.includes(input.selection)||scope.pilotId!==approved.pilotId||scope.epoch!==approved.epoch)return invalid();
  const owner=createPilotSceneOwner(db,scope,{economyOptions:{plan:plan??=occupationCapacityPlan()}});
  const result=await owner[op](input);
  if(!result?.ok||result.formal!==false)return {ok:false,formal:false,reason:result?.code??result?.reason??'scene-owner-unavailable'};
  const scene=result.scene?sceneProjection(result.scene):null;
  return {ok:true,formal:false,localId:input.selection,scene,replay:result.replay===true||result.replayed===true}
 }
 return occupationPilotGateway({authorize,readView,actions:{'seek-work':seekWork,
  'start-commute':(db,scope,input)=>sceneAction('startCommute',db,scope,input),
  'advance-commute':(db,scope,input)=>sceneAction('advanceCommute',db,scope,input),
  'wait-for-shift':(db,scope,input)=>sceneAction('waitForShift',db,scope,input),
  'check-in':(db,scope,input)=>sceneAction('checkIn',db,scope,input)}})
}
