"""Carry a note between two independently moving courtyard neighbors."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.environ.get('LIFE_DIR','/tmp'))/'world'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(os.environ['CITY_URL']+'/life')
    p.tap('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    p.tap('#everyday')
    menu=p.locator('#rides')
    menu.get_by_role('button',name='善意行动',exact=True).tap()
    picker=menu.locator('select')
    who=picker.locator('option[value^="ginkgo-"]').first.get_attribute('value')
    picker.select_option(who)
    def submit(op,button):
        with p.expect_response(lambda r:f'"op":"{op}"' in (r.request.post_data or '')) as r:
            button.tap()
        assert r.value.ok,r.value.text()[:175]
        return r.value.json()['me']
    try:
        target=submit('promise',menu.get_by_role('button').filter(has_text='带话'))['letter']
        p.wait_for_selector('#walkingWith:not([hidden])')
        p.screenshot(path=out/'letter-walk.png')
        p.wait_for_selector('#walkingAction:has-text("转告口信"):visible',timeout=88000)
        p.screenshot(path=out/'letter-meet.png')
        me=submit('deliver',p.locator('#walkingAction'))
        assert not me.get('letter')
        assert all(me['streetBonds'][k]['trust']==1 for k in [who,target['to']])
        p.reload();p.wait_for_selector('#pocket')
        p.tap('#civic')
        p.wait_for_selector('#society output:has-text("试玩银行")')
        p.locator('#society nav button').nth(7).tap()
        p.wait_for_selector('#society article:has-text("收到口信")')
        p.screenshot(path=out/'letter-after.png')
        assert not errors,errors
    finally:
        print(who,errors[:3],p.inner_text('#status'),flush=True)
        p.screenshot(path=out/'letter-end.png')
    b.close()
