// Real original model/streets, A scope and browser visual comparison.
// No canvas/game serving route or formal map write.
import test from 'node:test';import assert from 'node:assert/strict';
import {createRequire} from 'node:module';import {existsSync} from 'node:fs';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
import {buildPublicSpaceReview} from './xl-map-02-f-public-space.mjs';
import {createVisualLayerPackage} from './xl-map-02-f-visual-layer.mjs';
import {buildFFrontageReview} from './xl-map-02-f-frontage.mjs';
import {expand} from '../../site/city2d-roam.js';import {region,simulate} from '../../site/city2d-region.js';import {buildingSolid} from '../../site/city2d-perspective.js';import {metre} from '../../site/city2d-grid.js';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
test('six distinct source-grounded facade and section previews, real selected-district HTTP and Chromium',async()=>{
 const review=buildPublicSpaceReview({a,b,aBoundary,aObjects}),pack=createVisualLayerPackage({a,b}),world=expand(region(simulate(0)),0,()=>{});
 const original=buildFFrontageReview({world,review,pack});
 assert.equal(original.rows.length,6);assert.equal(new Set(original.rows.map(r=>r.design.pattern)).size,6);
 assert.equal(original.rows.reduce((n,r)=>n+r.facades.length,0),126);assert.equal(original.rows.reduce((n,r)=>n+r.sections.length,0),18);
 let paintLinks=0,modelConflicts=0,groupCount=0,gapCount=0,overlapCount=0,referenceRoads=[],referenceBuildings=[],referenceSites=[];
 for(const row of original.rows){
  const r=review.rows.find(x=>x.districtId===row.districtId),layer=pack.layers.find(x=>x.districtId===row.districtId);
  assert.equal(row.geometryChanged,false);assert.equal(row.formalActivationEligible,false);
  const ref=row.nanjingScale;assert.equal(ref.scope,'reported-nanjing-case-numeric-comparison-only');assert.equal(ref.physicalChanged,false);assert.equal(ref.reportedReferenceCurveRadiusM,null);assert.equal(ref.reportedReferenceTreeSpacingM,null);
  assert.equal(ref.roads.length,row.sections.length);assert.equal(ref.buildings.length,row.facades.length);assert.equal(ref.sites.length,r.candidates.length);assert.equal(ref.references.length,4);
  for(const x of ref.references){assert.ok(['nanjing.gov.cn','www.nanjing.gov.cn','cgj.nanjing.gov.cn'].includes(new URL(x.url).hostname));assert.match(x.published,/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/);}
  for(const x of ref.roads){const source=row.sections.find(s=>s.segmentId===x.id);assert.equal(x.sourceRoadWidthM,source.roadWidthM);assert.equal(x.sourceFootwayNegativeM,source.footwayWidthM.negative);assert.equal(x.sourceFootwayPositiveM,source.footwayWidthM.positive);
   const sum=[x.sourceRoadWidthM,x.sourceFootwayNegativeM,x.sourceFootwayPositiveM];assert.equal(x.knownComponentSumM,sum.every(Number.isFinite)?Math.round(sum.reduce((a,b)=>a+b,0)*1000)/1000:null);
   assert.equal(x.originalFullStreetWidthM,null);assert.equal(x.lawfulRightOfWayM,null);assert.equal(x.equivalentStreetWidth,false);assert.equal(x.physicalWidthChanged,false);assert.deepEqual(x.referenceCases.map(c=>c.rangeM),[[7,8],[10,10]]);}
  for(const x of ref.buildings){const f=row.facades.find(y=>y.id===x.id);assert.equal(x.modelLevels,f.sourceModelLevels);assert.equal(x.rawLotLevels,f.sourceLotLevels);assert.equal(x.actualBuildingStoreys,null);assert.equal(x.smallCommercialScaleEquivalence,null);assert.deepEqual(x.referenceStoreys,[4,5]);if(f.modelFloorConflict)assert.equal(x.levelBasis,'model-and-source-lot-conflict');}
  for(const x of ref.sites){const p=r.candidates.find(c=>c.id===x.id);assert.deepEqual(x.sourceGroundRectangle,p.groundRectangle);assert.equal(x.originalSampleAreaM2,p.groundAreaM2);assert.equal(x.legalPublicSpaceAreaM2,null);assert.equal(x.formalPlacementEligible,false);assert.deepEqual(x.referenceAreaM2,[10,15]);}
  referenceRoads.push(...ref.roads);referenceBuildings.push(...ref.buildings);referenceSites.push(...ref.sites);

  for(const f of row.facades){
   const g=r.geometryBlocks.find(x=>x.key===f.blockKey),lot=g.lots.find(l=>l.id===f.id),tile=world.at(g.x+420,g.y+220),raw=tile.lots.find(l=>l.plotId===f.id),solid=buildingSolid(tile,raw);
   assert.deepEqual(f.sourceFootprintWorld,[solid.x,solid.y,solid.width,solid.depth]);assert.deepEqual(f.sourceDoorWorld,lot.door);assert.equal(f.sourceModelLevels,solid.levels);
   assert.equal(f.actualHeight,null);assert.equal(f.legalSetback,null);assert.equal(f.formalPlacementEligible,false);
   assert.ok(f.existingVisualSegmentIds.every(id=>layer.segments.some(s=>s.id===id)));assert.ok(f.existingVisualPavingIds.every(id=>layer.objects.some(o=>o.id===id&&o.kind==='paving-visual-only')));
   paintLinks+=f.existingVisualPavingIds.length;if(f.modelFloorConflict)modelConflicts++;
  }
  assert.ok(row.streetGroups.length>0);
  for(const g of row.streetGroups){
   groupCount++;gapCount+=g.gaps.length;if(g.projectionOverlap)overlapCount++;
   assert.equal(g.walkContinuity,null);assert.equal(g.physicalChange,false);assert.ok(g.members.length>=2);
   let frontier=g.startWorld,priorStart=g.startWorld;
   const gaps=[];
   for(const m of g.members){const f=row.facades.find(f=>f.id===m.id),i=g.axis==='horizontal'?0:1;
    assert.equal(f.blockKey,g.blockKey);assert.equal(f.facing,g.facing);assert.equal(f.sourceGeometryDigest,g.sourceGeometryDigest);
    const [start,end]=m.worldRange;assert.equal(start,f.sourceFootprintWorld[i]);assert.equal(end,start+f.sourceFootprintWorld[i+2]);assert.ok(start>=priorStart);priorStart=start;
    assert.equal(m.offsetM,Math.round((start-g.startWorld)/metre*1000)/1000);assert.equal(m.widthM,f.frontWidthM);
    assert.equal(m.overlapsPreviousProjection,start<frontier);if(start>frontier)gaps.push([frontier,start]);frontier=Math.max(frontier,end);
   }
   assert.deepEqual(g.gaps.map(d=>d.worldRange),gaps);assert.equal(g.endWorld,frontier);assert.equal(g.lengthM,Math.round((frontier-g.startWorld)/metre*1000)/1000);
  }
  for(const s of row.sections){const plan=layer.segments.find(x=>x.id===s.segmentId);assert.equal(s.visualStripWidthM,plan.reservedVisualStripM);assert.ok(s.footwayWidthM[s.visualStripSide]>=s.visualStripWidthM);assert.equal(s.candidatePhysicalRoadWidthChanged,false);}
 }
 assert.ok(paintLinks>0);assert.ok(modelConflicts>0);assert.equal(referenceRoads.length,18);assert.equal(referenceBuildings.length,126);assert.equal(referenceSites.length,11);
 let allowed=true,blockedDistrict=null;const calls=[],token='F-frontage-local-fixture',headers={authorization:'Bearer '+token};
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{calls.push(scope.kind);return allowed&&req.headers.get('authorization')===headers.authorization&&!(scope.kind==='geometry-read'&&scope.districtId===blockedDistrict);}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port,state=await (await fetch(origin+'/f-draft/state',{headers})).json();
  const path=(d,kind='frontage')=>origin+'/f-draft/'+kind+'?'+new URLSearchParams({districtId:d.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:d.layerDigest});
  const sizes=[];let firstETag;
  for(const d of state.districts){
   const index=await (await fetch(path(d,'geometry'),{headers})).json();assert.ok(!index.frontage&&!index.publicScene.frontage);
   const res=await fetch(path(d),{headers});assert.equal(res.status,200);const etag=res.headers.get('etag'),raw=await res.text(),v=JSON.parse(raw);sizes.push(Buffer.byteLength(raw));
   assert.deepEqual(v.frontage,original.rows.find(r=>r.districtId===d.districtId));assert.equal(v.activationEligible,false);
   assert.equal((await fetch(path(d),{headers:{...headers,'if-none-match':etag}})).status,304);if(!firstETag)firstETag=etag;
   assert.equal((await fetch(path(d).replace(d.layerDigest,'0'.repeat(64)),{headers})).status,409);
  }
  const first=state.districts[0];allowed=false;const revoked=await fetch(path(first),{headers:{...headers,'if-none-match':firstETag}});assert.equal(revoked.status,403);assert.equal(revoked.headers.get('etag'),null);allowed=true;
  blockedDistrict=state.districts[1].districtId;assert.equal((await fetch(path(state.districts[1]),{headers})).status,403);blockedDistrict=null;
  if(process.env.CHROMIUM_PATH&&existsSync(process.env.CHROMIUM_PATH)){
   const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
   const page=await browser.newPage({viewport:{width:1200,height:900}});const errors=[],responses=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/f-draft/frontage?'))responses.push(r.status());});
   await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();
   const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
   for(const d of state.districts){
    await page.locator('#district').selectOption(d.districtId);await wait();assert.equal(await page.locator('#frontage-original [data-facade-shell]').count(),0);
    await page.locator('#frontage-load').click();await wait();const r=original.rows.find(x=>x.districtId===d.districtId);
    assert.equal(await page.locator('#frontage-building option').count(),r.facades.length);assert.equal(await page.locator('#frontage-section option').count(),3);
    const originalShell=page.locator('#frontage-original [data-facade-shell]'),candidateShell=page.locator('#frontage-candidate [data-facade-shell]');
    for(const k of ['x','y','width','height'])assert.equal(await originalShell.getAttribute(k),await candidateShell.getAttribute(k));
    assert.ok(await page.locator('#frontage-candidate [data-painted-band]').count()>0);assert.equal(await page.locator('#frontage-original [data-painted-band]').count(),0);
    const roads=page.locator('#frontage-section-svg [data-section-road]');assert.equal(await roads.count(),2);assert.equal(await roads.nth(0).getAttribute('width'),await roads.nth(1).getAttribute('width'));
    assert.equal(await page.locator('#frontage-section-svg [data-existing-visual-strip]').getAttribute('width'),'1');
    const sections=await page.locator('#frontage-section option').evaluateAll(ns=>ns.map(n=>n.value));
    await page.locator('#frontage-section').selectOption(sections.at(-1));assert.equal(await roads.nth(0).getAttribute('width'),await roads.nth(1).getAttribute('width'));
    assert.ok((await page.locator('#frontage-details').textContent()).includes(r.design.zh));
    const sId=await page.locator('#frontage-section').inputValue(),sourceRoad=r.nanjingScale.roads.find(x=>x.id===sId);
    const roadBar=page.locator('#reference-road [data-scale-kind="original"]').first();assert.equal(await roadBar.getAttribute('data-measure-hi'),String(sourceRoad.sourceRoadWidthM));
    const refBars=page.locator('#reference-road [data-scale-kind="reference"]');assert.equal(await refBars.count(),2);assert.equal(await refBars.nth(0).getAttribute('data-measure-lo'),'7');assert.equal(await refBars.nth(0).getAttribute('data-measure-hi'),'8');assert.equal(await refBars.nth(1).getAttribute('data-measure-hi'),'10');
    const nodeId=await page.locator('#scene-node').inputValue(),sourceNode=r.nanjingScale.sites.find(n=>n.id===nodeId);if(sourceNode){assert.equal(await page.locator('#reference-space [data-scale-kind="original"]').getAttribute('data-measure-hi'),String(sourceNode.originalSampleAreaM2));assert.equal(await page.locator('#reference-space [data-scale-kind="reference"]').getAttribute('data-measure-lo'),'10');}
    assert.equal(await page.locator('#reference-sources a').count(),4);assert.ok((await page.locator('#reference-details').textContent()).includes('原全街幅与法定红线未知'));
    assert.equal(await page.locator('#frontage-group option').count(),r.streetGroups.length+1);
    const g=r.streetGroups[0];await page.locator('#frontage-group').selectOption(g.id);
    const groupA=page.locator('#frontage-group-original'),groupB=page.locator('#frontage-group-candidate');
    assert.equal(await groupA.getAttribute('viewBox'),await groupB.getAttribute('viewBox'));
    const read=group=>group.locator('[data-street-source]').evaluateAll(ns=>ns.map(n=>[n.getAttribute('data-street-source'),n.getAttribute('transform'),n.getAttribute('data-offset-m'),n.getAttribute('data-width-m')]));
    const expected=await read(groupA);assert.deepEqual(expected,await read(groupB));assert.equal(expected.length,g.members.length);
    assert.deepEqual(expected.map(x=>x[0]),g.members.map(m=>m.id));
    assert.equal(await groupA.locator('[data-source-gap]').count(),g.gaps.length);
    assert.equal(await groupB.locator('[data-street-selected]').count(),1);
    await page.locator('#frontage-building').selectOption(g.members.at(-1).id);assert.equal(await page.locator('#frontage-group').inputValue(),g.id);
    assert.ok((await page.locator('#frontage-group-details').textContent()).includes('不是通行许可'));
   }
   await page.locator('#district').selectOption(first.districtId);await wait();await page.locator('#frontage-load').click();await wait();
   await page.locator('#frontage-building').selectOption('road-642009408');assert.ok((await page.locator('#frontage-details').textContent()).includes('模型层与原记录冲突'));assert.ok((await page.locator('#reference-details').textContent()).includes('model-and-source-lot-conflict'));assert.equal(await page.locator('#reference-building [data-scale-kind="reference"]').getAttribute('data-measure-lo'),'4');assert.equal(await page.locator('#reference-building [data-scale-kind="reference"]').getAttribute('data-measure-hi'),'5');
   const orig=page.locator('#frontage-original [data-facade-door]'),cand=page.locator('#frontage-candidate [data-facade-door]');assert.equal(await orig.getAttribute('cx'),await cand.getAttribute('cx'));
   await page.locator('#facade0').fill('#234567');assert.equal(await page.locator('#frontage-candidate [data-facade-shell]').getAttribute('fill'),'#234567');assert.notEqual(await page.locator('#frontage-original [data-facade-shell]').getAttribute('fill'),'#234567');assert.ok(!calls.includes('a-stage'));
   await page.locator('#frontage-load').click();await wait();assert.ok(responses.includes(304));
   await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.route('**/f-draft/frontage?*',async route=>{const res=await route.fetch({headers:{...route.request().headers(),'if-none-match':''}}),value=await res.json();value.frontage.streetGroups[0].members[0].offsetM+=1;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});},{times:1});
   await page.locator('#frontage-load').click();await wait();assert.equal(await page.locator('#frontage-candidate [data-facade-shell]').count(),0);assert.equal(await page.locator('#frontage-group-candidate [data-street-source]').count(),0);assert.ok((await page.locator('#frontage-details').textContent()).includes('立面源摘要或版本不符'));
   await page.locator('#frontage-load').click();await wait();assert.equal(await page.locator('#frontage-candidate [data-facade-shell]').count(),1);
   blockedDistrict=first.districtId;await page.locator('#frontage-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#frontage-candidate [data-facade-shell]').count(),0);assert.equal(await page.locator('#current [data-block]').count(),0);blockedDistrict=null;
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({chromium:await browser.version(),responseStatuses:responses,paintLinks,modelConflicts,groupCount,gapCount,overlapCount,sizes,referenceRoads:referenceRoads.map(x=>[x.id,x.sourceRoadWidthM,x.knownComponentSumM,...x.referenceCases.map(c=>c.numericRelation)]),referenceBuildingTotals:Object.fromEntries([...new Set(referenceBuildings.map(x=>x.levelBasis))].map(k=>[k,referenceBuildings.filter(x=>x.levelBasis===k).length])),referenceSites:referenceSites.map(x=>[x.id,x.originalSampleAreaM2,x.numericRelation])}));
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
