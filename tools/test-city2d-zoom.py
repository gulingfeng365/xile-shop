from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    base=os.getenv('CITY_URL','http://127.0.0.1:3035')
    for mobile in [False,True]:
        p=b.new_page(viewport={'width':390 if mobile else 1280,'height':850},has_touch=mobile)
        p.set_default_timeout(25000)
        faults=[]
        p.on('pageerror',lambda e:(faults.append(str(e)),print(e)))
        p.goto(base+'/life');p.click('[href="/city2d"]')
        p.wait_for_selector('#game[data-near=home]')
        p.click('#zoomOut')
        def zoom():return float(p.get_attribute('#game','data-zoom'))
        assert zoom()==.88
        screen=p.locator('#game')
        screen.hover()
        if mobile:
            box=screen.bounding_box()
            x=box['x']+box['width']/2;y=box['y']+box['height']/2
            cdp=p.context.new_cdp_session(p)
            def touch(evt,gap):
                pts=[] if not gap else [dict(id=i,x=x+d*gap,y=y) for i,d in enumerate([-1,1])]
                cdp.send('Input.dispatchTouchEvent',dict(type='touch'+evt,touchPoints=pts))
            touch('Start',40);touch('Move',80);touch('Move',132);touch('End',0)
            p.wait_for_function('Number(game.dataset.zoom)===1.55')
            touch('Start',130);touch('Move',90);touch('Move',32);touch('End',0)
        else:
            for _ in range(5):p.mouse.wheel(0,240)
        p.wait_for_function('Number(game.dataset.zoom)===.68')
        assert p.get_attribute('#game','data-near')=='home'
        assert p.get_attribute('#game','data-route')=='idle'
        assert p.is_disabled('#zoomOut')
        p.screenshot(path='/tmp/zoom-'+str(mobile)+'.png')
        p.click('#zoomReset');assert zoom()==1
        for _ in range(6):p.keyboard.press('Equal')
        assert zoom()==1.55 and p.is_disabled('#zoomIn')
        p.keyboard.press('0');assert zoom()==1
        assert not faults and p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print('Touch' if mobile else 'Desktop','zoom 68-155%, no accidental walk',flush=True)
        p.close()
    b.close()
