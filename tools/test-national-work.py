"""On a fresh national preview, hire through the real district directory."""
import os,re,time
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
        choose('查看本市招聘')
        dialog.locator('summary:has-text("按区查单位")').click()
        p.wait_for_timeout(800)
        p.screenshot(path=out/('jobs-'+city+'.png'))
        if os.getenv('CIVIL'):
            dialog.locator('details [aria-label="单位行业"]').select_option('0')
            dialog.locator('details button:has-text("公务员招考"):visible').first.click()
            for answer in ['一次告知缺项','申报并回避','按职权和必要范围处理','核验凭据和用途']:
                choose(answer)
            choose('应聘')
            choose('我的')
        elif os.getenv('GROCERY'):
            dialog.locator('details button:has-text("下一页"):visible').first.click()
            store=dialog.locator('details article:has-text("便利店")').first
            store.locator('button:has-text("应聘店员")').click()
        else:
            dialog.locator('details button:has-text("应聘店员"):visible').first.click()
        choose('去单位')
        p.wait_for_selector('#game[data-near^=front]',timeout=900000)
        p.click('#action')
        p.wait_for_selector('#game[data-floor="1"]')
        p.wait_for_timeout(1500)
        p.click('#places [data-place=service]')
        p.wait_for_function("game.dataset.near==='service' && game.dataset.route==='idle'")
        p.click('#action')
        p.click('#rides button:has-text("岗位与企业")')
        choose('我的')
        choose('接班')
        duty=dialog.locator('button:visible').filter(has_text=re.compile('^(烘烤面包|准备午市套餐|补齐早餐货架|分拣当日鲜蔬|理货补架|走访服务家庭|受理经营申请|登记新办企业)$')).first
        if os.getenv('GROCERY'):
            assert duty.inner_text()=='补齐早餐货架'
        print(duty.inner_text(),flush=True)
        duty.click()
        dialog.get_by_text('任务已完成',exact=False).first.wait_for()
        p.screenshot(path=out/('work-'+city+'.png'))
        print('At work',city,p.locator('#game').get_attribute('data-location'),flush=True)
        if os.getenv('ENDURANCE'):
            start=time.monotonic()
            pay=dialog.get_by_text('领薪 12',exact=True)
            while not pay.is_enabled():
                assert time.monotonic()-start<380
                p.wait_for_timeout(10000)
                print(round(time.monotonic()-start),dialog.locator('p:has-text("剩余约")').first.inner_text(),flush=True)
            choose('领薪 12')
            dialog.get_by_text('1 班履历',exact=False).first.wait_for()
            p.screenshot(path=out/('paid-'+city+'.png'))
            print('Paid',dialog.locator('output').inner_text(),flush=True)
        assert not errors,errors[:1]
    except Exception:
        p.screenshot(path=out/('work-error-'+city+'.png'))
        print(dialog.inner_text()[:480] if dialog.is_visible() else p.inner_text('body')[:190])
        raise
    finally:browser.close()
