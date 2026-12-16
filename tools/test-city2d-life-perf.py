"""Compare full map paints, not raw requestAnimationFrame callbacks."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(parents=True,exist_ok=True)
url=os.environ['CITY_URL']
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile in (False,True):
        p=browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':860},is_mobile=mobile,has_touch=mobile)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(24000)
        p.goto(url+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#pocket')
        def measure(name):
            p.wait_for_timeout(1000)
            metrics=p.evaluate("""()=>new Promise(resolve=>{
              const frames=[],start=performance.now(),map=document.getElementById('game');
              let last=map.dataset.railPhase,prev=start;
              function sample(){
                const now=performance.now();
                if(map.dataset.railPhase!==last){
                  frames.push(now-prev);
                  prev=now;last=map.dataset.railPhase;
                }
                if(now-start<4000){requestAnimationFrame(sample);return}
                frames.sort((a,b)=>a-b);
                resolve({fps:+(frames.length*1000/(now-start)).toFixed(2),p95IntervalMs:+frames[Math.floor(frames.length*.95)].toFixed(2),people:map.dataset.people});
              }
              requestAnimationFrame(sample)
            })""")
            key=('mobile-' if mobile else 'desktop-')+name
            print(key,json.dumps(metrics),flush=True)
            p.screenshot(path=out/(key+'.png'))
            assert not errors,errors
        measure('ginkgo')
        p.click('#civic')
        s=p.locator('#society')
        s.get_by_role('button',name='招聘',exact=True).click()
        p.select_option('#society section select','6')
        s.get_by_role('button',name='前往面包房',exact=True).click()
        p.wait_for_selector('#game[data-near="district-0-6"]')
        measure('business')
        p.click('#mobility')
        for title in ['轨道交通','直达杏林广场']:
            p.locator('#transport').get_by_role('button',name=title,exact=True).first.click()
        p.wait_for_selector('#game:not([data-passenger])',timeout=180000)
        measure('station')
        p.click('#turnRight')
        p.wait_for_selector('#game[data-yaw="1"]')
        measure('station-rotate')
        p.close()
