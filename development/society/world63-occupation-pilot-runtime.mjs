// Assembly for the explicitly configured dedicated POP pilot. All writes are
// confined to its separate DB, checked again by the D1 adapters.
import {occupationPilotGateway} from './world63-occupation-pilot-gateway.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';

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
   actors.push({ok:true,formal:false,localId:id,name:p.name,state:p.state,offer:p.offer??null,
    jobLabel:p.jobLabel??null,wageOffer:p.wageOffer??null,currency:p.currency??p.offer?.currency??'联邦币',
    populationRevision:p.populationRevision,reason:p.reason??null,actualWagesPaid:p.actualWagesPaid??0})
  }
  const current=await s.economy.readTrial();
  if(!current?.ok||current.formal!==false||current.revision!==raw.revision)return invalid();
  return {ok:true,scope:'isolated-nonplayer-v1',formal:false,synthetic:true,actors,
   capabilities:actors.some(a=>a.state==='eligible-offer')?['seek-work']:[],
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
 return occupationPilotGateway({authorize,readView,actions:{'seek-work':seekWork}})
}
