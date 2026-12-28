// Real A SQLite current visual stage + original source renderer; one local
// user-confirmed visual edit, then known rollback. No formal map changes.
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';import {canonicalAObjectEvidence} from './xl-map-02-f-engine-stage.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','A_JOURNAL_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,aJournal,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),ownerDigest=x=>createHash('sha256').update(canonicalAObjectEvidence(x)).digest('hex');
test('actual A durable visual stage is displayed by original engine, rollback and old/revoked denial',async()=>{
 if(process.env.XL_MAP_F_REQUIRE_A_DIGEST_EXPORT==='1')assert.equal(typeof delta.shadowObjectValueDigest,'function');
 const token='F-stage-engine-local-fixture',headers={authorization:'Bearer '+token},scopes=[];let allowed=true,denyObject=false;
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,aJournal,authorize:(req,scope)=>{scopes.push(scope);return allowed&&req.headers.get('authorization')===headers.authorization&&!(denyObject&&scope.kind==='a-read-object'&&scope.phase==='after-read');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const origin='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();
  const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);
  await wait();const readState=async()=>((await fetch(origin+'/f-draft/state',{headers})).json()),initial=await readState();
  assert.equal(initial.durableJournal,true);assert.equal(initial.parentReference,null);assert.equal(initial.journalPin,null);assert.equal(initial.currentDurableStage,null);assert.ok(initial.districts.every(d=>d.durableStage===null));
  const district=initial.districts[0].districtId;
  const path=(s,id)=>origin+'/f-draft/engine-snapshot?'+new URLSearchParams({districtId:id,reference:s.reference,snapshotDigest:s.snapshotDigest,packageDigest:s.packageDigest,layerDigest:s.districts.find(d=>d.districtId===id).layerDigest});
  const getProjection=async(s,id)=>{const r=await fetch(path(s,id),{headers});assert.equal(r.status,200,await r.clone().text());const x=await r.json(),{projectionDigest,...body}=x;assert.equal(digest(body),projectionDigest);assert.equal(ownerDigest(x.refs),x.aVisualDigest);return x;};
  const initialRows=await Promise.all(initial.districts.map(d=>getProjection(initial,d.districtId)));assert.equal(initialRows.reduce((n,r)=>n+r.refs.length,0),762);
  assert.ok(initialRows.every(r=>r.status==='source-index-no-durable-stage'&&r.records.length===0&&!r.applied));
  const recordReadBefore=()=>scopes.filter(s=>s.kind==='a-read-object'&&s.phase==='after-read').length;
  const pictures=()=>page.evaluate(()=>['engine-source','engine-candidate'].map(id=>document.getElementById(id).querySelector('canvas').toDataURL()));
  const draw=async()=>{await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-source canvas').count(),1,await page.locator('#status').textContent());return {metrics:JSON.parse(await page.locator('#engine-details').textContent()),stage:JSON.parse(await page.locator('#engine-stage-details').textContent()),pics:await pictures()};};
  await page.locator('#engine-mode').selectOption('stage');const source=await draw();assert.equal(source.stage.status,'source-index-no-durable-stage');assert.equal(source.pics[0],source.pics[1]);assert.equal(source.metrics.pixels.changed,0);
  const selectedBlock=source.metrics.blockKey;
  // Actual two-step local A candidate stage. User changes one district's
  // paint/front colour through existing controls, not a separate stage API.
  await page.locator('#facade0').fill('#234567');await page.locator('#paving').fill('#a09b5b');await page.locator('#prepare-style').click();await page.waitForFunction(()=>document.querySelector('#pending').textContent.includes('未暂存'));
  assert.ok(!scopes.some(s=>s.kind==='a-stage'));await page.locator('#confirm').click();await wait();assert.ok(scopes.some(s=>s.kind==='a-stage'));assert.equal(await page.locator('#engine-source canvas').count(),0);
  const committed=await readState();assert.equal(committed.parentReference,initial.reference);assert.notEqual(committed.snapshotDigest,initial.snapshotDigest);assert.match(committed.journalPin,/^[a-f0-9]{64}$/);
  const p=await getProjection(committed,district);assert.equal(p.status,'durable-selected-visual-stage');assert.equal(p.records.length,53);assert.equal(p.refs.length,53);assert.equal(p.currentStage.journalPin,committed.journalPin);assert.equal(p.currentStage.snapshotDigest,committed.snapshotDigest);assert.equal(p.currentStage.rollbackSnapshotDigest,initial.snapshotDigest);assert.equal(p.selectedStage.stageId,p.currentStage.stageId);assert.deepEqual(p.currentStage,committed.currentDurableStage);assert.deepEqual(p.selectedStage,committed.districts[0].durableStage);
  assert.deepEqual(p.refs.map(r=>r.id),initialRows[0].refs.map(r=>r.id));assert.equal(p.aPhysicalDigest,initialRows[0].aPhysicalDigest);assert.notEqual(p.aVisualDigest,initialRows[0].aVisualDigest);
  assert.ok(p.records.every(r=>{const {geometryDigest,appearanceDigest,objectDigest,...raw}=r;if(typeof delta.shadowObjectValueDigest==='function')assert.equal(delta.shadowObjectValueDigest(raw),ownerDigest(raw));return r.appearance.style.facadePalette[0]==='#234567'&&r.appearance.style.pavingColor==='#a09b5b'&&r.appearance.activationEligible===false&&ownerDigest(raw)===objectDigest&&ownerDigest(r.geometry)===geometryDigest&&ownerDigest(r.appearance)===appearanceDigest;}));
  // Actual browser reads each A selected object again; source image remains
  // bitwise original at same block, changed candidate is real staged style.
  await page.locator('[data-local-engine-block="'+selectedBlock+'"]').focus();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').press('Enter');
  const reads=recordReadBefore(),staged=await draw();assert.equal(recordReadBefore()-reads,53);assert.equal(staged.stage.actualReadRecords,53);assert.equal(staged.stage.currentStageId,p.currentStage.stageId);assert.equal(staged.stage.snapshotDigest,committed.snapshotDigest);assert.deepEqual(staged.stage.sourceIDs,p.refs.map(r=>r.id));
  assert.equal(staged.metrics.blockKey,selectedBlock);assert.equal(staged.pics[0],source.pics[0]);assert.notEqual(staged.pics[1],source.pics[1]);assert.ok(staged.metrics.pixels.changed>0);assert.equal(staged.metrics.identicalHitFaces,true);assert.equal(staged.metrics.reviewOverlay,null);
  await page.locator('#alternatives-load').click();await wait();const withSourceSurvey=await draw();assert.equal(withSourceSurvey.metrics.reviewOverlay,null);assert.deepEqual(withSourceSurvey.pics,staged.pics);
  await page.locator('#facade0').fill('#ab3322');const unchanged=await draw();assert.deepEqual(unchanged.pics,staged.pics);assert.equal(unchanged.stage.actualSelectedStyle.facadePalette[0],'#234567');
  // Other districts carry the actual durable snapshot source index only: no
  // staged district appearance is misrepresented, exposed records are empty.
  for(const d of committed.districts.slice(1)){
   const row=await getProjection(committed,d.districtId);assert.equal(row.status,'durable-snapshot-source-index-only');assert.equal(row.records.length,0);assert.equal(row.currentStage.stageId,p.currentStage.stageId);assert.equal(row.selectedStage,null);const prior=initialRows.find(x=>x.districtId===d.districtId);assert.equal(row.aVisualDigest,prior.aVisualDigest);assert.equal(row.aPhysicalDigest,prior.aPhysicalDigest);
   await page.locator('#district').selectOption(d.districtId);await wait();const item=await draw();assert.equal(item.stage.status,row.status);assert.equal(item.stage.actualReadRecords,0);assert.equal(item.pics[0],item.pics[1]);assert.equal(item.metrics.pixels.changed,0);
   if(d===committed.districts[1]){await page.locator('#engine-mode').selectOption('survey');await page.locator('#engine-microspace-design').check();const review=await draw();assert.equal(review.metrics.reviewOverlay.microspaceColourDesign.sourceSamples,8);assert.notEqual(review.pics[1],review.pics[0]);await page.locator('#engine-mode').selectOption('stage');assert.equal(await page.locator('#engine-microspace-design').isDisabled(),true);const carried=await draw();assert.equal(carried.metrics.reviewOverlay,null);assert.deepEqual(carried.pics,item.pics);}
  }
  await page.locator('#district').selectOption(district);await wait();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').focus();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').press('Enter');
  await page.route('**/f-draft/engine-snapshot?*',async route=>{const res=await route.fetch(),v=await res.json();v.records[0].appearance.style.pavingColor='#ffffff';await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v)});},{times:1});
  await page.locator('#engine-load').click();await wait();assert.ok((await page.locator('#status').textContent()).includes('原A视觉快照投影摘要未核'));assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  const readBack=await draw();assert.deepEqual(readBack.pics,staged.pics);assert.equal(readBack.metrics.reviewOverlay,null);assert.equal(await page.locator('#engine-microspace-design').isChecked(),true);
  // A forged outer F projection hash still cannot replace original A canonical
  // record digest/index. Also deny the actual per-record owner read while the
  // durable stage and F source geometry are otherwise authorized.
  await page.route('**/f-draft/engine-snapshot?*',async route=>{const res=await route.fetch(),v=await res.json();v.records[0].appearance.style.pavingColor='#ffffff';const {projectionDigest,...body}=v;v.projectionDigest=digest(body);await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v)});},{times:1});
  await page.locator('#engine-load').click();await wait();assert.ok((await page.locator('#status').textContent()).includes('原A真实视觉对象记录不符'));assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  await page.route('**/f-draft/engine-snapshot?*',async route=>{const res=await route.fetch(),v=await res.json();v.currentStage.stageId='a'.repeat(64);const {projectionDigest,...body}=v;v.projectionDigest=digest(body);await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v)});},{times:1});
  await page.locator('#engine-load').click();await wait();assert.ok((await page.locator('#status').textContent()).includes('stage凭证与状态引用不符'));assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  denyObject=true;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-source canvas').count(),0);assert.equal(await page.locator('#current [data-block]').count(),0);
  denyObject=false;await page.locator('#load').click();await wait();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').focus();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').press('Enter');
  const recovered=await draw();assert.deepEqual(recovered.pics,staged.pics);assert.equal(recovered.metrics.reusedSourceResources,false);
  allowed=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  allowed=true;await page.locator('#load').click();await wait();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').focus();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').press('Enter');const restoredRead=await draw();assert.deepEqual(restoredRead.pics,staged.pics);

  // Current durable stage is withdrawn via existing exact F/A rollback.
  await page.locator('#rollback').click();await wait();assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  const restored=await readState();assert.equal(restored.reference,initial.reference);assert.equal(restored.snapshotDigest,initial.snapshotDigest);
  assert.equal((await fetch(path(committed,district),{headers})).status,409);
  await page.locator('[data-local-engine-block="'+selectedBlock+'"]').focus();await page.locator('[data-local-engine-block="'+selectedBlock+'"]').press('Enter');
  const after=await draw();assert.equal(after.stage.status,'source-index-no-durable-stage');assert.deepEqual(after.pics,source.pics);assert.equal(after.metrics.pixels.changed,0);
  // Replayed old actual staged response must fail current version binding.
  await page.route('**/f-draft/engine-snapshot?*',async route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(p)}),{times:1});
  await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-candidate canvas').count(),0);assert.ok((await page.locator('#status').textContent()).includes('原A视觉快照版本或区不符'));
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));allowed=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-source canvas').count(),0);
  assert.equal(scopes.filter(s=>s.kind==='confirm').length,1);assert.deepEqual(errors,[]);console.log(JSON.stringify({chromium:await browser.version(),ownerDigestExportVerified:typeof delta.shadowObjectValueDigest==='function',initialSourceVisualRefs:762,stageId:p.currentStage.stageId,journalPin:p.currentStage.journalPin,stageRecords:p.records.length,visualDigest:p.aVisualDigest,physicalDigest:p.aPhysicalDigest,stagePixels:staged.metrics.pixels.changed,stageReadMs:staged.metrics.stageReadMs,comparisonMs:staged.metrics.comparisonTotalMs,otherDistricts:5,rollbackPixels:after.metrics.pixels.changed,originalReferenceRestored:true}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
