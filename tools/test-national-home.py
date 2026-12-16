"""Walk out of the original northwest corner instead of teleporting."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/home'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    p=browser.new_page(viewport={'width':1280,'height':820})
    p.on('pageerror',lambda e:errors.append(str(e)))
    if os.getenv('BASELINE'):
        p.route('**/city2d-roam.js*',lambda r:r.fulfill(path=os.environ['BASELINE'],content_type='text/javascript'))
    try:
        p.goto(os.environ['CITY_URL']+'/open-world')
        p.wait_for_timeout(2600)
        p.click('#places [data-place=home]')
        p.wait_for_function("game.dataset.near==='home'&&game.dataset.route==='idle'")
        def pos(axis):return int(p.get_attribute('#game','data-'+axis))
        x,y=pos('x'),pos('y')
        def walk(key,axis,delta):
            dest=pos(axis)+delta
            p.keyboard.down(key)
            try:p.wait_for_function('([axis,dest,sign])=>(+game.dataset[axis]-dest)*sign>=0',arg=[axis,dest,1 if delta>0 else -1],timeout=58000)
            finally:p.keyboard.up(key)
        def snap(name):
            p.wait_for_timeout(500)
            print(name,pos('x')-x,pos('y')-y,p.inner_text('#pin'),flush=True)
            p.locator('#game').screenshot(path=out/(name+'.png'))
        for i in range(3):p.click('#zoomOut')
        walk('ArrowDown','y',74)
        walk('ArrowLeft','x',-580)
        snap('west')
        walk('ArrowUp','y',-553)
        snap('northwest')
        walk('ArrowRight','x',802)
        snap('north')
        assert not errors,errors[:2]
    except Exception:
        print(errors[:2],p.inner_text('#status'),flush=True)
        p.screenshot(path=out/'error.png')
        raise
    finally:browser.close()
