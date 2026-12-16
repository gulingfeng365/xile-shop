"""Real mobile requests and restored desktop state in the same temporary account."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp'))/'world'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(has_touch=True,viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ['CITY_URL']+'/life')
    page.tap('[href="/city2d"]')
    def open_life():
        page.wait_for_selector('#game[data-near="home"]')
        page.tap('#civic')
        page.wait_for_selector('#society output:has-text("试玩银行")')
        page.locator('#society nav button').nth(3).tap()
    open_life()
    def play():
        with page.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST' and 'habit' in r.request.post_data) as r:
            page.get_by_role('button',name='石头',exact=True).tap()
        assert r.value.ok,r.value.text()[:120]
        return r.value.json()['life']
    assert play()['mood']==100
    assert play()['meters']==[]
    def flip(index):
        with page.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST' and 'console' in r.request.post_data) as r:
            page.locator('.lightsGrid button').nth(index).tap()
        assert r.value.ok,r.value.text()[:120]
        return r.value.json()
    flip(0)
    page.wait_for_timeout(1350)
    state=flip(5)
    assert state['me']['console']['level']==1
    assert state['life']['meters'][0]['key']=='console'
    page.locator('#society meter').wait_for()
    page.locator('.lightsGrid').scroll_into_view_if_needed()
    page.screenshot(path=out/'habit-390.png')
    page.set_viewport_size({'width':1280,'height':850})
    page.reload()
    open_life()
    page.locator('#society meter').wait_for()
    page.locator('.lightsGrid').scroll_into_view_if_needed()
    page.screenshot(path=out/'habit-1280.png')
    assert play()['mood']==100
    assert not errors,errors
    browser.close()
