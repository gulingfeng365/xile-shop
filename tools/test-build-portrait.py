"""Portrait touch regression for zoom, copy, undo, storage and a new browser."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base = os.environ['CITY_URL']
assert urlsplit(base).hostname == '127.0.0.1'
out = Path(os.environ.get('LIFE_DIR','/tmp/build'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors = []

    def open_home():
        page = browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        page.set_default_timeout(12000)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(base+'/city2d')
        page.wait_for_selector('#game[data-near="home"]')
        page.tap('#action')
        page.tap('#enterHome')
        page.wait_for_selector('#decorate')
        return page

    def press(name):
        p.locator('#atelier').get_by_role('button',name=name,exact=True).tap()

    def tap(x,y):
        box = p.locator('#buildCanvas').bounding_box()
        p.touchscreen.tap(box['x']+x*box['width']/840,box['y']+y*box['height']/560)

    def read(page):
        return page.evaluate("async ()=> (await fetch('/api/world/build')).json()")

    try:
        p = open_home()
        initial = read(p)
        p.tap('#decorate')
        tap(396,186)
        press('缩放 1×')
        press('复制')
        # Zoom centres on the selected sofa and clamps the upper edge.
        tap(420,525)
        expect(p.locator('#atelier .cost')).to_contain_text('支出 ¥680')
        press('撤销')
        expect(p.locator('#atelier .cost')).to_contain_text('支出 ¥0')
        press('重做')
        p.screenshot(path=out/'build-portrait-copy.png')
        press('缩放 1.5×')
        press('缩放 2×')
        press('确认装修')
        p.wait_for_selector('#atelier',state='detached')
        saved = read(p)
        assert saved['balance']==initial['balance']-680
        sofas = [i for i in saved['plan']['items'] if i['kind']=='sofa']
        assert len(sofas)==2 and sofas[0]['id']!=sofas[1]['id']
        assert [sofas[1]['id']]==saved['owned']
        p.context.close()
        other = open_home()
        reopened = read(other)
        assert reopened['plan']==saved['plan'] and not reopened['owned']
        assert reopened['balance']==initial['balance']
        other.screenshot(path=out/'build-portrait-reopen.png')
        print('portrait copy, undo, redo, distinct asset, new session',saved['revision'],saved['balance'])
        assert not errors, errors
    except Exception:
        for ctx in browser.contexts:
            for page in ctx.pages:
                page.screenshot(path=out/'portrait-failure.png')
        print(errors)
        raise
    finally:
        browser.close()
