"""Operate full round trips in Chromium, collecting reserved shift pay once."""
import os,time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for city in range(3):
        ctx=b.new_context(viewport={'width':390 if city==1 else 1280,'height':830})
        errors=[]
        p=ctx.new_page()
        p.set_default_timeout(21000)
        p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
        p.on('response',lambda r:print(r.status,r.url,flush=True) if r.status>=400 and 'society' in r.url else None)
        url=os.getenv('CITY_URL','http://127.0.0.1:3035')
        def shot(note):
            if os.getenv('ART_CHECK'):p.screenshot(path=f'/tmp/driver-{city}-{note}.png')
        def hit(label):
            p.locator('#society button',has_text=label).first.click()
        def load():
            p.goto(url+'/life')
            p.click('[href="/city2d"]')
            p.wait_for_selector('#pocket')
            p.click('#civic')
        load();hit('车队')
        p.locator('#society select').first.select_option(str(city))
        hit('接班驾驶电车')
        start=time.monotonic()
        hit('进入驾驶室')
        for leg in range(1,15):
            if city==1 and leg==5:
                p.reload()
                p.wait_for_selector('#pocket')
                p.click('#civic')
                hit('进入驾驶室')
            p.click('#tramPower')
            if leg==1:
                p.wait_for_timeout(3300)
                p.keyboard.down('Space');p.wait_for_timeout(1450);p.keyboard.up('Space')
                p.click('#tramPower')
                p.wait_for_timeout(1100);shot('power')
            p.wait_for_selector('#tramDoor:enabled',timeout=70000)
            x=int(p.get_attribute('#game','data-x'))
            assert x==([60,360,175][city]+4+9*min(leg,14-leg))*840+631
            if leg in [1,7,14]:shot('stop'+str(leg))
            if leg%2:p.keyboard.press('e')
            else:p.click('#tramDoor')
            p.wait_for_selector(f'#tramPanel[data-leg="{leg}"]')
            print(city,leg,round(time.monotonic()-start,1),p.inner_text('#tramInfo'),flush=True)
            assert not errors,errors
        p.wait_for_timeout(max(0,int(294000-1000*(time.monotonic()-start))))
        p.click('#tramPause')
        shot('return')
        with p.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST') as resp:
            hit('领取值乘津贴')
        v=resp.value.json()
        assert v['account']['deposit']==2014 and v['me']['tramTrips']==1 and 'tram' not in v['me']
        assert v['districts'][city]['tramRiders']>=20
        print('Receipt',city,v['account'],v['districts'][city]['tramRiders'],flush=True)
        ctx.close()
    b.close()
