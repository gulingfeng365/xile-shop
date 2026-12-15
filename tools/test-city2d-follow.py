"""Follow a single Ginkgo Road resident for an entire circuit in real time."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.environ.get('LIFE_DIR','/tmp/r75'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1150,'height':810})
    p.set_default_timeout(20000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(os.environ['CITY_URL']+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    p.click('#everyday')
    p.select_option('#rides select','ginkgo-8')
    p.get_by_role('button',name='行程与邀约').click()
    p.get_by_text('跟着走',exact=True).click()
    for key,activity,room,tx,ty in [
        ('bank','等同事','street',658,532),
        ('store','挑选面包','shop',214,228),
        ('family','等家人','street',208,532),
        ('home','在家门口','street',178,212)
    ]:
        p.wait_for_function("""([a,r,x,y])=>{
          const map=document.getElementById('game').dataset;
          return document.getElementById('walkLabel').textContent.includes('周悦 · '+a)
              &&map.location===r&&Math.hypot(map.x-x,map.y-y)<75
        }""",arg=[activity,room,tx,ty],timeout=90000)
        print(activity,p.locator('#game').evaluate('e=>[e.dataset.location,e.dataset.x,e.dataset.y]'),flush=True)
        p.screenshot(path=out/('circuit-'+key+'.png'))
        assert not errors,errors
    p.click('#stopWatching')
    assert not p.is_visible('#walkingWith')
    b.close()
