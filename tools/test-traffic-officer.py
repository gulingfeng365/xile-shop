"""Two isolated players share a live junction. Use an empty national preview."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.environ.get('LIFE_DIR','/tmp/traffic-officer'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    officer=browser.new_page(viewport={'width':1100,'height':820})
    driver=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]
    panel=officer.locator('#society')
    def choose(label):
        panel.get_by_text(label,exact=True).first.click()
    def order(mode):
        with officer.expect_response(lambda r:r.request.method=='POST' and '"traffic"' in (r.request.post_data or '')) as req:
            choose(mode)
        assert req.value.ok,req.value.text()[:120]
        print(mode,flush=True)
    try:
        for page in [officer,driver]:
            page.set_default_timeout(14000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(os.environ['CITY_URL']+'/open-world')
        officer.wait_for_timeout(2000)
        start=int(officer.get_attribute('#game','data-x'))
        officer.keyboard.down('ArrowRight')
        officer.wait_for_function('x=>+game.dataset.x>x+48',arg=start)
        officer.keyboard.up('ArrowRight')
        officer.click('#civic')
        choose('招聘')
        panel.locator('section > select').last.select_option('1')
        choose('公务员招考')
        for answer in ['一次告知缺项','申报并回避','按职权和必要范围处理','核验凭据和用途']:
            choose(answer)
        panel.get_by_text('考核已通过',exact=False).first.wait_for()
        choose('应聘')
        choose('接班')
        panel.get_by_text('待完成任务',exact=False).first.wait_for()
        choose('交警')
        driver.tap('#vehicle')
        order('东西放行')
        driver.wait_for_function("speedometer.textContent.includes('东西放行') && game.dataset.signal==='绿灯'")
        driver.screenshot(path=out/'direct-green.png')
        order('南北放行')
        driver.wait_for_function("speedometer.textContent.includes('南北放行') && game.dataset.signal==='红灯'")
        driver.screenshot(path=out/'direct-red.png')
        officer.screenshot(path=out/'officer.png')
        choose('返回街面执勤')
        officer.wait_for_selector('#dutySignal')
        officer.wait_for_function('Number(game.dataset.nearby)>0')
        officer.screenshot(path=out/'on-street.png')
        c=driver.context.new_cdp_session(driver)
        b=driver.locator('#stick').bounding_box()
        c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':b['x']+.84*b['width'],'y':b['y']+.5*b['height']}]})
        driver.wait_for_function('x=>+game.dataset.x>x+155',arg=start)
        c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        driver.wait_for_function("document.querySelector('#status').textContent.includes('交警抓拍')")
        driver.tap('#civic')
        desk=driver.locator('#society')
        desk.get_by_text('交警',exact=True).tap()
        desk.get_by_text('红灯 · 南北放行',exact=False).first.wait_for()
        assert not desk.get_by_text('全向停止',exact=True).count()
        driver.screenshot(path=out/'direct-ticket.png')
        driver_src=desk.get_by_alt_text('路口固定摄像头抓拍').first.get_attribute('src')
        officer.click('#dutySignal [aria-label="恢复自动"]')
        officer.wait_for_selector('#dutySignal',state='hidden')
        officer.click('#civic')
        choose('交警')
        panel.get_by_text('我的执勤记录',exact=True).wait_for()
        image=panel.get_by_alt_text('路口固定摄像头抓拍').first
        image.scroll_into_view_if_needed()
        assert driver_src==image.get_attribute('src')
        (out/'shared-camera.png').write_bytes(base64.b64decode(driver_src.split(',')[1]))
        officer.screenshot(path=out/'officer-record.png')
        assert not errors,errors
        print('driver cited, officer released',flush=True)
    except Exception:
        print(panel.inner_text()[-350:] if panel.is_visible() else officer.inner_text('#status'),driver.inner_text('#speedometer'),errors,flush=True)
        officer.screenshot(path=out/'officer-error.png')
        driver.screenshot(path=out/'driver-error.png')
        raise
    finally:browser.close()
