"""Street entry, transit to an approach, keyboard and physical touch events."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp'))/'world'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile in (False,True):
        width=390 if mobile else 1280
        p=browser.new_page(viewport=dict(width=width,height=844),is_mobile=mobile,has_touch=mobile)
        errors=[]
        p.set_default_timeout(15000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(os.environ['CITY_URL']+'/life')
        def hit(b):
            if mobile:b.tap()
            else:b.click()
        def select(label):
            hit(p.locator('#transport').get_by_role('button',name=label,exact=True).first)
        hit(p.locator('[href="/city2d"]'))
        p.wait_for_selector('#game[data-near=home]')
        hit(p.locator('#mobility'));select('轨道交通');select('南北 · 学林路')
        p.wait_for_selector('#game:not([data-passenger])',timeout=180000)
        hit(p.locator('#mobility'));select('私家车');select('驶向南方')
        p.wait_for_selector('#game[data-car=true]')
        if mobile:hit(p.locator('#rampAssist'))
        else:p.keyboard.press('j')
        p.wait_for_selector('#game[data-ramp=armed]')
        p.evaluate("""()=>{
         window.angles=[];
         function check(){
          if(game.dataset.ramp==='turning')angles.push(+game.dataset.heading);
          if(game.dataset.ramp!=='arrived')requestAnimationFrame(check)
         }check()
        }""")
        if mobile:
            dev=p.context.new_cdp_session(p)
            r=p.locator('#stick').bounding_box()
            for kind,t in [('touchStart',.5),('touchMove',.92)]:
                dev.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':r['x']+r['width']/2,'y':r['y']+r['height']*t,'id':5}]})
        else:p.keyboard.down('ArrowDown')
        try:
            p.wait_for_function("game.dataset.ramp==='turning'&&+game.dataset.heading>1.97")
            p.screenshot(path=out/f'ramp-{width}.png')
            p.wait_for_function("game.dataset.ramp==='arrived'")
            data=p.evaluate('()=>[...new Set(angles)]')
            assert len(data)>6 and abs(float(p.get_attribute('#game','data-heading'))-3.142)<.02,data
            assert not errors,errors
            print(width,len(data),'distinct intermediate headings',flush=True)
        finally:
            print(p.evaluate("()=>[game.dataset.x,game.dataset.y,game.dataset.heading,game.dataset.ramp]"),errors[:2],flush=True)
            p.screenshot(path=out/f'exit-{width}.png')
        p.close()
    browser.close()
