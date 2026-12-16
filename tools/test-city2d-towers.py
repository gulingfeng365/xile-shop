"""Visit tower lobbies, intermediate levels and roofs through the walking entry."""
from playwright.sync_api import sync_playwright
import os, re
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for city,station in enumerate(['杏林广场','海港会展中心','松溪花园']):
        p=browser.new_page(viewport={'width':390 if city==2 else 1280,'height':850})
        issues=[]
        p.on('pageerror',lambda e:(issues.append(str(e)),print(e,flush=True)))
        p.set_default_timeout(17000)
        p.goto(os.getenv('CITY_URL','http://127.0.0.1:3015')+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#game[data-near=home]')
        def shot(n):
            p.wait_for_timeout(300)
            if os.getenv('ART_CHECK'):p.screenshot(path=f'/tmp/tower-{city}-{n}.png')
        def walk(prefix):
            p.locator('[data-place^="'+prefix+'"]').first.click()
            p.wait_for_function("game.dataset.near.startsWith('"+prefix+"')&&game.dataset.route==='idle'")
            p.click('#action')
        def lift(label):
            walk('stairs')
            p.locator('#rides button').filter(has_text=re.compile('^'+label)).first.click()
        shot('home')
        p.click('#mobility')
        for label in ['轨道交通','直达'+station]:
            p.locator('#transport').get_by_role('button',name=label,exact=True).first.click()
        p.wait_for_selector('#game:not([data-passenger])',timeout=180000)
        p.click('#zoomOut');p.click('#zoomOut');shot('view')
        walk('road-')
        shot('lobby')
        walk('stairs')
        shot('choices')
        p.locator('#rides button').first.click()
        p.wait_for_function("Number(game.dataset.floor)>=12")
        top=p.get_attribute('#game','data-floor')
        shot('roof')
        walk('service')
        p.click('#rides button:has-text("照料屋顶花园")')
        assert '一束花' in p.inner_text('#body')
        p.click('#rides button:has-text("照料屋顶花园")')
        assert '明天' in p.inner_text('#body')
        p.keyboard.press('Escape')
        lift('7F ·')
        assert p.get_attribute('#game','data-floor')=='7'
        shot('upper')
        walk('service')
        p.click('#rides button:has-text("打听楼里的事")')
        p.keyboard.press('Escape')
        walk('exit');walk('exit')
        p.wait_for_selector('#game[data-location=street]')
        assert not issues,issues
        print(station,top,'roof, 7F, lobby and street OK',flush=True)
        p.close()
    browser.close()
