"""Public walking-map controls with two local guest sessions."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url=os.environ['CITY_URL']
out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    page=b.new_page(viewport={'width':1280,'height':860})
    phone=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    for p in (page,phone):
        p.set_default_timeout(14000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#pocket')
    page.wait_for_selector('#game[data-nearby="1"]')
    def select(tab,person=None):
        tab.click('#everyday')
        picker=tab.locator('#rides select')
        if not person:
            person=picker.locator('option[value^="ginkgo-"]').first.get_attribute('value')
        picker.select_option(person)
        tab.get_by_role('button',name='行程与邀约').click()
        return person
    def submit(tab,op,button):
        with tab.expect_response(lambda r:f'"op":"{op}"' in (r.request.post_data or '')) as response:
            button.click()
        assert response.value.ok,response.value.text()[:220]
        return response.value.json()
    who=select(phone)
    phone.screenshot(path=out/'invite-mobile.png')
    assert phone.locator('#placeNote').evaluate('e=>e.scrollWidth<=e.clientWidth')
    data=submit(phone,'meal',phone.locator('#rides button').filter(has_text='请吃面包'))
    assert data['account']['deposit']==2000-data['firms'][6]['price']
    assert data['me']['streetBonds'][who]['trust']==2
    page.wait_for_timeout(1800)
    select(page,who)
    assert '一起吃饭' in page.inner_text('#body'),page.inner_text('#body')
    page.keyboard.press('Escape')
    page.wait_for_timeout(200)
    page.screenshot(path=out/'shared-meal.png')
    select(phone,who)
    phone.get_by_text('跟着走',exact=True).tap()
    phone.wait_for_selector('#walkingWith')
    phone.screenshot(path=out/'walk-mobile.png')
    phone.tap('#stopWatching')
    select(page,who)
    data=submit(page,'walk',page.locator('#rides button').filter(has_text='陪你去'))
    assert data['me']['outing']['id']==who
    page.wait_for_selector('#walkingWith')
    page.screenshot(path=out/'follow.png')
    page.wait_for_selector('#walkingAction[data-op=arrive]',timeout=46000)
    data=submit(page,'arrive',page.locator('#walkingAction'))
    assert 'outing' not in data['me']
    assert not errors,errors
    print('Shared meal, bank debit, two clients, touch dialog, walk and arrival',data['me']['history'][0])
