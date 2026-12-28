import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {manifest,base,owner,stage,visual} from './xl-map-02-a-object-delta-fixture.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {createMapActivationHandoff} from './xl-map-02-a-activation-handoff.mjs';
import {createHandoffPackageArchive} from './xl-map-02-a-handoff-package.mjs';
import {createLocalArchiveDisclosurePolicy,verifyLocalArchiveDisclosurePolicy,createLocalDisclosurePolicyStore,reviewLocalDisclosure} from './xl-map-02-a-local-disclosure.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
const fixture=process.env.XL_MAP_A_DISCLOSURE_LOCAL_FIXTURE?JSON.parse(process.env.XL_MAP_A_DISCLOSURE_LOCAL_FIXTURE):null;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('missing policy and unapproved request cannot authorize external disclosure or release',()=>{
 for(const requestedAction of ['local-review','external-export','formal-release']){
   const review=reviewLocalDisclosure({requestedAction});assert.equal(review.localAggregateReviewEligible,false);
   assert.equal(review.externalDisclosureEligible,false);assert.equal(review.formalReleaseEligible,false);assert.equal(review.policy,null);
 }
});
test('actual A44/A45 local policies, exact rollback pointers and aggregate-only handoff in existing Chromium console',{skip:!fixture},async t=>{
 const require=createRequire(import.meta.url),{chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 // Only already published safe aggregate digests/counts; no detailed B41/B42 records.
 const digests={A32:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772',A44:'bfd48bc667a551a46fe0673d44745afdea3296c58a12bb78505f1357ccccfee9',A45:'c2449d9522f46ba90b49b90725982c75f669096619eb78c620e4482b0823fa22'};
 const archives=new Map(Object.entries(digests).map(([name,digest])=>[digest,openPublicRegistryArchive({directory:fixture[name],expectedArchiveDigest:digest})]));
 const old=archives.get(digests.A32),mid=archives.get(digests.A44),current=archives.get(digests.A45),policyDirectory=fs.mkdtempSync('/tmp/xl-map-02-a-disclosure-'),lifecycleDirectory=fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),journalDir=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let life,journal,web,browser,keep=false;
 try{
   const evidence=(archive,parent,values)=>({archiveDigest:archive.stats().archiveDigest,parentArchiveDigest:parent.stats().archiveDigest,registryDigest:archive.pin().registryDigest,parentRegistryDigest:parent.pin().registryDigest,objectCount:archive.summary(archive.pin()).objectCount,parentObjectCount:parent.summary(parent.pin()).objectCount,
     localOnly:true,publicationApproved:false,externalDisclosureApproved:false,...values});
   const b41=evidence(mid,old,{sourceAggregateReceiptDigest:'cf13617b773014a43ba3e67fa871cd908bdd463560825bdf9a36c7faab5168b2',
     independentAddedRecordSetDigest:'c824de72f74d20579df9c98c76bdce785d6e9445af7be93aabc02e195abac81b',sourcePairCount:1328,addedRecordCount:2656,sourceDistrictCount:166});
   const b42=evidence(current,mid,{sourceAggregateReceiptDigest:'3c280b1acb52627203d00aeac551f8a2e829551fdb0da3c62593b8ff063474cc',
     independentAddedRecordSetDigest:'e81122708694a8c97b3a601ea1f9653eaeeb72bcd741695e1961d85ec4f00e3d',sourcePairCount:1799,addedRecordCount:3598,sourceDistrictCount:130});
   const make=(archive,parent,expected)=>createLocalArchiveDisclosurePolicy({archive,parentArchive:parent,evidence:expected,verifyIndependentAggregate:v=>hash(v)===hash(expected)});
   const p44=make(mid,old,b41),p45=make(current,mid,b42),policies=createLocalDisclosurePolicyStore({directory:policyDirectory}),receipts=new Map([[p44.archiveDigest,policies.put(p44)],[p45.archiveDigest,policies.put(p45)]]);
   const readPolicy=({archiveDigest,registryPin})=>{
      const expected=receipts.get(archiveDigest);if(!expected)return null;
      return {expectedPolicyDigest:expected.policyDigest,policy:policies.read({...expected,archiveDigest,registryPin,expectedPolicyDigest:expected.policyDigest})};
   };
   assert.equal(verifyLocalArchiveDisclosurePolicy(p44,{expectedPolicyDigest:p44.policyDigest,archiveDigest:p44.archiveDigest,registryPin:mid.pin()}),true);
   assert.equal(verifyLocalArchiveDisclosurePolicy(p44,{expectedPolicyDigest:p44.policyDigest,archiveDigest:p45.archiveDigest,registryPin:current.pin()}),false);
   const forged={...p45,externalDisclosureApproved:true,publicationApproved:true};delete forged.policyDigest;forged.policyDigest=hash(forged);
   assert.equal(verifyLocalArchiveDisclosurePolicy(forged,{expectedPolicyDigest:forged.policyDigest,archiveDigest:p45.archiveDigest,registryPin:current.pin()}),false);
   assert.equal(reviewLocalDisclosure({archiveDigest:p45.archiveDigest,registryPin:current.pin(),policyEnvelope:{policy:forged,expectedPolicyDigest:forged.policyDigest},requestedAction:'external-export'}).policy,null);
   assert.throws(()=>policies.put(forged),/Unverified/);
   assert.throws(()=>createLocalArchiveDisclosurePolicy({archive:current,parentArchive:mid,evidence:b42,verifyIndependentAggregate:()=>false}),/disclosure evidence rejected/);
   assert.equal(policies.read({...receipts.get(p45.archiveDigest),registryPin:mid.pin(),archiveDigest:p44.archiveDigest,expectedPolicyDigest:p45.policyDigest}),null);
   // Real disposable pointer CAS over exact immutable public source files.
   for(const folder of [fixture.A44,fixture.A45])for(const file of fs.readdirSync(folder)){
      if(!/^[a-f0-9]{64}\.json$/.test(file))continue;const target=path.join(lifecycleDirectory,file);if(!fs.existsSync(target))fs.linkSync(path.join(folder,file),target);
   }
   const initial=initialRegistryLifecyclePin(p44.archiveDigest);
   life=openPublicRegistryLifecycle({directory:lifecycleDirectory,initialArchiveDigest:p44.archiveDigest,expectedLifecyclePin:initial});
   const switched=life.switchCandidate({requestId:'disclosure-local-review-next',expectedLifecyclePin:initial,candidateArchiveDigest:p45.archiveDigest});
   const at45=switched.observedCurrent.lifecyclePin;
   const historical=reviewLocalDisclosure({archiveDigest:p44.archiveDigest,registryPin:mid.pin(),policyEnvelope:readPolicy({archiveDigest:p44.archiveDigest,registryPin:mid.pin()}),observedCurrentArchiveDigest:life.currentPointer().archiveDigest,requestedAction:'local-review'});
   assert.equal(historical.localHistoricalReview,true);assert.equal(historical.localAggregateReviewEligible,true);assert.equal(historical.externalDisclosureEligible,false);
   let journalPin=initialObjectJournalPin(base.snapshotDigest);
   journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:journalPin});
   const q={requestId:'disclosure-local-actual-F',expectedBaseDigest:base.snapshotDigest,operations:[stage.operations.find(o=>o.id===visual.id)],declaredDistricts:visual.districtIds};
   const plan=journal.planObjectDelta(q),validation=journal.validateObjectDelta({...q,expectedPlanId:plan.planId});
   const committed=journal.stage({...q,expectedPlanId:plan.planId,expectedValidationDigest:validation.validationDigest,expectedJournalPin:journalPin}),visualStage=committed.receipt;
   assert.ok(visualStage.changes.every(c=>!c.physicalChanged));
   const handoff=createMapActivationHandoff({journal,lifecycle:life,readArchivePin:d=>archives.get(d).pin(),readArchiveDisclosurePolicy:readPolicy,
     classifyPhysicalOwner:()=>null,readAuthorityReceipts:()=>[],verifyAuthorityReceipt:()=>false,authorize:()=>true});
   const report=await handoff.review({stageId:visualStage.stageId,expectedLifecyclePin:at45});
   assert.equal(report.status,'blocked');assert.ok(report.blockers.some(b=>b.code==='archive-external-disclosure-and-formal-release-blocked'));
   assert.equal(report.scope.disclosureReview.candidate.policy.policyDigest,p45.policyDigest);assert.equal(report.scope.disclosureReview.externalDisclosureEligible,false);
   const packageStore=createHandoffPackageArchive({directory:lifecycleDirectory,handoff,authorize:()=>true});
   const saved=await packageStore.create({stageId:visualStage.stageId,expectedLifecyclePin:at45,expectedReportDigest:report.reportDigest});
   const exported=await packageStore.export({packageDigest:saved.packageDigest});
   assert.equal(exported.aggregateOnly,true);assert.equal(exported.externalDisclosureApproved,false);assert.equal(exported.package,undefined);assert.ok(!JSON.stringify(exported).includes(visual.id));
   const oldHandoff=createMapActivationHandoff({journal,lifecycle:life,readArchivePin:d=>archives.get(d).pin(),classifyPhysicalOwner:()=>null,readAuthorityReceipts:()=>[],verifyAuthorityReceipt:()=>false,authorize:()=>true});
   assert.ok((await oldHandoff.review({stageId:visualStage.stageId,expectedLifecyclePin:at45})).blockers.some(b=>b.code==='archive-external-disclosure-policy-unavailable'));
   // Actual existing console only shows the safe aggregate preflight and
   // downloads aggregate handoff, with the original exact layer source.
   const reg=new Map([['A44',mid],['A45',current]]),mapHttp=createShadowMapHttpHandler(manifest,{authorize:()=>true}),registryHandlers=new Map([...reg].map(([k,r])=>[k,createPublicRegistryHttpHandler(r,{authorize:()=>true})]));
   const ctrl=createCandidateConsole({currentVersion:'A45',versions:[
     {key:'A44',pin:mid.pin(),baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:p44.archiveDigest},
     {key:'A45',pin:current.pin(),baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:p45.archiveDigest}],
     call:(k,q)=>(q.path.startsWith('/shadow-map/')?mapHttp:registryHandlers.get(k))(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
     readMapHttp:(_,request)=>mapHttp(request),readLayerLifecycle:()=>life.currentPointer(),readLayerSourcePin:({version,registryArchiveDigest})=>({archiveDigest:registryArchiveDigest,registryPin:reg.get(version).pin(),baseObjectSnapshotDigest:base.snapshotDigest}),
     readArchiveDisclosurePolicy:readPolicy,activationHandoff:handoff,handoffPackages:packageStore,authorizeOwner:()=>true,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null});
   web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});
   browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
   const context=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true,acceptDownloads:true}),page=await context.newPage();
   await page.goto(web.origin);await page.locator('#token').fill(web.token);
   const done=async id=>{await page.locator('#'+id).tap();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
   await done('connect');await done('disclosurePreflight');const local=JSON.parse(await page.locator('#disclosureView').textContent());
   assert.equal(local.policy.policyDigest,p45.policyDigest);assert.equal(local.localAggregateReviewEligible,true);assert.equal(local.externalDisclosureEligible,false);
   await page.locator('#disclosureAction').selectOption('external-export');await done('disclosurePreflight');assert.equal(JSON.parse(await page.locator('#disclosureView').textContent()).externalDisclosureEligible,false);
   await page.locator('#handoffStage').fill(visualStage.stageId);await page.locator('#handoffPin').fill(at45);await done('handoffReport');
   const download=page.waitForEvent('download');await done('handoffExport');const file=await download,aggregate=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
   assert.equal(aggregate.aggregateOnly,true);assert.equal(aggregate.externalDisclosureApproved,false);assert.equal(aggregate.scope,undefined);assert.ok(!JSON.stringify(aggregate).includes(visual.id));
   // Real rollback to the previous candidate archive never grants disclosure.
   const rollback=life.switchCandidate({requestId:'disclosure-local-review-rollback',expectedLifecyclePin:at45,candidateArchiveDigest:p44.archiveDigest});
   assert.equal(rollback.observedCurrent.archiveDigest,p44.archiveDigest);
   await page.locator('#disclosureAction').selectOption('formal-release');await done('disclosurePreflight');
   const stale=JSON.parse(await page.locator('#disclosureView').textContent());assert.equal(stale.scope.matchesObservedCurrent,false);assert.equal(stale.formalReleaseEligible,false);
   await page.locator('#version').selectOption('A44');await done('versionSelect');await done('disclosurePreflight');
   const oldCurrent=JSON.parse(await page.locator('#disclosureView').textContent());assert.equal(oldCurrent.scope.matchesObservedCurrent,true);assert.equal(oldCurrent.policy.policyDigest,p44.policyDigest);assert.equal(oldCurrent.formalReleaseEligible,false);
   const after=await handoff.review({stageId:visualStage.stageId,expectedLifecyclePin:rollback.observedCurrent.lifecyclePin});
   assert.equal(after.scope.disclosureReview.candidate.policy.policyDigest,p44.policyDigest);assert.notEqual(after.reportDigest,report.reportDigest);assert.equal(after.formalPublishAuthorized,false);
   await context.close();
   keep=process.env.XL_MAP_A_KEEP_DISCLOSURE_LOCAL==='1';
   console.log(JSON.stringify({policy44:receipts.get(p44.archiveDigest),policy45:receipts.get(p45.archiveDigest),realRollback:true,aggregateOnlyHandoff:true,externalDisclosureApproved:false,...(keep?{localPolicyDirectory:policyDirectory}:{})}));
 }finally{await browser?.close();await web?.close();journal?.close();life?.close();if(!keep)fs.rmSync(policyDirectory,{recursive:true,force:true});fs.rmSync(lifecycleDirectory,{recursive:true,force:true});fs.rmSync(journalDir,{recursive:true,force:true})}
});
