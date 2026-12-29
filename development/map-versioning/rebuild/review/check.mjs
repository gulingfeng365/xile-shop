// Local QA of the one-file inspector. No listener or network access.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const [html,destination,flag]=process.argv.slice(2);
// Supply only the downloaded bytes to an isolated in-memory secure context
// for WebCrypto. No HTTP listener, filesystem access or outside dependency.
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
    await page.route('**/*',route=>{
      if(route.request().url()!==url){errors.push('unexpected dependency');return route.abort()}
      return route.fulfill({body,contentType:'text/html; charset=utf-8'});
    });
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
      // Playwright has to copy the entire national file through its
      // isolated request handler before Chromium can parse the document.
      await page.goto(url,{timeout:120000});
      await ready('country');
      await shot('country');
      for(const mode of ['street','floor','metro'])await jump(mode);
      const revised=await page.getByRole('button',{name:'定位库区'}).count()===1;
      if(revised){
        const paper=page.locator('aside');
        const xyl='xlr-through-d452178842c3fc21a999';
        assert.equal(await paper.locator('select').inputValue(),xyl);
        assert.match(await paper.textContent(),/停靠站20 座.*站内换乘 · 5 站/);
        const links=paper.locator('.journey .leg');
        assert.equal(await links.count(),5);
        await paper.getByRole('button',{name:'看站表与场站'}).click();
        const modal=page.locator('#xlRailPanel[open]');
        await modal.waitFor();
        assert.equal(await modal.locator('.xlRailStops li').count(),20);
        assert.equal(await modal.locator('.xlRailLink').count(),5);
        assert.equal(await modal.getByText('选站',{exact:true}).count(),0);
        await shot('station-list');
        await modal.getByRole('button',{name:'车辆段与停车库'}).click();
        assert.equal(await modal.locator('select option').count(),20);
        await modal.locator('select').selectOption({index:19});
        await modal.locator('canvas').waitFor();
        await shot('depot');
        await modal.getByRole('button',{name:'关闭'}).click();
        await links.first().click();
        assert.equal(await paper.locator('select').inputValue(),'xlu-yd-xl-xlc-main-0001-l1');
        await search('xlr-yd-bc-01-hamlet-0008');
        await ready('metro','YD-BC-01-D02');
        assert.equal(await paper.locator('select').inputValue(),'xlr-through-8078c100261ba41088cc');
        await search('xlr-local-xlb-yd-cg-03-main-0001-962');
        await page.waitForSelector('#drawing[data-ready="YD-CG-03-D01/metro"]');
        assert.match(await page.locator('#message').textContent(),/旧线已撤.*接续线路/);
        assert.equal(await paper.locator('select').inputValue(),'xlr-local-xlb-yd-cg-03-main-0001-9t5');
        await search('xlr-local-xlb-yd-bc-02-town-0012-4n');
        await page.waitForSelector('#drawing[data-ready="YD-BC-02-D04/street"]');
        assert.match(await page.locator('#message').textContent(),/旧线已撤.*步行/);
        assert.match(await paper.textContent(),/road-727450164/);
        await search('喜乐城北·1站');
        await ready('metro');
        assert.equal(await paper.locator('select').inputValue(),xyl);
        await search('xly-'+xyl+'-0');
        await page.waitForFunction(()=>document.querySelector('#message').textContent==='');
        await page.evaluate(()=>window.scrollTo(0,0));
        await shot('depot-track');
        await page.click('[data-mode=metro]');
      }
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
      await page.click('aside .longest');
      await ready('metro','YD-BC-04-D01');
      const panel=page.locator('aside');
      assert.equal(await panel.locator('select').inputValue(),'xlr-yd-bc-04-village-0005');
      assert.match(await panel.textContent(),/56\.87 km.*57 分 17 秒/);
      await page.evaluate(()=>window.scrollTo(0,0));
      await shot('express');
      await panel.getByRole('button',{name:'起点住宅'}).click();
      await ready('street','YD-BC-04-D01');
      assert.match(await panel.textContent(),/xlb-yd-bc-04-village-0005-6/);
      const journeys=await panel.locator('.journey').count();
      if(flag==='--all')assert.equal(journeys,1,'full audit requires the residential route proofs');
      if(journeys){
        assert.match(await panel.locator('.journey').textContent(),/直达地铁.*松泉区新村9中心站.*57 分 17 秒/);
        await page.evaluate(()=>window.scrollTo(0,0));
        await shot('long-home');
      }
      await panel.getByRole('button',{name:'购物接驳地铁'}).click();
      await ready('metro','YD-BC-04-D01');
      await panel.getByRole('button',{name:'目的商店'}).click();
      await ready('street','YD-BC-04-D01');
      assert.match(await panel.textContent(),/xlb-yd-bc-04-town-0001-1r/);
      if(journeys){
        await panel.getByRole('button',{name:'返回起点住宅'}).click();
        assert.match(await panel.textContent(),/xlb-yd-bc-04-village-0005-6/);
        await search('xlb-yd-xl-04-village-0174-1p');
        await ready('street','YD-XL-04-D04');
        const trip=panel.locator('.journey');
        assert.match(await trip.textContent(),revised?
          /换乘一次.*126 m.*第一程.*站内换乘 41\.54 m.*第二程.*51\.88 m/:
          /换乘一次.*126 m.*第一程.*换乘 69\.46 m.*第二程.*51\.88 m/);
        await page.evaluate(()=>window.scrollTo(0,0));
        await shot('transfer');
        if(mobile&&destination)await trip.screenshot({path:join(destination,'phone-route.png')});
        await trip.locator('.leg').first().click();
        await ready('metro','YD-XL-04-D04');
        assert.equal(await panel.locator('select').inputValue(),'xlm-yd-xl-04-village-0174');
        await panel.getByRole('button',{name:'查看第二程'}).click();
        assert.equal(await panel.locator('select').inputValue(),'xlr-yd-xl-04-village-0174');
        await panel.getByRole('button',{name:'目的商店'}).click();
        await ready('street','YD-XL-04-D04');
        assert.match(await panel.textContent(),/xlb-yd-xl-04-village-0164-33/);
        await search('xlb-yd-bc-01-hamlet-0025-7');
        await ready('street','YD-BC-01-D03');
        assert.match(await trip.textContent(),/全程步行.*574\.25 m.*1 条步行通道/);
        await trip.locator('.shop').click();
        assert.match(await panel.textContent(),/xlb-yd-bc-01-hamlet-0025-4/);
        await search('xlb-yd-xl-04-village-0174-1v');
        await ready('street','YD-XL-04-D04');
        assert.match(await trip.textContent(),/275\.17 m.*新站2号口/);
        await trip.locator('.leg').first().click();
        await ready('metro','YD-XL-04-D04');
        const secondary=panel.getByRole('button',{name:/新站2号口 · 进站/});
        await secondary.scrollIntoViewIfNeeded();
        await shot('secondary-gate');
        await secondary.click();
        await ready('street','YD-XL-04-D04');
        assert.match(await panel.textContent(),/xlb-yd-xl-04-village-0174-1v/);
      }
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
      console.log(JSON.stringify({mobile,viewport,ok:true,offline:true,inMemory:true}));
    }catch(e){
      console.error(e.message.slice(0,240),errors,(await page.locator('#message').textContent({timeout:700}).catch(()=>''))?.slice(0,165));
      await shot('failure').catch(()=>{});
      throw e;
    }finally{await page.close()}
  }
}finally{await browser.close()}
