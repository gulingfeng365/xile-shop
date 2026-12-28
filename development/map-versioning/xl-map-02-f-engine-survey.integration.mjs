// Actual original renderer read-only alternative source overlay. No additional
// A candidate object or stage; original painter occlusion and hit faces.
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
test('original engine source survey marks, six real district scenes, no markers in A snapshot mode',async()=>{
 const token='F-engine-survey-fixture',headers={authorization:'Bearer '+token},scopes=[];let allowedSurvey=true,allowed=true;
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return req.headers.get('authorization')===headers.authorization&&allowed&&(allowedSurvey||!req.url.includes('/f-draft/alternatives'));}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const origin='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();
  const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
  const initial=await (await fetch(origin+'/f-draft/state',{headers})).json(),rows=[];
  const path=d=>origin+'/f-draft/alternatives?'+new URLSearchParams({districtId:d.districtId,reference:initial.reference,snapshotDigest:initial.snapshotDigest,packageDigest:initial.packageDigest,layerDigest:d.layerDigest});
  const getPictures=()=>page.evaluate(()=>['engine-source','engine-candidate'].map(id=>document.getElementById(id).querySelector('canvas').toDataURL()));
  const draw=async()=>{await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-source canvas').count(),1,await page.locator('#status').textContent());return {metrics:JSON.parse(await page.locator('#engine-details').textContent()),detail:JSON.parse(await page.locator('#engine-stage-details').textContent()),pictures:await getPictures()};};
  await page.locator('#engine-mode').selectOption('survey');
  for(const d of initial.districts){
   await page.locator('#district').selectOption(d.districtId);await wait();assert.equal(await page.locator('#engine-candidate canvas').count(),0);
   const upstream=await fetch(path(d),{headers});assert.equal(upstream.status,200);const survey=(await upstream.json()).survey;
   await page.locator('#alternatives-load').click();await wait();
   const chosen=survey.blocks.find(x=>x.microspace.sample)??survey.blocks.find(x=>x.axes.some(a=>a.possibleNarrowRuns.length))??survey.blocks[0];
   const control=page.locator('[data-alternative-block="'+chosen.blockKey+'"]');await control.focus();await control.press('Enter');
   const v=await draw(),m=v.metrics,o=m.reviewOverlay,q=survey.summary;
   assert.equal(m.mode,'survey');assert.equal(m.blockKey,chosen.blockKey);assert.equal(m.identicalHitFaces,true);assert.equal(m.unchangedSourceGeometry,true);
   assert.equal(m.paintedPavementPerFrame,0);assert.equal(m.paintedSectionsPerFrame,0);assert.equal(m.treeReviewMarksPerFrame,0);assert.equal(m.tintedOriginalStampIds.length,0);assert.equal(m.actualTreePlacements,0);assert.equal(m.pixels.alphaChanges,0);
   assert.equal(o.scope,'original-sample-markers-not-stage');assert.equal(o.surveyDigest,survey.surveyDigest);assert.equal(o.narrowStationMarkers,q.numericNarrowCarriagewayStations);assert.equal(o.microspaceOutlineMarkers,q.originalMicrospaceSamples);assert.equal(o.staticDoorPathMarkers,q.originalMicrospaceSamples);assert.equal(o.completeNarrowVisualRuns,0);assert.equal(o.actualPlacements,0);
   const distinctEdges=new Set(survey.blocks.flatMap(b=>b.axes.flatMap(a=>a.possibleNarrowRuns.flatMap(r=>r.bEdgeLinks.map(e=>e.doorId+':'+e.endpoint.join(','))))));assert.equal(o.localBEndpointMarkers,distinctEdges.size);
   assert.equal(v.detail.status,'original-source-review-only-not-stage');assert.equal(v.detail.overlapsPriorOpenSamples,q.alternativeOverlapsOriginalReviewCount);
   if(q.numericNarrowCarriagewayStations||q.originalMicrospaceSamples)assert.ok(m.pixels.changed>0);else{assert.equal(m.pixels.changed,0);assert.equal(v.pictures[1],v.pictures[0]);}
   rows.push({districtId:d.districtId,blockKey:m.blockKey,pixelChanges:m.pixels.changed,hits:m.hitFaces,surveyReadMs:m.surveyReadMs,comparisonMs:m.comparisonTotalMs,overlay:o});
   if(d===initial.districts[1]){
    await page.locator('#engine-mode').selectOption('stage');const stage=await draw();assert.equal(stage.detail.status,'source-index-no-durable-stage');assert.equal(stage.metrics.reviewOverlay,null);assert.equal(stage.metrics.pixels.changed,0);assert.equal(stage.pictures[0],v.pictures[0]);assert.equal(stage.pictures[1],v.pictures[0]);
    await page.locator('#engine-mode').selectOption('survey');const again=await draw();assert.deepEqual(again.pictures,v.pictures);
   }
  }
  assert.equal(rows.reduce((n,r)=>n+r.overlay.narrowStationMarkers,0),145);assert.equal(rows.reduce((n,r)=>n+r.overlay.microspaceOutlineMarkers,0),21);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#engine-angle').selectOption('90');await page.locator('#engine-scale').selectOption('.45');const alternate=await draw();assert.equal(alternate.metrics.angle,Math.PI/2);assert.equal(alternate.metrics.scale,.45);assert.equal(alternate.metrics.identicalHitFaces,true);
  // Explicit survey refresh invalidates the old original-renderer overlay.
  await page.locator('#alternatives-load').click();await wait();assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  await page.route('**/f-draft/alternatives?*',async route=>{const r=await route.fetch(),v=await r.json();v.survey.blocks[0].axes[0].samples[0].sourceRoadWidthM=1;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v)});},{times:1});
  await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-candidate canvas').count(),0);assert.ok((await page.locator('#status').textContent()).includes('原备选调查摘要/版本不符'));
  const repaired=await draw();assert.equal(repaired.metrics.reusedSourceResources,false);assert.deepEqual(repaired.pictures,alternate.pictures);
  allowedSurvey=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-source canvas').count(),0);assert.equal(await page.locator('[data-source-microspace]').count(),0);
  allowedSurvey=true;await page.locator('#load').click();await wait();await page.locator('[data-local-engine-block="'+alternate.metrics.blockKey+'"]').focus();await page.locator('[data-local-engine-block="'+alternate.metrics.blockKey+'"]').press('Enter');const restored=await draw();assert.deepEqual(restored.pictures,alternate.pictures);
  const state=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(state.reference,initial.reference);assert.equal(state.snapshotDigest,initial.snapshotDigest);assert.equal(state.districts.reduce((n,d)=>n+d.visualCount,0),762);assert.ok(!scopes.includes('a-stage'));
  allowed=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-source canvas').count(),0);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({chromium:await browser.version(),rows,alternatePixels:alternate.metrics.pixels.changed,sourceRefsUnchanged:true,stageModeExtraOverlayAbsent:true}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
