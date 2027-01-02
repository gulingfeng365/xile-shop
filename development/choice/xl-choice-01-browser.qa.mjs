// Optional real Chromium QA. Fails explicitly when Chromium is unavailable;
// no fallback DOM simulation counted as browser acceptance.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const binary=process.env.CHROMIUM_BIN??chromium.executablePath();
if(!existsSync(binary))throw Error('Chromium executable unavailable: '+binary);
const f=createChoicePreview();await new Promise(r=>f.server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:binary,headless:true,args:['--no-sandbox']});
 for(const viewport of [{width:1280,height:820},{width:390,height:844},{width:320,height:640}]){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<500});
  const requests=[];page.on('request',r=>requests.push({method:r.method(),url:r.url()}));
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:'+f.server.address().port+'/');
  const results=page.getByRole('region',{name:'检索结果'}),cards=results.getByRole('article');
  await cards.first().waitFor();assert.equal(await cards.count(),2);
  assert((await results.innerText()).includes('本范围最低总价：12 联邦币'));
  await page.getByRole('button',{name:'加载下一页'}).click();await cards.nth(2).waitFor();assert.equal(await cards.count(),3);
  await cards.first().getByRole('button',{name:'选择',exact:true}).click();
  await cards.first().getByRole('button',{name:'加入对比'}).click();
  await cards.last().getByRole('button',{name:'加入对比'}).click();
  assert.equal(await page.getByRole('region',{name:'选项对比'}).getByRole('article').count(),2);
  await cards.first().getByRole('button',{name:'收藏',exact:true}).click();
  await page.getByRole('button',{name:'重新核验价格与资格'}).click();
  await page.getByText('已重新核验；本预览不提供交易或申请').waitFor();
  assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
  await page.reload();await cards.first().waitFor();await page.getByRole('button',{name:'重新检索上次选择 city-commodity:6'}).click();
  await page.getByRole('region',{name:'重新核验与自主确认'}).getByRole('button',{name:'重新核验价格与资格'}).waitFor();
  await page.getByRole('button',{name:'自主选择',exact:true}).click();await cards.first().waitFor();
  assert.equal(await page.getByRole('button',{name:'自主选择',exact:true}).getAttribute('aria-pressed'),'true');
  const split=page.getByRole('region',{name:'跨商家自主选择'});
  await split.getByRole('button',{name:'读取拆单方案'}).click();
  await split.getByText('本查询严格最低：38 联邦币',{exact:false}).waitFor();
  await split.getByRole('button',{name:'自主选择此方案'}).first().click();
  assert.equal(await split.getByRole('button',{name:'本人确认此原订单'}).count(),2);
  for(const b of await split.getByRole('button',{name:'本人确认此原订单'}).all())assert(await b.isDisabled());
  const splitLayout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(splitLayout.scroll<=splitLayout.width+1,JSON.stringify(splitLayout));
  for(const name of ['求职','租购住房','出行']){
   await page.getByRole('button',{name,exact:true}).click();await page.getByRole('button',{name:'检索当前范围'}).click();await cards.first().waitFor();
   assert((await results.innerText()).includes('未知')||(await results.innerText()).includes('不可用'));
   await cards.first().getByRole('button',{name:'选择',exact:true}).click();
   assert(await page.getByRole('button',{name:'重新核验价格与资格'}).isDisabled());
   if(name==='租购住房'){
    assert.match(await cards.first().innerText(),/原独立已核床位\s+未知/);
    await page.locator('#choice-filter-bedCapacity').fill('2');await page.getByRole('button',{name:'检索当前范围'}).click();
    await results.getByText(/当前匹配 0 项；硬条件未核验 [1-9][0-9]* 项。/).waitFor();
    assert.equal(await cards.count(),0);assert.match(await results.innerText(),/本范围最低总价：未知/);
   }
  }
  const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,minButton:Math.min(...[...document.querySelectorAll('.xl-choice-panel button')].map(x=>x.getBoundingClientRect().height))}));
  assert(layout.scroll<=layout.width+1,JSON.stringify(layout));assert(layout.minButton>=43,JSON.stringify(layout));
  assert.deepEqual(errors,[]);assert(requests.every(x=>x.method==='GET'));assert(!requests.some(x=>x.url.includes('/api/confirm')));
  console.log('actual Chromium viewport passed',viewport,layout);await page.close();
 }
}finally{await browser?.close();await new Promise(r=>f.server.close(r))}
