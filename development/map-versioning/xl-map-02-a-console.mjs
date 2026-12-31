// Candidate-only operator workflow. This module does not mount a production
// route or grant ownership. Versions/owner candidates are explicit injection.
import {createHash} from 'node:crypto';
import {resolvePinnedShardDependencies} from './xl-map-02-a-shard-client.mjs';
import {reviewLocalDisclosure} from './xl-map-02-a-local-disclosure.mjs';
import {createBoundFootwayOwnerReader} from './xl-map-02-a-footway-owner-view.mjs';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const fail=m=>{throw Error(m)};
const clone=structuredClone;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pinKeys=['world','revision','manifestDigest','registryDigest'];
function checkedPin(p){if(!p||!id(p.world)||!id(p.revision)||!sha(p.manifestDigest)||!sha(p.registryDigest))fail('Invalid registry version pin');return Object.fromEntries(pinKeys.map(k=>[k,p[k]]));}

// Existing editor's exact store protocol, backed by one caller-pinned local
// SQLite journal. External CAS remains explicit; no silent head following.
export function journalEditorStore(journal,{getExpectedJournalPin,onCommittedJournalPin}={}){
 if(!journal||typeof getExpectedJournalPin!=='function'||typeof onCommittedJournalPin!=='function')fail('Explicit journal pin owner required');
 const store={};
 for(const key of ['planObjectDelta','validateObjectDelta','readObject','readDistrict','readStageReceipt','archive','rollbackReference']){
   if(typeof journal[key]!=='function')fail('Journal capability missing');
   store[key]=(...args)=>journal[key](...args);
 }
 store.stageObjectDelta=q=>{
   const expectedJournalPin=getExpectedJournalPin();if(!sha(expectedJournalPin))fail('External journal pin required');
   const result=journal.stage({...q,expectedJournalPin});onCommittedJournalPin(result.journalPin);return result.receipt;
 };
 return Object.freeze(store);
}

// CLI/GUI controller, with a strict finite command set. No generic HTTP,
// raw operation, arbitrary URL, activate or mutable legal-rights command.
export function createCandidateConsole({versions,currentVersion,call,authorizeOwner,listOwnerCandidates,loadOwnerCandidate,ownerReviews=null,registryBinding=null,activationHandoff=null,handoffPackages=null,spatialReview=null,spatialComparison=null,buildingAreaReview=null,readMapHttp=null,readLayerLifecycle=null,readLayerSourcePin=null,readFootwayHttp=null,readArchiveDisclosurePolicy=null}={}){
 if(!Array.isArray(versions)||!versions.length||!id(currentVersion)||typeof call!=='function'||typeof authorizeOwner!=='function'||typeof listOwnerCandidates!=='function'||typeof loadOwnerCandidate!=='function'||readMapHttp!==null&&typeof readMapHttp!=='function'||readLayerLifecycle!==null&&typeof readLayerLifecycle!=='function'||readLayerSourcePin!==null&&typeof readLayerSourcePin!=='function'||readFootwayHttp!==null&&typeof readFootwayHttp!=='function'||readArchiveDisclosurePolicy!==null&&typeof readArchiveDisclosurePolicy!=='function')fail('Explicit candidate console providers required');
 const byKey=new Map();
 for(const v of versions){
   if(!id(v.key)||byKey.has(v.key)||!sha(v.baseSnapshotDigest)||v.registryArchiveDigest!==undefined&&!sha(v.registryArchiveDigest))fail('Invalid version entry');
   byKey.set(v.key,{key:v.key,pin:checkedPin(v.pin),baseSnapshotDigest:v.baseSnapshotDigest,registryArchiveDigest:v.registryArchiveDigest??null});
 }
 if(readFootwayHttp&&(!readMapHttp||!readLayerSourcePin))fail('Original B evidence needs verified selected A source layers');
 if(!byKey.has(currentVersion))fail('Unknown current candidate version');
 if(readLayerLifecycle&&!readLayerSourcePin||(readLayerLifecycle||readLayerSourcePin)&&[...byKey.values()].some(v=>v.registryArchiveDigest===null))fail('Independent archived registry and object pins required for lifecycle-bound layer selection');
 let version=byKey.get(currentVersion),selection=null,selectedObject=null,pending=null,choices=[],receipt=null,retry=null,binding=null,epoch=0,shardScope=null,scopeSerial=0;
 const view=()=>({scope:'isolated-national-candidate-console',version:version.key,readOnly:version.key!==currentVersion,districtId:selection?.districtId??null,
  object:selectedObject?{kind:selectedObject.kind,id:selectedObject.id}:null,ownerReviewsAvailable:!!ownerReviews,registryBindingAvailable:!!registryBinding,activationHandoffAvailable:!!activationHandoff,handoffPackagesAvailable:!!handoffPackages,spatialReviewAvailable:!!spatialReview,spatialComparisonAvailable:!!spatialComparison,buildingAreaReviewAvailable:!!buildingAreaReview,shardClientAvailable:!!readMapHttp,footwayEvidenceAvailable:!!readFootwayHttp,disclosurePreflightAvailable:!!readArchiveDisclosurePolicy,bindingDigest:binding?.bindingDigest??null,bindingStatus:binding?.status??null,phase:pending?.phase??(receipt?'staged':'idle'),activationEligible:false});
 const dropShardScope=()=>{shardScope?.abort.abort();shardScope=null;scopeSerial++};
 const invalidate=()=>{epoch++;dropShardScope();pending=null;retry=null;receipt=null;binding=null;choices=[]};
 const guard=e=>{if(e!==epoch)fail('Selection changed during request')};
 const req=async(path,{query,body}={})=>{
   const e=epoch,v=version,reply=await call(v.key,{path,query,body});guard(e);
   if(!(reply instanceof Response))fail('Invalid candidate response');
   if(reply.status!==200)fail('Candidate request rejected: '+reply.status);
   const value=await reply.json();guard(e);if(value.activationEligible!==false&&path!=='/shadow-object/archive')fail('Unsafe candidate response');
   return value;
 };
 const registry=(name,params={})=>req('/shadow-registry/'+name,{query:{...version.pin,...params}});
 const ownerScope=()=>({version:version.key,pin:clone(version.pin),districtId:selection?.districtId,object:selectedObject?{kind:selectedObject.kind,id:selectedObject.id,recordDigest:selectedObject.recordDigest}:null});
 const checkOwner=async(action,e)=>{if(await authorizeOwner(action,ownerScope())!==true)fail('Candidate owner permission denied');guard(e)};
 // The selected immutable source, candidate object receipt and independently
 // observed candidate pointer are distinct references, not one active map.
 const readLayerPin=async()=>{
   const e=epoch,v=version,r=receipt,b=binding;
   let pointer=null;
   if(readLayerSourcePin){
     const exact=await readLayerSourcePin({version:v.key,registryArchiveDigest:v.registryArchiveDigest});
     if(!exact||exact.archiveDigest!==v.registryArchiveDigest||!same(checkedPin(exact.registryPin),v.pin)||exact.baseObjectSnapshotDigest!==v.baseSnapshotDigest)fail('Selected registry/archive/object source pin mismatch');
   }
   if(readLayerLifecycle){
     const p=await readLayerLifecycle({version:v.key,pin:clone(v.pin),registryArchiveDigest:v.registryArchiveDigest});
     if(!p||!sha(p.archiveDigest)||!sha(p.lifecyclePin)||!Number.isSafeInteger(p.seq)||p.seq<0||p.activationEligible!==false||p.formalPublishAuthorized!==false)fail('Invalid independent candidate lifecycle pointer');
     pointer={archiveDigest:p.archiveDigest,lifecyclePin:p.lifecyclePin,seq:p.seq};
   }
   guard(e);if(v!==version||r!==receipt||b!==binding)fail('Candidate layers changed during read');
   const source={...v.pin,registryArchiveDigest:v.registryArchiveDigest,baseObjectSnapshotDigest:v.baseSnapshotDigest};
   const staged=r?{stageId:r.stageId,snapshotDigest:r.candidateSnapshotDigest}:null;
   const selectedBinding=b&&sha(b.bindingDigest)?{bindingDigest:b.bindingDigest,status:typeof b.status==='string'?b.status:null}:null;
   const body={source,independentSelectedSourcesVerified:!!readLayerSourcePin,stagedCandidate:staged,selectedBinding,observedCandidatePointer:pointer,
      pointerMatchesSelectedArchive:pointer&&v.registryArchiveDigest!==null?pointer.archiveDigest===v.registryArchiveDigest:null,
      activationEligible:false,formalPublishAuthorized:false};
   return {...body,layerPinDigest:hash(body)};
 };
 const requireCurrentCandidateLayer=async()=>{
   const p=await readLayerPin();if(p.pointerMatchesSelectedArchive===false)fail('Selected archive is not current candidate pointer; reselect exact version');
 };
 const execute=async cmd=>{
   if(!cmd||typeof cmd!=='object'||Array.isArray(cmd))fail('Invalid command');
   const keys=Object.keys(cmd).sort().join('|'),allowed={
    shardClientScope:'action|destinationDistrictId',shardClientClear:'action',shardClientClearIfCurrent:'action|expectedAccessEpoch',disclosurePreflight:'action|requestedAction',versions:'action',selectVersion:'action|key',districts:'action',selectDistrict:'action|districtId',objects:'action|kind|offset',selectObject:'action|id|kind',
    candidates:'action',choose:'action|candidateId|requestId',validate:'action',stage:'action',retry:'action',cancel:'action',receipt:'action',archive:'action',rollback:'action',status:'action',
    ownerReviews:'action',ownerReview:'action|linkId',
    prepareRegistryBinding:'action',commitRegistryBinding:'action|bindingDigest',readRegistryBinding:'action|bindingDigest',
    boundRegistryDistrict:'action|bindingDigest|districtId|side',boundRegistryReview:'action|bindingDigest|districtId|side',boundRegistryReviewRead:'action|bindingDigest|districtId|linkId|side',registryRollback:'action|bindingDigest',handoffPointer:'action',handoffReport:'action|bindingDigest|expectedLifecyclePin|expectedReportDigest|stageId',handoffPackageCreate:'action|bindingDigest|expectedLifecyclePin|expectedReportDigest|stageId',handoffPackageRead:'action|filter|packageDigest',handoffPackageExport:'action|packageDigest',handoffPackageCompare:'action|afterPackageDigest|beforePackageDigest',spatialIndex:'action',spatialDistrict:'action|kind|limit|offset',spatialBoundComparison:'action|bindingDigest|id|kind',spatialOwnerSummary:'action',spatialOwnerList:'action',spatialOwnerComparison:'action|candidateId',buildingAreaIndex:'action',buildingAreaSummary:'action|buildingId',buildingAreaFloor:'action|buildingId|expectedFloorDigest|expectedSummaryDigest|floorId|owner|variantId',snapshotDistrict:'action|snapshotDigest',snapshotObject:'action|id|snapshotDigest',archiveById:'action|stageId',rollbackById:'action|stageId'};
   if(!Object.hasOwn(allowed,cmd.action)||allowed[cmd.action]!==keys)fail('Unknown or invalid command');
   switch(cmd.action){
   case 'versions': return {versions:[...byKey.values()].map(v=>({key:v.key,pin:clone(v.pin),current:v.key===currentVersion})),activationEligible:false};
   case 'selectVersion': {const v=byKey.get(cmd.key);if(!v)fail('Unknown version');invalidate();version=v;selection=null;selectedObject=null;return view();}
   case 'districts': {
      const value=await req('/shadow-map/manifest',{query:{world:version.pin.world,revision:version.pin.revision,manifestDigest:version.pin.manifestDigest}});
      if(value.shards?.length!==296||value.scope!=='candidate-admin-index-only')fail('Incomplete source district index');
      return {districts:value.shards.map(s=>({districtId:s.districtId,cityId:s.cityId,stateId:s.stateId})),activationEligible:false};
   }
   case 'selectDistrict': {if(!id(cmd.districtId))fail('Invalid district');invalidate();selection=null;selectedObject=null;
     const value=await registry('district-pin',{districtId:cmd.districtId});selection=value;return clone(value);}
   case 'disclosurePreflight': {
     const e=epoch;await checkOwner('disclosure-preflight',e);
     const layers=await readLayerPin(),archiveDigest=layers.source.registryArchiveDigest,registryPin=clone(version.pin);
     let policyEnvelope=null;
     if(readArchiveDisclosurePolicy&&layers.independentSelectedSourcesVerified&&archiveDigest)try{policyEnvelope=await readArchiveDisclosurePolicy({archiveDigest,registryPin})}catch{}
     guard(e);await checkOwner('disclosure-preflight',e);
     if(!same(await readLayerPin(),layers))fail('Candidate layer changed during disclosure preflight');guard(e);
     return reviewLocalDisclosure({archiveDigest,registryPin,policyEnvelope,observedCurrentArchiveDigest:layers.observedCandidatePointer?.archiveDigest??null,requestedAction:cmd.requestedAction});
   }
   case 'shardClientClear': dropShardScope();return {cleared:true,activationEligible:false};
   case 'shardClientClearIfCurrent': {
     if(typeof cmd.expectedAccessEpoch!=='string'||!cmd.expectedAccessEpoch)fail('Exact old source scope epoch required');
     if(shardScope?.public.accessEpoch!==cmd.expectedAccessEpoch)return {cleared:false,activationEligible:false};
     dropShardScope();return {cleared:true,activationEligible:false};
   }
   case 'shardClientScope': {
     if(!readMapHttp||!selection||cmd.destinationDistrictId!==null&&!id(cmd.destinationDistrictId))fail('Select original district and optional destination first');
     const e=epoch,destinationDistrictId=cmd.destinationDistrictId;
     if(await authorizeOwner('map-shard-client',{...ownerScope(),destinationDistrictId})!==true){dropShardScope();fail('Candidate map owner permission denied')}guard(e);
     let layerPin;try{layerPin=await readLayerPin()}catch(error){dropShardScope();throw error}guard(e);
     if(shardScope?.epoch===e&&shardScope.destinationDistrictId===destinationDistrictId&&same(shardScope.public.layerPin,layerPin))return clone(shardScope.public);
     dropShardScope();
     const value=await req('/shadow-map/manifest',{query:{world:version.pin.world,revision:version.pin.revision,manifestDigest:version.pin.manifestDigest}});
     const sourcePin={world:version.pin.world,sourceRevision:version.pin.revision,sourceGeometryVersion:value.pin?.sourceGeometryVersion??null,manifestDigest:version.pin.manifestDigest};
     const {refs,dependencyDistrictIds}=await resolvePinnedShardDependencies(value,sourcePin,{districtId:selection.districtId,destinationDistrictId});guard(e);
     if(!same(await readLayerPin(),layerPin))fail('Candidate layers changed during scope setup');guard(e);
     const publicScope={pin:sourcePin,layerPin,districtId:selection.districtId,destinationDistrictId,dependencyDistrictIds,accessEpoch:String(e)+':'+String(scopeSerial)+':'+(destinationDistrictId??''),activationEligible:false};
     shardScope={epoch:e,destinationDistrictId,public:publicScope,abort:new AbortController(),refs:new Map(dependencyDistrictIds.map(id=>[id,refs.byId.get(id).digest]))};
     return clone(publicScope);
   }
   case 'objects': {
     if(!selection||!id(cmd.kind)||!Number.isSafeInteger(cmd.offset)||cmd.offset<0)fail('Select district and kind first');
     return registry('district',{districtId:selection.districtId,kind:cmd.kind,offset:cmd.offset,limit:100,expectedDistrictDigest:selection.districtDigest});
   }
   case 'selectObject': {
     if(!selection||!id(cmd.kind)||!id(cmd.id))fail('Select district and public object kind/id');
     invalidate();selectedObject=null;
     const value=await registry('object',{kind:cmd.kind,id:cmd.id});
     if(value.status!=='source-record'||!value.districtIds?.includes(selection.districtId))fail('Object outside selected district');
     selectedObject=value;return clone(value);
   }
   case 'candidates': {
     if(!selection)fail('Select district first');const e=epoch;await checkOwner('list',e);
     const rows=await listOwnerCandidates(ownerScope());guard(e);
     if(!Array.isArray(rows)||rows.some(r=>!id(r.candidateId)||!['B','C','D','F'].includes(r.owner)||!sha(r.evidenceDigest))||new Set(rows.map(r=>r.candidateId)).size!==rows.length)fail('Unverified candidate directory');
     choices=rows.map(({candidateId,owner,evidenceDigest})=>({candidateId,owner,evidenceDigest}));
     return {candidates:clone(choices),readOnly:version.key!==currentVersion,activationEligible:false};
   }
   case 'choose': {
     if(version.key!==currentVersion||!selection||!id(cmd.requestId))fail('Historical version is read-only');
     if(pending||retry||receipt)fail('Cancel or reselect before another candidate');await requireCurrentCandidateLayer();
     const chosen=choices.find(r=>r.candidateId===cmd.candidateId);if(!chosen)fail('Select existing owner candidate');
     const e=epoch;await checkOwner('load',e);
     const detail=await loadOwnerCandidate({...ownerScope(),...chosen});guard(e);
     if(!detail||!same(detail.candidate,chosen)||!Array.isArray(detail.operations)||!detail.operations.length||
       !Array.isArray(detail.declaredDistricts)||!detail.declaredDistricts.includes(selection.districtId))fail('Original owner candidate scope mismatch');
     const common={requestId:cmd.requestId,expectedBaseDigest:version.baseSnapshotDigest,operations:clone(detail.operations),declaredDistricts:clone(detail.declaredDistricts)};
     const plan=await req('/shadow-object/plan',{body:common});if(!sha(plan.planId))fail('Invalid plan receipt');
     pending={common,plan,phase:'planned'};return clone(plan);
   }
   case 'validate': {
     if(pending?.phase!=='planned')fail('Candidate plan required');
     const validation=await req('/shadow-object/validate',{body:{...pending.common,expectedPlanId:pending.plan.planId}});
     if(!sha(validation.validationDigest))fail('Invalid validation receipt');pending.validation=validation;pending.phase='validated';return clone(validation);
   }
   case 'stage':
   case 'retry': {
     if(cmd.action==='stage'&&pending?.phase!=='validated'||cmd.action==='retry'&&!retry)fail('Validated exact request required');
     await requireCurrentCandidateLayer();
     if(cmd.action==='stage')retry={...pending.common,expectedPlanId:pending.plan.planId,expectedValidationDigest:pending.validation.validationDigest};
     const result=await req('/shadow-object/stage',{body:clone(retry)});
     if(!sha(result.stageId)||!sha(result.candidateSnapshotDigest))fail('Invalid stage receipt');
     receipt=result;pending=null;dropShardScope();return clone(receipt);
   }
   case 'cancel': invalidate();return view(); // no deletion, formal undo or activation
   case 'receipt': if(!receipt)fail('No confirmed receipt');return clone(receipt);
   case 'archive': if(!receipt)fail('No confirmed receipt');return req('/shadow-object/archive',{query:{stageId:receipt.stageId}});
   case 'rollback': if(!receipt)fail('No confirmed receipt');return req('/shadow-object/rollback-reference',{query:{stageId:receipt.stageId}});
   case 'spatialBoundComparison':
   case 'spatialOwnerSummary':
   case 'spatialOwnerList':
   case 'spatialOwnerComparison': {
     if(!spatialComparison||!selection)fail('Select original district and injected overlay provider');
     const e=epoch;await checkOwner('spatial-comparison',e);const layers=readLayerSourcePin?await readLayerPin():null,scope={...ownerScope(),...(layers?{layerPin:layers}:{})};let result;
     if(cmd.action==='spatialBoundComparison'){if(!sha(cmd.bindingDigest)||!id(cmd.id)||!id(cmd.kind))fail('Exact bound overlay reference required');
       result=await spatialComparison.readBound(scope,{bindingDigest:cmd.bindingDigest,kind:cmd.kind,id:cmd.id});}
     else if(cmd.action==='spatialOwnerSummary')result=await spatialComparison.readOwnerSummary(scope);
     else if(cmd.action==='spatialOwnerList')result=await spatialComparison.listOwner(scope);
     else {if(!id(cmd.candidateId))fail('Original owner overlay ID required');result=await spatialComparison.readOwner(scope,{candidateId:cmd.candidateId})}
     guard(e);if(layers&&!same(await readLayerPin(),layers))fail('Original selected source layers changed during comparison');guard(e);return result;
   }
   case 'buildingAreaIndex':
   case 'buildingAreaSummary':
   case 'buildingAreaFloor': {
     if(!buildingAreaReview||cmd.action!=='buildingAreaIndex'&&!selection)fail('Original public area reader and exact district required');
     const e=epoch;await checkOwner('building-area',e);const scope=ownerScope();let result;
     if(cmd.action==='buildingAreaIndex')result=await buildingAreaReview.index(scope);
     else if(cmd.action==='buildingAreaSummary'){if(!id(cmd.buildingId))fail('Exact original source building ID required');result=await buildingAreaReview.readBuilding(scope,{buildingId:cmd.buildingId})}
     else{
       if(!id(cmd.buildingId)||!['C','D'].includes(cmd.owner)||!id(cmd.variantId)||!id(cmd.floorId)||!sha(cmd.expectedFloorDigest)||!sha(cmd.expectedSummaryDigest))fail('Exact original public area floor pins required');
       result=await buildingAreaReview.readFloor(scope,{buildingId:cmd.buildingId,owner:cmd.owner,variantId:cmd.variantId,floorId:cmd.floorId,expectedFloorDigest:cmd.expectedFloorDigest,expectedSummaryDigest:cmd.expectedSummaryDigest});
     }
     guard(e);if(result?.activationEligible!==false)fail('Unsafe public owner area response');return result;
   }
   case 'spatialIndex': {
     if(!spatialReview)fail('Original spatial review not injected');
     const e=epoch;await checkOwner('spatial',e);return spatialReview.index(ownerScope());
   }
   case 'spatialDistrict': {
     if(!spatialReview||!selection||!id(cmd.kind)||!Number.isSafeInteger(cmd.offset)||!Number.isSafeInteger(cmd.limit))fail('Select original district and bounded spatial page');
     const e=epoch;await checkOwner('spatial',e);
     return spatialReview.readDistrict(ownerScope(),{kind:cmd.kind,offset:cmd.offset,limit:cmd.limit});
   }
   case 'handoffPackageCreate':
     if(!handoffPackages||!sha(cmd.stageId)||!sha(cmd.expectedLifecyclePin)||!sha(cmd.expectedReportDigest)||cmd.bindingDigest!==null&&!sha(cmd.bindingDigest))fail('Exact reviewed report package pins required');
     return handoffPackages.create({stageId:cmd.stageId,bindingDigest:cmd.bindingDigest,expectedLifecyclePin:cmd.expectedLifecyclePin,expectedReportDigest:cmd.expectedReportDigest});
   case 'handoffPackageRead':
     if(!handoffPackages||!sha(cmd.packageDigest))fail('Exact candidate package pin required');
     return handoffPackages.read({packageDigest:cmd.packageDigest,filter:cmd.filter});
   case 'handoffPackageExport':
     if(!handoffPackages||!sha(cmd.packageDigest))fail('Exact candidate package pin required');
     return handoffPackages.export({packageDigest:cmd.packageDigest});
   case 'handoffPackageCompare':
     if(!handoffPackages||!sha(cmd.beforePackageDigest)||!sha(cmd.afterPackageDigest))fail('Exact original/new handoff package pins required');
     return handoffPackages.compare({beforePackageDigest:cmd.beforePackageDigest,afterPackageDigest:cmd.afterPackageDigest});
   case 'handoffPointer':
     if(!activationHandoff)fail('Original owner handoff not injected');
     return activationHandoff.pointer();
   case 'handoffReport':
     if(!activationHandoff||!sha(cmd.stageId)||!sha(cmd.expectedLifecyclePin)||cmd.bindingDigest!==null&&!sha(cmd.bindingDigest)||cmd.expectedReportDigest!==null&&!sha(cmd.expectedReportDigest))fail('Exact candidate handoff pins required');
     return activationHandoff.review({stageId:cmd.stageId,bindingDigest:cmd.bindingDigest,expectedLifecyclePin:cmd.expectedLifecyclePin,expectedReportDigest:cmd.expectedReportDigest});
   case 'prepareRegistryBinding': {
     if(!registryBinding||!receipt||version.key!==currentVersion)fail('Confirmed original stage and binding provider required');
     await requireCurrentCandidateLayer();binding=await registryBinding.prepare({stageId:receipt.stageId});dropShardScope();return clone(binding);
   }
   case 'commitRegistryBinding': {
     if(!registryBinding||version.key!==currentVersion||!sha(cmd.bindingDigest))fail('Exact temporary binding confirmation required');
     binding=await registryBinding.commit({bindingDigest:cmd.bindingDigest});dropShardScope();return clone(binding);
   }
   case 'readRegistryBinding': {
     if(!registryBinding||!sha(cmd.bindingDigest))fail('Exact binding reference required');
     binding=await registryBinding.read({bindingDigest:cmd.bindingDigest});dropShardScope();return clone(binding);
   }
   case 'boundRegistryDistrict': case 'boundRegistryReview': case 'boundRegistryReviewRead': {
     if(!registryBinding||!sha(cmd.bindingDigest)||!id(cmd.districtId)||!['candidate','base'].includes(cmd.side))fail('Exact bound district required');
     const q={bindingDigest:cmd.bindingDigest,districtId:cmd.districtId,side:cmd.side};
     return cmd.action==='boundRegistryDistrict'?registryBinding.readDistrict(q):cmd.action==='boundRegistryReview'?registryBinding.readOwnerReviews(q):registryBinding.readOwnerReview({...q,linkId:cmd.linkId});
   }
   case 'registryRollback':
     if(!registryBinding||!sha(cmd.bindingDigest))fail('Exact binding reference required');
     return registryBinding.rollbackReference({bindingDigest:cmd.bindingDigest});
   case 'ownerReviews':
   case 'ownerReview': {
     if(!selection||!ownerReviews)fail('Select district and injected owner review');
     const e=epoch;await checkOwner('review',e);
     const scope=ownerScope();
     if(cmd.action==='ownerReviews')return {links:await ownerReviews.list(scope),activationEligible:false};
     if(!id(cmd.linkId))fail('Exact original evidence link required');
     return ownerReviews.read(scope,cmd.linkId);
   }
   case 'snapshotDistrict': if(!selection||!sha(cmd.snapshotDigest))fail('Select district and exact snapshot');
     return req('/shadow-object/district',{query:{snapshotDigest:cmd.snapshotDigest,districtId:selection.districtId}});
   case 'snapshotObject': if(!selection||!sha(cmd.snapshotDigest)||!id(cmd.id))fail('Select district and exact snapshot/object');
     {const result=await req('/shadow-object/object',{query:{snapshotDigest:cmd.snapshotDigest,id:cmd.id}});
      if(!result.value?.districtIds?.includes(selection.districtId))fail('Snapshot object outside selected district');
      return result;}
   case 'archiveById': case 'rollbackById':
     if(!sha(cmd.stageId))fail('Exact stage ID required');
     return req(cmd.action==='archiveById'?'/shadow-object/archive':'/shadow-object/rollback-reference',{query:{stageId:cmd.stageId}});
   case 'status': return view();
   }
 };
 let busy=null;
 const command=async cmd=>{
   // No cancellation while an actual commit may still be in flight; the
   // operator must recover/retry the exact request if response was lost.
   if(busy)fail('Candidate command in progress; await receipt before changing selection');
   busy=cmd?.action??'invalid';
   try{return await execute(cmd)}finally{busy=null}
 };
 const currentShardScope=async({sourceShardId=null}={})=>{
   const current=shardScope,e=epoch;
   if(!readMapHttp||!current||current.epoch!==e||!selection||current.public.districtId!==selection.districtId)fail('No exact selected source scope');
   if(await authorizeOwner('map-shard-client',{...ownerScope(),destinationDistrictId:current.destinationDistrictId,sourceShardId})!==true){if(current===shardScope)dropShardScope();fail('Candidate map owner permission denied')}
   guard(e);if(current!==shardScope||current.abort.signal.aborted)fail('Candidate shard scope changed');
   let layerPin;try{layerPin=await readLayerPin()}catch(error){if(current===shardScope)dropShardScope();throw error}guard(e);
   if(current!==shardScope||!same(current.public.layerPin,layerPin)){if(current===shardScope)dropShardScope();fail('Candidate map layers changed')}
   return current;
 };
 const readShardSourcePin=async()=>clone((await currentShardScope()).public);
 const readShardClientResponse=async request=>{
   if(!(request instanceof Request)||request.method!=='GET')fail('Candidate source GET required');
   const u=new URL(request.url),isShard=u.pathname==='/shadow-map/shard';
   if(!isShard&&u.pathname!=='/shadow-map/manifest')fail('Unknown candidate source route');
   const required=isShard?['digest','manifestDigest','revision','shardId','world']:['manifestDigest','revision','world'];
   if([...u.searchParams.keys()].sort().join('|')!==required.join('|'))fail('Unexpected source query');
   const q=Object.fromEntries(u.searchParams),current=await currentShardScope({sourceShardId:isShard?q.shardId:null});
   const {pin}=current.public;
   if(q.world!==pin.world||q.revision!==pin.sourceRevision||q.manifestDigest!==pin.manifestDigest||isShard&&current.refs.get(q.shardId)!==q.digest)fail('Source query outside selected candidate version/scope');
   // No console credential, arbitrary headers or arbitrary provider URL
   // forwarded. The explicitly injected original owner authenticates itself.
   const headers=new Headers();const tag=request.headers.get('if-none-match');if(tag!==null)headers.set('if-none-match',tag);
   const signal=AbortSignal.any([request.signal,current.abort.signal]);signal.throwIfAborted();
   const result=await readMapHttp(version.key,new Request('http://127.0.0.1'+u.pathname+'?'+u.searchParams,{headers,signal}));
   if(signal.aborted||current!==shardScope||epoch!==current.epoch){if(result instanceof Response)await result.body?.cancel().catch(()=>{});fail('Candidate shard scope changed during read')}
   if(!(result instanceof Response))fail('Invalid original source response');
   if([200,304].includes(result.status)&&(result.headers.get('x-xl-map-source-revision')!==pin.sourceRevision||result.headers.get('x-xl-map-manifest-digest')!==pin.manifestDigest))fail('Wrong original source response pin');
   if(await currentShardScope({sourceShardId:isShard?q.shardId:null})!==current||signal.aborted)fail('Candidate shard scope changed before response');
   return result;
 };
 const readFootwayEvidenceResponse=readFootwayHttp?createBoundFootwayOwnerReader({
   currentScope:currentShardScope,readRegistryObject:(kind,id)=>registry('object',{kind,id}),
   readOwner:request=>readFootwayHttp(version.key,request),
   authorize:(phase,scope)=>authorizeOwner('footway-source',{...ownerScope(),...scope,phase})
 }):null;
 return Object.freeze({command,readShardSourcePin,readShardClientResponse,readFootwayEvidenceResponse});
}
