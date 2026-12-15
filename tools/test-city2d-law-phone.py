"""Exercise the ordinary phone's police app and its live statute gate."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

url=os.environ['CITY_URL']
out=Path(os.getenv('ARMORY_DIR','/tmp/city-armory-r73'))
out.mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]

    def player():
        page=browser.new_page(viewport={'width':1280,'height':840})
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.set_default_timeout(12000)
        page.goto(url+'/life')
        page.click('[href="/city2d"]')
        page.wait_for_selector('#armoryOpen')
        return page

    speaker=player()
    witness=player()
    speaker.wait_for_selector('#game[data-nearby="1"]')
    speaker.click('#civic')
    law=speaker.locator('#society').get_by_role('button',name='法典',exact=True)
    law.click()
    speaker.locator('#society article').filter(has_text='反歧视').get_by_text('未生效',exact=True).wait_for()
    speaker.keyboard.press('Escape')
    speaker.click('#everyday')
    actions=speaker.locator('#placeNote')
    actions.get_by_role('button',name='语言',exact=True).click()
    picker=actions.get_by_label('互动对象')
    alias=picker.locator('option').filter(has_text='玩家').first.get_attribute('value')
    assert alias
    picker.select_option(alias)
    with speaker.expect_response(lambda r:'"op":"verbal"' in (r.request.post_data or '')) as event:
        actions.get_by_role('button',name='针对性取向的言语攻击',exact=True).click()
    assert event.value.ok,event.value.text()
    speaker.wait_for_selector('#placeNote',state='hidden')

    witness.click('#streetPhone')
    handset=witness.frame_locator('#streetPhoneFrame')
    handset.get_by_text('针对性取向的言语攻击 · 无生效条文').wait_for()
    with witness.expect_response(lambda r:'"op":"report"' in (r.request.post_data or '')) as rejected:
        handset.get_by_role('button',name='报警',exact=True).click()
    assert rejected.value.status==409
    handset.get_by_text('该行为没有生效条文，警方不予受理').wait_for()
    witness.screenshot(path=out/'phone-law.png')
    assert not errors,errors
    print('A real phone report reached the server and was rejected by the inactive rule.')
