// Local QA of the one-file inspector. No listener or network access.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const [html,destination,flag]=process.argv.slice(2);
// Use an isolated secure origin so WebCrypto is available. Chromium has
// no local filesystem access and is never allowed to fetch a dependency.
const url='https://map-review.invalid/',body=await readFile(resolve(html));
if(destination)await mkdir(destination,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
try{
  for(const mobile of [false,true]){
    const viewport=mobile?{width:390,height:844}:{width:1392,height:938};
    const page=await browser.newPage({viewport,locale:'zh-CN',hasTouch:mobile,isMobile:mobile,offline:true});
    page.setDefaultTimeout(18000);
    const errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
    page.on('pageerror',err=>errors.push(err.message.slice(0,200)));
    await page.route(url,route=>route.fulfill({body,contentType:'text/html; charset=utf-8'}));
    page.on('request',req=>{if(req.url()!==url&&/^https?:/.test(req.url()))errors.push('network request')});
    const shot=async name=>{
      const scroll=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(scroll<=1,'horizontal overflow '+scroll);
      if(destination)await page.screenshot({path:join(destination,(mobile?'phone':'desktop')+'-'+name+'.png')});
    };
    const ready=async (mode,id='YD-XL-XLC-YX')=>{
      await page.locator('#drawing[data-ready="'+id+'/'+mode+'"]').waitFor();
      assert.deepEqual(errors,[]);
      assert.equal(await page.locator('#message').innerText(),'');
    };
    const jump=async mode=>{await page.locator('[data-mode="'+mode+'"]').click();await ready(mode);await shot(mode)};
    const search=async term=>{await page.fill('#query',term);await page.locator('#search button').click()};
    try{
      await page.goto(url);
      await ready('country');
      await shot('country');
      for(const mode of ['street','floor','metro'])await jump(mode);
      await page.click('#in');await page.click('#out');await page.click('#fit');
      await search('road-597308753#101');
      await ready('floor','YD-BC-02-D01');
      await page.locator('aside select').selectOption('2');
      await shot('duplex');
      await search('road-597308753#404');
      await page.waitForSelector('#message:not(:empty)');
      await search('xlb-yd-yl-01-main-0001-500');
      await ready('street','YD-YL-01-D01');
      await search('xlu-yd-bc-01-main-0001-l2');
      await ready('metro','YD-BC-01-D01');
      assert.equal(await page.locator('aside select').inputValue(),'xlu-yd-bc-01-main-0001-l2');
      assert.match(await page.locator('aside').textContent(),/配车\s*\d+ 列/);
      await search('银杏区');
      if(await page.locator('#matches').isVisible())await page.locator('#matches button').first().click();
      await ready('country');
      if(!mobile&&flag==='--all'){
        let count=0;
        for(const state of await page.locator('#province option').evaluateAll(rows=>rows.map(e=>e.value))){
          await page.selectOption('#province',state);
          await page.waitForFunction(id=>document.querySelector('#drawing').dataset.ready.startsWith(id+'-'),state);
          for(const city of await page.locator('#city option').evaluateAll(rows=>rows.map(e=>e.value))){
            await page.selectOption('#city',city);
            await page.waitForFunction(id=>document.querySelector('#drawing').dataset.ready.startsWith(id+'-'),city);
            for(const district of await page.locator('#district option').evaluateAll(rows=>rows.map(e=>e.value))){
              await page.selectOption('#district',district);
              await ready('country',district);
              count++;
            }
          }
        }
        assert.equal(count,296);
        console.log('Verified offline district reads',count);
      }
      await page.click('#about');
      await page.locator('dialog[open]').waitFor();
      await page.locator('dialog button').click();
      if(mobile)for(const width of [320,375,420,768]){
        await page.setViewportSize({width,height:720});
        await page.waitForFunction(()=>document.querySelector('.head').clientWidth<=innerWidth);
        assert(await page.locator('.state').evaluate(el=>el.clientHeight<25),'wrapped status '+width);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
      }
      assert.deepEqual(errors,[]);
      console.log(JSON.stringify({mobile,viewport,ok:true,offline:true}));
    }catch(e){
      console.error(e.message.slice(0,240),errors,(await page.locator('#message').textContent({timeout:700}).catch(()=>''))?.slice(0,165));
      await shot('failure').catch(()=>{});
      throw e;
    }finally{await page.close()}
  }
}finally{await browser.close()}
