"""CITY_NATIONAL=1 node tools/with-society-preview.mjs python tools/test-build-site.py"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(os.environ.get('LIFE_DIR', 'build-evidence'))
out.mkdir(parents=True, exist_ok=True)
touch = bool(os.environ.get('MOBILE'))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=844 if touch else 1320, height=390 if touch else 850),
                         is_mobile=touch, has_touch=touch)
    errors = []
    p.on('pageerror', lambda e: (errors.append(str(e)), print('ERROR', e, flush=True)))
    p.set_default_timeout(18000)

    def press(target):
        b = p.locator(target) if target.startswith('#') else p.get_by_role('button', name=target, exact=True)
        b.tap() if touch else b.click()

    def shot(name):
        p.screenshot(path=out/('plot-'+('touch-' if touch else '')+name+'.png'))

    def walk(key):
        press('#places [data-place="'+key+'"]')
        p.wait_for_selector('#game[data-near="'+key+'"][data-route="idle"]')
        press('#action')

    def point(x, y):
        canvas = p.locator('#buildCanvas')
        b = canvas.bounding_box()
        (canvas.tap if touch else canvas.click)(position=dict(x=b['width']*x/840,y=b['height']*y/560))

    def confirm():
        with p.expect_response(lambda r: '/api/world/build?unit=site:' in r.url and r.request.method=='POST') as response:
            press('确认装修')
        assert response.value.ok, response.value.text()
        p.wait_for_selector('#atelier', state='detached')
        saved = response.value.json()
        assert saved['unit'] == p.get_attribute('#game','data-unit')
        assert str(saved['revision']) == p.get_attribute('#game','data-revision')
        return saved

    def construct(rebuild=False):
        press('自由设计 · 隔离试建')
        if not rebuild:
            press('#plotAdd')
        press('#plotTools [data-kind="lift"]')
        grid = p.locator('#plotGrid')
        b = grid.bounding_box()
        pos = {'x': b['width']*4.5/12, 'y': b['height']*4.5/12}
        (grid.tap if touch else grid.click)(position=pos)
        press('#plotTools [data-kind="erase"]')
        pos = {'x': b['width']*9.5/12, 'y': b['height']*9.5/12}
        (grid.tap if touch else grid.click)(position=pos)
        p.select_option('#plotRoof','garden')
        p.select_option('#plotFacade','mint')
        press('#plotUndo')
        assert p.input_value('#plotFacade')=='apricot'
        press('#plotRedo')
        assert p.input_value('#plotFacade')=='mint'
        views=set()
        for _ in range(16):
            press('#plotNext')
            views.add(p.inner_text('#plotYaw'))
        assert len(views)==16
        press('#plotSave')
        press('#plotLoad')
        shot('design')
        with p.expect_response(lambda r: '/api/world/build?site=' in r.url and r.request.method=='POST') as saved:
            press('#plotBuild')
        assert saved.value.ok, saved.value.text()
        p.wait_for_selector('#buildPlot',state='detached')
        print('building',saved.value.text(),flush=True)

    try:
        p.goto(os.environ['CITY_URL']+'/open-world')
        press('#trip')
        press('#lines button:has-text("甲区建设用地")')
        p.wait_for_selector('#game[data-near^=road]')
        site = p.get_attribute('#game','data-near')
        p.wait_for_timeout(1600)
        press('#action')
        construct()
        shot('construction')
        p.wait_for_selector('#places [data-place="door-'+site+'"]', timeout=60000)
        for yaw in range(1,17):
            press('#turnRight')
            p.wait_for_selector(f'#game[data-yaw="{yaw%16}"]')
            if yaw in (3,6,9,12,16):
                p.wait_for_timeout(200)
                shot('street-'+str(yaw))
        walk('door-'+site)
        p.wait_for_selector('#game[data-floor="1"]')
        walk('stairs')
        press('前往 2 层')
        p.wait_for_selector('#game[data-floor="2"]')
        shot('upper')
        press('#decorate')
        press('地板')
        press('盆栽')
        point(540,340)
        shot('interior')
        saved = confirm()
        plant, = saved['plan']['items']
        assert saved['owned']==[plant['id']] and saved['plan']['floor']==1
        walk('lift')
        press('前往 1 层')
        p.wait_for_selector('#game[data-floor="1"]')
        assert p.get_attribute('#game','data-unit') == saved['unit'][:-1]+'1'
        assert not p.locator('[data-place^="furn-"]').count()
        walk('stairs')
        press('前往 2 层')
        p.wait_for_selector('#game[data-floor="2"]')
        assert p.locator('[data-place="furn-'+plant['id']+'"]').count()==1
        press('#decorate')
        point(plant['x']+12,plant['y']+12)
        press('收纳')
        for _ in range(3):
            press('地板')
        stored = confirm()
        assert stored['plan']['items'][0]['stored'] and stored['balance']==saved['balance']
        press('#decorate')
        press('出售 ¥25')
        empty = confirm()
        assert empty['balance']==saved['balance']+25 and not empty['plan']['items']
        walk('lift')
        press('前往 1 层')
        p.wait_for_selector('#game[data-floor="1"]')
        walk('exit')
        p.wait_for_selector('#game[data-location="street"]')
        walk(site)
        press('改建')
        assert p.locator('#plotLevel option').count()==2
        p.select_option('#plotLevel','1')
        assert p.input_value('#plotFacade')=='mint'
        p.select_option('#plotLevel','0')
        assert p.input_value('#plotFacade')=='apricot'
        press('#plotClose')
        walk(site)
        press('拆除试建')
        press('确认拆除')
        p.wait_for_selector('#placeNote',state='hidden')
        p.wait_for_selector('#places [data-place="'+site+'"]:has-text("预留建设用地")',timeout=46000)
        press('#action')
        construct(True)
        assert not errors, errors
        print('PASS',site,flush=True)
    except Exception:
        shot('failure')
        print(p.locator('body').inner_text()[-900:],flush=True)
        raise
    finally:
        browser.close()
