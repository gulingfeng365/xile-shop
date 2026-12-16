"""Fund and visit a public works site, with no local year advance."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/works'))
out.mkdir(exist_ok=True,parents=True)
mobile=bool(os.getenv('MOBILE'))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390 if mobile else 1280,'height':844},has_touch=mobile,is_mobile=mobile)
    p.set_default_timeout(22000)
    errors=[]
    p.on('pageerror',lambda e: (errors.append(str(e)),print(e,flush=True)))
    p.goto(os.environ['CITY_URL']+'/open-world')
    def hit(target):
        if mobile:target.tap()
        else:target.click()
    def shot(tag):
        p.screenshot(path=out/('works-'+tag+('-touch' if mobile else '')+'.png'))
    def apply(label):
        row=p.locator('#projects article').filter(has_text=label).first
        hit(row.locator('button'))
        p.locator('#projects article').filter(has_text=label).filter(has_text='待派工').first.wait_for()
        print(p.inner_text('#stats'),flush=True)
    def refresh():
        hit(p.locator('#reloadWorks'))
        p.wait_for_timeout(1700)
    try:
        p.wait_for_timeout(2000)
        hit(p.locator('#publicWorks'))
        p.wait_for_selector('#projects article')
        shot('initial')
        apply('西北地块')
        apply('南北支路')
        p.wait_for_timeout(7000)
        refresh()
        shot('progress')
        p.wait_for_timeout(12900)
        refresh()
        p.locator('#projects article:has-text("西北地块"):has-text("可建设空地")').first.wait_for()
        apply('西北地块')
        p.wait_for_timeout(12000)
        refresh()
        shot('rebuild')
        apply('南北支路')
        p.wait_for_timeout(33000)
        refresh()
        p.wait_for_selector('#projects article:has-text("街坊公寓已竣工")')
        p.wait_for_selector('#projects article:has-text("铺设支路已竣工")')
        shot('finished')
        hit(p.locator('#projects button:has-text("去街段现场")'))
        p.wait_for_selector('#game[data-near^=stop]',timeout=180000)
        p.wait_for_timeout(1000)
        shot('street')
        p.click('#places button:has-text("街坊公寓")')
        p.wait_for_function("game.dataset.near.startsWith('road-') && game.dataset.route==='idle'")
        p.click('#action')
        p.wait_for_selector('#game[data-floor="1"]')
        shot('inside')
        assert not errors,errors[:1]
        print('Reopened',p.get_attribute('#game','data-location'),flush=True)
    except Exception:
        print(p.inner_text('#stats'),p.inner_text('#status'),flush=True)
        shot('error')
        raise
    finally:b.close()
