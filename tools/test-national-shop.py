"""Fresh CITY_NATIONAL=1 sandbox. No clock advancement or test-only routes."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root=os.environ['CITY_URL']
out=Path(os.environ.get('LIFE_DIR','/tmp/shop'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    mobile=bool(os.environ.get('MOBILE'))
    p=browser.new_page(viewport={'width':390 if mobile else 1280,'height':844},has_touch=mobile,is_mobile=mobile)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.set_default_timeout(16000)
    p.goto(root+'/open-world')
    assert p.locator('html[data-nation="63"]').count()
    def hit(selector):
        loc=p.locator(selector)
        if mobile:loc.tap()
        else:loc.click()
    def choose(name):
        hit('#rides button:has-text("'+name+'")')
        p.wait_for_timeout(1100)
        print(p.inner_text('#body'),flush=True)
    hit('#trip')
    hit('#lines button:has-text("甲区建设用地")')
    p.wait_for_selector('#game[data-near^=road]')
    p.wait_for_timeout(1400)
    hit('#action')
    choose('建生鲜小店')
    p.wait_for_timeout(37000)
    hit('#action')
    p.wait_for_timeout(1600)
    if p.locator('#game').get_attribute('data-floor')!='1':
        hit('#action')
    target=p.locator('#places [data-place=service]')
    target.wait_for()
    hit('#places [data-place=service]')
    p.wait_for_function('game.dataset.near==="service"&&game.dataset.route==="idle"')
    hit('#action')
    choose('营业执照与柜台')
    choose('登记经营')
    choose('进货 6 份')
    choose('开始营业')
    p.wait_for_timeout(10500)
    choose('刷新账目')
    choose('购买简餐')
    assert '累计成交 1 次' in p.inner_text('#body')
    p.screenshot(path=out/('shop-mobile.png' if mobile else 'shop.png'))
    assert not errors,errors
    browser.close()
