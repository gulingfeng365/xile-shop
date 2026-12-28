// A separate real-camera follow-up to the immutable 54-view observation.
// No first-pass no-pixel outcome is deleted or relabelled.
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFileSync} from 'node:fs';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
test('the original zero-pixel camera cases independently retried in other real views; negative results retained',async()=>{
 const first=JSON.parse(readFileSync(new URL('./xl-map-02-f-frontage-pattern-coverage-observation.json',import.meta.url))),zeros=first.views.filter(r=>r.pixelChanges===0),token='F-visibility-source-observation',headers={authorization:'Bearer '+token};assert.equal(zeros.length,34);
 let scopes=[];const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return req.headers.get('authorization')===headers.authorization;}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const origin='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
  const initial=await (await fetch(origin+'/f-draft/state',{headers})).json(),out=[],uniqueStamps=new Set(),draw=async()=>{await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-source canvas').count(),1,await page.locator('#status').textContent());return JSON.parse(await page.locator('#engine-details').textContent());},pics=()=>page.evaluate(()=>['engine-source','engine-candidate'].map(id=>document.getElementById(id).querySelector('canvas').toDataURL()));
  await page.locator('#engine-mode').selectOption('frontage-pattern');
  for(const d of initial.districts){
   await page.locator('#district').selectOption(d.districtId);await wait();await page.locator('#frontage-load').click();await wait();
   for(const prior of zeros.filter(r=>r.districtId===d.districtId)){
    await page.locator('#engine-block').selectOption(String(prior.blockKey));const trials=[];
    for(const angle of prior.angle===45?[90,135]:[45]){
     await page.locator('#engine-angle').selectOption(String(angle));const m=await draw();assert.equal(m.blockKey,prior.blockKey);assert.deepEqual(m.sourceBlockFrame,prior.sourceFrame);assert.equal(m.angle,angle*Math.PI/180);assert.equal(m.identicalHitFaces,true);assert.equal(m.unchangedSourceGeometry,true);assert.equal(m.pixels.alphaChanges,0);assert.equal(m.reviewOverlay,null);assert.equal(m.paintedPavementPerFrame,0);
     for(const id of m.frontagePattern.patternedOriginalStampIds)uniqueStamps.add(id);
     trials.push({angle,pixels:m.pixels.changed,sourceHits:m.hitFaces,stampIDs:m.frontagePattern.patternedOriginalStampIds});
     if(m.pixels.changed>0&&process.env.XL_MAP_F_VISIBILITY_SCREENSHOT&&out.length===0){
      await page.locator('#engine-source').screenshot({path:process.env.XL_MAP_F_VISIBILITY_SCREENSHOT+'-source.png'});await page.locator('#engine-candidate').screenshot({path:process.env.XL_MAP_F_VISIBILITY_SCREENSHOT+'-pattern.png'});const old=await pics();await page.locator('#engine-pattern-visible').uncheck();const hidden=await draw();assert.equal(hidden.pixels.changed,0);assert.deepEqual(await pics(),[old[0],old[0]]);await page.locator('#engine-pattern-visible').check();
     }
    }
    out.push({districtId:d.districtId,blockKey:prior.blockKey,firstAngle:prior.angle,firstPixelChanges:prior.pixelChanges,sourceFrame:prior.sourceFrame,trials,additionalViewShowsPattern:trials.some(x=>x.pixels>0)});
   }
  }
  const durable=JSON.parse(readFileSync(new URL('./xl-map-02-f-frontage-pattern-visibility-observation.json',import.meta.url)));assert.equal(durable.sourceRevision,initial.aPin.sourceRevision);assert.deepEqual(out,durable.observations);assert.deepEqual([...uniqueStamps].sort(),durable.additionalRequestedStampIDs);assert.equal(new Set([...first.supportedButNotRequestedInSample].filter(id=>!uniqueStamps.has(id))).size,0);assert.equal(out.length,34);assert.equal(out.reduce((n,r)=>n+r.trials.length,0),35);assert.equal(new Set(out.map(r=>r.blockKey)).size,34);
  const final=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(final.reference,initial.reference);assert.equal(final.snapshotDigest,initial.snapshotDigest);assert.ok(!scopes.includes('a-stage'));assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chromium:await browser.version(),firstViewCount:first.views.length,firstNonZero:first.views.filter(r=>r.pixelChanges>0).length,firstZero:zeros.length,additionalCameraTrials:35,additionalPositiveBlocks:out.filter(r=>r.additionalViewShowsPattern).length,stillUnseenBlocks:out.filter(r=>!r.additionalViewShowsPattern).length,additionalRequestedStampIDs:[...uniqueStamps].sort(),observations:out,sourceReferencesUnchanged:true}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
