"""Two independent browsers. Run only with the local society test service."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    def join(width):
        page=browser.new_page(viewport={'width':width,'height':840})
        page.set_default_timeout(10000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(os.getenv('CITY_URL','http://127.0.0.1:3000')+'/life')
        page.click('[href="/city2d"]')
        page.wait_for_selector('#game[data-near=home]')
        return page
    def market(p):
        p.click('#civic')
        p.wait_for_selector('#society output:has-text("试玩银行")')
        p.click('#society nav button:has-text("市集")')
    def post(p,selector):
        with p.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST') as result:
            p.locator(selector).first.click()
        assert result.value.ok,result.value.text()[:150]
        return result.value.json()
    a=join(1280)
    b=join(390)
    for p in [a,b]:
        p.wait_for_selector('#game[data-nearby="1"]')
    market(a)
    stock=post(a,'#society article:has-text("面包房") button:has-text("购买")')
    price=stock['account']['deposit']
    post(a,'#society button:has-text("上架一份")')
    market(b)
    assert b.locator('#society').evaluate('d=>d.scrollWidth===d.clientWidth')
    bought=post(b,'#society button:has-text("买下")')
    assert bought['me']['bag']['6']==1 and bought['account']['deposit']==1980
    b.close()
    a.reload()
    a.wait_for_selector('#game[data-nearby="0"]')
    market(a)
    a.wait_for_selector('#society output:has-text("'+str(price+20)+' 元")')
    assert not errors,errors
    print('Two browsers, presence, purchase, sale, bank and reconnect passed')
    browser.close()
