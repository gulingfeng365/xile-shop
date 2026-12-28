// Real F29 original 15m² source rectangles + existing original engine.
// Four paint-only district textures with conservative original static path
// exclusion, no A visual record, facility or physical placement.
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';import {buildMicrospaceVisualDesign,intersectsProtectedOriginalPath} from './xl-map-02-f-microspace-design.mjs';import {metre} from '../../site/city2d-grid.js';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('actual 21 source microspaces, four district paint-only schemes and original door-path clear cells in Chromium',async()=>{
 const token='F-microspace-design-local-fixture',headers={authorization:'Bearer '+token},scopes=[];let allowed=true;
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return allowed&&req.headers.get('authorization')===headers.authorization;}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const origin='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();
  const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
  const initial=await (await fetch(origin+'/f-draft/state',{headers})).json(),rows=[],profiles=[];
  const path=d=>origin+'/f-draft/alternatives?'+new URLSearchParams({districtId:d.districtId,reference:initial.reference,snapshotDigest:initial.snapshotDigest,packageDigest:initial.packageDigest,layerDigest:d.layerDigest});
  const pictures=()=>page.evaluate(()=>['engine-source','engine-candidate'].map(id=>document.getElementById(id).querySelector('canvas').toDataURL()));
  const draw=async()=>{await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-source canvas').count(),1,await page.locator('#status').textContent());return {metrics:JSON.parse(await page.locator('#engine-details').textContent()),details:JSON.parse(await page.locator('#engine-stage-details').textContent()),pictures:await pictures()};};
  await page.locator('#engine-mode').selectOption('survey');await page.locator('#engine-microspace-focus').check();await page.locator('#engine-scale').selectOption('.9');
  for(const d of initial.districts){
   await page.locator('#district').selectOption(d.districtId);await wait();
   const response=await fetch(path(d),{headers});assert.equal(response.status,200);const {survey}=await response.json(),design=survey.microspaceDesign;
   assert.deepEqual(design,buildMicrospaceVisualDesign({districtId:d.districtId,sourceDigest:survey.sourceDigest,blocks:survey.blocks,worldUnitsPerMetre:metre}));
   assert.equal(design.sourceSamples,survey.summary.originalMicrospaceSamples);assert.equal(design.actualNetWalkingWidthM,null);assert.equal(design.actualMaterial,null);assert.equal(design.actualPublicCapacity,null);assert.equal(design.occupancyChanged,false);
   if(!design.entries.length){assert.equal(design.status,'no-verified-original-10-15m2-sample');assert.equal(design.profile,null);assert.equal(design.colourCells,0);}
   else{profiles.push(design.profile.id);assert.equal(design.colourAreaM2,design.colourCells*.25);}
   for(const entry of design.entries){
    const b=survey.blocks.find(b=>b.blockKey===entry.blockKey),sample=b.microspace.sample,path=sample.sourceDoorPath.path,[x,y,w,h]=sample.originalRectangleWorld;
    assert.equal(entry.sourceSampleId,sample.id);assert.equal(entry.sourceGeometryDigest,sample.sourceGeometryDigest);assert.deepEqual(entry.sourceRectangleWorld,sample.originalRectangleWorld);
    assert.equal(entry.sourceAreaM2,15);assert.equal(entry.colourAreaM2,entry.colourCells.length*.25);assert.equal(entry.uncolouredSourceAreaM2+entry.colourAreaM2,15);assert.ok(entry.protectedCells>0);assert.ok(entry.colourCells.length>0);
    assert.equal(entry.protectedCells+entry.colourCells.length,entry.gridColumns*entry.gridRows);assert.equal(new Set(entry.colourCells.map(c=>c.row+':'+c.col)).size,entry.colourCells.length);
    for(const cell of entry.colourCells){const [u,v,cw,ch]=cell.rectangleWorld;assert.equal(cw,metre/2);assert.equal(ch,metre/2);assert.ok(u>=x&&v>=y&&u+cw<=x+w&&v+ch<=y+h);assert.equal(intersectsProtectedOriginalPath(cell.rectangleWorld,path,entry.protectedPathHalfWorld),false);assert.ok(design.profile.palette[cell.paletteIndex]);}
   }
   await page.locator('#engine-microspace-design').uncheck();await page.locator('#alternatives-load').click();await wait();
   const chosen=survey.blocks.find(b=>b.microspace.sample)??survey.blocks.find(b=>b.axes.some(a=>a.possibleNarrowRuns.length))??survey.blocks[0];
   await page.locator('[data-alternative-block="'+chosen.blockKey+'"]').focus();await page.locator('[data-alternative-block="'+chosen.blockKey+'"]').press('Enter');
   const base=await draw();assert.equal(base.metrics.reviewOverlay.microspaceColourDesign,null);if(chosen.microspace.sample){const [x,y,w,h]=chosen.microspace.sample.originalRectangleWorld;assert.deepEqual(base.metrics.focus.point,[x+w/2,y+h/2]);assert.equal(base.metrics.focus.kind,'verified-source-microspace-centre');assert.equal(base.metrics.focus.sourceSampleId,chosen.microspace.sample.id);}else assert.equal(base.metrics.focus.kind,'source-block-centre-microspace-unavailable');
   await page.locator('#engine-microspace-design').check();assert.equal(await page.locator('#engine-candidate canvas').count(),0);
   const styled=await draw(),m=styled.metrics,micro=m.reviewOverlay.microspaceColourDesign;
   assert.equal(styled.pictures[0],base.pictures[0]);assert.deepEqual(m.focus,base.metrics.focus);assert.equal(m.identicalHitFaces,true);assert.equal(m.unchangedSourceGeometry,true);assert.equal(m.actualTreePlacements,0);assert.equal(micro.actualPlacements,0);assert.equal(micro.actualNetWalkingWidthM,null);
   assert.equal(micro.sourceSamples,design.sourceSamples);assert.equal(micro.colourCells,design.colourCells);assert.equal(micro.colourAreaM2,design.colourAreaM2);assert.equal(micro.protectedCells,design.protectedCells);
   if(design.entries.length){assert.equal(micro.profileId,design.profile.id);assert.notEqual(styled.pictures[1],base.pictures[1]);}
   else{assert.equal(micro.profileId,null);assert.deepEqual(styled.pictures,base.pictures);}
   if(process.env.XL_MAP_F_MICROSPACE_SCREENSHOT&&design.entries.length)await page.locator('#engine-candidate').screenshot({path:process.env.XL_MAP_F_MICROSPACE_SCREENSHOT+'-'+d.districtId+'.png'});
   rows.push({districtId:d.districtId,blockKey:m.blockKey,profile:micro.profileId,sourceSamples:design.sourceSamples,colourCells:micro.colourCells,colourAreaM2:micro.colourAreaM2,protectedCells:micro.protectedCells,pixelChanges:m.pixels.changed,basePixels:base.metrics.pixels.changed,hitFaces:m.hitFaces,focus:m.focus,comparisonMs:m.comparisonTotalMs});
   if(d===initial.districts[1]){
    await page.locator('#engine-review-visible').uncheck();const hidden=await draw();assert.equal(hidden.metrics.reviewOverlay,null);assert.equal(hidden.metrics.pixels.changed,0);assert.equal(hidden.pictures[0],hidden.pictures[1]);assert.equal(hidden.pictures[0],styled.pictures[0]);
    await page.locator('#engine-review-visible').check();const again=await draw();assert.deepEqual(again.pictures,styled.pictures);
    await page.locator('#engine-mode').selectOption('stage');assert.equal(await page.locator('#engine-microspace-design').isDisabled(),true);const stage=await draw();assert.equal(stage.metrics.reviewOverlay,null);assert.equal(stage.metrics.pixels.changed,0);assert.equal(stage.metrics.focus.kind,'source-block-centre');assert.equal(stage.pictures[0],stage.pictures[1]);
    await page.locator('#engine-mode').selectOption('survey');
   }
  }
  assert.equal(rows.reduce((n,r)=>n+r.sourceSamples,0),21);assert.equal(new Set(profiles).size,4);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#engine-angle').selectOption('90');await page.locator('#engine-scale').selectOption('.45');const alternate=await draw();assert.equal(alternate.metrics.identicalHitFaces,true);
  await page.route('**/f-draft/alternatives?*',async route=>{const r=await route.fetch(),v=await r.json();v.survey.microspaceDesign.entries[0].colourCells[0].rectangleWorld[0]+=1;const {surveyDigest,...body}=v.survey;v.survey.surveyDigest=hash(body);await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v)});},{times:1});
  await page.locator('#engine-load').click();await wait();assert.equal(await page.locator('#engine-candidate canvas').count(),0);assert.ok((await page.locator('#status').textContent()).includes('original microspace design differs'));
  const valid=await draw();assert.equal(valid.metrics.reusedSourceResources,false);assert.deepEqual(valid.pictures,alternate.pictures);
  allowed=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  allowed=true;const state=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(state.reference,initial.reference);assert.equal(state.snapshotDigest,initial.snapshotDigest);assert.equal(state.districts.reduce((n,d)=>n+d.visualCount,0),762);assert.ok(!scopes.includes('a-stage'));assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chromium:await browser.version(),rows,designTotalAreaM2:rows.reduce((n,r)=>n+r.colourAreaM2,0),actualPlacements:0,stageExtraDesignAbsent:true,sourceReferenceUnchanged:true}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
