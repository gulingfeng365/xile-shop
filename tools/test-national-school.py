"""Follow a child to school, sit an entrance exam, then apply for public service."""
import os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/work'))
out.mkdir(exist_ok=True,parents=True)
city=os.environ.get('CITY','0')
mobile=bool(os.environ.get('MOBILE'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390 if mobile else 1280,'height':844},has_touch=mobile,is_mobile=mobile)
    p.set_default_timeout(22000)
    errors=[]
    p.on('pageerror',lambda e: (errors.append(str(e)),print(e,flush=True)))
    p.goto(os.environ['CITY_URL']+'/open-world')
    dialog=p.locator('#society')
    def choose(label):
        b=dialog.get_by_text(label,exact=True).first
        b.tap() if mobile else b.click()
    try:
        p.wait_for_timeout(1500)
        p.click('#civic')
        assert dialog.locator('form select option').count()==63
        if city!='0':
            p.select_option('#society form select',city)
            p.wait_for_timeout(1400)
        choose('学业')
        choose('孩子')
        dialog.get_by_text('登记入学',exact=True).last.click()
        choose('辅导功课')
        dialog.get_by_text('掌握度 22 / 100',exact=False).wait_for()
        p.screenshot(path=out/('child-'+city+'.png'))
        choose('前往学校')
        p.wait_for_selector('#game[data-near^=road-]',timeout=900000)
        print('arrived',p.locator('#game').get_attribute('data-near'),flush=True)
        p.click('#action')
        p.wait_for_selector('#game[data-floor="1"]')
        p.wait_for_timeout(1500)
        p.click('#places [data-place=service]')
        p.wait_for_function("game.dataset.near==='service' && game.dataset.route==='idle'")
        p.click('#action')
        choose('陪孩子上课')
        dialog.get_by_text('上课完成',exact=False).first.wait_for()
        dialog.get_by_text('报考初中',exact=True).first.click()
        choose('180')
        dialog.get_by_text('录取至',exact=False).first.wait_for()
        p.screenshot(path=out/('admission-'+city+'.png'))
        print(dialog.locator('section').inner_text()[:200],flush=True)
        choose('本人')
        assert dialog.get_by_text('登记入学',exact=True).count()==3
        choose('招聘')
        dialog.locator('section > select').last.select_option(str(int(city)*12))
        dialog.get_by_text('公务员招考',exact=True).first.click()
        for label in ['一次告知缺项','申报并回避','按职权和必要范围处理','核验凭据和用途']:
            choose(label)
        dialog.get_by_text('考核已通过',exact=False).first.wait_for()
        p.screenshot(path=out/('civil-'+city+'.png'))
        choose('应聘')
        dialog.get_by_text('去单位',exact=True).first.wait_for()
        assert not errors,errors
        print('Hired',flush=True)
    except Exception:
        print(dialog.inner_text()[:500] if dialog.is_visible() else p.locator('#status').inner_text(),flush=True)
        p.screenshot(path=out/('school-error-'+city+'.png'))
        raise
    finally:
        browser.close()
