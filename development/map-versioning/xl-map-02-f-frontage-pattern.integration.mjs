import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
import {facadePatternLine} from './xl-map-02-f-frontage-pattern.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('six distinct actual original front-face line motifs and source-door direction glyphs, not stage',async()=>{
 let allowed=true,scopes=[];const token='F-original-front-face-pattern-token',headers={authorization:'Bearer '+token};
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return allowed&&req.headers.get('authorization')===headers.authorization;}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port,initial=await (await fetch(origin+'/f-draft/state',{headers})).json();
  const path=(d,kind)=>origin+'/f-draft/'+kind+'?'+new URLSearchParams({districtId:d.districtId,reference:initial.reference,snapshotDigest:initial.snapshotDigest,packageDigest:initial.packageDigest,layerDigest:d.layerDigest});
  const observed=JSON.parse(readFileSync(new URL('./xl-map-02-f-frontage-pattern-observation.json',import.meta.url)));assert.equal(observed.sourceRevision,initial.aPin.sourceRevision);const sourceRows=[],shapeHashes=[];
  for(const d of initial.districts){
   const res=await fetch(path(d,'frontage-pattern'),{headers});assert.equal(res.status,200,await res.clone().text());const p=(await res.json()).pattern,{patternDigest,...body}=p;assert.equal(hash(body),patternDigest);const prior=observed.districts.find(r=>r.districtId===d.districtId);assert.deepEqual(prior.summary,p.summary);assert.equal(prior.patternDigest,patternDigest);assert.equal(p.summary.actualIndustrialModelCount,0);assert.equal(p.summary.actualNewSigns,0);
   const front=(await (await fetch(path(d,'frontage'),{headers})).json()).frontage;assert.equal(p.frontageDigest,front.frontageDigest);
   assert.deepEqual(p.rows.map(r=>r.id),front.facades.map(f=>f.id));
   for(const row of p.rows){const f=front.facades.find(f=>f.id===row.id);assert.deepEqual(row.sourceDoorWorld,f.sourceDoorWorld);assert.deepEqual(row.sourceFootprintWorld,f.sourceFootprintWorld);assert.equal(row.sourceFacing,f.facing);assert.equal(row.sourceUse,f.use);assert.equal(row.sourceGeometryDigest,f.sourceGeometryDigest);assert.equal(row.actualFloorChange,false);assert.equal(row.formalPlacementEligible,false);if(row.visualDirectionMark){assert.equal(row.visualDirectionMark.sourceSamples,441);assert.equal(row.visualDirectionMark.outward.length,2);assert.equal(row.visualDirectionMark.scope,'visual-original-door-orientation-review-not-route-or-sign');}else assert.equal(row.directionMarkStatus,'original-clear-mark-bounded-unknown');}
   shapeHashes.push(hash(Array.from({length:10000},(_,i)=>facadePatternLine(p.profile.shape,(i%100)/100,Math.floor(i/100)/100,6))));
   sourceRows.push(p);
  }
  assert.equal(new Set(shapeHashes).size,6);assert.equal(sourceRows.reduce((n,r)=>n+r.rows.length,0),126);assert.equal(sourceRows.reduce((n,r)=>n+r.summary.actualIndustrialModelCount,0),0);
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
  const draw=async()=>{await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-source canvas').count(),1,await page.locator('#status').textContent());return {m:JSON.parse(await page.locator('#engine-details').textContent()),details:JSON.parse(await page.locator('#engine-stage-details').textContent()),images:await page.evaluate(()=>['engine-source','engine-candidate'].map(id=>document.getElementById(id).querySelector('canvas').toDataURL()))};};
  const rendered=[];await page.locator('#engine-mode').selectOption('frontage-pattern');
  for(const [i,d] of initial.districts.entries()){
   await page.locator('#district').selectOption(d.districtId);await wait();assert.equal(await page.locator('#engine-source canvas').count(),0);await page.locator('#frontage-load').click();await wait();
   const p=sourceRows[i],choose=p.rows.find(r=>r.originalStampSupported&&r.visualDirectionMark)??p.rows[0];await page.locator('#engine-block').selectOption(String(choose.blockKey));
   const v=await draw(),m=v.m;assert.equal(m.mode,'frontage-pattern');assert.equal(m.identicalHitFaces,true);assert.equal(m.unchangedSourceGeometry,true);assert.equal(m.frontagePattern.patternId,p.profile.id);assert.equal(m.frontagePattern.directionMarksSubmitted,p.summary.originalDirectionReviewMarks);assert.equal(m.frontagePattern.actualIndustrialModelCount,0);assert.equal(m.frontagePattern.actualNewSigns,0);assert.equal(m.frontagePattern.originalStampSupported,p.summary.originalFrontStampSupported);assert.equal(m.paintedPavementPerFrame,0);assert.equal(m.treeReviewMarksPerFrame,0);assert.equal(m.reviewOverlay,null);assert.ok(m.frontagePattern.patternPixels>0);assert.ok(m.pixels.changed>0);assert.equal(m.pixels.alphaChanges,0);
   for(const id of m.frontagePattern.patternedOriginalStampIds)assert.ok(p.rows.find(r=>r.id===id)?.originalStampSupported);
   assert.equal(v.details.selectedBlock[0].sourceUse,p.rows.find(r=>r.blockKey===choose.blockKey).sourceUse);assert.equal(v.details.status,'original-front-face-pattern-review-only-not-stage');const sourceDirections=await page.locator('[data-source-door-direction]').evaluateAll(ns=>ns.map(n=>[n.dataset.sourceDoorDirection,n.dataset.facing,n.dataset.sourceUse]));assert.deepEqual(sourceDirections,p.rows.filter(r=>r.blockKey===choose.blockKey).map(r=>[r.id,r.sourceFacing,r.sourceUse]));
   rendered.push({districtId:d.districtId,...m.frontagePattern,pixels:m.pixels.changed,hits:m.hitFaces,sourceDigest:p.sourceDigest,patternDigest:p.patternDigest});
   await page.locator('#engine-pattern-visible').uncheck();const hidden=await draw();assert.equal(hidden.m.frontagePattern,null);assert.equal(await page.locator('[data-source-door-direction]').count(),0);assert.deepEqual(hidden.images,[v.images[0],v.images[0]]);
   await page.locator('#engine-pattern-visible').check();assert.deepEqual((await draw()).images,v.images);
  }
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#engine-angle').selectOption('135');const alternate=await draw();assert.equal(alternate.m.angle,Math.PI*3/4);assert.equal(alternate.m.identicalHitFaces,true);
  await page.locator('#engine-mode').selectOption('stage');const stage=await draw();assert.equal(stage.m.frontagePattern,null);assert.equal(await page.locator('[data-source-door-direction]').count(),0);assert.equal(stage.m.pixels.changed,0);assert.equal(stage.images[0],alternate.images[0]);assert.equal(stage.images[1],alternate.images[0]);
  await page.locator('#engine-mode').selectOption('frontage-pattern');await page.route('**/f-draft/frontage-pattern?*',async route=>{const res=await route.fetch(),j=await res.json();j.pattern.rows[0].sourceFacing='E';await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(j)});},{times:1});
  await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-source canvas').count(),0);assert.equal(await page.locator('[data-source-door-direction]').count(),0);assert.ok((await page.locator('#status').textContent()).includes('原前脸线形摘要/版本不符'));
  assert.deepEqual((await draw()).images,alternate.images);
  allowed=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-source canvas').count(),0);allowed=true;
  const end=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(end.reference,initial.reference);assert.equal(end.snapshotDigest,initial.snapshotDigest);assert.ok(!scopes.includes('a-stage'));assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chromium:await browser.version(),sourceRows:sourceRows.map(x=>({districtId:x.districtId,summary:x.summary,patternDigest:x.patternDigest})),rendered,distinctLineShapeCount:new Set(shapeHashes).size,sourceRefsUnchanged:true}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
