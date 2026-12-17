"""Cross the real isolated creation, publishing, and bookshelves in desktop and mobile."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(os.environ.get('LIFE_DIR', '/tmp/xile-reprint-shots'))
out.mkdir(parents=True, exist_ok=True)
title, pen, literal = '灯下的雨', '石舟', '雨停后，车站的灯还亮着。'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox'])
    a = b.new_page(viewport={'width':1240,'height':820})
    m = b.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True)
    def tap(p, x):
        (x.tap if p == m else x.click)()
    def choose(p, scope, label):
        tap(p, scope.get_by_role('button',name=label,exact=True).first)
    def assoc(p):
        panel = p.locator('#society')
        tap(p,p.locator('#civic'))
        choose(p,panel,'结社')
        return panel
    def culture(p):
        box=p.locator('#rides')
        tap(p,p.locator('#everyday'))
        choose(p,box,'场景行动')
        choose(p,box,'创作与阅读')
        return box
    try:
        for p in (a,m):
            p.set_default_timeout(15000)
            p.goto(os.environ['CITY_URL']+'/open-world',wait_until='domcontentloaded')
        panel=assoc(a)
        panel.get_by_label('社团名称',exact=True).fill('灯下读书会')
        choose(a,panel,'成立社团')
        expect(panel.get_by_text('灯下读书会',exact=True)).to_be_visible()
        choose(a,panel,'法人业务')
        panel.get_by_label('法人名称',exact=True).fill('灯下出版社')
        choose(a,panel,'登记法人')
        expect(panel.get_by_text('法人余额 120 元')).to_be_visible()
        panel.locator('form button').first.click()
        shelf=culture(a)
        choose(a,shelf,'写新作品')
        shelf.get_by_label('标题').fill(title)
        shelf.get_by_label('笔名').fill(pen)
        shelf.get_by_label('正文').fill(literal)
        choose(a,shelf,'保存为私密手稿')
        choose(a,shelf,title+' · 第 1 版')
        shelf.get_by_role('checkbox').check()
        choose(a,shelf,'发布已保存的版本')
        expect(shelf.get_by_role('button',name=title+' · '+pen)).to_be_visible()
        choose(a,shelf,title+' · 第 1 版')
        license=shelf.get_by_role('button',name='授权印 6 份 · 法人支付 24 元')
        expect(license).to_be_disabled()
        shelf.get_by_label('我同意发行这一版；已购读者在我撤下后仍能阅读').check()
        expect(license).to_be_enabled()
        a.screenshot(path=out/'desktop-author-license.png')
        license.click()
        expect(shelf.get_by_role('button',name=title+' · '+pen)).to_be_visible()
        panel=assoc(m)
        choose(m,panel,'法人业务')
        with m.expect_response(lambda r:r.request.method=='POST' and '"op":"buy"' in (r.request.post_data or '')) as res:
            choose(m,panel,'购买图书 · 12 元')
        assert res.value.ok and res.value.json()['account']['deposit']==1988
        choose(m,panel,'我的书架')
        expect(panel.get_by_text(literal,exact=True)).to_be_visible()
        choose(a,shelf,title+' · 第 1 版')
        choose(a,shelf,'从阅览架撤下已发布版本')
        expect(shelf.get_by_role('button',name=title+' · '+pen)).to_have_count(0)
        m.reload(wait_until='domcontentloaded')
        panel=assoc(m)
        choose(m,panel,'我的书架')
        expect(panel.get_by_text(literal,exact=True)).to_be_visible()
        m.screenshot(path=out/'touch-owned-copy-after-withdrawal.png')
        print('desktop publisher authorized; touch bought once; existing copy visible after withdrawal and refresh')
    except Exception:
        a.screenshot(path=out/'author-error.png')
        m.screenshot(path=out/'reader-error.png')
        raise
    finally:
        b.close()
