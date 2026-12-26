// Assembly for the explicitly configured dedicated POP pilot. All writes are
// confined to its separate DB, checked again by the D1 adapters.
import {occupationPilotGateway} from './world63-occupation-pilot-gateway.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {createProtectedAcademicAdapter} from './world63-occupation-pilot-academic-orchestration.mjs';
import {createPilotPayrollCoordinator,payrollPilotScope} from './world63-occupation-pilot-payroll.mjs';

const teacherId='local-8350-10885-0',trialId='trial-city2',trialEpoch='synthetic.pop.city2.v1';
const academicOps=Object.freeze({'prepare-class':'teacher-prepare','advance-teacher':'teacher-step','start-student':'student-start','advance-student':'student-step','perform-lesson':'lesson-start'});
const academicActions=Object.keys(academicOps);
const payrollActions=['hold-shift','advance-work','settle-wage'];
const oneHour=3600000;
const academicScope=s=>s?.mode==='isolated-nonplayer-v1'&&s.pilotId===trialId&&s.epoch===trialEpoch;
const classReady=a=>a?.student?.phase==='arrived'&&a.student.room==='district-2-5:2'&&a.student.x===193&&a.student.y===248;
const workAtDesk=a=>a?.teacher?.phase==='arrived'&&a.teacher.room==='district-2-5:1'&&!a.student&&!a.lesson;
const workInClass=a=>a?.lesson?.service==='授课'&&a.teacher?.phase==='teaching'&&classReady(a);
// Only a continuous, isolated, contract-funded rehearsal; no client time or
// proof input, no formal user asset and no other role automatically activated.
function stageCaps(a,w){
 const acad=Object.fromEntries(academicActions.map(k=>[k,false]));
 const pay=[];
 if(!w?.ok||w.formal!==false)return {acad,pay};
 // Settlement is based on the work owner's sealed historical actual intervals
 // and service receipt. The current academic owner naturally ends admission
 // at the shift boundary; that cannot erase its historical evidence.
 if(w.capabilities.includes('settle-wage'))pay.push('settle-wage');
 if(!a?.ok||a.formal!==false)return {acad,pay};
 if(w.capabilities.includes('hold-shift'))pay.push('hold-shift');
 if(w.stage==='funded-test-shift'||w.stage==='funded-not-at-confirmed-worksite'){
  if(w.remainingMs>oneHour){
   if(workAtDesk(a)&&w.capabilities.includes('advance-work'))pay.push('advance-work');
  }else if(w.remainingMs>0){
   if(workInClass(a)&&w.capabilities.includes('advance-work'))pay.push('advance-work');
   if(!a.lesson)for(const k of academicActions)acad[k]=a.capabilities[k]===true&&
     (!['prepare-class','advance-teacher','perform-lesson'].includes(k)||classReady(a));
  }
 }
 return {acad,pay};
}

const localId=x=>typeof x==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(x);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
const invalid=()=>({ok:false,formal:false,reason:'pilot-unavailable'});

// Never accept caller-provided manifests or authorities from a request. The
// configured manifest is an immutable server-owned approved synthetic cohort.
export function createOccupationPilotRuntime({authorize,manifest,readPilotClock,enableAcademicPayroll=false}={}){
 if(typeof authorize!=='function'||!manifest?.syntheticOnly||manifest.formal!==false||
    typeof manifest.pilotId!=='string'||typeof manifest.epoch!=='string'||
    !Array.isArray(manifest.localIds)||manifest.localIds.length<1||manifest.localIds.length>4||
    new Set(manifest.localIds).size!==manifest.localIds.length||!manifest.localIds.every(localId)||
    !manifest.policy||manifest.policy.syntheticOnly!==true||typeof manifest.policy.principal!=='string')throw TypeError('approved pilot manifest required');
 const approved=structuredClone(manifest);
 const secondEnabled=enableAcademicPayroll===true&&approved.pilotId===trialId&&approved.epoch===trialEpoch&&
  approved.localIds.length===2&&approved.localIds.includes(teacherId);
 const academic=createProtectedAcademicAdapter({enabled:secondEnabled});
 let plan;
 function payroll(db,scope,authorize=()=>false){
  return createPilotPayrollCoordinator(db,{...scope,localIds:[teacherId],serverPrincipal:approved.policy.principal,
   clockMode:'approved-isolated-test-clock',authorize});
 }
 async function secondView(db,scope,id){
  if(!secondEnabled||!academicScope(scope)||id!==teacherId)return null;
  const a=await academic.readView(db,scope,id),w=await payroll(db,scope).view(id);
  const {acad,pay}=stageCaps(a,w);
  // Do not leak internal receipt/identity/economy state.
  return {academic:{...a,capabilities:acad},payroll:{...w,capabilities:pay},caps:[...academicActions.filter(k=>acad[k]),...pay]};
 }
 async function runAcademic(op,db,scope,input){
  if(!secondEnabled||!academicScope(scope)||input.selection!==teacherId)return invalid();
  const current=await secondView(db,scope,input.selection);
  if(!current?.caps.includes(op)){
   // Capability can disappear after a successful state change. Admit only
   // a matching persisted action ID for the owner's read-only replay path.
   let previous;
   try{previous=await db.prepare('SELECT op FROM pop_pilot_academic_actions WHERE pilot_id=? AND epoch=? AND teacher_id=? AND request_id=?')
    .bind(scope.pilotId,scope.epoch,input.selection,input.requestId).first()}catch{}
   if(previous?.op!==academicOps[op])return {ok:false,formal:false,reason:'academic-stage-not-ready'};
  }
  const result=await academic.actions[op](db,scope,input);
  return {ok:result?.ok===true,formal:false,reason:result?.code??null,replay:result?.replayed===true,localId:input.selection};
 }
 async function runPayroll(op,db,scope,input){
  if(!secondEnabled||!academicScope(scope)||input.selection!==teacherId||!payrollActions.includes(op))return invalid();
  const p=payroll(db,scope,async t=>{
   if(t?.scope!==payrollPilotScope||t.pilotId!==scope.pilotId||t.epoch!==scope.epoch||t.action!==op||
      t.selection!==input.selection||t.requestId!==input.requestId||t.clockMode!=='approved-isolated-test-clock')return false;
   // A recognized replay is read-only; underlying coordinator checks the old receipt.
   if(t.proof?.replay===true)return true;
   const current=await secondView(db,scope,input.selection);
   return current?.caps.includes(op)===true;
  });
  const r=await p.operate({action:op,selection:input.selection,requestId:input.requestId});
  return {...r,localId:input.selection};
 }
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
      if(['home-interior','street','work-interior'].includes(scene.phase))caps.push('advance-commute');
      else if(scene.phase==='arrived'&&!scene.confirmedOnDuty&&scene.waitingForShift)caps.push('wait-for-shift');
      else if(scene.phase==='arrived'&&!scene.confirmedOnDuty&&scene.scheduledNow)caps.push('check-in');
     }
    }else sceneReason=v?.code??v?.reason??'scene-unavailable';
   }
   let second=null;
   if(p.state==='employed-in-pilot'&&scene?.confirmedOnDuty&&secondEnabled&&id===teacherId)second=await secondView(db,scope,id);
   // Keep paid/closed-stage display available after the duty window ends, even
   // when the current scene owner no longer reports active attendance.
   else if(p.state==='employed-in-pilot'&&secondEnabled&&id===teacherId&&['desk-prep','teaching-transit','classroom-ready','teaching'].includes(scene?.phase))second=await secondView(db,scope,id);
   if(second?.academic?.ok&&second.academic.sceneRevision!==scene?.sceneRevision)return invalid();
   if(second?.caps.length)caps.push(...second.caps);
   actors.push({ok:true,formal:false,localId:id,name:p.name,state:p.state,offer:p.offer??null,
    jobLabel:p.jobLabel??null,wageOffer:p.wageOffer??null,currency:p.currency??p.offer?.currency??'联邦币',
    populationRevision:p.populationRevision,reason:p.reason??null,actualWagesPaid:second?.payroll?.stage==='test-wage-paid'&&nonnegative(second.payroll.paid)?second.payroll.paid:p.actualWagesPaid??0,
    capabilities:caps,scene,sceneReason,academic:second?.academic??null,payroll:second?.payroll??null})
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
  'check-in':(db,scope,input)=>sceneAction('checkIn',db,scope,input),
  ...Object.fromEntries(academicActions.map(op=>[op,(db,scope,input)=>runAcademic(op,db,scope,input)])),
  ...Object.fromEntries(payrollActions.map(op=>[op,(db,scope,input)=>runPayroll(op,db,scope,input)]))}})
}
