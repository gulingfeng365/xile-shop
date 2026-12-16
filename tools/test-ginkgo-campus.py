"""Walk from the original /life entrance, capture the same school from all angles."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/ginkgo-campus'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    mobile=bool(os.getenv('MOBILE'))
    p=b.new_page(viewport={'width':390 if mobile else 1200,'height':840},has_touch=mobile,is_mobile=mobile)
    p.set_default_timeout(25000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    def activate(selector):
        locator=p.locator(selector)
        if mobile:
            locator.tap()
        else:
            locator.click()
    p.goto(os.environ['CITY_URL']+'/life')
    activate('a.primary[href="/city2d"]')
    p.wait_for_timeout(1800)
    activate('#places [data-place=school]')
    p.wait_for_function("game.dataset.near==='school' && game.dataset.route==='idle'")
    p.wait_for_timeout(1000)
    for index in range(16):
        assert not errors,errors[:2]
        p.screenshot(path=out/('school-'+str(index)+'.png'))
        activate('#turnRight')
        p.wait_for_timeout(420)
    activate('#action')
    p.wait_for_timeout(1300)
    p.screenshot(path=out/'school-entry.png')
    print(p.get_attribute('#game','data-location'),p.inner_text('#status'),errors[:2],flush=True)
    if os.getenv('ENTER'):assert p.get_attribute('#game','data-floor')=='1'
    b.close()
