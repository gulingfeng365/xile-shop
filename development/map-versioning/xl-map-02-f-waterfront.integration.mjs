import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('all six districts original water model/river catalogue public source comparison, no assumed shore/bridge',async()=>{
 let allowed=true,scopes=[];const token='F-waterfront-fixture-token',headers={authorization:'Bearer '+token};
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return allowed&&req.headers.get('authorization')===headers.authorization;}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port,initial=await (await fetch(origin+'/f-draft/state',{headers})).json();
  const path=d=>origin+'/f-draft/waterfront?'+new URLSearchParams({districtId:d.districtId,reference:initial.reference,snapshotDigest:initial.snapshotDigest,packageDigest:initial.packageDigest,layerDigest:d.layerDigest});
  const observation=JSON.parse(readFileSync(new URL('./xl-map-02-f-waterfront-source-observation.json',import.meta.url)));assert.equal(observation.sourceRevision,initial.aPin.sourceRevision);const data=[],expected=[[348,2952,216,3168,2],[0,0,882,882,1],[246,2213,864,3077,1],[0,0,657,657,1],[102,843,765,1601,1],[203,1726,540,2263,1]];
  for(const [i,d] of initial.districts.entries()){
   const r=await fetch(path(d),{headers});assert.equal(r.status,200,await r.clone().text());const v=(await r.json()).waterfront,{waterfrontDigest,...body}=v;assert.equal(hash(body),waterfrontDigest);const fixed=observation.districts[i];assert.equal(fixed.district,d.districtId);assert.equal(waterfrontDigest,fixed.waterfrontDigest);
   const m=v.summary;assert.deepEqual([m.cataloguePointOccurrences,m.originalCatalogueNeighbourTiles,m.originalSettlementNeighbourTiles,m.originalUniqueSourceTiles,v.witnesses.length],expected[i]);
   assert.equal(m.waterFeatureFlaggedTiles,0);assert.equal(m.sourceWaterCollisionPoints,0);assert.equal(m.verifiedContinuousShoreline,0);assert.equal(m.verifiedOppositeBankConnections,0);assert.equal(v.actualWaterExtent,null);
   for(const w of v.witnesses){assert.equal(hash(w.source),w.sourceDigest);assert.equal(w.source.originalWaterFeatureFlag,false);assert.equal(w.originalShoreline,null);assert.equal(w.verifiedOppositeBankLink,null);assert.equal(w.pointEvidence.sourceRoad,true);assert.equal(w.pointEvidence.collision,null);if(w.riverId){assert.equal(w.source.landscape,'wetland');assert.ok(w.directoryDirectionSegment);}else assert.equal(w.directoryDirectionSegment,null);}
   const cached=await fetch(path(d),{headers:{...headers,'if-none-match':r.headers.get('etag')}});assert.equal(cached.status,304);data.push(v);
  }
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();const read=async()=>{await wait();assert.equal(await page.locator('#waterfront-source canvas').count(),1,await page.locator('#status').textContent());return {m:JSON.parse(await page.locator('#waterfront-render-details').textContent()),pictures:await page.evaluate(()=>['waterfront-source','waterfront-candidate'].map(id=>document.getElementById(id).querySelector('canvas').toDataURL()))};};
  const renderRows=[];
  for(const [i,d] of initial.districts.entries()){
   await page.locator('#district').selectOption(d.districtId);await wait();assert.equal(await page.locator('#waterfront-source canvas').count(),0);await page.locator('#waterfront-load').click();let v=await read();
   for(const [j,w] of data[i].witnesses.entries()){
    if(j>0){await page.locator('#waterfront-witness').selectOption(String(w.tileKey));v=await read();}
    assert.equal(v.m.blockKey,w.tileKey);assert.equal(v.m.sourceWaterFeatureFlag,false);assert.equal(v.m.sourceRoad,true);assert.equal(v.m.originalSourceUnchanged,true);assert.equal(v.m.identicalHitFaces,true);assert.equal(v.m.actualNewWaterOrBridge,0);assert.equal(v.m.shownDirectoryMarker,!!w.riverId);
    if(w.riverId)assert.ok(v.m.pixels.changed>0);else assert.equal(v.pictures[0],v.pictures[1]);renderRows.push({districtId:d.districtId,...v.m});
    if(w.riverId){await page.locator('#waterfront-directory').uncheck();const hidden=await read();assert.equal(hidden.m.pixels.changed,0);assert.equal(hidden.pictures[0],v.pictures[0]);assert.equal(hidden.pictures[1],v.pictures[0]);await page.locator('#waterfront-directory').check();assert.deepEqual((await read()).pictures,v.pictures);}
   }
  }
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const last=await read();await page.route('**/f-draft/waterfront?*',async route=>{const r=await route.fetch(),q=await r.json();q.waterfront.witnesses[0].source.flags.canal=true;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(q)});},{times:1});await page.locator('#waterfront-load').click();await wait();assert.equal(await page.locator('#waterfront-source canvas').count(),0);assert.ok((await page.locator('#status').textContent()).includes('原滨水证据摘要/版本不符'));
  await page.locator('#waterfront-load').click();assert.deepEqual((await read()).pictures,last.pictures);
  allowed=false;await page.locator('#waterfront-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('#waterfront-source canvas').count(),0);const forbidden=await fetch(path(initial.districts[5]),{headers});assert.equal(forbidden.status,403);assert.equal(forbidden.headers.get('etag'),null);allowed=true;
  const after=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(after.reference,initial.reference);assert.equal(after.snapshotDigest,initial.snapshotDigest);assert.ok(!scopes.includes('a-stage'));assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chromium:await browser.version(),rows:data.map(v=>({district:v.districtId,...v.summary,witnesses:v.witnesses.map(w=>({block:w.tileKey,river:w.riverId}))})),renderRows,sourceRefsUnchanged:true}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
