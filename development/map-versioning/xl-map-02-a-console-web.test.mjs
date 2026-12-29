import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {createLocalCandidateProviders} from './xl-map-02-a-console-demo.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
import {visual,before} from './xl-map-02-a-object-delta-fixture.mjs';
const require=createRequire(import.meta.url);
test('real loopback web API authorization, origin/confirmation and safe whitelist',async()=>{
 let calls=0;const controller={command:async cmd=>{calls++;if(cmd.action!=='status'&&cmd.action!=='stage')throw Error('private upstream reason');return {activationEligible:false}}};
 const web=await startCandidateConsoleWeb({controller,authorize:()=>true});
 try{
   const req=(options={})=>fetch(web.origin+'/api/command',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+web.token,...options.headers},
    body:JSON.stringify({command:{action:'status'},confirmed:false,...options.body})});
   assert.equal((await req({headers:{authorization:'Bearer wrong'}})).status,403);
   assert.equal((await req({headers:{origin:'https://untrusted.example'}})).status,403);
   assert.equal((await req({body:{command:{action:'stage'},confirmed:false}})).status,403);assert.equal(calls,0);
   assert.equal((await req()).status,200);assert.equal(calls,1);
   const rejected=await req({body:{command:{action:'activate'},confirmed:true}});assert.equal(rejected.status,422);
   assert.ok(!(await rejected.text()).includes('private upstream reason'));
   assert.equal((await req({body:{command:{action:'stage'},confirmed:true}})).status,200);
   assert.equal((await fetch(web.origin+'/activate')).status,404);
 }finally{await web.close()}
});
for(const width of [1100,390,320])test('real Chromium DOM workflow '+width+'px uses same candidate CLI/controller and restores read-only receipt after refresh',async t=>{
 let chromium;try{({chromium}=require('playwright'));}catch{t.skip('Playwright unavailable');return}
 const executablePath=process.env.CHROMIUM_PATH||(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 if(!fs.existsSync(executablePath)){t.skip('Chromium executable unavailable; set CHROMIUM_PATH for actual browser acceptance');return}
 if(!process.env.XL_MAP_A_CONSOLE_LOCAL)process.env.XL_MAP_A_CONSOLE_LOCAL='1';
 const deps=await createLocalCandidateProviders(),controller=createCandidateConsole(deps);
 const web=await startCandidateConsoleWeb({controller,authorize:()=>true});
 let browser;
 try{
   browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
   const page=await browser.newPage({viewport:{width,height:850}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(web.origin);
   const status=page.locator('#status');
   const complete=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
   await page.locator('#token').fill(web.token);await complete('connect');
   assert.equal(await page.locator('#districtCount').textContent(),'296 / 296 区');
   await page.locator('#districtFilter').fill(before.districtIds[0]);assert.equal(await page.locator('#districtCount').textContent(),'1 / 296 区');
   await page.locator('#district').selectOption(before.districtIds[0]);await complete('districtSelect');
   await page.locator('#kind').selectOption('development-site');await complete('listObjects');await page.locator('#object').selectOption(before.id);await complete('objectSelect');
   assert.equal(JSON.parse(await page.locator('#source').textContent()).id,before.id);
   await page.locator('#districtFilter').fill(visual.districtIds[0]);await page.locator('#district').selectOption(visual.districtIds[0]);await complete('districtSelect');
   await complete('listCandidates');await page.locator('#candidate').selectOption('original-F-visual');await page.locator('#requestId').fill('web-test-local-F');
   await complete('plan');assert.equal(JSON.parse(await page.locator('#candidatePlan').textContent()).changes.length,1);
   await complete('validate');await page.locator('#stage').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('必须明确确认'));
   await page.locator('#confirm').check();await complete('stage');const receipt=JSON.parse(await page.locator('#candidatePlan').textContent());
   assert.equal(receipt.activationEligible,false);assert.equal(receipt.requestId,'web-test-local-F');
   await complete('rollback');assert.equal(JSON.parse(await page.locator('#review').textContent()).rollbackSnapshotDigest,receipt.rollbackSnapshotDigest);
   await page.locator('#snapshotId').fill(visual.id);await complete('snapshotObject');assert.equal(JSON.parse(await page.locator('#review').textContent()).value.id,visual.id);
   await page.reload();await page.locator('#token').fill(web.token);await complete('connect');
   assert.equal(await page.locator('#stageId').inputValue(),receipt.stageId);assert.equal(await page.locator('#snapshot').inputValue(),receipt.candidateSnapshotDigest);
   await complete('archive');assert.equal(JSON.parse(await page.locator('#review').textContent()).payload.receipt.stageId,receipt.stageId);
   assert.equal(await page.locator('button').filter({hasText:'正式激活'}).count(),0);
   assert.deepEqual(errors,[]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'horizontal overflow at '+width);
   if(process.env.XL_MAP_A_WEB_SCREENSHOTS==='1')await page.screenshot({path:'/tmp/ho-map-a-web-'+width+'.png',fullPage:true});
 }finally{await browser?.close();await web.close();await deps.close()}
});
