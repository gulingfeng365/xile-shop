"""Confirm real browser heartbeats, voluntary handover and the 30-second grace period."""
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1280,'height':860})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(15000)
    p.goto(os.environ['CITY_URL']+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    with p.expect_response(lambda r:r.url.endswith('/presence')):
        p.wait_for_timeout(100)
    p.click('#civic')
    s=p.locator('#society')
    def send(label,action):
        with p.expect_response(lambda r:f'"type":"{action}"' in (r.request.post_data or '')) as response:
            s.get_by_role('button',name=label,exact=True).first.click()
        assert response.value.ok,response.value.text()[:120]
        return response.value.json()
    s.get_by_role('button',name='招聘',exact=True).click()
    p.select_option('#society section select','6')
    send('应聘','apply')
    first=send('接班','start')
    assert first['me']['work']['offSite']
    p.keyboard.press('Escape')
    p.click('#shiftAlert')
    result=send('提前交接','handover')
    assert result['me']['lastShift']['type']=='提前交接'
    p.screenshot(path=out/'handover.png')
    send('接班','start')
    start=time.monotonic()
    p.keyboard.press('Escape')
    p.wait_for_function("document.querySelector('#shiftAlert').textContent.includes('/ 30') && parseInt(document.querySelector('#shiftAlert').textContent.split(' ')[1])>10",timeout=26000)
    p.screenshot(path=out/'absence.png')
    p.wait_for_selector('#shiftAlert',state='hidden',timeout=37000)
    elapsed=time.monotonic()-start
    state=p.evaluate("fetch('/api/world/society').then(r=>r.json())")
    assert elapsed>30 and state['me']['lastShift']['type']=='擅离岗位',(elapsed,state['me']['lastShift'])
    assert state['me']['work'] is None and state['account']['deposit']==2000
    p.click('#civic')
    s.get_by_role('button',name='我的',exact=True).first.click()
    p.screenshot(path=out/'cover.png')
    assert not errors,errors
    print('Browser voluntary handover, absent after',round(elapsed,1),'seconds, coverage',state['me']['lastShift'])
