import {createFLocalSourceCoverageView} from './xl-map-02-f-local-source-coverage-view.mjs';
// F-only local candidate manager. All changes go through the injected A
// shadow object store; no formal endpoint, route, data or activation exists.
import {readFileSync,mkdirSync,existsSync,lstatSync,realpathSync} from 'node:fs';
import {createFSourceFunctionOwnerReader} from './xl-map-02-f-source-functions-owner.mjs';
import {createFSourceFunctionReader} from './xl-map-02-f-source-functions.mjs';
import {projectSourceVisualReview} from './xl-map-02-f-source-visual-review.mjs';
import {buildFrontagePatternPlan} from './xl-map-02-f-frontage-pattern.mjs';
import {buildOriginalWaterfrontReview} from './xl-map-02-f-waterfront-review.mjs';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {buildOriginalAlternativeSurveyRow} from './xl-map-02-f-alternative-survey.mjs';
import {canonicalAObjectEvidence,validateEngineStageProjection} from './xl-map-02-f-engine-stage.mjs';
import {createHash,randomBytes} from 'node:crypto';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {districtSites} from '../../site/city2d-development.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createVisualLayerPackage,reviseDistrictVisualStyle} from './xl-map-02-f-visual-layer.mjs';
import {buildFFrontageReview} from './xl-map-02-f-frontage.mjs';
import {buildFPlanningReviewPackage,projectFActivationReview} from './xl-map-02-f-planning-review.mjs';
import {createScenePathCatalogue} from './xl-map-02-f-path-catalogue.mjs';
import {summarizePublicSpacePlan} from './xl-map-02-f-public-space.mjs';
import {buildOccupancyReview} from './xl-map-02-f-occupancy.mjs';
import {exportFObjectDependencies,exportFVisualRecords} from './xl-map-02-f-object-export.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const aSha=x=>createHash('sha256').update(canonicalAObjectEvidence(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const byId=rows=>new Map(rows.map(r=>[r.id,r]));
const raw=r=>{const {objectDigest,geometryDigest,appearanceDigest,...v}=r??{};return v;};
const invalid=(status,reason)=>{const e=Error(reason);e.status=status;throw e;};
const reqId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(x);
function exactScope(base,after,declared){
 if(!same(base.shards.map(s=>[s.districtId,s.physicalDigest]),after.shards.map(s=>[s.districtId,s.physicalDigest]))||
    !same(base.objects.filter(o=>o.layer==='physical'),after.objects.filter(o=>o.layer==='physical')))invalid(500,'physical-preservation-failed');
 if(!same(base.shards.filter(s=>!declared.includes(s.districtId)),after.shards.filter(s=>!declared.includes(s.districtId))))invalid(500,'other-district-preservation-failed');
}
export function createFVisualDraftManager({a,b,aBoundary,aObjects,delta,aEditor,aJournal=null,journalTestFault,publicSceneReview=null,sceneRegistry=null,sceneCapacityReader=null,architectureReader=null,readAReleaseReview=null,readIntegrationBaseline=null,readOriginalFootwayEvidence=null,sourceFunctionRegistry=null,sourceFunctionOwners=null,sourceCoverageProvider=null,authorize,maxRevisions=12}={}){
 if(!a||!b||!aBoundary||!aObjects||!delta||typeof aEditor?.createShadowObjectEditor!=='function'||typeof authorize!=='function'||!Number.isSafeInteger(maxRevisions)||maxRevisions<2||maxRevisions>32)
  throw Error('explicit owner candidate dependencies and authorization required');
 const ownerDigest=typeof delta.shadowObjectValueDigest==='function'?delta.shadowObjectValueDigest:aSha;
 const initialPack=createVisualLayerPackage({a,b});
 const review=buildOccupancyReview({a,b,aBoundary});
 const exp=exportFObjectDependencies(initialPack,review);
 if(publicSceneReview){
  const {reviewDigest,...sceneBody}=publicSceneReview;
  if(sha(sceneBody)!==reviewDigest||!same(publicSceneReview.aPin,initialPack.aPin)||publicSceneReview.activationEligible!==false||
    publicSceneReview.rows?.length!==6||publicSceneReview.rows.some(r=>initialPack.layers.find(l=>l.districtId===r.districtId)?.sourceDigest!==r.sourceDigest))
   throw Error('public scene source pin mismatch');
 }

 const pathCatalogues=new Map((publicSceneReview?.rows??[]).map(r=>[r.districtId,createScenePathCatalogue(r)]));
 const manifest=a.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),
  spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:initialPack.aPin.sourceRevision});
 const pin={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
 const map=expand(region(simulate(0)),0,()=>{});
 let waterfrontPlan=null,sourceFunctionsReader=null,sourceFunctionOwnerReader=null;const sourceCoverageReader=sourceCoverageProvider?createFLocalSourceCoverageView(sourceCoverageProvider):null;const waterfrontRows=new Map();
 const frontageReview=publicSceneReview?buildFFrontageReview({world:map,review:publicSceneReview,pack:initialPack}):null;
 const resolver=aObjects.createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,
  sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const physical=districtSites.map(site=>{
  const r=resolver.resolveMapObject({...pin,id:site.id});if(!r)throw Error('source object unknown');
  return {id:r.id,layer:'physical',sourceId:r.id,districtIds:[r.districtId],dependencies:[{districtId:r.districtId,shardDigest:r.shardDigest}],
   geometry:{type:'source-stop-box',entrance:r.geometry.entrance,stopBox:r.geometry.stopBox,tileKey:r.geometry.tileKey},appearance:null,evidenceDigest:r.geometryDigest};
 });
 const actualPhysical=byId(physical);
 function verify(before,after,operation,allowedIds){
  return (record,ctx)=>{
   if(!same(ctx.pin,pin))return false;
   const id=record?.id??ctx.previous?.id;
   if(ctx.operation==='base')return same(record,actualPhysical.get(id)??before.get(id));
   if(ctx.operation!==operation||!allowedIds.has(id))return false;
   if(operation==='add-visual')return same(record,after.get(id));
   if(operation==='replace-visual')return same(raw(ctx.previous),before.get(id))&&same(record,after.get(id));
   if(operation==='remove-visual')return record===null&&same(raw(ctx.previous),before.get(id));
   return false;
  };
 }
 const allDistricts=initialPack.layers.map(l=>l.districtId);
 const initialRecords=byId(exp.visualRecords);
 const baseVerifier=verify(new Map(),initialRecords,'add-visual',new Set(initialRecords.keys()));
 const sourceBase=delta.createShadowObjectIndex({manifest,records:physical,verifyOwnerRecord:baseVerifier});
 const sourceStore=delta.createShadowObjectStore({manifest,baseSnapshot:sourceBase,verifyOwnerRecord:baseVerifier});
 const start=sourceStore.stageObjectDelta({expectedBaseDigest:sourceBase.snapshotDigest,requestId:'f-local-draft-initial',
  operations:exp.visualRecords.map(record=>({operation:'add-visual',id:record.id,expectedObjectDigest:null,record})),declaredDistricts:allDistricts});
 const firstSnapshot=sourceStore.readSnapshot(start.candidateSnapshotDigest);exactScope(sourceBase,firstSnapshot,allDistricts);
 const rejectedByDistrict=new Map(exp.districts.map(r=>[r.districtId,exp.rejectedPhysicalReview.filter(x=>x.districtId===r.districtId)]));
 const benchesByDistrict=new Map(exp.districts.map(r=>[r.districtId,exp.geometryReviewOnlyBenches.filter(x=>x.districtId===r.districtId)]));
 const states=new Map(),requests=new Map(),pending=new Map();
 let sessionId=randomBytes(12).toString('hex');
 const durable=!!aJournal&&typeof aJournal.openShadowObjectJournal==='function'&&typeof aJournal.initialObjectJournalPin==='function';
 const journalDir=(ref)=>'/tmp/xl-map-02-a-journal-f-'+sessionId+'-'+ref.slice(0,32);
 const journalGuard=s=>{if(s?.journalHandle){try{const value=s.journalHandle.stats();if(value.journalPin!==s.journalEntry.journalPin)throw Error('mismatch');}catch{invalid(409,'journal-head-advanced');}}};
 function state(pack,snapshot,visible,parent,receipt,store){
  const ref=sha({packageDigest:pack.packageDigest,snapshotDigest:snapshot.snapshotDigest,visible,parent});
  const s={ref,pack,snapshot,visible,parent,receipt,store};
  states.set(ref,s);return s;
 }
 let current=state(initialPack,firstSnapshot,Object.fromEntries(allDistricts.map(id=>[id,true])),null,start,sourceStore);
 function stageSummary(s){
  return s?.parent&&s.journalHandle?{stageId:s.receipt.stageId,receiptDigest:ownerDigest(s.receipt),snapshotDigest:s.receipt.candidateSnapshotDigest,rollbackSnapshotDigest:s.receipt.rollbackSnapshotDigest,journalPin:s.journalEntry.journalPin}:null;
 }
 function districtStage(s,id){
  for(let q=s;q?.parent;q=states.get(q.parent))if(q.receipt.changes.some(c=>c.districtId===id))return q.journalHandle?q:null;
  return null;
 }
 function response(s){
  return {schema:'xl-map-02-f-local-draft-state-v1',scope:'local-candidate-only',reference:s.ref,
   parentReference:s.parent,currentDurableStage:stageSummary(s),packageDigest:s.pack.packageDigest,snapshotDigest:s.snapshot.snapshotDigest,aPin:s.pack.aPin,
   districts:s.pack.layers.map(l=>({districtId:l.districtId,layerDigest:l.layerDigest,revision:l.revision,
     visible:s.visible[l.districtId],style:structuredClone(l.style),durableStage:districtStage(s,l.districtId)?{...stageSummary(districtStage(s,l.districtId)),districtId:l.districtId}:null,visualCount:s.snapshot.shards.find(q=>q.districtId===l.districtId).visual.length,
     rejectedPhysicalCount:rejectedByDistrict.get(l.districtId).length,
     geometryOnlyBenchCount:benchesByDistrict.get(l.districtId).length})),
   physicalObjectCount:s.snapshot.objects.filter(q=>q.layer==='physical').length,formalPlacementEligible:false,activationEligible:false,formalRights:null,
   rollbackSnapshotDigest:s.parent?s.receipt.rollbackSnapshotDigest:null,durableJournal:durable,journalPin:s.journalEntry?.journalPin??null,pendingProposal:[...pending.values()].find(p=>p.baseRef===s.ref)?.summary??null};
 }
 async function permit(authority,kind,districtId){
  let allowed=false;try{allowed=await authorize(authority,{scope:'f-local-candidate-only',kind,districtId})===true;}catch{}
  if(!allowed)invalid(403,'forbidden');
 }
 const pinCheck=cmd=>{
  journalGuard(current);
  if(cmd?.expectedReference!==current.ref||cmd.expectedPackageDigest!==current.pack.packageDigest||cmd.expectedSnapshotDigest!==current.snapshot.snapshotDigest)invalid(409,'stale-local-candidate-pin');
 };
 function visibleRecords(pack,visibility){return byId(exportFVisualRecords(pack).filter(r=>visibility[r.districtIds[0]]));}
 async function aRequest(authority,store,path,body){
  const editor=aEditor.createShadowObjectEditor({store,readCurrentCandidateBase:()=>current.snapshot.snapshotDigest,
   authorize:async(_request,scope)=>await authorize(authority,{scope:'f-local-a-editor-candidate-only',kind:'a-'+scope.action,
     districtId:scope.districtId??(scope.declaredDistricts?.length===1?scope.declaredDistricts[0]:null),phase:scope.phase})===true});
  const req=new Request('http://candidate.invalid'+path,body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const res=await editor(req);const value=await res.json();
  if(res.status!==200)invalid(res.status,value.error??'a-candidate-editor-denied');
  if(value.activationEligible!==false)invalid(500,'unexpected-a-activation');
  return value;
 }
 const readDistrictA=(authority,store,snapshotDigest,districtId)=>aRequest(authority,store,'/shadow-object/district?'+new URLSearchParams({snapshotDigest,districtId}));
 function prepareJournal(ref,stageInput,owner,existing=null){
  if(!durable)return null;
  const directory=journalDir(ref),initialJournalPin=aJournal.initialObjectJournalPin(stageInput.expectedBaseDigest);
  if(existing&&(existing.directory!==directory||existing.initialJournalPin!==initialJournalPin))invalid(409,'handoff-journal-path-or-pin-mismatch');
  if(!existing){
   try{mkdirSync(directory,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
  }
  if(!existsSync(directory)||!lstatSync(directory).isDirectory()||realpathSync(directory)!==directory)invalid(409,'journal-directory-unavailable');
  return {directory,initialJournalPin};
 }
 function openJournal(proposal,options={}){
  const j=proposal.journalInfo;
  if(!j)invalid(409,'durable-candidate-unavailable');
  try{return aJournal.openShadowObjectJournal({directory:j.directory,manifest,baseSnapshot:current.snapshot,verifyOwnerRecord:proposal.owner,
   expectedJournalPin:options.expectedJournalPin??j.initialJournalPin,
   recoveryRequest:options.recoveryRequest,readOnly:options.readOnly??false,
   ...(options.readOnly?{}:{testFault:journalTestFault})});}catch(e){if(/pin|stale|advanced|conflict|mismatch|owner candidate evidence unavailable/i.test(String(e.message)))invalid(409,'journal-pin-or-owner-conflict');throw e;}
 }
 function finishProposal(proposal,snapshot,receipt,journalHandle=null,journalPin=null){
  const {nextPack,nextVisible,districtId,store}=proposal;
  if(receipt.activationEligible!==false||receipt.changes.length!==1||receipt.changes[0].physicalChanged)invalid(500,'candidate-preservation-failed');
  exactScope(current.snapshot,snapshot,[districtId]);
  const next=state(nextPack,snapshot,nextVisible,current.ref,receipt,store);
  if(journalHandle){
   next.journalHandle=journalHandle;
   next.journalEntry={...proposal.journalInfo,journalPin,prepareCommand:structuredClone(proposal.prepareCommand),
    receiptDigest:sha(receipt),resultReference:next.ref,resultSnapshotDigest:snapshot.snapshotDigest};
  }
  current=next;
  return response(current);
 }
 async function recoverProposal(authority,proposal,entry,{pendingRecovery=false}={}){
  await permit(authority,'recover',proposal.districtId);
  let handle;
  try{
   handle=openJournal(proposal,{readOnly:true,expectedJournalPin:pendingRecovery?proposal.journalInfo.initialJournalPin:entry.journalPin,
    recoveryRequest:pendingRecovery?proposal.stageInput:undefined});
   const receipt=handle.recoveredReceipt()??handle.receipt(proposal.stageInput.requestId);
   if(!receipt){handle.close();return null;} // deliberately never stage on recovery
   if(!pendingRecovery&&sha(receipt)!==entry.receiptDigest)invalid(409,'journal-receipt-pin-mismatch');
   const mirror=proposal.store.stageObjectDelta(proposal.stageInput); // A in-memory original replay only, not SQLite write
   if(!same(mirror,receipt))invalid(409,'journal-replay-receipt-mismatch');
   const snapshot=proposal.store.readSnapshot(receipt.candidateSnapshotDigest);
   if(!same(handle.readDistrict({snapshotDigest:receipt.candidateSnapshotDigest,districtId:proposal.districtId}),snapshot.shards.find(s=>s.districtId===proposal.districtId)))invalid(409,'journal-replay-district-mismatch');
   const result=finishProposal(proposal,snapshot,receipt,handle,handle.currentJournalPin());
   if(!pendingRecovery&&(result.reference!==entry.resultReference||result.snapshotDigest!==entry.resultSnapshotDigest))invalid(409,'handoff-result-reference-mismatch');
   pending.clear();return result;
  }catch(e){try{handle?.close();}catch{}throw e;}
 }
 async function apply(authority,cmd,restoreDescriptor=null){
  if(!cmd||!['style','visibility','confirm','cancel','rollback'].includes(cmd.kind)||!reqId(cmd.requestId))invalid(400,'unsupported-candidate-action');
  const common=['kind','requestId','expectedReference','expectedPackageDigest','expectedSnapshotDigest'];
  const extras=cmd.kind==='style'?['districtId','expectedLayerDigest','style']:cmd.kind==='visibility'?['districtId','expectedLayerDigest','visible']:
    cmd.kind==='confirm'?['proposalId','expectedPlanId','expectedValidationDigest']:cmd.kind==='cancel'?['proposalId']:['rollbackReference'];
  const wanted=[...common,...extras].sort();
  if(!same(Object.keys(cmd).sort(),wanted))invalid(400,'unexpected-candidate-fields');

  const proposal=cmd.proposalId?pending.get(cmd.proposalId):null;
  const districtId=['confirm','cancel'].includes(cmd.kind)?proposal?.districtId??null:cmd.kind==='rollback'?null:cmd.districtId;
  if(['style','visibility'].includes(cmd.kind)&&!allDistricts.includes(districtId))invalid(400,'unknown-district');
  await permit(authority,cmd.kind,districtId);
  const requestDigest=sha(cmd),oldRequest=requests.get(cmd.requestId);
  if(oldRequest){
   if(oldRequest.requestDigest!==requestDigest||oldRequest.resultReference!==current.ref)invalid(409,'stale-or-conflicting-request');
   if(oldRequest.proposalId){const p=pending.get(oldRequest.proposalId);if(!p)invalid(409,'proposal-no-longer-pending');return {state:response(current),proposal:p.summary};}
   return response(current);
  }
  if(requests.size>=160&&cmd.kind!=='rollback'&&cmd.kind!=='cancel')invalid(409,'candidate-request-limit');
  pinCheck(cmd);
  if(cmd.kind==='cancel'||cmd.kind==='confirm'){
   if(!proposal||proposal.baseRef!==current.ref)invalid(409,'stale-or-unknown-proposal');
   if(cmd.kind==='cancel'){
    pending.delete(cmd.proposalId);requests.set(cmd.requestId,{requestDigest,resultReference:current.ref});return response(current);
   }
   if(states.size>=maxRevisions)invalid(409,'candidate-history-limit');
   // The second explicit control cannot alter any reviewed operation.
   if(cmd.expectedPlanId!==proposal.summary.planId||cmd.expectedValidationDigest!==proposal.summary.validationDigest)
    invalid(409,'candidate-confirmation-pin-mismatch');
   const {store,districtId,stageInput}=proposal;
   let journalHandle=null,journalPin=null,editorStore=store,keep=false;
   try{
    const before=await readDistrictA(authority,store,current.snapshot.snapshotDigest,districtId);
    if(!same(before.value,current.snapshot.shards.find(s=>s.districtId===districtId)))invalid(409,'A-old-district-mismatch');
    if(proposal.journalInfo){
     editorStore={...store,stageObjectDelta:q=>{
       journalHandle=openJournal(proposal,{recoveryRequest:stageInput});
       const recovered=journalHandle.recoveredReceipt();
       const committed=recovered?{receipt:recovered,journalPin:journalHandle.currentJournalPin()}:journalHandle.stage({...q,expectedJournalPin:proposal.journalInfo.initialJournalPin});
       const ephemeral=store.stageObjectDelta(q);
       if(!same(ephemeral,committed.receipt))invalid(500,'journal-mirror-receipt-mismatch');
       journalPin=committed.journalPin;return committed.receipt;
      },readObject:q=>journalHandle?journalHandle.readObject(q):store.readObject(q),readDistrict:q=>journalHandle?journalHandle.readDistrict(q):store.readDistrict(q)};
    }
    const receipt=await aRequest(authority,editorStore,'/shadow-object/stage',stageInput);
    const snapshot=store.readSnapshot(receipt.candidateSnapshotDigest);
    const after=await readDistrictA(authority,editorStore,receipt.candidateSnapshotDigest,districtId);
    if(!same(after.value,snapshot?.shards.find(s=>s.districtId===districtId)))invalid(500,'A-new-district-mismatch');
    const result=finishProposal(proposal,snapshot,receipt,journalHandle,journalPin);keep=!!journalHandle;
    pending.clear();requests.set(cmd.requestId,{requestDigest,resultReference:current.ref});return response(current);
   }finally{if(journalHandle&&!keep)journalHandle.close();}

  }
  if(cmd.kind==='rollback'){
   if(!current.parent||cmd.rollbackReference!==current.parent)invalid(409,'invalid-rollback-reference');
   const actual=await aRequest(authority,current.store,'/shadow-object/rollback-reference?'+new URLSearchParams({stageId:current.receipt.stageId}));
   if(actual.rollbackSnapshotDigest!==states.get(current.parent)?.snapshot.snapshotDigest)invalid(409,'A-rollback-reference-unverified');
   const parent=states.get(current.parent),restored=current.store.readSnapshot(parent.snapshot.snapshotDigest);
   journalGuard(parent);
   if(!restored||!same(restored,parent.snapshot))invalid(409,'A-rollback-snapshot-unverified');
   current=parent;
   pending.clear();requests.set(cmd.requestId,{requestDigest,resultReference:current.ref});return response(current);
  }
  const oldLayer=current.pack.layers.find(l=>l.districtId===districtId);
  if(cmd.expectedLayerDigest!==oldLayer.layerDigest)invalid(409,'stale-district-layer');
  if(pending.size>=4)invalid(409,'candidate-plan-limit');
  let nextPack=current.pack,nextVisible={...current.visible},operation;
  if(cmd.kind==='style'){
   if(!current.visible[districtId])invalid(409,'closed-layer-style-edit-denied');
   try{nextPack=reviseDistrictVisualStyle(current.pack,{expectedPackageDigest:cmd.expectedPackageDigest,districtId,
     expectedLayerDigest:cmd.expectedLayerDigest,style:cmd.style});}catch{invalid(400,'invalid-visual-style');}
   if(nextPack.packageDigest===current.pack.packageDigest){requests.set(cmd.requestId,{requestDigest,resultReference:current.ref});return response(current);}
   operation='replace-visual';
  }else{
   if(typeof cmd.visible!=='boolean')invalid(400,'invalid-visibility');
   if(cmd.visible===current.visible[districtId]){requests.set(cmd.requestId,{requestDigest,resultReference:current.ref});return response(current);}
   nextVisible[districtId]=cmd.visible;operation=cmd.visible?'add-visual':'remove-visual';
  }
  const before=visibleRecords(current.pack,current.visible),after=visibleRecords(nextPack,nextVisible);
  const ids=new Set([...before.keys(),...after.keys()].filter(id=>(after.get(id)??before.get(id)).districtIds[0]===districtId));
  const ops=[];
  for(const id of ids){
   const prev=current.snapshot.objects.find(r=>r.id===id),next=after.get(id)??null;
   if(same(before.get(id),next))continue;
   ops.push({operation,id,expectedObjectDigest:prev?.objectDigest??null,record:next});
  }
  if(!ops.length)invalid(409,'no-candidate-object-change');
  const owner=verify(before,after,operation,new Set(ops.map(o=>o.id)));
  const store=delta.createShadowObjectStore({manifest,baseSnapshot:current.snapshot,verifyOwnerRecord:owner});
  const q={expectedBaseDigest:current.snapshot.snapshotDigest,requestId:cmd.requestId,operations:ops,declaredDistricts:[districtId]};
  const plan=await aRequest(authority,store,'/shadow-object/plan',q);
  const validationInput={...q,expectedPlanId:plan.planId};
  const validation=await aRequest(authority,store,'/shadow-object/validate',validationInput);
  const stageInput={...validationInput,expectedValidationDigest:validation.validationDigest};
  const summary={proposalId:sha({baseRef:current.ref,planId:plan.planId,validationDigest:validation.validationDigest,requestId:cmd.requestId}),
   districtId,operation,planId:plan.planId,validationDigest:validation.validationDigest,changedObjects:ops.length,
   unchangedDistricts:plan.unchangedDistricts.length,activationEligible:false,requiresExplicitConfirm:true,
   proposedStyle:structuredClone(nextPack.layers.find(l=>l.districtId===districtId).style),proposedVisible:nextVisible[districtId]};
  const journalInfo=prepareJournal(current.ref,stageInput,owner,restoreDescriptor);
  pending.set(summary.proposalId,{baseRef:current.ref,store,nextPack,nextVisible,districtId,stageInput,summary,owner,journalInfo,prepareCommand:structuredClone(cmd)});
  requests.set(cmd.requestId,{requestDigest,resultReference:current.ref,proposalId:summary.proposalId});
  return {state:response(current),proposal:summary};
 }
 // Requests serialize in this process: no two edits can observe the same
 // current pin then both commit a new local draft.
 let tail=Promise.resolve();
 const handle=(authority,cmd)=>{const p=tail.then(()=>apply(authority,cmd));tail=p.catch(()=>{});return p;};
 async function handoff(authority,proposalId=null){
  await permit(authority,'handoff',null);if(!durable)invalid(409,'durable-candidate-unavailable');
  journalGuard(current);
  const chain=[];let s=current;
  while(s.parent){if(!s.journalEntry)invalid(409,'non-durable-history');chain.unshift(structuredClone(s.journalEntry));s=states.get(s.parent);}
  const proposal=proposalId?pending.get(proposalId):null;
  if(proposalId&&(!proposal||proposal.baseRef!==current.ref||!proposal.journalInfo))invalid(409,'stale-or-unknown-proposal');
  const body={schema:'xl-map-02-f-local-journal-handoff-v1',scope:'candidate-only-no-activation',sessionId,
    sourcePin:initialPack.aPin,initialReference:s.ref,committedReference:current.ref,committedSnapshotDigest:current.snapshot.snapshotDigest,
    chain,pending:proposal?{...proposal.journalInfo,prepareCommand:structuredClone(proposal.prepareCommand),proposalId:proposal.summary.proposalId}:null,
    activationEligible:false};
  return {...body,handoffDigest:sha(body)};
 }
 async function restore(authority,packet,expectedHandoffDigest,{recoverPending=false}={}){
  await permit(authority,'recover',null);
  if(!durable||current.parent||states.size!==1||pending.size)invalid(409,'fresh-durable-manager-required');
  const {handoffDigest,...body}=packet??{};
  if(packet?.schema!=='xl-map-02-f-local-journal-handoff-v1'||packet.activationEligible!==false||
     !/^[a-f0-9]{24}$/.test(packet.sessionId??'')||sha(body)!==handoffDigest||handoffDigest!==expectedHandoffDigest||
     !same(packet.sourcePin,initialPack.aPin)||packet.initialReference!==current.ref||
     !Array.isArray(packet.chain)||packet.chain.length>=maxRevisions)invalid(409,'external-handoff-pin-mismatch');
  const from=current,oldSession=sessionId;sessionId=packet.sessionId;let pendingRecovered=false;
  try{
   for(const entry of packet.chain){
    const prepared=await apply(authority,entry.prepareCommand,entry);
    const p=pending.get(prepared.proposal.proposalId);if(!p)invalid(409,'handoff-plan-unavailable');
    if(!await recoverProposal(authority,p,entry))invalid(409,'committed-journal-entry-missing');
   }
   if(current.ref!==packet.committedReference||current.snapshot.snapshotDigest!==packet.committedSnapshotDigest)invalid(409,'handoff-committed-pin-mismatch');
   if(packet.pending&&recoverPending){
    const prepared=await apply(authority,packet.pending.prepareCommand,packet.pending);
    if(prepared.proposal.proposalId!==packet.pending.proposalId)invalid(409,'handoff-pending-plan-mismatch');
    const p=pending.get(prepared.proposal.proposalId);
    // Missing file means no durable commit happened; never create/stage one
    // while restoring an interrupted candidate. A exact same-ID recovery only.
    if(existsSync(p.journalInfo.directory+'/candidate-journal.sqlite')){
     pendingRecovered=!!await recoverProposal(authority,p,packet.pending,{pendingRecovery:true});
    }
   }
   return {state:response(current),pendingRecovered,activationEligible:false};
  }catch(e){
   for(const [id,s] of states){if(s!==from){try{s.journalHandle?.close();}catch{}states.delete(id);}}
   current=from;sessionId=oldSession;requests.clear();pending.clear();throw e;
  }
 }
 // Fresh authorized selected-district reference read. No other district
 // object records are disclosed; the A scope and F current pins must agree.
 async function readDistrictGeometry(authority,q,source){
  const id=q?.districtId;
  if(!allDistricts.includes(id))invalid(400,'unknown-district');
  await permit(authority,'geometry-read',id);journalGuard(current);
  if(q.reference!==current.ref||q.snapshotDigest!==current.snapshot.snapshotDigest||q.packageDigest!==current.pack.packageDigest)
   invalid(409,'stale-local-candidate-pin');
  const l=current.pack.layers.find(x=>x.districtId===id);
  if(q.layerDigest!==l.layerDigest)invalid(409,'stale-district-layer');
  if(!source||source.id!==id||!same(source.sourceBlocks,l.sourceBlocks)||source.sourceDigest!==l.sourceDigest||
    !same(source.objects,l.objects)||!same(source.segments,l.segments))invalid(409,'source-visual-digest-mismatch');
  if(source.blocks.length!==9||new Set(source.blocks.map(g=>g.key)).size!==9||!source.blocks.every(g=>l.sourceBlocks.some(s=>s.blockKey===g.key&&sha(g)===s.geometryDigest)))invalid(409,'source-block-geometry-mismatch');
  const captured=current,store=captured.journalHandle?{...captured.store,readDistrict:x=>captured.journalHandle.readDistrict(x),readObject:x=>captured.journalHandle.readObject(x)}:captured.store;
  const pinned=await readDistrictA(authority,store,q.snapshotDigest,id);
  // A async read may have yielded while a candidate advanced; recheck
  // current reference immediately before disclosing selected geometry.
  journalGuard(current);
  if(current.ref!==q.reference||!same(pinned.value,current.snapshot.shards.find(x=>x.districtId===id)))invalid(409,'stale-a-district-read');
  if(q.functions){
   if(q.functions!=='1'||!sourceFunctionRegistry||!publicSceneReview)invalid(409,'original-public-function-source-unavailable');
   const functionQuery={districtId:id,kind:q.kind,offset:Number(q.offset),limit:Number(q.limit),expectedRegistryDigest:q.registryDigest??null,shardDigest:l.shardDigest};let page;
   try{waterfrontPlan??=buildQinglanPlan();sourceFunctionsReader??=createFSourceFunctionReader({...sourceFunctionRegistry,publicSceneReview,designPlan:waterfrontPlan});page=await sourceFunctionsReader(functionQuery);}catch{invalid(409,'original-public-function-source-pin-unverified');}
   if(page.sourceDigest!==l.sourceDigest||page.shardDigest!==l.shardDigest)invalid(409,'original-public-function-source-pin-mismatch');
   let ownerContext=null;if(q.owners==='1'){if(!sourceFunctionOwners)invalid(409,'original-public-function-owner-source-unavailable');
    try{sourceFunctionOwnerReader??=createFSourceFunctionOwnerReader(sourceFunctionOwners);ownerContext=await sourceFunctionOwnerReader(authority,{page});if(ownerContext.sourceFunctionDigest!==page.functionSourceDigest||!same(await sourceFunctionsReader(functionQuery),page))throw Error('source owner changed');}catch{invalid(409,'original-public-function-owner-source-pin-unverified');}
   }
   let localCoverage=null;if(q.coverage==='1'){if(!sourceCoverageReader)invalid(409,'local-source-coverage-provider-unavailable');await permit(authority,'local-source-coverage-read',id);localCoverage=await sourceCoverageReader(authority,{page});if(localCoverage.sourceFunctionDigest!==page.functionSourceDigest||localCoverage.activationEligible!==false||!same(await sourceFunctionsReader(functionQuery),page))invalid(409,'local-source-coverage-source-mismatch');await permit(authority,'local-source-coverage-read',id);}
   journalGuard(current);if(current!==captured)invalid(409,'stale-source-function-reference');await permit(authority,'geometry-read',id);journalGuard(current);if(current!==captured)invalid(409,'stale-source-function-reference');
   return {schema:'xl-map-02-f-selected-source-functions-v1',districtId:id,reference:captured.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,page,...(ownerContext?{ownerContext}:{}),...(localCoverage?{localCoverage}:{}),activationEligible:false};
  }
  if(q.frontagePattern){
   if(q.frontagePattern!=='1'||!frontageReview)invalid(409,'original-frontage-pattern-source-unavailable');
   const f=frontageReview.rows.find(x=>x.districtId===id);let pattern;
   try{if(!f||f.sourceDigest!==l.sourceDigest)throw Error('frontage mismatch');const plan=buildFrontagePatternPlan({world:map,frontage:f});pattern={...plan,patternDigest:sha(plan)};}catch{invalid(409,'original-frontage-pattern-source-unverified');}
   journalGuard(current);if(current!==captured)invalid(409,'stale-original-frontage-pattern-reference');await permit(authority,'geometry-read',id);journalGuard(current);if(current!==captured)invalid(409,'stale-original-frontage-pattern-reference');
   return {schema:'xl-map-02-f-selected-frontage-pattern-v1',districtId:id,reference:captured.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,pattern,activationEligible:false};
  }
  if(q.waterfront){
   if(q.waterfront!=='1')invalid(400,'invalid-original-waterfront-query');
   let waterfront;try{waterfront=waterfrontRows.get(id);if(!waterfront){waterfrontPlan??=buildQinglanPlan();waterfront=buildOriginalWaterfrontReview({world:map,boundary:aBoundary.createCandidateBoundaryLocator(manifest),plan:waterfrontPlan,layer:{...initialPack.layers.find(x=>x.districtId===id),aPin:initialPack.aPin},districtId:id});waterfrontRows.set(id,waterfront);}}catch{invalid(409,'original-waterfront-source-unverified');}
   if(waterfront.sourceDigest!==l.sourceDigest||waterfront.shardDigest!==l.shardDigest)invalid(409,'original-waterfront-source-pin-mismatch');
   journalGuard(current);if(current!==captured)invalid(409,'stale-original-waterfront-reference');await permit(authority,'geometry-read',id);journalGuard(current);if(current!==captured)invalid(409,'stale-original-waterfront-reference');
   return {schema:'xl-map-02-f-selected-waterfront-v1',districtId:id,reference:captured.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,waterfront,activationEligible:false};
  }
  if(q.alternatives){
   if(q.alternatives!=='1'||!publicSceneReview)invalid(409,'original-alternative-source-unavailable');
   let survey;try{survey=buildOriginalAlternativeSurveyRow({world:map,review:publicSceneReview,pack:initialPack,b,boundary:aBoundary.createCandidateBoundaryLocator(manifest),districtId:id});}catch{invalid(409,'original-alternative-source-unverified');}
   if(survey.sourceDigest!==l.sourceDigest||survey.shardDigest!==l.shardDigest)invalid(409,'original-alternative-source-pin-mismatch');
   let bFootwayEvidence=null;
   if(typeof readOriginalFootwayEvidence==='function')try{bFootwayEvidence=await readOriginalFootwayEvidence(authority,{survey});
    const {evidenceDigest,...core}=bFootwayEvidence??{};if(sha(core)!==evidenceDigest||bFootwayEvidence.currentSurveyDigest!==survey.surveyDigest||bFootwayEvidence.districtId!==id||bFootwayEvidence.sourceDigest!==l.sourceDigest||bFootwayEvidence.activationEligible!==false)throw Error('B owner evidence projection mismatch');
   }catch{invalid(409,'original-B-footway-owner-receipt-unverified');}
   journalGuard(current);if(current!==captured)invalid(409,'stale-original-alternative-reference');
   await permit(authority,'geometry-read',id);journalGuard(current);if(current!==captured)invalid(409,'stale-original-alternative-reference');
   return {schema:'xl-map-02-f-selected-alternatives-v1',districtId:id,reference:captured.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,
    layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,survey,bFootwayEvidence,activationEligible:false};
  }
  if(q.engineSnapshot){
   if(q.engineSnapshot!=='1')invalid(400,'invalid-original-engine-snapshot');
   const realCurrent=!!(captured.parent&&captured.journalHandle),refs=pinned.value.visual;
   let selected=null,currentStage=null,selectedStage=null;
   const evidence=s=>{
    journalGuard(s);const receipt=s.journalHandle?.readStageReceipt(s.receipt.stageId);
    if(!receipt||!same(receipt,s.receipt)||receipt.candidateSnapshotDigest!==s.snapshot.snapshotDigest||receipt.activationEligible!==false||receipt.changes.some(c=>c.physicalChanged))invalid(409,'original-a-durable-stage-unverified');
    return stageSummary(s);
   };
   if(realCurrent){
    currentStage=evidence(captured);
    for(let s=captured;s?.parent;s=states.get(s.parent))if(s.receipt.changes.some(c=>c.districtId===id)){selected=s;break;}
    if(selected){if(!selected.journalHandle)invalid(409,'original-a-selected-stage-not-durable');selectedStage={...evidence(selected),districtId:id};}
   }
   const visible=!!selected&&refs.length>0,records=[];
   const expected=[...visibleRecords(captured.pack,captured.visible).values()].filter(r=>r.districtIds[0]===id),byRef=new Map(expected.map(r=>[r.id,r]));
   if(byRef.size!==refs.length||refs.some(r=>!byRef.has(r.id)||ownerDigest(byRef.get(r.id))!==r.digest))invalid(409,'A-visual-source-record-count-mismatch');
   if(visible){
    for(const ref of refs){
     const original=byRef.get(ref.id);if(!original)invalid(409,'A-visual-source-ID-mismatch');
     const aRecord=(await aRequest(authority,store,'/shadow-object/object?'+new URLSearchParams({snapshotDigest:q.snapshotDigest,id:ref.id}))).value;
     const {geometryDigest,appearanceDigest,objectDigest,...raw}=aRecord??{};
     if(objectDigest!==ref.digest||ownerDigest(raw)!==objectDigest||!same(raw,original))invalid(409,'A-visual-source-record-mismatch');
     records.push(aRecord);
    }
   }
   const body={schema:'xl-map-02-f-selected-engine-snapshot-v1',districtId:id,reference:captured.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,
    layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,aShardDigest:l.shardDigest,aVisualDigest:pinned.value.visualDigest,aPhysicalDigest:pinned.value.physicalDigest,
    durable:realCurrent,currentStage,selectedStage,status:selected?(visible?'durable-selected-visual-stage':'durable-selected-visual-closed'):realCurrent?'durable-snapshot-source-index-only':'source-index-no-durable-stage',
    refs,records,applied:visible,activationEligible:false,formalRights:null};
   const payload={...body,projectionDigest:sha(body)};
   try{await validateEngineStageProjection(payload,{source:{id,objects:source.objects,segments:source.segments},expected:{...body,journalPin:captured.journalEntry?.journalPin??null,currentStage:stageSummary(captured),selectedStage:districtStage(captured,id)?{...stageSummary(districtStage(captured,id)),districtId:id}:null},digest:sha,ownerDigest});}catch{invalid(409,'A-engine-stage-projection-unverified');}
   journalGuard(current);if(current!==captured)invalid(409,'stale-engine-stage-reference');
   await permit(authority,'geometry-read',id);journalGuard(current);if(current!==captured)invalid(409,'stale-engine-stage-reference');
   return payload;
  }
  const scene=publicSceneReview?.rows.find(r=>r.districtId===id);
  let registryEvidence=null;
  if(sceneRegistry){try{registryEvidence=sceneRegistry.read(id);}catch{invalid(409,'stale-scene-registry-pin');}}
  let sceneEvidence=null,selectedPlan=null,pathCatalogue=null,architectureFloor=null;
  if(scene){
   if(scene.sourceDigest!==l.sourceDigest||scene.shardDigest!==l.shardDigest||
     !scene.geometryBlocks.every(g=>l.sourceBlocks.some(s=>s.blockKey===g.key&&sha(g)===s.geometryDigest)))invalid(409,'public-scene-source-mismatch');
   const candidates=scene.candidates.map(c=>{
    if(!l.sourceBlocks.some(b=>b.blockKey===c.blockKey&&b.geometryDigest===c.geometryDigest)||
       !l.retainedDoorIds.includes(c.serviceDoor.id))invalid(409,'scene-service-identity-mismatch');
    const t=c.targetSegment,s=t?l.segments.find(s=>s.blockKey===t.blockKey&&s.axis===t.axis&&s.side===t.side&&s.start===t.start):null;
    if(t&&!s)invalid(409,'scene-street-segment-identity-mismatch');
    if(c.primaryClosure?.alternatives.some(a=>!l.retainedDoorIds.includes(a.serviceDoor.id))||
      c.continuity?.some(a=>!scene.candidates.some(peer=>peer.id===a.targetCandidateId&&peer.id!==c.id)))
     invalid(409,'scene-alternative-source-identity-mismatch');
    return {id:c.id,blockKey:c.blockKey,geometryDigest:c.geometryDigest,scenery:c.scenery,groundRectangle:c.groundRectangle,
     groundAreaM2:c.groundAreaM2,serviceDoor:c.serviceDoor,doorPath:c.doorPath,streetPath:c.streetPath,targetSegmentId:s?.id??null,
     primaryClosure:c.primaryClosure,continuity:c.continuity,
     lawfulPublicParcel:null,maintenanceOwner:null,formalCapacity:null,formalConstructionEligible:false};
   });
   pathCatalogue=pathCatalogues.get(id);if(!pathCatalogue)invalid(409,'source-path-catalogue-unavailable');
   const scenarioPlans=scene.scenarioPlans??[];
   if(scenarioPlans.some(plan=>{const {planDigest,...core}=plan;return sha(core)!==planDigest||plan.districtId!==id||plan.sourceDigest!==l.sourceDigest||
     plan.activationEligible!==false||plan.actualClosure!==null||plan.excluded.some(z=>!l.retainedDoorIds.includes(z.doorId))||
     plan.nodes.some(n=>!candidates.some(c=>c.id===n.candidateId)||n.paths.some(p=>!l.retainedDoorIds.includes(p.doorId)));}))
    invalid(409,'scene-scenario-plan-pin-mismatch');
   if(q.planId||q.planDigest){
    selectedPlan=scenarioPlans.find(p=>p.id===q.planId&&p.planDigest===q.planDigest);
    if(!selectedPlan)invalid(409,'stale-or-unknown-scene-plan');
   }
   const detailsOnly=!!(q.planId||q.planDigest||q.pathDigests||q.buildingId||q.frontage);
   sceneEvidence={reviewDigest:publicSceneReview.reviewDigest,...(!detailsOnly?{candidates:pathCatalogue.projectSource(candidates),basePaths:pathCatalogue.basePaths(),
    scenarioPlans:scenarioPlans.map(p=>({...summarizePublicSpacePlan(p),transportDigest:pathCatalogue.planTransportDigest(p.id,p.planDigest)})),
    sourceDevelopmentSites:scene.sourceDevelopmentSites,sourceSceneryTags:scene.blocks.filter(b=>b.sceneryScope==='existing-source-scenery-tag').length}:{}),
    scope:'read-only-source-static-scene-review',registryEvidence};
   if(q.buildingId){
    if(typeof architectureReader?.readFloor!=='function')invalid(409,'architecture-floor-owner-unavailable');
    if(!/^[1-9][0-9]*$/.test(q.level??'')||!Number.isSafeInteger(Number(q.level)))invalid(400,'invalid-architecture-floor-level');
    try{architectureFloor=await architectureReader.readFloor(authority,{row:scene,aPin:initialPack.aPin,role:scene.role,buildingId:q.buildingId,registryRecordDigest:q.registryRecordDigest,archiveManifestDigest:q.archiveManifestDigest,archiveDigest:q.archiveDigest,placement:q.placement,level:Number(q.level)});}catch{invalid(409,'architecture-floor-source-pin-unverified');}
   }else if(!detailsOnly){
    if(architectureReader){try{sceneEvidence.architecture=await architectureReader(authority,{row:scene,aPin:initialPack.aPin,role:scene.role});}catch{invalid(409,'stale-architecture-source-pin');}}
    else sceneEvidence.architecture={scope:'F-architecture-source-unavailable',reason:'A-C-D-owner-not-connected',activationEligible:false};
   }
   if(sceneCapacityReader)sceneEvidence.capacityContext=await sceneCapacityReader(authority,{districtId:id,aPin:initialPack.aPin});
   else sceneEvidence.capacityContext={status:'unavailable',reason:'E-owner-not-connected',formalImpact:null,activationEligible:false};
   // Never disclose an E result across an F candidate or registry pin-change.
   journalGuard(current);if(current.ref!==q.reference)invalid(409,'stale-scene-capacity-read');
   await permit(authority,'geometry-read',id);journalGuard(current);if(current.ref!==q.reference)invalid(409,'stale-scene-capacity-read');
   if(sceneRegistry){try{if(!same(registryEvidence,sceneRegistry.read(id)))invalid(409,'stale-scene-registry-pin');}catch{invalid(409,'stale-scene-registry-pin');}}
  }
  if(q.frontage){
   const frontage=frontageReview?.rows.find(r=>r.districtId===id),{frontageDigest,...core}=frontage??{};
   if(q.frontage!=='1'||!frontage||sha(core)!==frontageDigest||frontage.sourceDigest!==l.sourceDigest||!same(frontage.aPin,initialPack.aPin))
    invalid(409,'stale-frontage-source-pins');
   return {schema:'xl-map-02-f-selected-frontage-v1',districtId:id,reference:current.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,
    layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,frontage,capacityContext:sceneEvidence?.capacityContext??null,activationEligible:false};
  }
  if(q.buildingId){
   if(!architectureFloor||!sceneEvidence)invalid(409,'architecture-floor-source-pin-unverified');
   return {schema:'xl-map-02-f-selected-architecture-floor-v1',districtId:id,reference:current.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,
    layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,reviewDigest:sceneEvidence.reviewDigest,floor:architectureFloor,capacityContext:sceneEvidence.capacityContext,activationEligible:false};
  }
  if(q.pathDigests){
   if(!sceneEvidence||!pathCatalogue||q.reviewDigest!==sceneEvidence.reviewDigest)invalid(409,'stale-scene-path-review');
   const digests=q.pathDigests.split(',');let paths;
   try{paths=pathCatalogue.readPaths({planId:q.planId??null,planDigest:q.planDigest??null,digests});}catch{invalid(409,'unknown-or-out-of-scope-scene-path');}
   return {schema:'xl-map-02-f-source-path-read-v1',districtId:id,reference:current.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,
    layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,reviewDigest:sceneEvidence.reviewDigest,planId:selectedPlan?.id??null,planDigest:selectedPlan?.planDigest??null,
    paths,capacityContext:sceneEvidence.capacityContext,activationEligible:false};
  }
  if(q.planId||q.planDigest){
   if(!selectedPlan||!sceneEvidence)invalid(409,'stale-or-unknown-scene-plan');
   return {schema:'xl-map-02-f-selected-plan-v1',scope:'candidate-only-selected-plan',districtId:id,
    reference:current.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,
    aShardDigest:l.shardDigest,aVisualDigest:pinned.value.visualDigest,reviewDigest:sceneEvidence.reviewDigest,
    planId:selectedPlan.id,planDigest:selectedPlan.planDigest,planEncoding:'path-ref-v1',planTransportDigest:pathCatalogue.planTransportDigest(selectedPlan.id,selectedPlan.planDigest),plan:pathCatalogue.projectPlan(selectedPlan.id,selectedPlan.planDigest),capacityContext:sceneEvidence.capacityContext,
    registryPin:registryEvidence?.pin??null,registryDependencyDigest:registryEvidence?.dependency?.dependencyDigest??null,activationEligible:false};
  }
  return {schema:'xl-map-02-f-selected-district-v1',scope:'candidate-only-selected-district',districtId:id,
   reference:current.ref,snapshotDigest:q.snapshotDigest,packageDigest:q.packageDigest,layerDigest:l.layerDigest,sourceDigest:l.sourceDigest,
   aShardDigest:l.shardDigest,aVisualDigest:pinned.value.visualDigest,visible:current.visible[id],
   sourceGeometry:{id,name:source.name,blocks:structuredClone(source.blocks),objects:structuredClone(source.objects),segments:structuredClone(source.segments)},
   rejectedPhysical:rejectedByDistrict.get(id).map(x=>({candidateSlotId:x.candidateSlotId,alternativeKind:x.alternativeKind,reasons:x.geometryReasons})),
   geometryOnlyBenchCount:benchesByDistrict.get(id).length,publicScene:sceneEvidence,activationEligible:false};
 }
 async function readPlanningReview(authority,q,sourceProvider){
  await permit(authority,'read',null);journalGuard(current);
  const captured=current,s=response(captured);
  if(q?.reference!==s.reference||q.snapshotDigest!==s.snapshotDigest||q.packageDigest!==s.packageDigest)invalid(409,'stale-planning-review-reference');
  const geometry=[],sourceVisualRows=q.sourceVisual==='1'?[]:null,sourceVisualChecks=[];
  for(const d of s.districts){
   if(current!==captured)invalid(409,'planning-review-reference-advanced');
   const row=await readDistrictGeometry(authority,{districtId:d.districtId,reference:s.reference,snapshotDigest:s.snapshotDigest,packageDigest:s.packageDigest,layerDigest:d.layerDigest},sourceProvider(d.districtId));
   geometry.push({...row,geometryOnlyBenchCandidates:benchesByDistrict.get(d.districtId)});
   if(sourceVisualRows){
    const bound={districtId:d.districtId,reference:s.reference,snapshotDigest:s.snapshotDigest,packageDigest:s.packageDigest,layerDigest:d.layerDigest},source=sourceProvider(d.districtId);
    const [p,w,r]=await Promise.all([readDistrictGeometry(authority,{...bound,frontagePattern:'1'},source),readDistrictGeometry(authority,{...bound,waterfront:'1'},source),readDistrictGeometry(authority,{...bound,alternatives:'1'},source)]);
    try{sourceVisualRows.push(projectSourceVisualReview({district:d.districtId,sourceDigest:row.sourceDigest,aPin:s.aPin,pattern:p.pattern,waterfront:w.waterfront,survey:r.survey,bFootwayEvidence:r.bFootwayEvidence}));sourceVisualChecks.push({survey:r.survey,prior:r.bFootwayEvidence});}catch{invalid(409,'source-visual-review-version-mismatch');}
   }
  }
  const integrationRead=async()=>{if(typeof readIntegrationBaseline!=='function')return null;try{
   const value=await readIntegrationBaseline(authority);
   if(value&&/^[a-f0-9]{40}$/.test(value.revision)&&typeof value.release==='string'&&value.release.length<=40)
    return {revision:value.revision,release:value.release,workerSha:typeof value.workerSha==='string'&&/^[a-f0-9]{64}$/.test(value.workerSha)?value.workerSha:null,formalArtifactVerified:false};
  }catch{}return null;};
  const integrationContext=await integrationRead();let raw=null;
  const stageReceipt=captured.parent?captured.receipt:null;
  if(stageReceipt&&captured.journalHandle&&typeof readAReleaseReview==='function')try{
   raw=await readAReleaseReview(authority,{journal:captured.journalHandle,stageId:stageReceipt.stageId,stageReceipt:structuredClone(stageReceipt),
    reference:s.reference,candidateSnapshotDigest:s.snapshotDigest,sourcePin:s.aPin});
  }catch{}
  const activationReview=projectFActivationReview(raw,{state:s,stageReceipt});
  if(activationReview.integrationBaseline&&integrationContext&&(!same(activationReview.integrationBaseline.revision,integrationContext.revision)||!same(activationReview.integrationBaseline.release,integrationContext.release)||!same(activationReview.integrationBaseline.workerSha,integrationContext.workerSha)))invalid(409,'A-integration-review-scope-mismatch');
  if(!same(integrationContext,await integrationRead()))invalid(409,'integration-baseline-advanced-during-planning-review');
  journalGuard(current);await permit(authority,'read',null);
  if(current!==captured)invalid(409,'planning-review-reference-advanced');
  // A/owner reports never move local pointers. Recheck each six-district
  // authorization before returning the complete combined review.
  for(const d of s.districts){await permit(authority,'geometry-read',d.districtId);if(sceneCapacityReader){const old=geometry.find(x=>x.districtId===d.districtId).publicScene?.capacityContext,fresh=await sceneCapacityReader(authority,{districtId:d.districtId,aPin:s.aPin});if(!same(old,fresh))invalid(409,'E-planning-review-source-advanced');}}
  if(sourceVisualRows&&typeof readOriginalFootwayEvidence==='function')for(const check of sourceVisualChecks)try{if(!same(check.prior,await readOriginalFootwayEvidence(authority,{survey:check.survey})))throw Error('B source advanced');}catch{invalid(409,'source-visual-review-B-source-advanced');}
  journalGuard(current);if(current!==captured)invalid(409,'planning-review-reference-advanced');
  if(sceneRegistry){for(const p of geometry){try{const r=sceneRegistry.read(p.districtId);if(!same(r,p.publicScene.registryEvidence))invalid(409,'stale-review-registry-pin');}catch{invalid(409,'stale-review-registry-pin');}}}
  try{return buildFPlanningReviewPackage({state:s,geometryRows:geometry,activationReview,integrationContext,sourceVisualRows});}catch{invalid(409,'planning-review-source-versions-mismatch');}
 }
 return Object.freeze({
  async read(authority){await permit(authority,'read',null);journalGuard(current);return response(current);},
  apply:handle,
  handoff,restore,readDistrictGeometry,readPlanningReview,
  close(){for(const s of states.values())if(s.journalHandle){s.journalHandle.close();s.journalHandle=null;}}
 });
}
// Optional isolated HTTP adapter. Its caller controls exposure and the
// supplied local authorizer; this module does not start a listener or mount
// any routes in the actual game. No CORS/public activation endpoint.
export function createFVisualDraftHttpHandler(manager,{sourceProvider}={}){
 if(typeof manager?.read!=='function'||typeof manager?.apply!=='function')throw Error('manager required');
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff'}});
 return async req=>{
  const u=new URL(req.url);
  try{
   if(['/f-draft/geometry','/f-draft/scene-plan','/f-draft/scene-paths','/f-draft/architecture-floor','/f-draft/frontage','/f-draft/engine-snapshot','/f-draft/alternatives','/f-draft/waterfront','/f-draft/frontage-pattern','/f-draft/source-functions'].includes(u.pathname)&&req.method==='GET'){
    const required=['districtId','reference','snapshotDigest','packageDigest','layerDigest',...(u.pathname==='/f-draft/scene-plan'?['planId','planDigest']:[]),...(u.pathname==='/f-draft/scene-paths'?['reviewDigest','pathDigests',...(u.searchParams.has('planId')||u.searchParams.has('planDigest')?['planId','planDigest']:[])]:[]),...(u.pathname==='/f-draft/architecture-floor'?['buildingId','registryRecordDigest','archiveManifestDigest','archiveDigest','placement','level']:[]),...(u.pathname==='/f-draft/source-functions'?['kind','offset','limit',...(u.searchParams.has('registryDigest')?['registryDigest']:[]),...(u.searchParams.has('owners')?['owners']:[]),...(u.searchParams.has('coverage')?['coverage']:[])]:[])];
    if([...u.searchParams.keys()].some(k=>!required.includes(k)||u.searchParams.getAll(k).length!==1)||required.some(k=>!u.searchParams.get(k))||u.pathname==='/f-draft/source-functions'&&(u.searchParams.has('owners')&&u.searchParams.get('owners')!=='1'||u.searchParams.has('coverage')&&u.searchParams.get('coverage')!=='1'))return json({error:'invalid-geometry-query'},400);
    if(typeof sourceProvider!=='function')return json({error:'source-geometry-unavailable'},404);
    const q=Object.fromEntries(u.searchParams);if(u.pathname==='/f-draft/frontage')q.frontage='1';if(u.pathname==='/f-draft/engine-snapshot')q.engineSnapshot='1';if(u.pathname==='/f-draft/alternatives')q.alternatives='1';if(u.pathname==='/f-draft/waterfront')q.waterfront='1';if(u.pathname==='/f-draft/frontage-pattern')q.frontagePattern='1';if(u.pathname==='/f-draft/source-functions')q.functions='1';const value=await manager.readDistrictGeometry(req,q,sourceProvider(q.districtId));
    const bytes=JSON.stringify(value),etag='"'+sha(value)+'"';
    const headers={'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff','vary':'Authorization','etag':etag};
    // Every conditional read already passed current F authorization and A
    // selected district reference validation; never leak ETag on denial.
    return req.headers.get('if-none-match')===etag?new Response(null,{status:304,headers}):new Response(bytes,{status:200,headers});
   }
   if(u.pathname==='/f-draft/planning-review'&&req.method==='GET'){
    const keys=['reference','snapshotDigest','packageDigest'];if([...u.searchParams.keys()].some(k=>![...keys,'sourceVisual'].includes(k)||u.searchParams.getAll(k).length!==1)||keys.some(k=>!u.searchParams.get(k))||u.searchParams.has('sourceVisual')&&u.searchParams.get('sourceVisual')!=='1')return json({error:'invalid-planning-review-query'},400);
    if(typeof sourceProvider!=='function')return json({error:'source-geometry-unavailable'},404);
    return json(await manager.readPlanningReview(req,Object.fromEntries(u.searchParams),sourceProvider));
   }
   if(u.pathname==='/f-draft/handoff'&&req.method==='GET'){
    if([...u.searchParams.keys()].some(k=>k!=='proposalId'||u.searchParams.getAll(k).length!==1))return json({error:'unexpected-query'},400);
    return json(await manager.handoff(req,u.searchParams.get('proposalId')));
   }
   if(u.search)return json({error:'unexpected-query'},400);
   if(u.pathname==='/f-draft/state'&&req.method==='GET')return json(await manager.read(req));
   if(u.pathname==='/f-draft/candidate'&&req.method==='POST'){
    if(!/^application\/json\b/i.test(req.headers.get('content-type')??''))return json({error:'json-required'},400);
    await manager.read(req); // reject unauthorized before reading candidate input
    const stream=req.body?.getReader();if(!stream)return json({error:'empty-json'},400);
    const chunks=[];let size=0;try{for(;;){const {value,done}=await stream.read();if(done)break;size+=value.byteLength;
      if(size>16384){await stream.cancel();return json({error:'request-too-large'},413);}chunks.push(value);}}
    finally{stream.releaseLock();}
    const body=new TextDecoder().decode(Buffer.concat(chunks.map(x=>Buffer.from(x))));
    let cmd;try{cmd=JSON.parse(body);}catch{return json({error:'invalid-json'},400);}
    return json(await manager.apply(req,cmd));
   }
   return json({error:'not-found'},404);
  }catch(e){return json({error:e.status?e.message:'candidate-unavailable'},e.status??500);}
 };
}
