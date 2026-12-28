import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {manifest,map,base,owner,physical,before,after,visual,pin,stage} from './xl-map-02-a-object-delta-fixture.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {adaptDevelopmentObjects,readSourceRoadCatalogue,readSourceTransitMarkers} from './xl-map-02-a-registry-sources.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {exportPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {createCandidateRegistryEditorBridge} from './xl-map-02-a-registry-editor-binding.mjs';
import {createShadowObjectEditor} from './xl-map-02-a-object-editor.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createCandidateConsole,journalEditorStore} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
test('multi-district object editor -> complete staged public archive binding -> actual web confirmation and independent restore',async t=>{
 let chromium;try{({chromium}=require('playwright'));}catch{t.skip('Playwright unavailable');return}
 const executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 const registryDir=fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),journalDir=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let journal,lifecycle,web,browser,allowed=true,bindingAllowed=true,failBeforeHead=false,failAfterHead=false,wrongCandidate=true;
 try{
   const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
   const catalogues=[readSourceRoadCatalogue(manifest),readSourceTransitMarkers(map,{sourceRevision:manifest.sourceRevision}).catalogue,
     adaptDevelopmentObjects(districtSites.map(x=>resolver.resolveMapObject({...pin,id:x.id})),{sourceRevision:manifest.sourceRevision,sourceCommit:manifest.sourceRevision})];
   const original=createPublicMapRegistry({manifest,catalogues,verifyCatalogue:c=>catalogues.includes(c)}),old=exportPublicRegistryArchive({directory:registryDir,registry:original});
   const oldObject=physical.find(x=>x.districtIds[0]!==before.districtIds[0]&&x.districtIds[0]!==visual.districtIds[0]);assert.ok(oldObject);
   const nextObject=structuredClone(oldObject);nextObject.geometry.stopBox[0]+=1;nextObject.evidenceDigest=hash({isolatedCandidate:true,geometry:nextObject.geometry});
   // Original A source fixtures and actual F visual output; second source
   // stop-box shift is isolated candidate test geometry, not approved building.
   const verifyOwnerRecord=(record,ctx)=>owner(record,ctx)||ctx.operation==='replace-physical-geometry'&&ctx.previous?.id===oldObject.id&&same(record,nextObject);
   const operations=[...stage.operations,{operation:'replace-physical-geometry',id:oldObject.id,
     expectedObjectDigest:base.objects.find(x=>x.id===oldObject.id).objectDigest,record:nextObject}];
   const declaredDistricts=[...stage.declaredDistricts,oldObject.districtIds[0]],proposal={...stage,operations,declaredDistricts,requestId:'multi-district-binding'};
   assert.equal(new Set(declaredDistricts).size,3);
   function projected(records,revision){
     const nextManifest={...manifest,sourceRevision:revision},cats=catalogues.map(c=>({...structuredClone(c),sourceRevision:revision}));
     for(const x of records){const row=cats.find(c=>c.owner==='original-development-sites').records.find(r=>r.id===x.id);row.geometry.coordinates=x.geometry.stopBox}
     return createPublicMapRegistry({manifest:nextManifest,catalogues:cats,verifyCatalogue:c=>cats.includes(c)});
   }
   const incomplete=projected([after],'isolated-incomplete-archive'),candidate=projected([after,nextObject],'isolated-complete-archive');
   const incompleteArchive=exportPublicRegistryArchive({directory:registryDir,registry:incomplete}),candidateArchive=exportPublicRegistryArchive({directory:registryDir,registry:candidate});
   const lifecyclePin=initialRegistryLifecyclePin(old.archiveDigest);
   lifecycle=openPublicRegistryLifecycle({directory:registryDir,initialArchiveDigest:old.archiveDigest,expectedLifecyclePin:lifecyclePin,
     testFault:phase=>{if(failBeforeHead&&phase==='after-insert-before-head')throw Error('test disk failure');if(failAfterHead&&phase==='after-commit-before-response')throw Error('test lost committed response')}});
   let journalPin=initialObjectJournalPin(base.snapshotDigest);
   journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:base,verifyOwnerRecord,expectedJournalPin:journalPin});
   const store=journalEditorStore(journal,{getExpectedJournalPin:()=>journalPin,onCommittedJournalPin:p=>{journalPin=p}});
   const token='Bearer isolated-test',auth=req=>allowed&&req.headers.get('authorization')===token;
   const editor=createShadowObjectEditor({store,readCurrentCandidateBase:()=>base.snapshotDigest,authorize:auth});
   const maps=createShadowMapHttpHandler(manifest,{authorize:auth}),reg=createPublicRegistryHttpHandler(original,{authorize:auth});
   const choice={candidateId:'original-fixture-multi-zone',owner:'F',evidenceDigest:hash(operations)};
   const mapRefs=reader=>[after,nextObject].map(obj=>{const q={kind:'development-site',id:obj.id};return {...q,beforeRecordDigest:original.readObject({...original.pin(),...q}).recordDigest,
     afterRecordDigest:reader.readObject({...reader.pin(),...q})?.recordDigest??null}});
   const mappings=mapRefs(candidate),authorityDigest=hash({mappings,operations,candidateArchiveDigest:candidateArchive.archiveDigest});
   const actualOwnerFixture=process.env.XL_MAP_A_OWNER_REVIEW_FIXTURES?await (await import('./xl-map-02-a-owner-review-fixture.mjs')).createActualOwnerReviewFixture({
     manifest,map,registry:original,fixture:JSON.parse(process.env.XL_MAP_A_OWNER_REVIEW_FIXTURES),authorize:()=>bindingAllowed}):null;
   const bridgeOptions={directory:registryDir,
    resolveOwnerArchive:({stageReceipt,baseArchiveDigest})=>{
      assert.equal(stageReceipt.requestId,proposal.requestId);assert.equal(baseArchiveDigest,old.archiveDigest);
      return {candidateArchiveDigest:wrongCandidate?incompleteArchive.archiveDigest:candidateArchive.archiveDigest,ownerEvidenceDigest:authorityDigest,mappings};
    },
    verifyOwnerArchive:({proof,evidence})=>proof.ownerEvidenceDigest===authorityDigest&&same(proof.mappings,mappings)&&
       same(evidence.operations,operations)&&evidence.receipt.requestId===proposal.requestId,
    authorize:()=>bindingAllowed,
    ownerReviewSource:actualOwnerFixture?.reviewSource??{list:({pin:requested})=>{if(!same(requested,original.pin()))throw Error('Stale original owner evidence');return []}}};
   const bridge=createCandidateRegistryEditorBridge({...bridgeOptions,lifecycle,journal});
   const controller=createCandidateConsole({currentVersion:'original',versions:[{key:'original',pin:original.pin(),baseSnapshotDigest:base.snapshotDigest}],
     call:(_,q)=>{const h=q.path.startsWith('/shadow-object/')?editor:q.path.startsWith('/shadow-map/')?maps:reg;
       return h(new Request('http://127.0.0.1'+q.path+(q.query?'?'+new URLSearchParams(q.query):''),{method:q.body?'POST':'GET',
        headers:{authorization:token,'content-type':'application/json'},...(q.body?{body:JSON.stringify(q.body)}:{})}))},
     authorizeOwner:()=>true,listOwnerCandidates:()=>[choice],
     loadOwnerCandidate:()=>({candidate:choice,operations:proposal.operations,declaredDistricts:proposal.declaredDistricts}),
     registryBinding:bridge});
   web=await startCandidateConsoleWeb({controller,authorize:()=>true});
   browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
   const page=await browser.newPage({viewport:{width:390,height:850}});
   await page.goto(web.origin);await page.locator('#token').fill(web.token);
   const complete=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
   const rejected=async id=>{await page.locator('#'+id).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝 / 未完成'))};
   await complete('connect');await page.locator('#districtFilter').fill(before.districtIds[0]);await page.locator('#district').selectOption(before.districtIds[0]);await complete('districtSelect');
   await complete('listCandidates');await page.locator('#candidate').selectOption(choice.candidateId);await page.locator('#requestId').fill(proposal.requestId);
   await complete('plan');await complete('validate');await page.locator('#confirm').check();await complete('stage');
   const staged=JSON.parse(await page.locator('#candidatePlan').textContent());assert.equal(staged.changes.length,3);
   assert.equal(journal.stats().entries,1);assert.equal(lifecycle.currentPointer().seq,0);
   await rejected('prepareBinding');assert.equal(lifecycle.currentPointer().seq,0);assert.equal(journal.stats().entries,1); // remains unbound, not deleted
   wrongCandidate=false;await complete('prepareBinding');const prepared=JSON.parse(await page.locator('#bindingReview').textContent());
   assert.equal(prepared.status,'prepared-unbound');assert.equal(prepared.proof.changedDistricts.length,2);assert.equal(prepared.proof.declaredDistricts.length,3);
   assert.equal(lifecycle.currentPointer().seq,0);
   const unbound=await bridge.read({bindingDigest:prepared.bindingDigest});assert.equal(unbound.status,'prepared-unbound');assert.equal(unbound.receipt,null);
   await assert.rejects(bridge.readDistrict({bindingDigest:prepared.bindingDigest,districtId:before.districtIds[0]}),/remains unbound/);
   await rejected('commitBinding');assert.equal(lifecycle.currentPointer().seq,0);
   bindingAllowed=false;await page.locator('#confirmBinding').check();await rejected('commitBinding');assert.equal(lifecycle.currentPointer().seq,0);
   bindingAllowed=true;failBeforeHead=true;await page.locator('#confirmBinding').check();await rejected('commitBinding');
   assert.equal(lifecycle.currentPointer().seq,0);assert.equal(journal.stats().entries,1);
   failBeforeHead=false;failAfterHead=true;await page.locator('#confirmBinding').check();await rejected('commitBinding');
   assert.equal(lifecycle.currentPointer().seq,1);assert.equal(journal.stats().entries,1);
   failAfterHead=false;await page.locator('#confirmBinding').check();await complete('commitBinding');
   const bound=JSON.parse(await page.locator('#bindingReview').textContent());
   assert.equal(bound.status,'bound-candidate-only');assert.equal(bound.replayed,true);assert.equal(bound.bindingDigest,prepared.bindingDigest);assert.equal(bound.receipt.bindingDigest,bound.bindingDigest);
   assert.equal(lifecycle.currentPointer().archiveDigest,candidateArchive.archiveDigest);assert.equal(lifecycle.currentPointer().seq,1);
   await page.locator('#bindingDistrict').fill(oldObject.districtIds[0]);await complete('bindingPage');
   assert.equal(JSON.parse(await page.locator('#bindingReview').textContent()).pin.registryDigest,candidate.pin().registryDigest);
   await page.locator('#bindingSide').selectOption('base');await complete('bindingPage');
   assert.equal(JSON.parse(await page.locator('#bindingReview').textContent()).pin.registryDigest,original.pin().registryDigest);
   await complete('bindingRollback');assert.equal(JSON.parse(await page.locator('#bindingReview').textContent()).objectSnapshotDigest,base.snapshotDigest);
   if(actualOwnerFixture){
     await page.locator('#bindingDistrict').fill(actualOwnerFixture.districtId);
     await page.locator('#bindingSide').selectOption('base');await complete('bindingReviews');
     const links=JSON.parse(await page.locator('#bindingReview').textContent()).links,b=links.find(x=>x.owner==='B'&&x.label.includes('T0149')),e=links.find(x=>x.owner==='E');
     assert.ok(b);assert.ok(e);await page.locator('#bindingOwnerLink').selectOption(b.linkId);await complete('bindingReviewRead');
     assert.equal(JSON.parse(await page.locator('#bindingReview').textContent()).value.value.physicalId,'T0149');
     await page.locator('#bindingOwnerLink').selectOption(e.linkId);await complete('bindingReviewRead');
     const value=JSON.parse(await page.locator('#bindingReview').textContent()).value.value;assert.ok(Object.values(value.sections.formal).every(v=>v===null));
     const stats=actualOwnerFixture.stats();await page.locator('#bindingSide').selectOption('candidate');await rejected('bindingReviews');
     assert.deepEqual(actualOwnerFixture.stats(),stats); // no old B/E query under new pin
     console.log(JSON.stringify({actualBoundOwnerReview:stats,districtId:actualOwnerFixture.districtId,staleCandidateOwnerRejected:true}));
   }else{
     await page.locator('#bindingSide').selectOption('candidate');await rejected('bindingReviews'); // stale mock fence only
   }
   await page.reload();await page.locator('#token').fill(web.token);await complete('connect');
   assert.equal(await page.locator('#bindingDigest').inputValue(),bound.bindingDigest);
   assert.equal(JSON.parse(await page.locator('#bindingReview').textContent()).receipt.bindingDigest,bound.bindingDigest);
   // Independent reader process restores exact archive and bridge committed
   // pointer under external lifecycle pin, no map/registry source import.
   const childCode=`import {openPublicRegistryLifecycle} from ${JSON.stringify(new URL('./xl-map-02-a-registry-lifecycle.mjs',import.meta.url).href)};
     const opts=JSON.parse(process.argv[1]),l=openPublicRegistryLifecycle(opts),lease=l.acquireCurrentReader({leaseId:'independent-bound-reader'});
     try{console.log(JSON.stringify({pointer:l.currentPointer(),receipt:l.readSwitchReceipt('bind-'+opts.bindingDigest),district:lease.reader.readDistrictPin({...lease.reader.pin(),districtId:opts.districtId})}))}finally{lease.release();l.close()}`;
   const child=spawnSync(process.execPath,['--input-type=module','-e',childCode,JSON.stringify({directory:registryDir,initialArchiveDigest:old.archiveDigest,
      expectedLifecyclePin:bound.receipt.lifecyclePin,bindingDigest:bound.bindingDigest,districtId:oldObject.districtIds[0]})],{encoding:'utf8'});
   assert.equal(child.status,0,child.stderr);const restored=JSON.parse(child.stdout);assert.equal(restored.receipt.bindingDigest,bound.bindingDigest);assert.equal(restored.pointer.archiveDigest,candidateArchive.archiveDigest);
   assert.deepEqual(restored.district,candidate.readDistrictPin({...candidate.pin(),districtId:oldObject.districtIds[0]}));
   const dry=lifecycle.dryRunCleanup();assert.ok(!dry.unreferencedDigests.includes(bound.bindingDigest));assert.equal(dry.deletedCount,0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await browser.close();browser=null;await web.close();web=null;
   journal.close();journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:base,verifyOwnerRecord,expectedJournalPin:journalPin});
   lifecycle.close();lifecycle=openPublicRegistryLifecycle({directory:registryDir,initialArchiveDigest:old.archiveDigest,expectedLifecyclePin:bound.receipt.lifecyclePin});
   const restoredBridge=createCandidateRegistryEditorBridge({...bridgeOptions,lifecycle,journal});
   const restoredBinding=await restoredBridge.read({bindingDigest:bound.bindingDigest});
   assert.deepEqual(restoredBinding.receipt,bound.receipt);assert.equal(restoredBinding.isCurrentCandidateReference,true);
   assert.equal((await restoredBridge.rollbackReference({bindingDigest:bound.bindingDigest})).objectSnapshotDigest,base.snapshotDigest);
   console.log(JSON.stringify({stagedDistricts:3,publicChangedDistricts:2,unboundFailedStageRetained:journal.stats().entries,atomicCandidatePointer:lifecycle.currentPointer().seq,bindingDigest:bound.bindingDigest,independentReader:true}));
 }finally{await browser?.close();await web?.close();journal?.close();lifecycle?.close();fs.rmSync(registryDir,{recursive:true,force:true});fs.rmSync(journalDir,{recursive:true,force:true})}
});
