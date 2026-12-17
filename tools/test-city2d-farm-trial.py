"""Walk into the existing farm, actually grow one sample crop, then settle a sale."""
import os
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
base=os.environ['CITY_URL']
assert base.startswith('http://127.0.0.1:')
out=Path(os.getenv('LIFE_DIR','/tmp/xile-farm-trial-shots'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    farmer=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    buyer=b.new_page(viewport={'width':1240,'height':820})
    def click(p,element):
        (element.tap if p==farmer else element.click)()
    def market(p):
        box=p.locator('#society')
        click(p,p.locator('#civic'))
        click(p,box.get_by_role('button',name='市集',exact=True))
        return box
    def farm_desk():
        click(farmer,farmer.locator('#action'))
        click(farmer,farmer.locator('#rides').get_by_role('button',name='逛菜市场',exact=True))
        return farmer.locator('#society')
    def act(p,element,kind,op=None):
        def match(r):
            if not r.request.method=='POST' or '/api/world/society' not in r.url:return False
            q=r.request.post_data_json
            return q.get('type')==kind and (op is None or q.get('op')==op)
        with p.expect_response(match) as found:
            click(p,element)
        assert found.value.ok,found.value.text()
        return found.value.json()
    def current(p):
        r=p.request.get(base+'/api/world/society')
        assert r.ok,r.text()
        return r.json()
    try:
        for p in (farmer,buyer):
            p.set_default_timeout(22000)
            p.goto(base+'/open-world',wait_until='domcontentloaded')
        f=market(farmer)
        before=current(farmer)['account']['deposit']
        wheat=f.locator('article').filter(has_text='小麦 · 余').first
        bought=act(farmer,wheat.get_by_role('button',name='购买 ·',exact=False),'shop')
        budget=bought['account']['deposit']
        assert bought['me']['bag']['10']==1 and budget<before
        click(farmer,f.get_by_role('button',name='去菜市场',exact=True))
        farmer.wait_for_selector('#game[data-near="district-0-10"]',timeout=120000)
        click(farmer,farmer.locator('#action'))
        farmer.wait_for_selector('#game[data-floor="1"]')
        click(farmer,farmer.locator('#places [data-place=service]'))
        farmer.wait_for_function("game.dataset.near==='service' && game.dataset.route==='idle'")
        f=farm_desk()
        planted=act(farmer,f.get_by_role('button',name='播种一份小麦',exact=True),'farmTrial','sow')
        assert planted['farmTrial']['plot']['readyAt']-planted['farmTrial']['plot']['startedAt']==720000
        assert planted['me']['bag']['10']==0 and planted['account']['deposit']==budget
        expect(f.get_by_role('button',name='收获示范田小麦',exact=True)).to_be_disabled()
        farmer.screenshot(path=out/'touch-growing-wheat.png')
        click(farmer,f.locator('form button').first)
        farmer.wait_for_function("""async()=>{const d=await(await fetch('/api/world/society')).json();
         return d.farmTrial?.plot?.readyAt<=d.now}""",polling=1500,timeout=35000)
        f=farm_desk()
        harvested=act(farmer,f.get_by_role('button',name='收获示范田小麦',exact=True),'farmTrial','harvest')
        assert harvested['me']['bag']['10']==2 and harvested['account']['deposit']==budget
        expect(f.get_by_text('小麦 × 2',exact=True)).to_be_visible()
        farmer.screenshot(path=out/'touch-harvest-in-basket.png')
        stock=f.locator('article').filter(has_text='小麦 × 2')
        quote=37
        stock.get_by_role('spinbutton',name='挂单单价').fill(str(quote))
        listing=act(farmer,stock.get_by_role('button',name='上架一份',exact=True),'sell')
        sale=listing['me']['offer']['id']
        assert listing['me']['bag']['10']==1 and listing['account']['deposit']==budget
        initial=current(buyer)['account']['deposit']
        m=market(buyer)
        offer=m.locator('article').filter(has_text='挂单 '+str(sale)).filter(has_text='小麦 · '+str(quote)+' 元')
        purchased=act(buyer,offer.get_by_role('button',name='买下',exact=True),'purchase')
        assert purchased['me']['bag']['10']==1 and purchased['account']['deposit']==initial-quote
        assert current(farmer)['account']['deposit']==budget+quote
        buyer.screenshot(path=out/'desktop-bought-harvest.png')
        print('touch farm walk, one seed, real clock, two wheat; separate desktop buys one and exact proceeds settle')
    except Exception:
        farmer.screenshot(path=out/'touch-error.png')
        buyer.screenshot(path=out/'desktop-error.png')
        raise
    finally:
        b.close()
