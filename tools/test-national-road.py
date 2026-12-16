"""Live national driving regression, no simulation clock shortcuts."""
import os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/driving'))
out.mkdir(exist_ok=True,parents=True)
mobile=bool(os.getenv('MOBILE'))
dest=int(os.getenv('DEST','17'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390 if mobile else 1280,'height':844},has_touch=mobile,is_mobile=mobile)
    p.set_default_timeout(16000)
    errors=[]
    def error(e):
        if not errors:print(e,flush=True)
        errors.append(str(e))
    p.on('pageerror',error)
    p.goto(os.environ['CITY_URL']+'/open-world')
    def hit(selector):
        if mobile:p.tap(selector)
        else:p.click(selector)
    hit('#trip')
    hit('#motorwayMode')
    hit('#lines [data-city="'+str(dest)+'"]')
    p.wait_for_selector('#game[data-highway]')
    hit('#parkAssist')
    p.wait_for_function('Number(game.dataset.routeMetres)>12')
    hit('#turnLeft')
    p.wait_for_timeout(1500)
    name='road-mobile' if mobile else 'road'
    p.screenshot(path=out/(name+'.png'))
    print('At speed',p.inner_text('#speedometer'),p.inner_text('#pin'),flush=True)
    hit('#jump')
    p.wait_for_function('game.dataset.speed==="0"')
    paused=p.get_attribute('#game','data-route-metres')
    p.wait_for_timeout(750)
    assert paused==p.get_attribute('#game','data-route-metres')
    hit('#parkAssist')
    p.wait_for_function('Number(game.dataset.routeMetres)>100')
    if os.getenv('ENDURANCE'):
        start=time.monotonic()
        prior=0
        while p.get_attribute('#game','data-highway'):
            assert not errors,errors[:1]
            assert time.monotonic()-start<12000
            metres=int(p.get_attribute('#game','data-route-metres') or 0)
            if not metres:break
            assert metres>prior,(metres,prior)
            prior=metres
            print(round(time.monotonic()-start),metres,p.inner_text('#pin'),flush=True)
            p.wait_for_timeout(60000)
        p.screenshot(path=out/(name+'-arrival.png'))
        assert '驶入' in p.inner_text('#status')
    else:
        mode=os.getenv('STOP','exit')
        hit('#vehicle' if mode=='lane' else '#rampAssist')
        if p.locator('#roadStop').is_visible():
            p.screenshot(path=out/(name+'-choice.png'))
            hit('[data-stop="'+mode+'"]')
            try:p.wait_for_function('game.dataset.car==="false"',timeout=75000 if mode=='exit' else 13000)
            finally:print('Decision',mode,p.inner_text('#status'),flush=True)
            p.screenshot(path=out/(name+'-'+mode+'.png'))
            if mode!='exit':
                assert ('罚款' if mode=='lane' else '应急靠边') in p.inner_text('#status')
                hit('#vehicle')
                hit('[data-stop="board"]')
                p.wait_for_function('game.dataset.car==="true"')
                print('Board',p.inner_text('#status'),flush=True)
                hit('#vehicle')
    assert p.get_attribute('#game','data-car')=='false'
    assert not errors,errors[:1]
    print('Returned to street',p.inner_text('#pin'))
    browser.close()
