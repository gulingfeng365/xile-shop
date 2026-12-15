"""Run only on a locally integrated society."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile in [False,True]:
        issues=[]
        p=b.new_page(viewport={'width':390 if mobile else 1280,'height':844},has_touch=mobile)
        p.on('pageerror',lambda e:issues.append(str(e)))
        p.set_default_timeout(8000)
        p.goto(os.getenv('CITY_URL','http://127.0.0.1:3000')+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#pocket')
        def shot(n):
            if os.getenv('ART_CHECK'): p.screenshot(path='/tmp/'+n+str(int(mobile))+'.png')
        def choose(label):
            p.click('#pocket')
            p.locator('#inventory section button',has_text=label).first.click()
            p.wait_for_timeout(200)
        shot('start')
        choose('泡泡枪')
        p.wait_for_selector('#useItem')
        p.wait_for_selector('#game[data-aiming=true]')
        before=p.evaluate('game.dataset.x')
        if mobile:
            dev=p.context.new_cdp_session(p)
            def point(name,i,x=0,y=0):
                box=p.locator(name).bounding_box()
                return dict(x=box['x']+box['width']/2+x,y=box['y']+box['height']/2+y,id=i)
            def touch(kind,*pts):
                dev.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=list(pts)))
            left=point('#stick',1,25)
            right=point('#useItem',2)
            touch('Start',left)
            touch('Start',left,right)
            p.wait_for_timeout(480)
            touch('Move',left,point('#useItem',2,-25))
            p.wait_for_timeout(180);shot('fair')
            touch('End')
            touch('Start',right)
            p.wait_for_timeout(2200)
            touch('End')
        else:
            p.keyboard.down('j');p.keyboard.down('d')
            p.wait_for_timeout(420);p.keyboard.up('d')
            shot('fair')
            p.wait_for_timeout(2000);p.keyboard.up('j')
        assert p.evaluate('game.dataset.x')!=before
        assert not p.inner_text('#carnival').startswith('彩球 0'),p.inner_text('#carnival')
        for label in ['银杏伞','燕子风筝','陶笛','纸灯笼','拍立得']:
            choose(label)
            if label in ['陶笛','纸灯笼','拍立得']:
                p.keyboard.down('j');p.wait_for_timeout(450);p.keyboard.up('j')
            shot(label)
        assert p.locator('#photo a').get_attribute('href').startswith('data:image/png')
        p.click('#photo button')
        choose('空手')
        p.click('#civic')
        p.locator('#society nav button',has_text='勤务').click()
        p.locator('button',has_text='报名工程兵').click()
        p.wait_for_selector('button:text-is("离队")')
        shot('teams')
        p.locator('button',has_text='前往驻军营区').click()
        p.wait_for_selector('#game[data-near="post-0-1"]')
        p.wait_for_timeout(450);shot('camp')
        p.click('#action')
        p.click('[data-place=service]')
        p.wait_for_function("game.dataset.near==='service'&&game.dataset.route==='idle'")
        p.click('#action')
        p.wait_for_selector('button:text-is("离队")')
        assert not issues,issues
        print('Mobile' if mobile else 'Desktop','street items, simultaneous movement, enlistment and camp entrance passed',flush=True)
        p.close()
    b.close()
