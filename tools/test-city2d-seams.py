"""Follow the normal bus and driving controls through both lake tunnels."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for vertical,title in enumerate(['东湖花市','大学与医院']):
        p=b.new_page(viewport={'width':1140,'height':790})
        p.set_default_timeout(26000)
        faults=[]
        p.on('pageerror',lambda e:(faults.append(str(e)),print(e,flush=True)))
        p.goto(os.getenv('CITY_URL','http://127.0.0.1:3035')+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#game[data-near=home]')
        p.click('[data-place=bus]')
        p.wait_for_selector('#game[data-near=bus][data-route=idle]')
        p.click('#action')
        p.locator('#rides').get_by_role('button',name=title,exact=True).click()
        p.click('#zoomOut');p.click('#zoomOut')
        if vertical:
            p.click('#mobility')
            for text in ['私家车','驶向南方']:p.locator('#transport').get_by_role('button',name=text,exact=True).click()
        else:p.click('#vehicle')
        p.wait_for_selector('#game[data-car=true]')
        key='ArrowDown' if vertical else 'ArrowRight'
        p.keyboard.down(key)
        p.wait_for_selector('#game[data-tunnel=true]')
        if os.getenv('ART_CHECK'):p.screenshot(path=f'/tmp/tunnel-{vertical}.png')
        p.wait_for_function('Number(game.dataset.y)>1470' if vertical else 'Number(game.dataset.x)>1950')
        p.keyboard.up(key)
        assert not faults
        assert p.get_attribute('#game','data-tunnel')=='false'
        print('Lake transit',title,'passed',flush=True)
        p.close()
    b.close()
