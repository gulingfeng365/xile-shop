"""Reach hubs on foot from the public walking map, take a train and fly."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile in [False,True]:
        width=390 if mobile else 1280
        page=browser.new_page(viewport={'width':width,'height':844},is_mobile=mobile,has_touch=mobile)
        errors=[]
        page.on('pageerror',lambda e:(errors.append(str(e)),print('Error',e,flush=True)))
        page.set_default_timeout(23000)
        page.goto(os.environ['CITY_URL']+'/life')
        page.click('[href="/city2d"]');page.wait_for_selector('#armoryOpen')
        dialog=page.locator('#transport')
        def hit(loc):
            if mobile:loc.tap()
            else:loc.click()
        def choose(name):
            hit(dialog.get_by_role('button',name=name,exact=True))
        def photo(label):
            page.wait_for_timeout(350)
            page.screenshot(path=out/f'{label}-{width}.png')
        def walk(prefix):
            hit(page.locator(f'[data-place^="{prefix}"]').first)
            page.wait_for_function("k=>game.dataset.route==='idle'&&game.dataset.near.startsWith(k)",arg=prefix)
            hit(page.locator('#action'))
        def ride(mode,departure,destination,gate):
            hit(page.locator('#mobility'));choose('高铁与航空')
            assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth')
            photo('hubs')
            choose('接驳到'+departure)
            photo(mode+'-outside')
            walk('metro-')
            page.wait_for_function("game.dataset.location.startsWith('metro-')")
            page.wait_for_selector(f'button[data-place=service]:has-text("{gate}")')
            photo(mode+'-hall')
            walk('service')
            assert departure in dialog.inner_text()
            hit(dialog.locator('button').filter(has_text='→ '+destination))
            assert mode in dialog.locator('section').first.inner_text()
            choose('上车出发')
            if mode=='高铁':
                with page.expect_response(lambda r:'"op":"talk"' in (r.request.post_data or '')) as response:
                    hit(dialog.locator('button').filter(has_text='说说话').or_(dialog.locator('button').filter(has_text='打招呼')).first)
                assert response.value.ok,response.value.text()[:150]
                assert response.value.json()['me']['railContacts']
                photo('高铁-邻座')
                choose('车内吸烟 · 违法，乘务员会制止')
                dialog.get_by_text('信誉 −4',exact=False).first.wait_for(timeout=6800)
            photo(mode+'-ride')
            page.wait_for_selector('#transport:not([open])',state='attached')
            assert destination in page.inner_text('#status'),page.inner_text('#status')
            photo(mode+'-arrival')
            walk('exit')
            page.wait_for_selector('#game[data-location=street]')
            assert not errors,errors
            print(width,departure,destination,'OK',flush=True)
        hit(page.locator('#civic'))
        page.wait_for_selector('#society output:has-text("试玩银行")')
        hit(page.locator('#society nav button').nth(3))
        hit(page.get_by_role('button',name='购买烟草',exact=False))
        page.wait_for_selector('#society button:has-text("吸烟 · 余 5")')
        page.evaluate("document.querySelector('#society').close()")
        ride('高铁','喜乐西站','松泽湖站','检票口')
        ride('航空','松泽林溪机场','云埠海湾机场','登机口')
        hit(page.locator('#mobility'))
        dialog.get_by_label('查找车站').fill('灯船船埠')
        picker=dialog.get_by_label('目的站')
        assert picker.locator('option').count()>=9
        picker.select_option('灯船船埠东站')
        choose('上车出发')
        while dialog.is_visible():choose('跳到下一站')
        assert '灯船船埠东站' in page.inner_text('#status')
        assert not errors,errors
        page.close()
    browser.close()
