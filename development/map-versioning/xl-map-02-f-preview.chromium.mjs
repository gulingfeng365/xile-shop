// Run via Node native tests with Playwright installed and Chromium available.
// Optional exact A/B dependency module URLs exercised in preview if supplied.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {renderQinglanInteractive,previewData} from './xl-map-02-f-preview.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const a=process.env.XL_MAP_A_MODULE?await import(process.env.XL_MAP_A_MODULE):null;
const b=process.env.XL_MAP_B_MODULE?await import(process.env.XL_MAP_B_MODULE):null;
const data=previewData({a,b});
test('real Chromium desktop and narrow phone: six districts, door selection, no network, same geometry',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'xl-f-preview-'));
 let browser;
 try{
  const file=join(dir,'preview.html');writeFileSync(file,renderQinglanInteractive(data));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  for(const viewport of [{width:1280,height:820},{width:390,height:844}]){
   const page=await browser.newPage({viewport});const errors=[],network=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
   await page.goto(pathToFileURL(file).href);
   assert.equal(await page.locator('#district option').count(),6);
   for(const d of data.districts){
    await page.selectOption('#district',d.id);
    assert.ok((await page.locator('#district-name').textContent()).includes(d.name));
    assert.equal(await page.locator('#source [data-block]').count(),9);
    assert.deepEqual(await page.locator('#source [data-block]').evaluateAll(ns=>ns.map(n=>[n.dataset.block,n.getAttribute('x'),n.getAttribute('y')])),
     await page.locator('#candidate [data-block]').evaluateAll(ns=>ns.map(n=>[n.dataset.block,n.getAttribute('x'),n.getAttribute('y')])));
    assert.equal(await page.locator('#candidate [data-paving]').count(),d.streetscape.blocks.flatMap(b=>b.paintPatches).length);
    assert.equal(await page.locator('#source [data-paving]').count(),0);
    assert.equal(await page.locator('#candidate [data-seam]').count(),12);
    const lot=d.originalBlocks.flatMap(q=>q.geometry.lots)[0];
    await page.locator('#candidate [data-door]').first().focus();await page.keyboard.press('Enter');
    assert.ok((await page.locator('#details').textContent()).includes(lot.id));
    await page.uncheck('#doors');assert.equal(await page.locator('[data-door]').count(),0);
    await page.uncheck('#paint');assert.equal(await page.locator('[data-paving]').count(),0);
    await page.uncheck('#seams');assert.equal(await page.locator('[data-seam]').count(),0);
    await page.uncheck('#trees');assert.equal(await page.locator('[data-tree-review]').count(),0);
    await page.click('#reset');assert.equal(await page.locator('#candidate [data-door]').count(),d.originalBlocks.flatMap(q=>q.geometry.lots).length);
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.deepEqual(network,[]);assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser?.close();rmSync(dir,{recursive:true,force:true});}
});
