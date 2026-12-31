import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {manifest,base,owner,stage,visual} from './xl-map-02-a-object-delta-fixture.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {createShadowObjectEditor} from './xl-map-02-a-object-editor.mjs';
import {createCandidateConsole,journalEditorStore} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const fixture=process.env.XL_MAP_A_LAYER_PIN_FIXTURE?JSON.parse(process.env.XL_MAP_A_LAYER_PIN_FIXTURE):null;
const root=visual.districtIds[0],sourceQuery={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
test('same admin source but actual public archive CAS and F visual stage invalidate the existing console cross-layer pin',{skip:!fixture},async t=>{
 const require=createRequire(import.meta.url),{chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 assert.equal(fixture.oldDigest,'7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088');
 assert.equal(fixture.newDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 const folder=fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),journalDir=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let lifecycle,journal,web,browser;
 try{
  // Immutable public content-addressed files only. Hardlink in a disposable
  // candidate directory, never change or remove the original owner archives.
  for(const source of [fixture.oldDirectory,fixture.newDirectory])for(const file of fs.readdirSync(source)){
    if(!/^[a-f0-9]{64}\.json$/.test(file))continue;
    const target=path.join(folder,file);if(!fs.existsSync(target))fs.linkSync(path.join(source,file),target);
  }
  const old=openPublicRegistryArchive({directory:folder,expectedArchiveDigest:fixture.oldDigest}),
    next=openPublicRegistryArchive({directory:folder,expectedArchiveDigest:fixture.newDigest});
  assert.equal(old.pin().manifestDigest,next.pin().manifestDigest);assert.equal(old.pin().revision,next.pin().revision);assert.notEqual(old.pin().registryDigest,next.pin().registryDigest);
  const initial=initialRegistryLifecyclePin(fixture.oldDigest);
  lifecycle=openPublicRegistryLifecycle({directory:folder,initialArchiveDigest:fixture.oldDigest,expectedLifecyclePin:initial});
  let journalPin=initialObjectJournalPin(base.snapshotDigest);
  journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:journalPin});
  const store=journalEditorStore(journal,{getExpectedJournalPin:()=>journalPin,onCommittedJournalPin:p=>{journalPin=p}});
  const mapHttp=createShadowMapHttpHandler(manifest,{authorize:()=>true}),objectHttp=createShadowObjectEditor({store,readCurrentCandidateBase:()=>base.snapshotDigest,authorize:()=>true});
  const reg=new Map([['A31-old',createPublicRegistryHttpHandler(old,{authorize:()=>true})],['A32-new',createPublicRegistryHttpHandler(next,{authorize:()=>true})]]);
  const proof={candidateId:'original-F-visual',owner:'F',evidenceDigest:visual.evidenceDigest},records=[];
  const controller=createCandidateConsole({currentVersion:'A32-new',versions:[
   {key:'A31-old',pin:old.pin(),baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:fixture.oldDigest},
   {key:'A32-new',pin:next.pin(),baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:fixture.newDigest}],
   call:(k,q)=>{
     const handler=q.path.startsWith('/shadow-map/')?mapHttp:q.path.startsWith('/shadow-registry/')?reg.get(k):objectHttp;
     return handler(new Request('http://127.0.0.1'+q.path+(q.query?'?'+new URLSearchParams(q.query):''),{method:q.body?'POST':'GET',...(q.body?{headers:{'content-type':'application/json'},body:JSON.stringify(q.body)}:{})}));
   },
   readMapHttp:async(k,request)=>{const r=await mapHttp(request);records.push({version:k,status:r.status,conditional:request.headers.has('if-none-match')});return r},
   readLayerLifecycle:()=>lifecycle.currentPointer(),
   readLayerSourcePin:({registryArchiveDigest})=>({archiveDigest:registryArchiveDigest,registryPin:(registryArchiveDigest===fixture.oldDigest?old:next).pin(),baseObjectSnapshotDigest:base.snapshotDigest}),authorizeOwner:()=>true,
   listOwnerCandidates:s=>s.districtId===root&&!s.object?[proof]:[],loadOwnerCandidate:s=>({candidate:proof,operations:[stage.operations.find(o=>o.id===visual.id)],declaredDistricts:[root]})});
  const mismatch=createCandidateConsole({currentVersion:'wrong',versions:[{key:'wrong',pin:old.pin(),baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:fixture.newDigest}],
   call:(_,q)=>reg.get('A31-old')(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
   readMapHttp:()=>{throw Error('mixed owner must not be queried')},readLayerLifecycle:()=>lifecycle.currentPointer(),
   readLayerSourcePin:()=>({archiveDigest:fixture.newDigest,registryPin:next.pin(),baseObjectSnapshotDigest:base.snapshotDigest}),
   authorizeOwner:()=>true,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null});
  await mismatch.command({action:'selectDistrict',districtId:root});
  await assert.rejects(mismatch.command({action:'shardClientScope',destinationDistrictId:null}),/source pin mismatch/);
  web=await startCandidateConsoleWeb({controller,authorize:()=>true});
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true}),p=await context.newPage();
  await p.goto(web.origin);await p.locator('#token').fill(web.token);
  const done=async id=>{await p.locator('#'+id).tap();await p.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
  const chooseVersion=async k=>{await p.locator('#version').selectOption(k);await done('versionSelect');await p.locator('#districtFilter').fill(root);await p.locator('#district').selectOption(root);await done('districtSelect')};
  const layers=async()=>JSON.parse(await p.locator('#shardLayerPin').textContent());
  await done('connect');await chooseVersion('A31-old');await done('shardLoad');
  const first=await layers();assert.equal(first.source.registryArchiveDigest,fixture.oldDigest);assert.equal(first.independentSelectedSourcesVerified,true);assert.equal(first.pointerMatchesSelectedArchive,true);assert.equal(first.stagedCandidate,null);
  records.length=0;await done('shardLoad');assert.ok(records.every(r=>r.status===304&&r.conditional));
  const switched=lifecycle.switchCandidate({requestId:'source-registry-A31-A32',expectedLifecyclePin:initial,candidateArchiveDigest:fixture.newDigest});
  assert.equal(switched.observedCurrent.archiveDigest,fixture.newDigest);
  // The map pin and shard digest are unchanged; old access scope still
  // fails before the map provider when only the registry pointer moves.
  const priorReads=records.length,sourceShard=manifest.shards.find(s=>s.shardId===root);
  const direct=await fetch(web.origin+'/shadow-map/shard?'+new URLSearchParams({...sourceQuery,shardId:root,digest:sourceShard.digest}),{headers:{authorization:'Bearer '+web.token}});
  assert.equal(direct.status,422);assert.equal(direct.headers.get('etag'),null);assert.equal(records.length,priorReads);
  records.length=0;await done('shardLoad');const historical=await layers();
  assert.equal(historical.pointerMatchesSelectedArchive,false);assert.equal(historical.source.registryArchiveDigest,fixture.oldDigest);
  assert.equal(historical.observedCandidatePointer.archiveDigest,fixture.newDigest);assert.notEqual(historical.layerPinDigest,first.layerPinDigest);
  assert.ok(records.every(r=>r.status===200&&!r.conditional));
  await chooseVersion('A32-new');await done('shardLoad');const current=await layers();
  assert.equal(current.source.registryArchiveDigest,fixture.newDigest);assert.equal(current.pointerMatchesSelectedArchive,true);
  assert.equal(current.source.baseObjectSnapshotDigest,base.snapshotDigest);assert.equal(current.stagedCandidate,null);
  // Existing F original candidate fixture: actual journal stage, visual
  // overlay only. No registry physical change or legal geometry.
  await done('listCandidates');await p.locator('#candidate').selectOption(proof.candidateId);await p.locator('#requestId').fill('source-layer-f-visual');await done('plan');await done('validate');
  await p.locator('#confirm').check();await done('stage');
  const receipt=JSON.parse(await p.locator('#candidatePlan').textContent());
  assert.ok(receipt.changes.some(c=>c.visualChanged&&!c.physicalChanged));assert.ok(receipt.changes.every(c=>!c.physicalChanged));
  assert.equal(await p.locator('#shardRows li').count(),0);assert.equal(await p.locator('#shardLayerPin').textContent(),'');
  assert.equal(lifecycle.currentPointer().archiveDigest,fixture.newDigest);
  records.length=0;await done('shardLoad');const withVisual=await layers();
  assert.equal(withVisual.source.registryDigest,current.source.registryDigest);assert.equal(withVisual.source.manifestDigest,current.source.manifestDigest);
  assert.equal(withVisual.source.baseObjectSnapshotDigest,base.snapshotDigest);assert.equal(withVisual.stagedCandidate.snapshotDigest,receipt.candidateSnapshotDigest);assert.equal(withVisual.stagedCandidate.stageId,receipt.stageId);
  assert.notEqual(withVisual.layerPinDigest,current.layerPinDigest);assert.ok(records.every(r=>r.status===200&&!r.conditional));
  await done('cancel');assert.equal(await p.locator('#shardRows li').count(),0);
  await done('shardLoad');const withdrawn=await layers();assert.equal(withdrawn.stagedCandidate,null);assert.equal(withdrawn.layerPinDigest,current.layerPinDigest);
  assert.equal(journal.readStageReceipt(receipt.stageId).candidateSnapshotDigest,receipt.candidateSnapshotDigest);
  console.log(JSON.stringify({oldRegistry:first.source.registryDigest,newRegistry:current.source.registryDigest,manifest:current.source.manifestDigest,visualSnapshot:withVisual.stagedCandidate.snapshotDigest,oldLayerPin:first.layerPinDigest,newLayerPin:current.layerPinDigest,visualLayerPin:withVisual.layerPinDigest,unchangedMap:true}));
  await context.close();
 }finally{await browser?.close();await web?.close();journal?.close();lifecycle?.close();fs.rmSync(folder,{recursive:true,force:true});fs.rmSync(journalDir,{recursive:true,force:true})}
});
