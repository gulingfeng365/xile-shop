"""Check that the camera preference affects actual occlusion at a street stall."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/fade'))
out.mkdir(exist_ok=True,parents=True)
legacy=bool(os.getenv('LEGACY'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1260 if legacy else 390,'height':844},is_mobile=not legacy,has_touch=not legacy)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.add_init_script("""window.cuts=0;
       const prototype=CanvasRenderingContext2D.prototype, gradient=prototype.createRadialGradient;
       prototype.createRadialGradient=function(...args){
         if(this.globalCompositeOperation==='destination-out'&&args[5]===60)window.cuts++;
         return gradient.apply(this,args);
       };""")
    def click(selector):
        p.click(selector) if legacy else p.tap(selector)
    def state(on):
        p.wait_for_selector('#facadeFade[aria-pressed="'+str(on).lower()+'"]')
        assert p.inner_text('#facadeFade').endswith('开' if on else '关')
    def yaw(n):
        p.wait_for_function('(n)=>+game.dataset.yaw===n',arg=n)
    def shot(name):
        p.wait_for_timeout(400)
        p.locator('#game').screenshot(path=out/(name+'.png'))
    try:
        p.goto(os.environ['CITY_URL']+('/city2d' if legacy else '/open-world'))
        p.wait_for_timeout(1800)
        state(True)
        if not legacy:
            click('#civic')
            click('#society nav button:has-text("市集")')
            click('#society button:has-text("去街市")')
            p.wait_for_selector('#game[data-near="cart-0"]',timeout=120000)
            for n in range(1,7):
                click('#turnRight')
                yaw(n)
            p.wait_for_function('cuts>0')
        shot('enabled')
        click('#facadeFade')
        state(False)
        shot('opaque')
        mark=p.evaluate('cuts')
        for n in range(16):
            click('#turnRight')
            yaw(((0 if legacy else 6)+n+1)%16)
        assert p.evaluate('cuts')==mark
        click('#north')
        yaw(0)
        shot('north')
        p.reload()
        state(False)
        click('#facadeFade')
        state(True)
        p.reload()
        p.wait_for_timeout(1700)
        state(True)
        assert not errors,errors[:2]
        print('OK',p.url,'16 rotations, persisted twice, initial cutouts',mark)
    finally:
        browser.close()
