// Real original 54 selected-source block cameras; public design overview is
// not a directory of formal addresses, ownership or traversable routes.
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
test('public overview to each of 54 source block cameras and inverse selection, no unknown placement',async()=>{
 const token='F-nav-local-fixture',headers={authorization:'Bearer '+token},scopes=[];let allowed=true;
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,scope)=>{scopes.push(scope.kind);return allowed&&req.headers.get('authorization')===headers.authorization;}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const origin='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:1200,height:900}}),reads=[],errors=[];page.on('pageerror',x=>errors.push(x.message));page.on('request',r=>reads.push(r.url()));
  await page.goto(origin);assert.equal(reads.filter(x=>x.includes('design-overview')).length,0);
  const shell=JSON.parse(await page.locator('#draft-data').textContent());assert.equal(shell.navigator,undefined);assert.match(shell.navigatorDigest,/^[0-9a-f]{64}$/);assert.equal(await page.locator('[data-local-engine-block]').count(),0);
  await page.route('**/f-engine/design-overview.json',async route=>{const res=await route.fetch(),v=await res.json();v.districts[0].settlements[0].point[0]+=1;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v)});},{times:1});
  await page.locator('#engine-navigator-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('原公共概览版本不符'));assert.equal(await page.locator('[data-navigator-centre]').count(),0);
  await page.locator('#engine-navigator-load').click();await page.waitForFunction(()=>document.querySelectorAll('[data-navigator-centre]').length===436);
  const navResp=await fetch(origin+'/f-engine/design-overview.json'),raw=await navResp.text(),nav=JSON.parse(raw);
  assert.equal(nav.districts.length,6);assert.equal(nav.scope,'public-design-centres-not-physical-objects');assert.ok(nav.districts.every(d=>!d.blocks&&!d.objects&&!d.doors));
  assert.equal(await page.locator('[data-centre-binding="exact-settlement-binding"]').count(),5);assert.equal(nav.districts.flatMap(d=>d.settlements).filter(s=>s.localBlockKey!==null).length,5);
  const unknown=page.locator('[data-centre-binding="centre-location-only"]').first();await unknown.focus();await unknown.press('Enter');assert.ok((await page.locator('#engine-location-details').textContent()).includes('unknown'));assert.equal(await page.locator('[data-local-engine-block]').count(),0);
  await page.locator('#token').fill(token);await page.locator('#load').click();
  const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
  const initial=await (await fetch(origin+'/f-draft/state',{headers})).json(),views=[];
  for(const d of initial.districts){
   const districtNav=page.locator('[data-navigator-district="'+d.districtId+'"]');await districtNav.focus();await districtNav.press('Enter');await wait();
   assert.equal(await page.locator('#district').inputValue(),d.districtId);assert.equal(await page.locator('[data-authorized-city-block]').count(),9);assert.equal(await page.locator('[data-local-engine-block]').count(),9);
   const q=new URLSearchParams({districtId:d.districtId,reference:initial.reference,snapshotDigest:initial.snapshotDigest,packageDigest:initial.packageDigest,layerDigest:d.layerDigest});
   const data=(await (await fetch(origin+'/f-draft/geometry?'+q,{headers})).json()).sourceGeometry;
   const centre=nav.districts.find(n=>n.id===d.districtId).settlements.find(s=>s.localBlockKey!==null);
   if(centre){const c=page.locator('[data-navigator-centre="'+centre.id+'"]');await c.focus();await c.press('Enter');assert.equal(await page.locator('[data-selected-engine-block]').getAttribute('data-local-engine-block'),String(centre.localBlockKey));}
   for(const b of data.blocks){
    const cell=page.locator('[data-local-engine-block="'+b.key+'"]');await cell.focus();await cell.press('Enter');
    assert.equal(await cell.getAttribute('data-selected-engine-block'),'true');assert.equal(await page.locator('[data-selected-city-block]').getAttribute('data-authorized-city-block'),String(b.key));
    await page.locator('#engine-load').click();await wait();const m=JSON.parse(await page.locator('#engine-details').textContent());
    assert.equal(m.blockKey,b.key);assert.equal(m.x,b.x+420);assert.equal(m.y,b.y+280);assert.equal(m.identicalHitFaces,true);assert.equal(m.unchangedSourceGeometry,true);assert.equal(m.actualTreePlacements,0);assert.equal(m.pixels.alphaChanges,0);assert.ok(m.hitFaces>0);
    assert.equal(await page.locator('#engine-block').inputValue(),String(b.key));views.push({districtId:d.districtId,...m});
   }
   const other=data.blocks[0].key;await page.locator('#engine-block').selectOption(String(other));assert.equal(await page.locator('[data-selected-engine-block]').getAttribute('data-local-engine-block'),String(other));assert.equal(await page.locator('#engine-candidate canvas').count(),0);
  }
  assert.equal(views.length,54);assert.equal(new Set(views.map(v=>v.blockKey)).size,54);
  const previous=await page.locator('#engine-block').inputValue(),before=reads.length;await unknown.focus();await unknown.press('Enter');assert.equal(await page.locator('#engine-block').inputValue(),previous);assert.equal(reads.length,before);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const current=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(initial.reference,current.reference);assert.ok(!scopes.includes('a-stage'));
  allowed=false;await page.locator('#engine-load').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('forbidden'));assert.equal(await page.locator('[data-authorized-city-block]').count(),0);assert.equal(await page.locator('[data-local-engine-block]').count(),0);assert.equal(await page.locator('[data-navigator-centre]').count(),436);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({chromium:await browser.version(),publicCatalogueBytes:Buffer.byteLength(raw),publicCentreCount:436,boundCentres:5,views:views.map(v=>({districtId:v.districtId,blockKey:v.blockKey,hitFaces:v.hitFaces,pixelChanges:v.pixels.changed,stampCount:v.tintedOriginalStampIds.length,comparisonMs:v.comparisonTotalMs})),sourceReferenceUnchanged:true}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
