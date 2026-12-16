"""Visit the ten city centers through the public map and enter all seven additions."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
cities='喜乐城 云埠市 松泽市 澄岭市 明渠市 麦塘市 海棠市 锦湾市 鹭港市 潮田市'.split()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (1280,390):
        mobile=width==390
        p=browser.new_page(viewport={'width':width,'height':844},is_mobile=mobile,has_touch=mobile)
        errors=[]
        p.on('pageerror',lambda e:(errors.append(str(e)),print('Error',str(e),flush=True)))
        p.set_default_timeout(20000)
        p.goto(os.environ['CITY_URL']+'/life')
        p.click('[href="/city2d"]');p.wait_for_selector('#pocket')
        def hit(loc):
            if mobile:loc.tap()
            else:loc.click()
        def photo(name):
            p.wait_for_timeout(480)
            p.screenshot(path=out/f'{name}-{width}.png')
        def walk(loc):
            target=loc.get_attribute('data-place')
            hit(loc)
            p.wait_for_function('k=>game.dataset.near===k&&game.dataset.route==="idle"',arg=target)
            hit(p.locator('#action'))
        for city,name in enumerate(cities):
            hit(p.locator('#trip'))
            assert p.locator('#lines [data-city]').count()==10
            if city==0:photo('ten')
            hit(p.locator(f'#lines [data-city="{city}"]'))
            p.wait_for_selector('#game[data-near^=stop]')
            photo(f'center-{city}')
            assert not errors,errors
            print(width,name,p.locator('#game').evaluate('e=>[e.dataset.x,e.dataset.y,e.dataset.people]'),flush=True)
            if city<3:continue
            walk(p.locator('#places button').filter(has_text='政务大厅').first)
            p.wait_for_selector('#game[data-floor="1"]')
            photo(f'center-lobby-{city}')
            walk(p.locator('#places [data-place=exit]'))
            p.wait_for_selector('#game[data-location=street]')
            walk(p.locator('#places [data-place^=metro-]'))
            p.wait_for_selector('#game[data-location^=metro-]')
            if city==9:
                walk(p.locator('#places [data-place=service]'))
                p.locator('#transport').get_by_role('button',name='上车出发').click()
                p.wait_for_selector('#transport:not([open])',state='attached')
                assert p.get_attribute('#game','data-location').startswith('metro-')
                photo('last-metro')
            walk(p.locator('#places [data-place=exit]'))
            p.wait_for_selector('#game[data-location=street]')
            assert not errors,errors
        hit(p.locator('#civic'))
        s=p.locator('#society')
        s.locator('nav button').first.click()
        s.get_by_label('远行城市').select_option('3')
        hit(s.get_by_role('button',name='到所选城市'))
        p.wait_for_selector('#places button:has-text("澄岭市政务大厅")')
        assert not errors,errors
        p.close()
    browser.close()
