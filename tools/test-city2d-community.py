"""Run on a clean, isolated local integration database."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    issues=[]
    def new(w=1280):
        p=b.new_page(viewport={'width':w,'height':840})
        p.set_default_timeout(12000)
        p.on('pageerror',lambda e:issues.append(str(e)))
        p.goto(os.getenv('CITY_URL','http://127.0.0.1:3000')+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#game[data-near=home]')
        p.click('#civic')
        p.wait_for_selector('#society output:has-text("试玩银行")')
        return p
    def hit(page,text):
        page.locator('#society').get_by_role('button',name=text,exact=True).first.click()
    def shot(page,name):
        if os.environ.get('ART_CHECK'):
            page.wait_for_timeout(350)
            page.screenshot(path='/tmp/'+name+'.png')
    def send(page,text):
        with page.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST') as result:
            hit(page,text)
        assert result.value.ok,result.value.text()[:120]
        return result.value.json()
    a=new()
    hit(a,'街坊')
    send(a,'夜班食堂')
    a.wait_for_selector('#society button:has-text("去现场")')
    shot(a,'kitchen-board')
    hit(a,'去现场')
    a.wait_for_selector('[data-place^=event-]')
    shot(a,'kitchen-stall')
    a.click('[data-place^=event-]')
    a.wait_for_function("game.dataset.route==='idle' && game.dataset.near.startsWith('event-')")
    a.click('#action')
    assert send(a,'当志愿者')['projects'][0]['progress']==1
    c=new(390)
    hit(c,'市集')
    shot(c,'kitchen-mobile')
    for n in range(3):
        with c.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST'):
            c.locator('#society article:has-text("面包房") button:has-text("购买")').first.click()
    hit(c,'街坊')
    for n in range(3):
        result=send(c,'捐一份餐')
    assert result['projects'][0]['success']
    assert result['districts'][0]['mealsUntil']>result['tick']
    a.reload();a.wait_for_selector('#game[data-near=home]')
    a.click('#civic')
    a.wait_for_selector('#society output:has-text("试玩银行")')
    hit(a,'街坊')
    assert '志愿履历 1' in a.inner_text('#society')
    assert not issues,issues
    print('Community kitchen, physical kiosk, second player supplies meals, shared outcome passed')
    b.close()
