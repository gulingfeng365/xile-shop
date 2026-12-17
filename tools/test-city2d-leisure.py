"""Offer a real nearby session, join by touch and remember a local resident."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    errors=[]
    def start(mobile):
        p=browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1240,'height':840},is_mobile=mobile,has_touch=mobile)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(12000)
        p.goto(os.environ['CITY_URL']+'/life')
        p.click('[href="/city2d"]');p.wait_for_selector('#pocket');p.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
        return p
    a=start(False);b=start(True)
    def click(p,name):
        button=p.locator('#rides').get_by_role('button',name=name,exact=True)
        if p==b:button.tap()
        else:button.click()
    def scene(p):
        p.click('#everyday');click(p,'场景行动')
    def post(p,op,fn):
        with p.expect_response(lambda r:f'"op":"{op}"' in (r.request.post_data or '')) as response:
            fn()
        assert response.value.ok,response.value.text()[:180]
        return response.value.json()['me']
    scene(a);click(a,'我的闲暇');click(a,'写生 · 0 天')
    theme='屋檐下的猫'
    a.locator('#rides').get_by_label('练习主题').select_option(theme)
    hosted=post(a,'host',lambda:click(a,'邀请附近玩家 · 40 秒'))
    assert hosted['leisure']['active']['theme']==theme
    a.wait_for_selector('#game[data-hobby="写生"]')
    b.wait_for_selector('#game[data-nearby="1"]')
    b.wait_for_timeout(2300)
    scene(b)
    picker=b.locator('#rides select')
    peer=picker.locator('option').filter(has_text='邀请一起画速写').first.get_attribute('value')
    picker.select_option(peer)
    joined=post(b,'join',lambda:click(b,'加入旅伴 · 写生《'+theme+'》'))
    assert joined['leisure']['skills']['0']['together']==1
    assert joined['leisure']['active']['theme']==theme
    b.wait_for_selector('#game[data-hobby="写生"]')
    b.screenshot(path=out/'duet.png')
    a.reload();a.wait_for_selector('#pocket')
    scene(a);click(a,'我的闲暇');click(a,'翻看生活相册')
    assert '附近的旅伴' in a.inner_text('#rides')
    assert theme in a.inner_text('#rides')
    a.keyboard.press('Escape')
    b.tap('#everyday')
    who=picker.locator('option[value^="ginkgo-"]').first.get_attribute('value')
    picker.select_option(who)
    click(b,'行程与邀约')
    partner=b.locator('#rides button').filter(has_text='约对方一起')
    if not partner.count():partner=b.locator('#rides button').filter(has_text='加入')
    result=post(b,'hobby',partner.first.tap)
    assert result['streetBonds'][who]['trust']==1
    b.reload();b.wait_for_selector('#pocket')
    scene(b);click(b,'我的闲暇')
    b.screenshot(path=out/'pastimes.png')
    click(b,'翻看生活相册')
    assert b.locator('#rides .actionHint').count()>=2
    b.screenshot(path=out/'diary.png')
    assert not errors,errors
    print('Nearby host, mobile join, hobby with a resident, both diaries after reload passed')
    browser.close()
