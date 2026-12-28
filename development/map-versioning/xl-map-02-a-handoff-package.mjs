// Immutable candidate handoff package and readable status/diff projection.
// The historical signed66 path inventory is template context only; current
// publisher must supply exact current source/raw/gzip pins and actual release
// artifacts. No signature, approval, activation or formal storage operation.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import publishedR850Proof from '../../tools/fixtures/r849-prestatic-nine-pr-proof.json' with {type:'json'};
const hashBytes=x=>createHash('sha256').update(x).digest('hex');
const hash=x=>hashBytes(JSON.stringify(x));
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fail=m=>{throw Error(m)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const filters=['all','blocked','candidate-only','formal-verified','prior'];
const inventory=publishedR850Proof.proof.signed66.assets.map(x=>x.path).sort();
if(inventory.length!==66||new Set(inventory).size!==66)fail('Original signed asset inventory unavailable');
function root(directory){
 if(typeof directory!=='string'||!/^\/tmp\/xl-map-02-a-registry-[A-Za-z0-9_-]+$/.test(directory)||fs.realpathSync(directory)!==directory||!fs.lstatSync(directory).isDirectory())fail('Explicit temporary handoff archive required');
 return directory;
}
function validateReport(report){
 if(!report||report.schema!=='xl-map-02-candidate-activation-handoff-v1'||!sha(report.reportDigest)||report.activationEligible!==false||report.formalPublishAuthorized!==false||
   report.localReportNotSignature!==true||!Array.isArray(report.requirements)||!Array.isArray(report.receipts)||!Array.isArray(report.blockers)||!Array.isArray(report.priorCandidateEvidence))fail('Invalid candidate handoff report');
 const {reportDigest,previousReviewMatches,...core}=report;
 if(hash(core)!==reportDigest)fail('Original report digest mismatch');
 return {...core,reportDigest};
}
function build(report){
 const r=validateReport(report),artifact=r.artifact,registry=r.scope.registry,formalBaseline=r.scope.integrationBaseline;
 const signedInventory=inventory.map(path=>({path,inventorySource:'historical-R850-path-list-only',
   currentRawSha256:null,currentGzipSha256:null,status:artifact.ok&&artifact.verifiedSignedAssets===66?'external-guard-verified-current-pins-not-embedded':'awaiting-current-publisher-pin'}));
 const publisherRequest={holder:'publisher',currentIntegrationRevision:formalBaseline?.revision??null,currentIntegrationRelease:formalBaseline?.release??null,
   candidateSourceRevision:registry.parentRegistryPin?.revision??null,currentWorkerSha256:formalBaseline?.workerSha??null,observedUpstreamRelease:formalBaseline?.observedUpstreamRelease??null,
   parentArtifactManifestSha256:artifact.parentManifestSha256,candidateArtifactManifestSha256:artifact.candidateManifestSha256,
   reviewedDeltaDigest:artifact.reviewedDeltaDigest??null,signed66CurrentPinSetDigest:artifact.signedAssetPinsDigest??null,
   verifiedSignedAssetCount:artifact.verifiedSignedAssets,artifactDisposition:artifact.disposition,
   requiredExternalInputs:['actual-current-worker-main-sha256','actual-code-only-parent-and-candidate-artifacts','independently-reviewed-exact-delta',
     'current-signed66-path-raw-gzip-sha256-pins','original-publisher-acceptance-receipt'],
   localSignature:null,formalApproval:false,...(r.scope.disclosureReview?{disclosureReview:r.scope.disclosureReview}:{} )};
 const byRequirement=new Map(r.receipts.map(x=>[x.requirementId,x]));
 const authorityRequests=r.requirements.map(q=>({authority:q.authority,scope:q.scope,requirementId:q.requirementId,scopePinDigest:r.scopePinDigest,
   districtIds:q.districtIds,objectIds:q.objectIds,currentReceiptStatus:byRequirement.get(q.requirementId)?.status??'missing-original-receipt',
   receiptDigest:byRequirement.get(q.requirementId)?.receiptDigest??null,evidenceDigest:byRequirement.get(q.requirementId)?.evidenceDigest??null,
   requiredExternalInput:'exact-current-scope-original-holder-acceptance',localSignature:null}));
 return {schema:'xl-map-02-candidate-handoff-package-v1',report:r,publisherRequest,signedInventory,authorityRequests,
   scope:'isolated-candidate-review-package',activationEligible:false,formalPublishAuthorized:false,localPackageNotSignature:true};
}
function totals(p){
 return {authorities:p.authorityRequests.length,formalVerified:p.report.receipts.filter(r=>r.status==='formal-acceptance-verified').length,
   candidateOnly:p.report.receipts.filter(r=>r.status==='candidate-evidence-only').length,
   notFormallyAccepted:p.report.receipts.filter(r=>r.status!=='formal-acceptance-verified').length,blockedOrMissing:p.report.receipts.filter(r=>r.status!=='formal-acceptance-verified'&&r.status!=='candidate-evidence-only').length,
   blockerCount:p.report.blockers.length,priorEvidenceCount:p.report.priorCandidateEvidence.length,signedInventoryCount:p.signedInventory.length};
}
function projection(p,digest,filter){
 if(!filters.includes(filter))fail('Unknown handoff status filter');
 const predicates={all:()=>true,blocked:r=>r.status!=='formal-acceptance-verified',
   'candidate-only':r=>r.status==='candidate-evidence-only','formal-verified':r=>r.status==='formal-acceptance-verified',prior:()=>false};
 const visible=p.report.receipts.filter(predicates[filter]);
 const visibleIds=new Set(visible.map(x=>x.requirementId));
 return {packageDigest:digest,reportDigest:p.report.reportDigest,filter,totals:totals(p),stageId:p.report.scope.stageId,
   currentRegistryArchiveDigest:p.report.scope.registry.current.archiveDigest,parentRegistryArchiveDigest:p.report.scope.registry.parentArchiveDigest,
   currentIntegration:p.report.scope.integrationBaseline,status:p.report.status,visibleReceipts:visible,
   visibleRequirements:p.authorityRequests.filter(x=>visibleIds.has(x.requirementId)),
   visibleBlockers:filter==='all'||filter==='blocked'?p.report.blockers.filter(b=>!b.requirementId||visibleIds.has(b.requirementId)):[],
   visiblePriorEvidence:filter==='all'||filter==='prior'?p.report.priorCandidateEvidence:[],publisherRequest:p.publisherRequest,signedInventory:p.signedInventory,
   historicalSnapshotOnly:true,activationEligible:false,formalPublishAuthorized:false};
}
function diff(before,after){
 const a=new Map(before.report.receipts.map(x=>[x.requirementId,x])),b=new Map(after.report.receipts.map(x=>[x.requirementId,x]));
 const changes=[];for(const k of new Set([...a.keys(),...b.keys()])){
   const old=a.get(k)??null,next=b.get(k)??null;if(!same(old,next))changes.push({requirementId:k,authority:next?.authority??old?.authority,before:old,after:next});
 }
 return {sameStage:before.report.scope.stageId===after.report.scope.stageId,sameCandidateSnapshot:before.report.scope.candidateSnapshotDigest===after.report.scope.candidateSnapshotDigest,
   beforeReportDigest:before.report.reportDigest,afterReportDigest:after.report.reportDigest,
   beforeRegistry:before.report.scope.registry,afterRegistry:after.report.scope.registry,beforeIntegration:before.report.scope.integrationBaseline,afterIntegration:after.report.scope.integrationBaseline,
   beforeTotals:totals(before),afterTotals:totals(after),receiptChanges:changes,
   blockersRemoved:before.report.blockers.filter(b=>!after.report.blockers.some(x=>same(x,b))),blockersAdded:after.report.blockers.filter(b=>!before.report.blockers.some(x=>same(x,b))),
   activationEligible:false,formalPublishAuthorized:false};
}
export function createHandoffPackageArchive({directory,handoff,authorize}={}){
 directory=root(directory);
 if(typeof handoff?.review!=='function'||typeof authorize!=='function')fail('Explicit handoff package providers required');
 const permit=async(action,scope)=>{if(await authorize(action,scope)!==true)fail('Handoff package permission denied')};
 function read(digest){
   if(!sha(digest))fail('Exact handoff package digest required');
   const fd=fs.openSync(path.join(directory,digest+'.json'),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
   try{
    const stat=fs.fstatSync(fd);if(!stat.isFile()||stat.size>4*1024*1024)fail('Handoff package exceeds byte budget');
    const bytes=Buffer.alloc(stat.size);let at=0;while(at<bytes.length){const n=fs.readSync(fd,bytes,at,bytes.length-at,at);if(!n)fail('Incomplete handoff package');at+=n}
    if(hashBytes(bytes)!==digest)fail('Handoff package digest mismatch');
    const p=JSON.parse(bytes.toString('utf8'));if(p?.schema!=='xl-map-02-candidate-handoff-package-v1'||!same(build(p.report),p))fail('Wrong original handoff package evidence');
    return p;
   }finally{fs.closeSync(fd)}
 }
 async function checkedRead(digest,action){
   await permit(action,{packageDigest:digest,phase:'before-read'});
   const p=read(digest);await permit(action,{packageDigest:digest,districtIds:p.report.scope.districtIds,phase:'scope'});return p;
 }
 return Object.freeze({
   async create({stageId,bindingDigest=null,expectedLifecyclePin,expectedReportDigest}={}){
     if(!sha(expectedReportDigest))fail('Exact freshly reviewed report digest required');
     await permit('create',{stageId,phase:'before-review'});
     const reviewed=await handoff.review({stageId,bindingDigest,expectedLifecyclePin,expectedReportDigest});
     if(reviewed.previousReviewMatches!==true||reviewed.reportDigest!==expectedReportDigest)fail('Report changed; re-review before creating handoff package');
     const p=build(reviewed),bytes=Buffer.from(JSON.stringify(p)),digest=hashBytes(bytes);
     if(bytes.length>4*1024*1024)fail('Handoff package exceeds budget');
     await permit('create',{stageId,packageDigest:digest,districtIds:p.report.scope.districtIds,phase:'before-write'});
     try{fs.writeFileSync(path.join(directory,digest+'.json'),bytes,{flag:'wx',mode:0o600})}
     catch(e){if(e.code!=='EEXIST')throw e;if(!same(read(digest),p))fail('Existing package bytes changed')}
     return {packageDigest:digest,reportDigest:reviewed.reportDigest,bytes:bytes.length,totals:totals(p),status:p.report.status,activationEligible:false,formalPublishAuthorized:false};
   },
   async read({packageDigest,filter='all'}={}){return projection(await checkedRead(packageDigest,'read'),packageDigest,filter)},
   async export({packageDigest}={}){
     const p=await checkedRead(packageDigest,'export');
     if(p.report.scope.disclosureReview)return {schema:'xl-map-02-local-review-handoff-aggregate-export-v1',packageDigest,reportDigest:p.report.reportDigest,disclosureReview:p.report.scope.disclosureReview,
       blockerCodes:[...new Set(p.report.blockers.map(b=>b.code))].sort(),aggregateOnly:true,historicalSnapshotOnly:true,publicationApproved:false,externalDisclosureApproved:false,formalPublishAuthorized:false,activationEligible:false};
     return {packageDigest,package:p,historicalSnapshotOnly:true,localOnly:true,externalDisclosureApproved:false,activationEligible:false};
   },
   async compare({beforePackageDigest,afterPackageDigest}={}){
     const a=await checkedRead(beforePackageDigest,'compare'),b=await checkedRead(afterPackageDigest,'compare');
     return {beforePackageDigest,afterPackageDigest,...diff(a,b)};
   }
 });
}
