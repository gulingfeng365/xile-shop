"""Run against a fresh isolated society preview. Use --full-shift for real time."""
import sys
import time
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    errors = []
    def open_street():
        page = browser.new_page(viewport={'width': 1280, 'height': 850})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(os.getenv('CITY_URL','http://localhost:3000')+'/life')
        page.click('[href="/city2d"]')
        page.wait_for_selector('#game[data-near="home"]')
        page.click('#civic')
        page.wait_for_selector('#society output:has-text("试玩银行")')
        return page

    def hit(page, label):
        page.locator('#society').get_by_role('button',name=label,exact=True).first.click()

    def command(page, label):
        with page.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST') as result:
            hit(page,label)
        assert result.value.ok, result.value.text()[:120]
        return result.value.json()

    name = '银杏面包房' + str(time.time_ns())[-6:]
    owner = open_street()
    hit(owner,'企业')
    owner.select_option('#society section select','6')
    owner.fill('#society input',name)
    assert command(owner,'登记开业')['account']['deposit']==1500
    hit(owner,name)
    hit(owner,'前往总店')
    owner.wait_for_selector('#game[data-near^="front-"]')
    owner.click('#action')
    owner.click('[data-place=service]')
    owner.wait_for_function("game.dataset.near==='service'&&game.dataset.route==='idle'")
    owner.click('#action')
    owner.click('#rides button:has-text("岗位与企业")')
    assert name in owner.inner_text('#society article')
    owner.set_viewport_size({'width':390,'height':844})
    hit(owner,'企业')
    assert owner.locator('#society').evaluate('d=>d.scrollWidth===d.clientWidth')
    employee = open_street()
    hit(employee,'招聘')
    employee.locator('#society section select').select_option(label='商业零售 · '+name)
    command(employee,'应聘')
    command(employee,'接班')
    start = time.monotonic()
    result = command(employee,'烘烤面包')
    assert result['me']['work']['done']
    assert result['account']['deposit']==2000
    assert not result['firms'][result['me']['firm']]['mine']
    command(employee,'喜乐城中心医院 · 库存 '+str(result['firms'][4]['stock']))
    print('Two sessions, company, physical storefront, shift and delivery passed',flush=True)
    if '--full-shift' in sys.argv:
        employee.wait_for_selector('#society button:enabled:has-text("领薪")',timeout=330000)
        result = command(employee,'领薪 12')
        elapsed = time.monotonic()-start
        assert result['account']['deposit']==2012
        assert 287<=elapsed<291
        print('Paid after',round(elapsed,1),'seconds',flush=True)
    assert not errors, errors
    browser.close()
