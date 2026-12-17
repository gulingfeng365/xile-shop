"""Buy actual fruit from the market, then consume it from the existing basket."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base=os.environ['CITY_URL']
assert base.startswith('http://127.0.0.1:')
out=Path(os.getenv('LIFE_DIR','/tmp/xile-fruit-shots'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    p.set_default_timeout(22000)
    def act(button,op):
        def match(r):
            return (r.request.method=='POST' and '/api/world/society' in r.url
                    and r.request.post_data_json.get('type')=='produce' and r.request.post_data_json.get('op')==op)
        with p.expect_response(match) as response:
            button.tap()
        assert response.value.ok,response.value.text()
        return response.value.request.post_data_json,response.value.json()
    try:
        p.goto(base+'/open-world',wait_until='domcontentloaded')
        dialog=p.locator('#society')
        p.locator('#civic').tap()
        dialog.get_by_role('button',name='市集',exact=True).tap()
        dialog.get_by_role('button',name='去菜市场',exact=True).tap()
        p.wait_for_selector('#game[data-near="district-0-10"]',timeout=120000)
        p.locator('#action').tap()
        p.wait_for_selector('#game[data-floor="1"]')
        p.locator('#places [data-place=produce1]').tap()
        p.wait_for_function("game.dataset.near==='produce1' && game.dataset.route==='idle'")
        p.locator('#action').tap()
        stand=dialog.locator('article').filter(has_text='面前').filter(has_text='果品摊')
        buy=stand.get_by_role('button',name='买一份',exact=False)
        order,first=act(buy,'buy')
        f=order['item']
        assert first['me']['basket'][f]==1
        assert first['me']['energy']<100
        button=dialog.get_by_role('button',name='吃一份'+f,exact=True)
        expect(button).to_be_enabled()
        p.screenshot(path=out/'touch-fruit-in-basket.png')
        _,ate=act(button,'eatFruit')
        assert ate['me']['basket'][f]==0 and ate['account']['deposit']==first['account']['deposit']
        assert ate['me']['energy']==min(first['me']['energy']+5,100)
        assert ate['me']['bag'].get('6')==first['me']['bag'].get('6')
        expect(dialog.get_by_text('吃了一份'+f,exact=False).last).to_be_visible(timeout=6000)
        p.screenshot(path=out/'touch-fruit-consumed.png')
        p.reload(wait_until='domcontentloaded')
        saved=p.request.get(base+'/api/world/society').json()
        assert saved['me']['basket'][f]==0 and saved['account']['deposit']==ate['account']['deposit']
        print('touch player bought real fruit and consumed exactly one unit; energy and price match after refresh')
    except Exception:
        p.screenshot(path=out/'touch-error.png')
        raise
    finally:
        browser.close()
