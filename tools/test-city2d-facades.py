"""Check walk-up and fullscreen city geometry without modifying the world."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/facades'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    mobile=bool(os.getenv('MOBILE'))
    page=browser.new_page(viewport={'width':390 if mobile else 1080,'height':820},has_touch=mobile,is_mobile=mobile)
    page.set_default_timeout(25000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(os.environ['CITY_URL']+os.getenv('CITY_ROUTE','/open-world'))
    page.wait_for_timeout(1800)
    for place in ['school','bank','shop','home']:
        page.click('#places [data-place='+place+']')
        page.wait_for_function("target=>game.dataset.near===target && game.dataset.route==='idle'",arg=place)
        assert not page.evaluate("!!document.fullscreenElement")
        page.click('#eyeToggle')
        page.wait_for_function("!eyeView.hidden && !!document.fullscreenElement && +eyeView.dataset.paint>0")
        samples=[]
        for turn in range(18):
            if turn in (0,4,9,13):
                page.screenshot(path=out/f'{place}-{turn}.png')
            samples.append(float(page.get_attribute('#eyeView','data-paint-ms')))
            page.keyboard.press('c')
            page.wait_for_timeout(140)
        print(place,'median',sorted(samples)[9],'max',max(samples),errors[:1],flush=True)
        page.click('#eyeToggle')
        page.wait_for_function("eyeView.hidden && !document.fullscreenElement")
        assert not errors,errors[:2]
    browser.close()
