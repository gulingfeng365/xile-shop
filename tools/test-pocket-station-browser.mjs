// CITY_NATIONAL=1 CHROMIUM_BIN=/path/to/chromium node tools/test-pocket-station-browser.mjs
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const fixture=execFileSync(process.execPath,['--experimental-default-type=module',
 fileURLToPath(new URL('./build-pocket-station-browser-fixture.mjs',import.meta.url))],{encoding:'utf8',maxBuffer:1e7});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,
 args:['--disable-background-networking']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true});
 const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.setContent(fixture);
 const map=page.locator('#map'), bag=page.locator('#inventory');
 const coords=()=>map.evaluate(e=>[+e.dataset.x,+e.dataset.y]);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 await page.getByRole('button',{name:'查候车点'}).tap();
 await page.getByRole('button',{name:'步行导航到出发站'}).tap();
 await page.getByRole('button',{name:'背包',exact:true}).tap();
 assert.equal(await bag.evaluate(e=>e.open),true);
 const alpha=await coords();
 await page.waitForTimeout(320);
 assert.ok(distance(alpha,await coords())>3,'real dialog open must not stop the approach');
 assert.equal(await map.getAttribute('data-board-count'),'0');
 await bag.getByRole('button',{name:'关闭背包'}).tap();
 assert.equal(await bag.evaluate(e=>e.open),false);
 await page.waitForFunction(()=>document.querySelector('#map').dataset.walkState==='arrived',{},{timeout:7500});
 await page.getByRole('button',{name:'在实际站牌候车（夹具）'}).tap();
 await page.getByRole('button',{name:'背包',exact:true}).tap();
 await bag.getByRole('button',{name:'让车辆到位（仅夹具）'}).tap();
 await page.waitForTimeout(130);
 assert.equal(await map.getAttribute('data-board-count'),'0');
 assert.match(await page.locator('#busCaption').textContent(),/合上背包/);
 await bag.getByRole('button',{name:'关闭背包'}).tap();
 await page.waitForFunction(()=>document.querySelector('#map').dataset.boardCount==='1');
 const ride=await map.getAttribute('data-ride');
 assert.ok(ride);
 await page.getByRole('button',{name:'背包',exact:true}).tap();
 const a=await coords();
 await page.waitForTimeout(520);
 assert.ok(distance(a,await coords())>3,'an existing same-car seat keeps following with pocket open');
 assert.equal(await map.getAttribute('data-ride'),ride);
 assert.equal(await map.getAttribute('data-board-count'),'1');
 assert.deepEqual(errs,[]);
 console.log(JSON.stringify({width:390,walkDuringNativePocket:true,boardingHeld:true,existingSameCarMoves:true,ride,realWebsite:false}));
}finally{await browser.close()}
