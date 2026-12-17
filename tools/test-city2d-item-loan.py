"""Actual Silver Ginkgo lending, private inspection and return across two browsers."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ['CITY_URL']
out = Path(os.getenv('LIFE_DIR', '/tmp/xile-item-loans-shots'))
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    a = browser.new_page(viewport={'width':1240,'height':820})
    b = browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    def press(p, button):
        (button.tap if p == b else button.click)()
    def enter(p):
        p.set_default_timeout(13000)
        p.goto(base+'/life')
        press(p,p.get_by_role('link',name='走进银杏路'))
        p.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
    def market(p):
        press(p,p.locator('#civic'))
        box=p.locator('#society')
        press(p,box.get_by_role('button',name='市集',exact=True))
        expect(box.get_by_text('玩家挂单',exact=True)).to_be_visible()
        return box
    def kindly(p):
        p.locator('#game[data-nearby="1"]').wait_for()
        press(p,p.locator('#everyday'))
        box=p.locator('#rides')
        press(p,box.get_by_role('button',name='善意行动',exact=True))
        sel=box.get_by_label('互动对象')
        option=sel.locator('option').filter(has_text=' · 玩家').first
        expect(option).to_be_attached()
        sel.select_option(option.get_attribute('value'))
        return box
    def act(p,button,kind,op=None):
        def match(r):
            if r.request.method!='POST' or not r.url.endswith('/api/world/society'):
                return False
            q=r.request.post_data_json
            return q.get('type')==kind and (op is None or q.get('op')==op)
        with p.expect_response(match) as r:
            press(p,button)
        assert r.value.ok,r.value.text()
        return r.value.json()
    try:
        enter(a); enter(b)
        m=market(a)
        bought=act(a,m.locator('article').filter(has_text='营养餐 · 余').first.get_by_role('button',name='购买 ·'),'shop')
        assert bought['me']['bag']['6']==1
        press(a,m.locator('form button').first)
        k=kindly(a)
        expect(k.get_by_role('button',name='暂借一份烤盘给对方')).to_have_count(0)
        offered=act(a,k.get_by_role('button',name='暂借一份营养餐给对方',exact=True),'social','loanOffer')
        assert offered['me']['bag']['6']==1
        b.reload()
        b.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
        k=kindly(b)
        accepted=act(b,k.get_by_role('button',name='同意暂借保管营养餐',exact=True),'social','loanAccept')
        assert accepted['account']['deposit']==2000 and not accepted['me']['bag'].get('6')
        m=market(b)
        press(b,m.get_by_text('查看借物',exact=True))
        expect(m.get_by_text('当前保管：营养餐',exact=False)).to_be_visible()
        expect(m.get_by_text('营养餐 × 1',exact=True)).to_have_count(0)
        b.screenshot(path=out/'touch-borrowed-item.png')
        press(b,m.locator('form button').first)
        k=kindly(b)
        returned=act(b,k.get_by_role('button',name='归还营养餐',exact=True),'social','loanReturn')
        assert returned['itemLoans']['borrowed'] is None and returned['account']['deposit']==2000
        a.reload()
        a.wait_for_function("typeof document.querySelector('#everyday')?.onclick === 'function'")
        m=market(a)
        expect(m.get_by_text('营养餐 × 1',exact=True)).to_be_visible()
        a.screenshot(path=out/'desktop-item-returned.png')
        print('Silver Ginkgo: desktop lends actual meal, touch privately inspects and returns; inventory conserved')
    except Exception:
        a.screenshot(path=out/'desktop-error.png')
        b.screenshot(path=out/'touch-error.png')
        raise
    finally:
        browser.close()
