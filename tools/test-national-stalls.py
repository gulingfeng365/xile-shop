"""Two isolated players, local street market and live bank receipts."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/stalls'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    seller=b.new_page(viewport={'width':1280,'height':840})
    buyer=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    errors=[]
    def market(p):
        p.click('#civic')
        p.click('#society nav button:has-text("市集")')
    def close(p):p.click('#society form button')
    def choose(p,label):
        loc=p.locator('#society section button:visible').filter(has_text=label).first
        if p==buyer:loc.tap()
        else:loc.click()
    def wait(p,label):p.locator('#society').get_by_text(label,exact=False).first.wait_for()
    try:
        for p in [seller,buyer]:
            p.set_default_timeout(22000)
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.goto(os.environ['CITY_URL']+'/open-world')
            p.wait_for_timeout(1800)
        market(seller)
        choose(seller,'购买 · ')
        wait(seller,'就地摆摊')
        choose(seller,'就地摆摊')
        wait(seller,'我的街摊')
        close(seller)
        seller.wait_for_timeout(1200)
        seller.screenshot(path=out/'stall.png')
        market(buyer)
        wait(buyer,'当面买一份')
        close(buyer)
        buyer.wait_for_timeout(500)
        buyer.screenshot(path=out/'stall-touch.png')
        buyer.tap('#quick')
        wait(buyer,'当面买一份')
        choose(buyer,'当面买一份')
        wait(buyer,'买到')
        assert '1980 元' in buyer.inner_text('#society output')
        buyer.screenshot(path=out/'stall-bought.png')
        market(seller)
        wait(seller,'待收 20 元')
        choose(seller,'收摊并结算')
        wait(seller,'已收摊')
        seller.screenshot(path=out/'stall-closed.png')
        print(seller.inner_text('#society footer'),buyer.inner_text('#society footer'),flush=True)
        assert not errors,errors[:2]
    except Exception:
        for p in [seller,buyer]:
            print(p.inner_text('#society footer'),p.inner_text('#status'),errors[:1],flush=True)
        raise
    finally:b.close()
