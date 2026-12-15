"""Exercise the public walking-map entry, private car and ferry in Chromium."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':1280,'height':850})
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(os.environ.get('CITY_URL','http://localhost:3000')+'/life')
    page.click('[href="/city2d"]')
    page.wait_for_selector('#game[data-near=home]')
    def hit(label):
        page.locator('#transport').get_by_role('button',name=label,exact=True).click()
    page.click('#mobility')
    hit('私家车')
    hit('云雀小车')
    hit('驶向北方')
    page.keyboard.down('ArrowUp')
    page.wait_for_function('Number(game.dataset.y)<-810')
    page.keyboard.up('ArrowUp')
    page.click('#vehicle')
    assert page.evaluate('JSON.parse(localStorage.ginkgoTravel).garage.distance>1000')
    page.click('#trip')
    page.locator('#lines button:has-text("北辰港")').click()
    page.locator('#places button').first.click()
    page.wait_for_function("game.dataset.route==='idle' && game.dataset.near.startsWith('road-')")
    page.click('#action')
    page.wait_for_selector('#game[data-floor="1"]')
    page.click('#action')
    page.set_viewport_size({'width':375,'height':820})
    page.click('#mobility')
    page.select_option('#transport select','长桥港')
    hit('上车出发')
    assert '渡轮' in page.inner_text('#transport h2')
    hit('下一站下车')
    page.wait_for_selector('#transport:not([open])',state='attached')
    assert '冰镜湾' in page.inner_text('#status')
    page.click('#mobility')
    page.select_option('#transport select','椰风港')
    assert '换乘' in page.inner_text('#transport section')
    hit('上车出发')
    while page.locator('#transport').is_visible():
        hit('跳到下一站')
    assert int(page.get_attribute('#game','data-y'))>1870000
    assert not errors,errors
    print('Passed /life, northbound drive, northern building, ferry, transfer and southern arrival.')
    browser.close()
