"""A court case and a second, independent witness on a touch phone."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('ARMORY_DIR','/tmp/city-court'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    page=browser.new_page(viewport={'width':1280,'height':860})
    peer=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    for tab in (page,peer):
        tab.on('pageerror',lambda e:errors.append(str(e)))
        tab.set_default_timeout(14000)
        tab.goto(os.environ['CITY_URL']+'/life')
        tab.click('[href="/city2d"]')
        tab.wait_for_selector('#armoryOpen')
    page.wait_for_selector('#game[data-nearby="1"]')

    def send(tab,op,click):
        with tab.expect_response(lambda r:f'"op":"{op}"' in (r.request.post_data or '')) as response:
            click()
        assert response.value.ok,response.value.text()
        return response.value.json()['me']

    page.click('#armoryOpen')
    market=page.locator('#armoryMarket')
    market.locator('summary').click()
    send(page,'contact',market.get_by_text('向街坊打听违禁品').click)
    send(page,'illicitBuy',market.get_by_text('买入',exact=True).first.click)
    page.get_by_label('关闭枪支面板').click()
    case=send(page,'surrender',lambda:page.click('#surrender'))['armory']['case']
    assert case['stage']=='criminalHold'
    peer.wait_for_selector('#streetPhone[data-court]')
    peer.tap('#streetPhone')
    phone=peer.frame_locator('#streetPhoneFrame')
    confirm=phone.get_by_text('确认作证',exact=True)
    confirm.wait_for()
    peer.screenshot(path=out/'witness.png')
    send(peer,'testify',confirm.tap)
    phone.get_by_text('已提交到案证词').wait_for()
    page.click('[data-place="service"]')
    page.wait_for_function("game.dataset.near==='service' && game.dataset.route==='idle'")
    page.keyboard.press('e')
    page.get_by_text('刷新证词').click()
    page.get_by_text('1 名玩家作证').wait_for()
    page.screenshot(path=out/'dossier.png')
    send(page,'statement',page.get_by_text('提交陈述',exact=True).last.click)
    page.keyboard.press('e')
    page.wait_for_selector('.courtSheet[data-stage=sentence]',timeout=26000)
    page.get_by_text('证实主动配合').wait_for()
    page.screenshot(path=out/'judgment.png')
    result=send(page,'appeal',page.locator('#rides').get_by_text('申请复核').click)
    judgment=result['armory']['case']['judgment']
    assert judgment['reviewSeconds']==5 and ['证实主动配合',-5] in judgment['factors']
    assert not errors,errors
    print(judgment)
