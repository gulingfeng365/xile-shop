// Candidate-only release-review handoff. No formal publish/activation method,
// no local signature fabrication, no rights/production changes. Original
// acceptance and code-only artifact evidence must come from their holders.
import {createHash} from 'node:crypto';
import {objectArchivePin} from './xl-map-02-a-object-delta.mjs';
import {reviewLocalDisclosure} from './xl-map-02-a-local-disclosure.mjs';
import {reviewShadowMapArtifact} from './xl-map-02-a-artifact.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sort=xs=>[...new Set(xs)].sort();
const fail=m=>{throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===[...k].sort().join('|');
function requirement(authority,scope,edits){
 const value={authority,scope,objectIds:sort(edits.map(e=>e.id)),districtIds:sort(edits.flatMap(e=>e.districtIds))};
 return {...value,requirementId:hash(value)};
}
function blocker(code,details={}){return {code,...details}}
function upstreamSummary(value){
 if(!value||typeof value.release!=='string'||value.release.length>40||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value.deploymentId??'')||
 !/^[a-f0-9]{7,20}$/.test(value.workerShaPrefix??'')||!Number.isSafeInteger(value.moduleCount)||value.moduleCount<1||!Number.isSafeInteger(value.bindingCount)||value.bindingCount<1||
 value.reportedSignedAssets!==66||value.trafficPercent!==100)return null;
 return {release:value.release,deploymentId:value.deploymentId,workerShaPrefix:value.workerShaPrefix,moduleCount:value.moduleCount,bindingCount:value.bindingCount,
 reportedSignedAssets:value.reportedSignedAssets,trafficPercent:value.trafficPercent,scope:'upstream-owner-public-release-receipt-only',actualCandidateArtifactVerified:false,formalCandidateApproval:false};
}

export function createMapActivationHandoff({journal,lifecycle,registryBinding=null,readArchivePin,classifyPhysicalOwner,readAuthorityReceipts,verifyAuthorityReceipt,readPriorOwnerEvidence=()=>[],
 readArtifactEvidence=()=>null,verifyArtifactAuthority=()=>false,readIntegrationBaseline=()=>null,readArchiveDisclosurePolicy=null,authorize}={}){
 if(!journal||!lifecycle||[readArchivePin,classifyPhysicalOwner,readAuthorityReceipts,verifyAuthorityReceipt,readPriorOwnerEvidence,readArtifactEvidence,verifyArtifactAuthority,readIntegrationBaseline,authorize].some(f=>typeof f!=='function')||readArchiveDisclosurePolicy!==null&&typeof readArchiveDisclosurePolicy!=='function')
  fail('Explicit original owner acceptance providers required');
 const permit=async(action,scope)=>{if(await authorize(action,scope)!==true)fail('Candidate handoff permission denied')};
 const evidence=stageId=>{
  if(!sha(stageId))fail('Exact original object stage ID required');
  const receipt=journal.readStageReceipt(stageId),serialized=journal.archive(stageId);
  if(!receipt||receipt.activationEligible!==false||typeof serialized!=='string')fail('Missing verified original object stage');
  const payload=JSON.parse(serialized).payload;
  if(!same(payload.receipt,receipt)||!Array.isArray(payload.operations)||!Array.isArray(payload.declaredDistricts))fail('Wrong original stage archive');
  const plan=journal.planObjectDelta({expectedBaseDigest:payload.expectedBaseDigest,requestId:payload.requestId,
    operations:payload.operations,declaredDistricts:payload.declaredDistricts});
  if(plan.planId!==receipt.planId||plan.candidateSnapshotDigest!==receipt.candidateSnapshotDigest||plan.baseSnapshotDigest!==receipt.rollbackSnapshotDigest||
    !same(plan.changes,receipt.changes))fail('Original candidate plan/receipt mismatch');
  const edits=plan.edits.map(e=>{
    const op=payload.operations.find(o=>o.id===e.id),before=journal.readObject({snapshotDigest:receipt.rollbackSnapshotDigest,id:e.id}),
      after=journal.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:e.id});
    const record=after??before;if(!record||!id(e.id)||!['physical','visual'].includes(record.layer)||!sha(record.evidenceDigest))fail('Original changed object evidence unavailable');
    return {...e,layer:record.layer,sourceId:record.sourceId,ownerEvidenceDigest:record.evidenceDigest,
      districtIds:sort([...(before?.districtIds??[]),...(after?.districtIds??[])]),operationOwnerEvidenceDigest:op?.record?.evidenceDigest??null};
  });
  return {receipt,plan,edits,objectArchiveDigest:objectArchivePin(serialized)};
 };
 async function review({stageId,expectedLifecyclePin,bindingDigest=null,expectedReportDigest=null}={}){
  if(!sha(expectedLifecyclePin)||bindingDigest!==null&&!sha(bindingDigest)||expectedReportDigest!==null&&!sha(expectedReportDigest))fail('Exact review pins required');
  await permit('review',{stageId,phase:'before-read'});
  const stage=evidence(stageId),current=lifecycle.currentPointer(),districtIds=sort(stage.plan.declaredDistricts);
  await permit('review',{stageId,districtIds,phase:'scope'});
  const physical=stage.edits.filter(e=>e.layer==='physical'),visual=stage.edits.filter(e=>e.layer==='visual'),blockers=[],requirements=[];
  if(current.lifecyclePin!==expectedLifecyclePin)blockers.push(blocker('stale-candidate-pointer'));
  let binding=null;
  if(bindingDigest!==null){
    if(!registryBinding)blockers.push(blocker('candidate-binding-provider-unavailable'));
    else try{binding=await registryBinding.read({bindingDigest})}catch{blockers.push(blocker('candidate-binding-unavailable'))}
   }
  if(physical.length&&(!binding?.receipt||binding.proof.stageId!==stageId||binding.proof.objectArchiveDigest!==stage.objectArchiveDigest||
    binding.proof.objectCandidateSnapshotDigest!==stage.receipt.candidateSnapshotDigest||binding.proof.objectRollbackSnapshotDigest!==stage.receipt.rollbackSnapshotDigest||
    binding.proof.candidateArchiveDigest!==current.archiveDigest||!binding.isCurrentCandidateReference))
      blockers.push(blocker('physical-stage-not-current-bound'));
  if(!physical.length&&binding&&binding.proof.stageId!==stageId)blockers.push(blocker('wrong-visual-stage-binding'));
  const classified=[];
  for(const edit of physical){
    let owner=null;try{owner=await classifyPhysicalOwner({stageId,edit,bindingPin:binding?.proof?.ownerEvidenceDigest??null})}catch{}
    const verified=owner&&['C','D','B'].includes(owner.authority)&&sha(owner.evidenceDigest)&&owner.objectId===edit.id;
    if(!verified){blockers.push(blocker('original-physical-owner-unknown',{objectId:edit.id}));classified.push({...edit,originalAuthority:null});}
    else classified.push({...edit,originalAuthority:owner.authority,classificationEvidenceDigest:owner.evidenceDigest});
  }
  const all=[...classified,...visual];
  requirements.push(requirement('map-owner','original-map-candidate-release-review',all));
  if(visual.length)requirements.push(requirement('F','visual-source-geometry-and-style-acceptance',visual));
  if(physical.length){
    requirements.push(requirement('B','road-entry-navigation-collision-traffic-acceptance',physical));
    for(const authority of ['C','D']){const rows=classified.filter(e=>e.originalAuthority===authority);if(rows.length)requirements.push(requirement(authority,
      authority==='C'?'residential-old-address-layout-asset-compatibility':'nonresidential-functional-space-and-capacity-acceptance',rows))}
    const unknown=classified.filter(e=>e.originalAuthority===null);if(unknown.length)requirements.push(requirement('original-physical-owner-unresolved','identify-original-residential-or-nonresidential-holder',unknown));
    requirements.push(requirement('E','population-housing-jobs-and-public-services-impact-acceptance',physical));
    requirements.push(requirement('rights-holder','original-land-address-property-and-signed-resource-authorization',physical));
  }
  requirements.push(requirement('H','independent-browser-navigation-old-save-server-acceptance',all));
  requirements.push(requirement('publisher','exact-formal-code-artifact-signed66-and-release-authorization',all));
  let originalPin=null,candidatePin=null;
  try{originalPin=await readArchivePin(binding?.proof?.baseArchiveDigest??current.archiveDigest);candidatePin=await readArchivePin(binding?.proof?.candidateArchiveDigest??current.archiveDigest)}catch{}
  if(!originalPin||!candidatePin||binding&&(!same(originalPin,binding.proof.beforePin)||!same(candidatePin,binding.proof.afterPin)))blockers.push(blocker('exact-public-archive-pin-unavailable'));
  const registry={expectedLifecyclePin,current,parentArchiveDigest:binding?.proof?.baseArchiveDigest??current.archiveDigest,
    candidateArchiveDigest:binding?.proof?.candidateArchiveDigest??current.archiveDigest,bindingDigest,
    parentRegistryPin:originalPin??null,candidateRegistryPin:candidatePin??null,
    bindingStatus:binding?.status??(physical.length?'unbound-physical-candidate':'visual-only-no-public-geometry-change')};
  const disclosure=async()=>{
    if(!readArchiveDisclosurePolicy)return null;
    const one=async(archiveDigest,registryPin)=>{
      let policyEnvelope=null;try{policyEnvelope=await readArchiveDisclosurePolicy({archiveDigest,registryPin})}catch{}
      return reviewLocalDisclosure({archiveDigest,registryPin,policyEnvelope,observedCurrentArchiveDigest:current.archiveDigest,requestedAction:'formal-release'});
    };
    return {scope:'local-archive-disclosure-preflight-aggregate-only',parent:await one(registry.parentArchiveDigest,registry.parentRegistryPin),
       candidate:await one(registry.candidateArchiveDigest,registry.candidateRegistryPin),aggregateOnly:true,publicationApproved:false,externalDisclosureEligible:false,formalReleaseEligible:false,activationEligible:false};
  };
  const disclosureReview=await disclosure();
  if(disclosureReview)blockers.push(blocker('archive-external-disclosure-and-formal-release-blocked'));
  else blockers.push(blocker('archive-external-disclosure-policy-unavailable'));
  let integration=null;try{integration=await readIntegrationBaseline()}catch{}
  const integrationBaseline=integration&&/^[a-f0-9]{40}$/.test(integration.revision)&&typeof integration.release==='string'&&integration.release.length<=40?
    {revision:integration.revision,release:integration.release,workerSha:sha(integration.workerSha)?integration.workerSha:null,observedUpstreamRelease:upstreamSummary(integration.upstreamReceipt)}:null;
  if(!integrationBaseline)blockers.push(blocker('current-formal-integration-baseline-unavailable'));
  else if(integrationBaseline.revision!==originalPin?.revision)blockers.push(blocker('candidate-source-baseline-differs-from-current-integration',
     {candidateSourceRevision:originalPin?.revision??null,currentIntegrationRevision:integrationBaseline.revision}));
  if(integrationBaseline&&!integrationBaseline.workerSha)blockers.push(blocker('current-formal-worker-pin-unavailable'));
  const scope={stageId,requestId:stage.receipt.requestId,planId:stage.receipt.planId,objectArchiveDigest:stage.objectArchiveDigest,
    stageReceiptDigest:hash(stage.receipt),candidateSnapshotDigest:stage.receipt.candidateSnapshotDigest,rollbackSnapshotDigest:stage.receipt.rollbackSnapshotDigest,
    registry,...(disclosureReview?{disclosureReview}:{}),integrationBaseline,districtIds,changedDistricts:stage.receipt.changes,edits:all,unchangedDistrictCount:stage.receipt.unchangedDistricts.length};
  const scopePinDigest=hash(scope);
  let incoming=[];try{incoming=await readAuthorityReceipts({scope,scopePinDigest,requirements})}catch{blockers.push(blocker('original-authority-directory-unavailable'))}
  if(!Array.isArray(incoming)||incoming.length>1000){blockers.push(blocker('invalid-original-authority-directory'));incoming=[]}
  const receipts=[],seen=new Set();
  for(const requirement of requirements){
    const options=incoming.filter(r=>r?.requirementId===requirement.requirementId);
    if(options.length!==1){
      receipts.push({requirementId:requirement.requirementId,authority:requirement.authority,status:options.length?'ambiguous-original-receipts':'missing-original-receipt',receiptDigest:null,evidenceDigest:null,originalReviews:[]});
      blockers.push(blocker(options.length?'ambiguous-original-receipts':'missing-original-receipt',{authority:requirement.authority,requirementId:requirement.requirementId}));continue;
    }
    const r=options[0],fields=['authority','requirementId','scopePinDigest','districtIds','objectIds','evidenceDigest','result','receiptDigest'];
    const {receiptDigest,...core}=r;
    const correct=exact(r,fields)&&r.authority===requirement.authority&&r.scopePinDigest===scopePinDigest&&sha(r.evidenceDigest)&&sha(receiptDigest)&&hash(core)===receiptDigest&&
      same(r.districtIds,requirement.districtIds)&&same(r.objectIds,requirement.objectIds)&&['review-only','accepted','blocked'].includes(r.result)&&!seen.has(receiptDigest);
    let verified=null;
    if(correct){seen.add(receiptDigest);try{verified=await verifyAuthorityReceipt(r,{scope,scopePinDigest,requirement})}catch{}}
    const verificationStatus=typeof verified==='string'?verified:verified?.status;
    const formal=correct&&r.result==='accepted'&&verificationStatus==='formal-acceptance-verified';
    const candidate=correct&&verificationStatus==='candidate-evidence-verified';
    const status=formal?'formal-acceptance-verified':candidate&&r.result==='blocked'?'owner-blocked':candidate?'candidate-evidence-only':'unverified-or-stale-receipt';
    const originalReviews=candidate&&Array.isArray(verified?.originalReviews)?verified.originalReviews.map(x=>{
      if(!sha(x.reportDigest)||!sha(x.itemDigest)||!id(x.objectId)||!['geometry','addressAndLand','traffic','capacity','activation'].includes(x.stage)||
        !['unknown','blocked-or-incomplete','candidate-geometry-verified','not-authorized'].includes(x.status)||typeof x.reason!=='string'||x.reason.length>250||
        !Array.isArray(x.evidenceDigests)||!x.evidenceDigests.every(sha)||x.sourceSnapshotDigest!==scope.candidateSnapshotDigest||x.currentSnapshotDigest!==scope.candidateSnapshotDigest)fail('Invalid original candidate review evidence projection');
      return {reportDigest:x.reportDigest,itemDigest:x.itemDigest,objectId:x.objectId,stage:x.stage,status:x.status,reason:x.reason,evidenceDigests:x.evidenceDigests,sourceSnapshotDigest:x.sourceSnapshotDigest,currentSnapshotDigest:x.currentSnapshotDigest,readinessEvidenceDigest:sha(x.readinessEvidenceDigest)?x.readinessEvidenceDigest:null};
    }):[];
    receipts.push({requirementId:requirement.requirementId,authority:requirement.authority,status,receiptDigest:correct?receiptDigest:null,evidenceDigest:correct?r.evidenceDigest:null,originalReviews});
    if(!formal)blockers.push(blocker(status,{authority:requirement.authority,requirementId:requirement.requirementId}));
  }
  // Original same-object evidence from a different candidate snapshot may
  // be useful for the next review, but must never satisfy the current gate.
  let prior=[];try{prior=await readPriorOwnerEvidence({scope,scopePinDigest,requirements})}catch{blockers.push(blocker('prior-candidate-evidence-unavailable'))}
  if(!Array.isArray(prior)||prior.length>1000)fail('Invalid prior candidate evidence directory');
  const priorCandidateEvidence=prior.map(x=>{
    if(!requirements.some(r=>r.requirementId===x.requirementId&&r.authority===x.authority&&r.objectIds.includes(x.objectId))||
      !sha(x.reportDigest)||!sha(x.itemDigest)||!sha(x.sourceSnapshotDigest)||x.currentSnapshotDigest!==scope.candidateSnapshotDigest||
      x.sourceSnapshotDigest===x.currentSnapshotDigest||x.formalApproval!==false||!['geometry','traffic','capacity','addressAndLand','activation'].includes(x.stage)||
      !['unknown','blocked-or-incomplete','candidate-geometry-verified','not-authorized'].includes(x.status)||typeof x.reason!=='string'||x.reason.length>250||
      !Array.isArray(x.evidenceDigests)||!x.evidenceDigests.every(sha))fail('Invalid prior candidate evidence');
    return {authority:x.authority,requirementId:x.requirementId,objectId:x.objectId,stage:x.stage,status:x.status,reason:x.reason,
      reportDigest:x.reportDigest,itemDigest:x.itemDigest,readinessEvidenceDigest:sha(x.readinessEvidenceDigest)?x.readinessEvidenceDigest:null,
      sourceSnapshotDigest:x.sourceSnapshotDigest,currentSnapshotDigest:x.currentSnapshotDigest,evidenceDigests:x.evidenceDigests,
      currentAcceptance:false,formalApproval:false};
  });
  let artifact=await reviewShadowMapArtifact(); // original #1250/signed66 guard
  let a=null;try{a=await readArtifactEvidence({scope,scopePinDigest})}catch{blockers.push(blocker('publisher-artifact-source-unavailable'))}
  if(a!==null){
    let verified=false;
    try{verified=a?.sourceKind==='publisher-reviewed-code-only'&&integrationBaseline&&a.integrationRevision===integrationBaseline.revision&&
      a.scopePinDigest===scopePinDigest&&sha(integrationBaseline.workerSha)&&a.input?.expectedParentMainSha===integrationBaseline.workerSha&&await verifyArtifactAuthority(a,{scope,scopePinDigest})===true}catch{}
    if(verified){try{artifact=await reviewShadowMapArtifact(a.input)}catch{artifact={ok:false,disposition:'artifact-inspection-failed',activationEligible:false,formalValidationComplete:false}}}
    else artifact={ok:false,disposition:'original-publisher-artifact-authority-unverified',activationEligible:false,formalValidationComplete:false};
  }
  if(!artifact.ok)blockers.push(blocker(artifact.disposition));
  await permit('review',{stageId,districtIds,phase:'after-read'});
  if(disclosureReview&&!same(await disclosure(),disclosureReview))blockers.push(blocker('archive-disclosure-policy-changed-during-review'));
  if(lifecycle.currentPointer().lifecyclePin!==current.lifecyclePin)blockers.push(blocker('candidate-pointer-changed-during-review'));
  let integrationAfter=null;try{integrationAfter=await readIntegrationBaseline()}catch{}
  if((integrationAfter?.revision??null)!==(integrationBaseline?.revision??null)||(integrationAfter?.release??null)!==(integrationBaseline?.release??null)||
    (sha(integrationAfter?.workerSha)?integrationAfter.workerSha:null)!==(integrationBaseline?.workerSha??null)||!same(upstreamSummary(integrationAfter?.upstreamReceipt),integrationBaseline?.observedUpstreamRelease??null))blockers.push(blocker('formal-integration-baseline-changed-during-review'));
  const report={schema:'xl-map-02-candidate-activation-handoff-v1',scope,scopePinDigest,requirements,receipts,priorCandidateEvidence,
    artifact:{ok:artifact.ok,disposition:artifact.disposition,reviewedIntegrationRevision:artifact.ok?integrationBaseline?.revision??null:null,candidateSourceRevision:originalPin?.revision??null,parentWorkerSha:artifact.ok?integrationBaseline?.workerSha??null:null,parentManifestSha256:artifact.parentManifestSha256??null,
      candidateManifestSha256:artifact.candidateManifestSha256??null,reviewedDeltaDigest:artifact.reviewedDeltaDigest??null,signedAssetPinsDigest:artifact.signedAssetPinsDigest??null,verifiedSignedAssets:artifact.verifiedSignedAssets??0},
    blockers,status:blockers.length?'blocked':'ready-for-original-owner-release-review',activationEligible:false,formalPublishAuthorized:false,externalDisclosureApproved:false,externalDisclosureEligible:false,
    localReportNotSignature:true};
  const reportDigest=hash(report);
  return {...report,reportDigest,previousReviewMatches:expectedReportDigest===null?null:expectedReportDigest===reportDigest};
 }
 return Object.freeze({
   async pointer(){await permit('pointer',{phase:'before-read'});return lifecycle.currentPointer()},
   review
 });
}
