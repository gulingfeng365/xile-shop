import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {familyReader,serveNationalViewer} from './national-viewer.mjs';
import settlements from '../../../design/world/settlements.json' with {type:'json'};

test('local household query rejects duplicate or out-of-range selectors, partial coverage and a different day',()=>{
 const day=1,places=settlements.map(p=>({...p,day}));
 let date=1;
 const run={household:(slot,minute)=>({day:date,slot,minute,place:places.at(-1).id})};
 assert.throws(()=>familyReader(run,day,places.slice(1)),/full-snapshot/);
 const read=familyReader(run,day,places),q=x=>read(new URLSearchParams(x));
 for(const bad of ['','slot=0&minute=0','slot=01&minute=1','slot=123&minute=1440',
  'slot=25000001&minute=1','slot=25000000&minute=0&minute=0','slot=1&slot=2','minute=1&place=none',
  'minute=1&slot=5&place=none','minute=0&file=private'])assert.equal(q(bad),null);
 assert.equal(q('slot=25000000&minute=1439').slot,25000000);
 assert.equal(q('place='+places.at(-1).id+'&minute=0').selected,25000000);
 date++;
 assert.throws(()=>q('slot=25000000&minute=1439'),/day-changed/);
});

const file=process.env.NATIONAL_VIEWER_DB,day=Number(process.env.NATIONAL_VIEWER_DAY);
test('read-only national street and family browser across the full checkpoint',
 {skip:!file||!process.env.STREET_CHROMIUM},async t=>{
 const {chromium}=process.env.PLAYWRIGHT_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE)):await import('playwright');
 const app=await serveNationalViewer(file,day);
 t.after(()=>app.close());
 for(const [path,init,status] of [
  ['household?slot=1&minute=0',{},200],['household?slot=25000000&minute=1439',{},200],
  ['household?slot=1&minute=1',{method:'POST'},405],['household?slot=1&minute=0',{headers:{Origin:'https://elsewhere.invalid'}},403],
  ['household?slot=25000001&minute=0',{},400],['unknown',{},404]]){
  const res=await fetch(app.url+path,init);
  assert.equal(res.status,status);
  await res.text();
 }
 const browser=await chromium.launch({executablePath:process.env.STREET_CHROMIUM});
 t.after(()=>browser.close());
 const errors=[];
 for(const [width,height] of [[360,740],[390,844],[1280,720],[1440,900]]){
  const page=await browser.newPage({viewport:{width,height}});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{if(!req.url().startsWith(app.url))errors.push(req.url())});
  page.setDefaultTimeout(12000);
  await page.goto(app.url);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('[data-quick="0"]').click();
  await page.locator('#stage').press('Enter');
  await page.locator('#sameTrip').waitFor();
  const firstTraveller=Number(await page.locator('#findSlot').inputValue());
  assert.ok(firstTraveller>=1);
  assert.match(await page.locator('#members button[aria-pressed=true] span').innerText(),/上班途中/);
  await page.locator('#nextTraveler').click();
  await page.waitForFunction(first=>Number(document.querySelector('#findSlot').value)>first||
   document.querySelector('#familyMessage').innerText.includes('没有更多'),firstTraveller);
  await page.locator('#familyClose').click();
  await page.locator('[data-quick="2"]').click();
  await page.locator('#stage').press('Enter');
  await page.locator('#sameTrip').waitFor();
  assert.match(await page.locator('#members button[aria-pressed=true] span').innerText(),/采买|下班途中/);
  await page.locator('#familyClose').click();
  await page.locator('#inspect').click();
  await page.locator('#familyBody').waitFor();
  const query=async n=>{
   await page.locator('#findSlot').fill(String(n));
   await page.locator('#findHome button[type=submit]').click();
   await page.locator('#familyJob').getByText(new RegExp('居民 '+n+' ·')).waitFor();
  };
  await query(25000000);
  assert.equal(await page.locator('#members button').count(),4);
  assert.match(await page.locator('#familyJob').innerText(),/未成年/);
  assert.equal(await page.locator('#homeNext').isDisabled(),true);
  await page.locator('#members button').nth(2).click();
  assert.match(await page.locator('#familyJob').innerText(),/开局任职于/);
  const original=await page.locator('#comparison').innerText();
  const number=original.match(/开局编号 (\d+)/)?.[1];
  assert.ok(number);
  await page.locator('#findSlot').fill(number);
  const result=page.waitForResponse(r=>r.url().includes('opening='+number)&&r.status()===200);
  await page.locator('#openingFind').click();
  await result;
  await page.waitForFunction(()=>document.querySelector('#findSlot').value==='24999999');
  assert.equal(await page.locator('#comparison').innerText(),original);
  const trace=page.waitForResponse(r=>r.url().includes('trace?slot=24999999')&&r.status()===200);
  await page.locator('#follow').click();
  await trace;
  await page.waitForFunction(()=>document.querySelector('#members span')?.textContent==='切换跟随');
  await page.locator('#follow').click();
  await page.waitForFunction(()=>document.querySelector('#members span')?.textContent!=='切换跟随');
  assert.match(await page.locator('#familyMoney').innerText(),/早间余额/);
  assert.equal(await page.locator('#family').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
  if(process.env.NATIONAL_VIEWER_CAPTURES)await page.screenshot({path:process.env.NATIONAL_VIEWER_CAPTURES+'-'+width+'.png'});
  await page.locator('#homePrev').click();
  await page.waitForFunction(()=>Number(document.querySelector('#findSlot').value)===24999996);
  await query(1);
  assert.equal(await page.locator('#homePrev').isDisabled(),true);
  const changed=page.waitForResponse(r=>r.url().includes('minute=615')&&r.status()===200);
  await page.locator('#familyTime').fill('615');
  await page.locator('#homeClock').getByText('10:15').waitFor();
  await changed;
  await page.locator('#jumpHome').click();
  await page.locator('#family').waitFor({state:'hidden'});
  assert.equal(await page.locator('#time').innerText(),'10:15');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.close();
 }
 assert.deepEqual(errors,[]);
});
