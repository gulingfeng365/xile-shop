// Explicit browser regression for local shadow UI, not formal gameplay.
import test from 'node:test';import assert from 'node:assert/strict';
import {createRequire} from 'node:module';import {existsSync} from 'node:fs';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const require=createRequire(import.meta.url);
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,b]=await Promise.all(vars.map(v=>{const url=process.env['XL_MAP_'+v];if(!url)throw Error('explicit owner module required: '+v);return import(url)}));
test('actual Chromium six district scene selection, resize, visual edit, close and rollback',async t=>{
 let chromium;try{({chromium}=require('playwright'));}catch{t.skip('Playwright missing');return}
 const executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();if(!existsSync(executablePath)){t.skip('Chromium executable missing');return}
 const scopes=[],token='fixture-f-browser-01';
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,authorize:(req,s)=>{scopes.push(s.kind);return req.headers.get('authorization')==='Bearer '+token}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1200,height:900}});const errors=[],planResponses=[],pathResponses=[],planTransfers=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/f-draft/scene-plan?')||r.url().includes('/f-draft/scene-paths?')){const type=r.url().includes('/scene-plan?')?'plan':'path';(type==='plan'?planResponses:pathResponses).push(r.status());
   planTransfers.push((async()=>{const bytes=r.status()===304?0:(await r.body()).length;const timing=r.request().timing();return {type,status:r.status(),bytes,ms:timing.responseEnd};})().catch(()=>null));
  }});
  await page.goto(origin);await page.locator('#token').fill(token);
  const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);
  await page.locator('#load').click();await wait();
  const districts=await page.locator('#district option').evaluateAll(ns=>ns.map(n=>n.value));assert.equal(districts.length,6);
  let scenes=0;for(const d of districts){
   await page.locator('#district').selectOption(d);await wait();
   assert.equal(await page.locator('#current [data-block]').count(),9);
   let nodes=await page.locator('#current [data-scene-node]').evaluateAll(n=>n.map(x=>x.getAttribute('data-scene-node')));
   scenes+=nodes.length;
   for(const id of nodes){
    await page.locator('#scene-node').selectOption(id);
    assert.equal(await page.locator('#draft [data-selected-link]').count(),2);
    assert.equal(await page.locator('#current [data-scene-path]').count(),2);
    await page.locator('#scene-route').selectOption('closed-primary');await wait();
    assert.equal(await page.locator('#current [data-scene-path]').count(),0);
    assert.equal(await page.locator('#current [data-hypothetical-closure]').count(),1);
    const alternate=await page.locator('#scene-route option').evaluateAll(ns=>ns.find(n=>n.value.startsWith('alt-')&&n.textContent.includes('original-static-pedestrian-sample'))?.value);
    if(alternate){await page.locator('#scene-route').selectOption(alternate);await wait();assert.equal(await page.locator('#current [data-scene-path]').count(),1);assert.equal(await page.locator('#current [data-alternative-door]').count(),1);}
    const unknown=await page.locator('#scene-route option').evaluateAll(ns=>ns.find(n=>n.value.startsWith('alt-')&&!n.textContent.includes('original-static-pedestrian-sample'))?.value);
    if(unknown){await page.locator('#scene-route').selectOption(unknown);await wait();assert.equal(await page.locator('#current [data-scene-path]').count(),0);}
    await page.locator('#scene-route').selectOption('base');await wait();
    const stagesBefore=scopes.filter(s=>s==='a-stage').length;
    const plans=await page.locator('#scene-plan option').evaluateAll(ns=>ns.map(n=>n.value));assert.equal(plans.length,5);
    await page.locator('#scene-plan').selectOption('all-primary-hypothetical');await wait();assert.ok(await page.locator('#current [data-hypothetical-closure]').count()>0);assert.equal(await page.locator('#current [data-scene-path]').count(),1);
    await page.locator('#scene-plan').selectOption('all-verified-doors-stress');await wait();assert.equal(await page.locator('#current [data-scene-path]').count(),0);assert.ok((await page.locator('#scene-plan-details').textContent()).includes('未核，无路线'));
    // Contradictory input must suppress routes even when DOM is tampered.
    await page.locator('#scene-route').evaluate(e=>{e.value='closed-primary';e.dispatchEvent(new Event('change'));});
    assert.ok((await page.locator('#scene-plan-details').textContent()).includes('拒绝矛盾'));assert.equal(await page.locator('#current [data-scene-path]').count(),0);
    await page.locator('#scene-plan').selectOption('none');await wait();await page.locator('#scene-route').selectOption('base');assert.equal(await page.locator('#current [data-scene-path]').count(),2);
    assert.equal(stagesBefore,scopes.filter(s=>s==='a-stage').length);
    assert.ok((await page.locator('#scene-details').textContent()).includes('维护者'));
    const door=page.locator('#draft [data-door][data-selected-link]');await door.focus();await door.press('Enter');
    assert.equal(await page.locator('#scene-node').inputValue(),id);
   }
  }
  assert.equal(scenes,11);
  await page.locator('#district').selectOption(districts[0]);await wait();
  const first=page.waitForResponse(r=>r.url().includes('/f-draft/scene-plan?')&&r.status()===200),pathsBeforeBaseline=pathResponses.length;
  await page.locator('#scene-plan').selectOption('source-baseline');await wait();const oldBody=await (await first).json();assert.equal(pathResponses.length,pathsBeforeBaseline,'fresh plan may use exact already authorised base-path digest');
  const repeated=page.waitForResponse(r=>r.url().includes('/f-draft/scene-plan?')&&r.status()===304);
  await page.locator('#scene-plan').selectOption('none');await wait();
  await page.locator('#scene-plan').selectOption('source-baseline');await wait();await repeated;
  // The four-plan cache is scoped to the current district; switching district
  // unloads all old plan geometry. Returning requires a fresh 200 plan read.
  await page.locator('#district').selectOption(districts[1]);await wait();
  assert.equal(await page.locator('#scene-plan').inputValue(),'none');
  const cross=page.waitForResponse(r=>r.url().includes('/f-draft/scene-plan?')&&r.status()===200);
  await page.locator('#scene-plan').selectOption('source-baseline');await wait();assert.ok((await cross).url().includes(districts[1]));
  await page.locator('#district').selectOption(districts[0]);await wait();
  const reopened=page.waitForResponse(r=>r.url().includes('/f-draft/scene-plan?')&&r.status()===200);
  await page.locator('#scene-plan').selectOption('source-baseline');await wait();assert.ok((await reopened).url().includes(districts[0]));
  // A delayed/wrong response from another plan must not render.
  await page.route('**/f-draft/scene-plan?*',async route=>{await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(oldBody)});},{times:1});
  await page.locator('#scene-plan').selectOption('all-primary-hypothetical');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('预案版本不符'));
  assert.equal(await page.locator('#current [data-scene-path]').count(),0);assert.equal(await page.locator('#current [data-block]').count(),0);
  await page.locator('#load').click();await wait();
  await page.route('**/f-draft/scene-plan?*',async route=>{
   const original=await route.fetch({headers:{...route.request().headers(),'if-none-match':''}});
   const value=await original.json();value.plan.metrics.reachableNodeSamples=99;
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});
  },{times:1});
  await page.locator('#scene-plan').selectOption('all-primary-hypothetical');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('预案内容摘要不符'));
  assert.equal(await page.locator('#current [data-scene-path]').count(),0);assert.equal(await page.locator('#current [data-block]').count(),0);
  await page.locator('#load').click();await wait();
  // Content hash rejection: corrupt one actual source point while keeping
  // its requested digest. The real browser must never draw the forged route.
  const alternate=await page.locator('#scene-route option').evaluateAll(ns=>ns.find(n=>n.value.startsWith('alt-')&&n.textContent.includes('original-static-pedestrian-sample'))?.value);
  assert.ok(alternate);
  await page.route('**/f-draft/scene-paths?*',async route=>{
   const original=await route.fetch({headers:{...route.request().headers(),'if-none-match':''}});
   const value=await original.json(),id=Object.keys(value.paths)[0];value.paths[id][0][0]+=1;
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});
  },{times:1});
  await page.locator('#scene-route').selectOption(alternate);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('实际路径内容摘要不符'));
  assert.equal(await page.locator('#current [data-scene-path]').count(),0);assert.equal(await page.locator('#current [data-block]').count(),0);
  await page.locator('#load').click();await wait();
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator('.grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#fit').click();assert.equal(await page.locator('#current').getAttribute('viewBox'),'0 0 2520 2160');
  await page.locator('#zoom').fill('2');assert.equal(await page.locator('#current').getAttribute('viewBox'),'630 540 1260 1080');
  await page.locator('#paving').fill('#517d65');assert.ok(await page.locator('#draft [data-changed-visual]').count()>0);
  await page.locator('#prepare-style').click();await page.waitForFunction(()=>document.querySelector('#pending').textContent.includes('未暂存'));
  assert.ok(!scopes.includes('a-stage'));
  await page.locator('#confirm').click();await wait();assert.ok(scopes.includes('a-stage'));
  await page.locator('#visible').uncheck();await page.locator('#prepare-visibility').click();await page.waitForFunction(()=>document.querySelector('#pending').textContent.includes('未暂存'));
  await page.locator('#confirm').click();await wait();
  assert.equal(await page.locator('#current [data-visual]').count(),0);
  assert.equal(await page.locator('#current [data-scene-node]').count(),1);
  await page.locator('#rollback').click();await wait();assert.ok(await page.locator('#current [data-visual]').count()>0);
  await page.locator('#rollback').click();await wait();
  const scene=await page.locator('#scene-node').inputValue(),stageCount=scopes.filter(s=>s==='a-stage').length;
  await page.goto(origin+'/?'+new URLSearchParams({district:districts[0],scene}));assert.equal(await page.locator('#current [data-block]').count(),0);
  await page.locator('#token').fill(token);await page.locator('#load').click();await wait();
  assert.equal(await page.locator('#scene-node').inputValue(),scene);assert.equal(scopes.filter(s=>s==='a-stage').length,stageCount);
  assert.deepEqual(errors,[]);
  const transfers=(await Promise.all(planTransfers)).filter(Boolean);console.log(JSON.stringify({chromium:await browser.version(),districts:districts.length,scenes,viewports:[1200,390],stageCount,planResponses,pathResponses,planTransfers:transfers,formalActivation:false}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
