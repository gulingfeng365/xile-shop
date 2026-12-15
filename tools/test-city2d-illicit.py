"""Play the abstract item economy using the live simulation and bank receipts."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

url=os.environ['CITY_URL']
out=Path(os.getenv('ARMORY_DIR','/tmp/city-armory-r73'))
out.mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page.set_default_timeout(14000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(url+'/life')
    page.tap('[href="/city2d"]')
    page.tap('#armoryOpen')
    market=page.locator('#armoryMarket')
    market.locator('summary').tap()

    def order(label,op,section=market):
        with page.expect_response(lambda r:r.url.endswith('/society') and f'"op":"{op}"' in (r.request.post_data or '')) as pending:
            section.get_by_role('button',name=label,exact=True).tap()
        assert pending.value.ok,pending.value.text()
        return pending.value.json()

    order('向街坊打听违禁品','contact')
    bottle=market.locator('section').filter(has_text='毒品 B')
    bottle.get_by_label('毒品 B纯度').select_option('2')
    bought=order('买入','illicitBuy',bottle)
    assert bought['account']['deposit']==1797
    assert bought['me']['armory']['goods']['b'][2]==1
    bottle.get_by_label('毒品 B纯度').select_option('2')
    sold=order('卖出','illicitSell',bottle)
    assert sold['account']['deposit']==1937
    order('购入 1 份通用材料 · 45 元','illicitMaterials')
    flat=market.locator('section').filter(has_text='毒品 A')
    flat.get_by_label('毒品 A纯度').select_option('0')
    made=order('尝试制作','illicitMake',flat)
    assert made['me']['armory']['materials']==0
    assert made['me']['armory']['case']['criminal']
    assert made['me']['armory']['case']['offences'][-1]['evidence']['quality']==0
    market.screenshot(path=out/'illicit.png')
    assert not errors,errors
    print('Mobile browser verified numbered goods, purity, bank buy/sell, abstract craft and criminal evidence.')
