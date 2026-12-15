"""Verify full screen loads the eye-level renderer and shares the game world."""
from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright

url=os.environ['CITY_URL']
out=Path(os.getenv('ARMORY_DIR','/tmp/city-armory-r73'))
out.mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile in (False,True):
        page=browser.new_page(viewport={'width':390 if mobile else 1280,'height':844},has_touch=mobile,is_mobile=mobile)
        page.set_default_timeout(16000)
        wasm=[];errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:wasm.append(r.url) if 'city2d-perspective.js' in r.url else None)
        page.goto(url+'/life')
        page.click('[href="/city2d"]')
        if not mobile:
            page.click('#pocket')
            page.locator('#inventory section button',has_text='灯笼').first.click()
            page.click('#eyeToggle')
            page.wait_for_selector('#eyeView[data-reticle="true"][data-gun=""]')
            page.click('#eyeToggle')
            page.wait_for_selector('#eyeView',state='hidden')
        page.click('#armoryOpen')
        panel=page.locator('#armory')
        panel.get_by_role('button',name='地下购买 · 320 元',exact=True).click()
        panel.get_by_role('button',name='装备',exact=True).click()
        panel.get_by_text('彗星 · 手持',exact=True).wait_for()
        panel.get_by_role('button',name='关闭装备面板').click()
        assert len(wasm)==(0 if mobile else 1)
        page.click('#eyeToggle')
        page.wait_for_selector('#eyeView[data-gun="comet"]')
        assert page.evaluate("document.fullscreenElement?.classList.contains('world')")
        assert len(wasm)==1
        metrics=page.evaluate("""() => new Promise(resolve=>{
            const samples=[];const canvas=document.querySelector('#eyeView');
            const start=performance.now();let last=canvas.dataset.paint;
            function tick(){
              if(last!==canvas.dataset.paint){
                last=canvas.dataset.paint;samples.push(Number(canvas.dataset.paintMs));
              }
              const elapsed=performance.now()-start;
              if(elapsed<2400)requestAnimationFrame(tick);
              else {
                samples.sort((a,b)=>a-b);
                resolve({paintsPerSecond:Number((samples.length*1000/elapsed).toFixed(1)),
                  p95PaintMs:samples[Math.floor(samples.length*.95)]});
              }
            }
            requestAnimationFrame(tick);
        })""")
        print(('Mobile viewport' if mobile else 'Desktop viewport')+' Chromium eye render '+json.dumps(metrics),flush=True)
        page.screenshot(path=out/('eye-mobile.png' if mobile else 'eye.png'))
        with page.expect_response(lambda r:r.url.endswith('/society') and '"op":"fire"' in (r.request.post_data or '')) as shot:
            if mobile:page.tap('#useItem')
            else:page.keyboard.press('j')
        assert shot.value.ok,shot.value.text()
        assert shot.value.json()['armorySignals'][-1]['item']['model']=='comet'
        page.click('#eyeToggle')
        page.wait_for_selector('#eyeView',state='hidden')
        assert not page.evaluate('!!document.fullscreenElement')
        assert not errors,errors
        page.close()
