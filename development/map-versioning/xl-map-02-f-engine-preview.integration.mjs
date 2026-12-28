// Actual public source renderers in local Chromium. No mock geometry or live
// site, production assets, credentials, account state, writes or activation.
import test from 'node:test';import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
test('original game camera, source painting and occlusion exact in six selected districts',async()=>{
 const token='F-engine-local-fixture',headers={authorization:'Bearer '+token},scopes=[];let allowed=true;
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return allowed&&req.headers.get('authorization')===headers.authorization;}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const origin='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[],failed=[],modules=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failed.push([r.url(),r.failure()?.errorText]));page.on('response',r=>{if(r.url().includes('/f-engine/'))modules.push([r.url(),r.status()]);});
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();
  const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
  assert.equal(modules.length,0);const initial=await (await fetch(origin+'/f-draft/state',{headers})).json(),metrics=[];
  for(const d of initial.districts){
   await page.locator('#district').selectOption(d.districtId);await wait();assert.equal(await page.locator('#engine-candidate canvas').count(),0);
   await page.locator('#engine-load').click();await wait();
   assert.equal(await page.locator('#engine-source canvas').count(),1,JSON.stringify({status:await page.locator('#status').textContent(),engine:await page.locator('#engine-details').textContent(),errors,failed,modules:modules.filter(m=>m[1]>=400)}));
   const m=JSON.parse(await page.locator('#engine-details').textContent());metrics.push({districtId:d.districtId,...m});
   assert.equal(m.identicalHitFaces,true);assert.equal(m.unchangedSourceGeometry,true);assert.ok(m.hitFaces>0);if(process.env.XL_MAP_F_ENGINE_SCREENSHOT&&metrics.length===1)await page.locator('#engine-source').screenshot({path:process.env.XL_MAP_F_ENGINE_SCREENSHOT+'-original.png'});if(process.env.XL_MAP_F_ENGINE_SCREENSHOT&&metrics.length===1)await page.locator('#engine-candidate').screenshot({path:process.env.XL_MAP_F_ENGINE_SCREENSHOT+'-candidate.png'});assert.ok(m.pixels.changed>0);assert.equal(m.pixels.alphaChanges,0);assert.equal(m.actualTreePlacements,0);
   const q=new URLSearchParams({districtId:d.districtId,reference:initial.reference,snapshotDigest:initial.snapshotDigest,packageDigest:initial.packageDigest,layerDigest:d.layerDigest});const geometry=(await (await fetch(origin+'/f-draft/geometry?'+q,{headers})).json()).sourceGeometry;assert.equal(m.paintedPavementPerFrame,geometry.objects.filter(o=>o.kind==='paving-visual-only').length);assert.equal(m.treeReviewMarksPerFrame,geometry.objects.filter(o=>o.kind==='tree-review-point-not-planted').length);assert.equal(m.paintedSectionsPerFrame,geometry.segments.length);assert.equal(m.frames.length,3);
  }
  assert.equal(metrics.reduce((n,m)=>n+m.treeReviewMarksPerFrame,0),65);assert.equal(metrics.reduce((n,m)=>n+m.paintedPavementPerFrame,0),679);assert.ok(metrics.every(m=>m.tintedOriginalStampIds.length>0));assert.equal(new Set(metrics.flatMap(m=>m.tintedOriginalStampIds)).size,42);await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#engine-angle').selectOption('90');await page.locator('#engine-scale').selectOption('.45');assert.equal(await page.locator('#engine-source canvas').count(),0);
  await page.locator('#engine-load').click();await wait();const angle=JSON.parse(await page.locator('#engine-details').textContent());assert.equal(angle.angle,Math.PI/2);assert.equal(angle.scale,.45);
  await page.locator('#visible').uncheck();assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  await page.locator('#engine-load').click();await wait();const disabled=JSON.parse(await page.locator('#engine-details').textContent());assert.equal(disabled.pixels.changed,0);assert.equal(disabled.identicalHitFaces,true);assert.equal(disabled.actualTreePlacements,0);
  const current=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(current.reference,initial.reference);assert.equal(current.snapshotDigest,initial.snapshotDigest);assert.ok(!scopes.includes('a-stage'));
  allowed=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-source canvas').count(),0);assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  assert.deepEqual(errors,[]);assert.ok(modules.length>0);assert.ok(modules.every(m=>m[1]===200||m[1]===304));
  const assets=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/f-engine/')).map(r=>({encoded:r.encodedBodySize,transferred:r.transferSize})));console.log(JSON.stringify({chromium:await browser.version(),moduleRequests:modules.length,assetBytes:assets.reduce((n,r)=>n+r.encoded,0),transferBytes:assets.reduce((n,r)=>n+r.transferred,0),metrics,disabled,angle,errors,failed}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
