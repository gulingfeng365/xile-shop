"""Walk with a named employee on a fresh 09:00 local 50x world, without setting positions."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/r75'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1240,'height':840})
    p.set_default_timeout(15000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg:print(msg.text,flush=True) if msg.text.startswith('walk ') else None)
    p.goto(os.environ['CITY_URL']+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    p.click('#civic')
    s=p.locator('#society')
    s.get_by_role('button',name='招聘',exact=True).click()
    p.select_option('#society section select','0')
    s.get_by_role('button',name='前往市政厅',exact=True).click()
    p.wait_for_selector('#game[data-near="district-0-0"]')
    def state():
        return p.evaluate("fetch('/api/world/society').then(r=>r.json())")
    p.wait_for_timeout(max(0,(3600000+13*50000-state()['now'])/50))
    p.click('#everyday')
    p.select_option('#rides select','civic-1')
    p.get_by_role('button',name='行程与邀约').click()
    p.get_by_role('button',name='跟着走',exact=True).click()
    p.evaluate("""()=>setInterval(()=>{
        const d=document.getElementById('game').dataset;
        console.log('walk '+document.getElementById('walkLabel').textContent+' '+[d.location,d.x,d.y,d.route].join(' '))
    },10000)""")
    for key,activity,room in [
        ('off-work','下班买饭','street'),
        ('bakery','选购晚餐','district-0-6'),
        ('visit','前往亲友家','street'),
        ('note','给家人留话','road-94002'),
        ('return','回家','street'),
        ('home','在家休息','road-107442')
    ]:
        p.wait_for_function("""([a,r])=>{
          const map=document.getElementById('game').dataset;
          return document.getElementById('walkLabel').textContent.includes('周青禾 · '+a)
              &&map.location===r&&(r==='street'||Math.hypot(map.x-306,map.y-275)<75)
        }""",arg=[activity,room],timeout=115000)
        p.wait_for_timeout(1800)
        p.screenshot(path=out/('commute-'+key+'.png'))
        print('Reached',key,room,flush=True)
        assert not errors,errors
    assert not state()['firms'][0]['crew'][1]['familyVisit']['met']
    b.close()
