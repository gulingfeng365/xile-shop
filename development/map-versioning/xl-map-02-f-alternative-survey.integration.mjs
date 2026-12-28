// Actual source-only search: all 54 original F sample blocks, actual A strict
// district locator and original B local road-edge proofs, no stage or writes.
import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';import {roadCross} from './xl-map-02-f-frontage.mjs';
import {inspectOriginalOpenGroundExclusions} from './xl-map-02-f-occupancy.mjs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {layout,onRoad,pedestrianRoadPlace,localFootwaySpan} from '../../site/city2d-streets.js';import {blocker} from '../../site/city2d-geometry.js';import {metre} from '../../site/city2d-grid.js';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p+'.json',import.meta.url)));
test('actual alternative width and open ground survey for all F source blocks with original owner evidence, Chromium',async()=>{
 const token='F-original-alternatives-fixture',headers={authorization:'Bearer '+token},scopes=[];let allowed=true;
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return allowed&&req.headers.get('authorization')===headers.authorization;}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port,start=await (await fetch(origin+'/f-draft/state',{headers})).json(),world=b.createAccessMap();
  const manifest=a.createMapManifest({regions:read('regions'),boundaries:JSON.parse(readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url))),spatialIndex:read('spatial-index'),ruralIndex:ruralDistrictShards,revision:start.aPin.sourceRevision});
  assert.equal(manifest.manifestDigest,start.aPin.manifestDigest);const boundary=aBoundary.createCandidateBoundaryLocator(manifest);
  const path=(d,kind='alternatives')=>origin+'/f-draft/'+kind+'?'+new URLSearchParams({districtId:d.districtId,reference:start.reference,snapshotDigest:start.snapshotDigest,packageDigest:start.packageDigest,layerDigest:d.layerDigest});
  const rows=[],sizes=[];for(const d of start.districts){
   const selectedSource=await (await fetch(path(d,'geometry'),{headers})).json(),original=selectedSource.sourceGeometry,res=await fetch(path(d),{headers});assert.equal(res.status,200,await res.clone().text());
   const raw=await res.text(),v=JSON.parse(raw),s=v.survey,{surveyDigest,...body}=s;assert.equal(hash(body),surveyDigest);sizes.push(Buffer.byteLength(raw));rows.push(s);
   assert.equal(s.geometryChanged,false);assert.equal(s.activationEligible,false);assert.equal(s.completeOriginalStreetWidthKnown,false);assert.equal(s.blocks.length,9);assert.equal(s.summary.originalReviewSamplesRetained,selectedSource.publicScene.candidates.length);assert.equal(s.summary.centreClearStationCount+s.summary.centreUnverifiedStationCount,s.summary.measuredStationCount);
   for(const block of s.blocks){
    const g=original.blocks.find(x=>x.key===block.blockKey),tile=world.at(g.x+420,g.y+220),geometryBefore=JSON.stringify([tile.boxes,tile.trees]);assert.equal(hash(g),block.sourceGeometryDigest);
    assert.deepEqual(tile.boxes,g.boxes);const proofs=g.lots.map(l=>b.localDoorAccess(world,tile,l.id));
    for(const proof of block.bDoorProofs){const p=proofs.find(p=>p.id===proof.id);assert.equal(p.status,proof.status);assert.deepEqual(p.origin,proof.origin);assert.equal(hash(p),proof.proofDigest);}
    for(const axis of block.axes){
     for(const station of axis.samples){const c=roadCross(tile,axis.axis,station.along);
      if(!c){assert.equal(station.sourceRoadWidthM,null);continue;}
      assert.equal(station.sourceRoadWidthM,c.roadWidthM);assert.equal(station.status,!blocker('street',...station.point,world)&&world.at(...station.point)?.key===tile.key?'source-road-centre-clear-sample':'source-centre-collision-unverified');assert.deepEqual(station.sourceFootwayWidthsM,[c.footways.negative?.widthM??null,c.footways.positive?.widthM??null]);
      assert.equal(station.originalFullStreetWidthM,null);assert.equal(station.lawfulRightOfWayM,null);
     }
     for(const run of axis.possibleNarrowRuns){assert.ok(run.maxKnownCarriagewayM<=10);assert.equal(run.formalPlacementEligible,false);assert.ok(run.end-run.start>=3*metre);for(const link of run.bEdgeLinks){const p=proofs.find(x=>x.id===link.doorId);assert.equal(hash(p),link.proofDigest);assert.deepEqual(link.endpoint,p.path.at(-1));}for(const c of run.compatibleSourceFootways){assert.ok(c.end-c.start>=3*metre);for(const link of c.originalSameSideEdges){assert.equal(link.side,c.side);assert.ok(link.alongWorldUnits>=c.start&&link.alongWorldUnits<=c.end);assert.ok(run.bEdgeLinks.some(x=>x.proofDigest===link.proofDigest));}}assert.equal(run.status==='source-narrow-carriageway-and-original-edge-visual-review-only',run.compatibleSourceFootways.some(c=>c.originalSameSideEdges.length>0));}
    }
    const micro=block.microspace.sample;if(micro){
     assert.ok(micro.sourceAreaM2>=10&&micro.sourceAreaM2<=15);assert.equal(micro.formalOwnership,null);assert.equal(micro.formalPlacementEligible,false);assert.equal(micro.activationEligible,false);assert.equal(micro.notAdditiveToPriorSourceSamples,true);const overlap=selectedSource.publicScene.candidates.filter(c=>{const a=c.groundRectangle,b=micro.originalRectangleWorld;return c.blockKey===g.key&&Math.max(a[0],b[0])<Math.min(a[0]+a[2],b[0]+b[2])&&Math.max(a[1],b[1])<Math.min(a[1]+a[3],b[1]+b[3]);}).map(c=>c.id);assert.deepEqual(micro.overlappingOriginalReviewIDs,overlap);
     assert.equal(boundary.checkRectangle({rectangle:micro.originalRectangleWorld,declaredDistricts:[d.districtId]}).strictContainmentVerified,true);
     const [x,y,w,h]=micro.originalRectangleWorld,r=[x-tile.x,y-tile.y,w,h];assert.deepEqual(inspectOriginalOpenGroundExclusions(tile,g,r,proofs),[]);
     for(let u=x;u<=x+w;u+=metre/2)for(let v=y;v<=y+h;v+=metre/2){
      assert.equal(world.at(u,v).key,tile.key);assert.equal(!!blocker('street',u,v,world,true),false);assert.equal(onRoad(tile,u,v),false);assert.equal(!!pedestrianRoadPlace(tile,u,v),false);
      for(const axis of ['horizontal','vertical'])for(const side of [-1,1]){const along=axis==='horizontal'?u-tile.x:v-tile.y,cross=axis==='horizontal'?v-tile.y:u-tile.x,span=localFootwaySpan(tile,axis,along,side);assert.ok(!span||cross<span[0]||cross>span[1]);}
     }
     assert.equal(proofs.find(p=>p.id===micro.sourceServiceDoorId).status,'local-road-edge');assert.deepEqual(micro.sourceDoorPath.path.at(-1),g.lots.find(l=>l.id===micro.sourceServiceDoorId).door);
    }
    assert.equal(JSON.stringify([tile.boxes,tile.trees]),geometryBefore);
   }
  }
  assert.equal(rows.reduce((n,r)=>n+r.blocks.length,0),54);assert.equal(start.districts.reduce((n,r)=>n+r.visualCount,0),762);
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
  for(const r of rows){
   await page.locator('#district').selectOption(r.districtId);await wait();assert.equal(await page.locator('#alternatives-map [data-alternative-station]').count(),0);
   await page.locator('#alternatives-load').click();await wait();
   assert.equal(await page.locator('#alternatives-map [data-alternative-station]').count(),r.summary.sourceStations,await page.locator('#status').textContent());assert.equal(await page.locator('#alternatives-map [data-source-microspace]').count(),r.summary.originalMicrospaceSamples);assert.ok((await page.locator('#alternatives-summary').textContent()).includes('完整街幅未知'));
   const selected=r.blocks.find(b=>b.microspace.sample)??r.blocks[0];const cell=page.locator('[data-alternative-block="'+selected.blockKey+'"]');await cell.focus();await cell.press('Enter');assert.ok((await page.locator('#alternatives-details').textContent()).includes(String(selected.blockKey)));
   await page.locator('#engine-load').click();await wait();const m=JSON.parse(await page.locator('#engine-details').textContent());assert.equal(m.blockKey,selected.blockKey);assert.equal(m.identicalHitFaces,true);assert.equal(m.unchangedSourceGeometry,true);assert.equal(m.actualTreePlacements,0);
  }
  await page.route('**/f-draft/alternatives?*',async route=>{const r=await route.fetch(),v=await r.json();v.survey.blocks[0].axes[0].samples[0].sourceRoadWidthM=1;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v)});},{times:1});
  await page.locator('#alternatives-load').click();await wait();assert.equal(await page.locator('#alternatives-map [data-alternative-station]').count(),0);assert.ok((await page.locator('#status').textContent()).includes('原备选调查摘要/版本不符'));
  await page.locator('#alternatives-load').click();await wait();assert.ok(await page.locator('#alternatives-map [data-alternative-station]').count()>0);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal((await fetch(path(start.districts[0]).replace(start.districts[0].layerDigest,'0'.repeat(64)),{headers})).status,409);
  assert.equal((await (await fetch(origin+'/f-draft/state',{headers})).json()).reference,start.reference);assert.ok(!scopes.includes('a-stage'));
  allowed=false;await page.locator('#alternatives-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#alternatives-map [data-alternative-station]').count(),0);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({chromium:await browser.version(),sizes,rows:rows.map(r=>({districtId:r.districtId,summary:r.summary,microspace:r.blocks.filter(b=>b.microspace.sample).map(b=>({blockKey:b.blockKey,areaM2:b.microspace.sample.sourceAreaM2,sourceDoor:b.microspace.sample.sourceServiceDoorId,pathM:b.microspace.sample.sourceDoorPath.distanceM,overlap:b.microspace.sample.overlappingOriginalReviewIDs})),narrowRuns:r.blocks.flatMap(b=>b.axes.flatMap(a=>a.possibleNarrowRuns.map(v=>({blockKey:b.blockKey,axis:a.axis,start:v.start,end:v.end,minWidth:v.minKnownCarriagewayM,maxWidth:v.maxKnownCarriagewayM,status:v.status,edgeIds:v.bEdgeLinks.map(e=>e.doorId),footways:v.compatibleSourceFootways.map(c=>({side:c.side,start:c.start,end:c.end,linkedDoorIDs:c.originalSameSideEdges.map(e=>e.doorId)}))})))),statuses:r.blocks.map(b=>b.microspace.status)}))}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
