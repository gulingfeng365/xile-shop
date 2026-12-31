// Optional isolated real Chromium acceptance; no site login or formal endpoint.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyRoadShadowCandidates} from './xl-map-02-b-road-shadow.mjs';
import {renderRoadReviewGallery} from './xl-map-02-b-road-review-svg.mjs';
const executablePath=process.env.XL_MAP_B_CHROMIUM;
test('real Chromium desktop and narrow review gallery: expand, source door, rejection reason and mobile zoom',{skip:!executablePath||!existsSync(executablePath)},async()=>{
 const {chromium}=createRequire(import.meta.url)('playwright'),w=createAccessMap(),report=surveyRoadShadowCandidates(w),html=renderRoadReviewGallery(w,report),paint=report.crossings.find(r=>r.geometry),blocked=report.crossings.find(r=>r.status==='blocked');
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const viewport of [{width:1280,height:800},{width:375,height:760}]){
   const mobile=viewport.width<500,context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});const page=await context.newPage();
   await page.setContent(html);const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const details=page.locator('details');assert.equal(await details.count(),4);
   for(const i of [0,1,3]){const item=details.nth(i);await item.locator('summary').click();assert(await item.locator('svg').isVisible())}
   const paintSvg=details.nth(2).locator('svg'),blockedSvg=details.nth(3).locator('svg');assert(await paintSvg.isVisible());
   const titles=await paintSvg.locator('title').allTextContents();assert(titles.some(s=>s.includes(paint.exactOriginalDoorIds[0])));assert(titles.some(s=>s.includes('影子候选矩形')));
   assert((await blockedSvg.textContent()).includes(blocked.reason));assert((await paintSvg.textContent()).includes('完整路径未证'));
   assert((await details.nth(1).locator('svg').textContent()).includes('原静态路径'));
   const sizes=await page.evaluate(()=>({body:document.documentElement.scrollWidth,viewport:innerWidth,svg:[...document.querySelectorAll('svg')].map(s=>s.getBoundingClientRect().width)}));assert(sizes.body<=sizes.viewport+1);assert(sizes.svg.every(x=>x>200&&x<=sizes.viewport));
   // Chromium's actual mobile visual viewport magnification; the source SVG
   // geometry and labels survive scaling, never granting a map operation.
   if(mobile){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.5});await page.waitForFunction(()=>visualViewport.scale>1.4);assert((await paintSvg.locator('title').allTextContents()).some(s=>s.includes(paint.exactOriginalDoorIds[0])))}
   await details.nth(3).locator('summary').click();assert(!(await blockedSvg.isVisible()));assert.deepEqual(errors,[]);await context.close();
  }
 }finally{await browser.close()}
});
