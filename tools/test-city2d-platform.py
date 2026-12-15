"""Observe two independently loaded station views and both directions of service."""
import os,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('PLATFORM_DIR','/tmp/ginkgo-platform'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 errors=[]
 def station():
  p=b.new_page(viewport={'width':1280,'height':970})
  p.set_default_timeout(45000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(os.environ['CITY_URL']+'/life')
  p.click('[href="/city2d"]')
  p.wait_for_selector('#pocket')
  p.click('#mobility')
  for label in ['轨道交通','直达杏林广场']:
   p.locator('#transport').get_by_role('button',name=label,exact=True).first.click()
  p.wait_for_selector('#transport',state='hidden')
  p.click('#zoomOut')
  p.click('[data-place^=tram-]')
  p.wait_for_function("game.dataset.route==='idle' && game.dataset.near.startsWith('tram-')")
  p.click('#turnRight')
  p.wait_for_selector('#game[data-yaw="1"]')
  return p
 p=station()
 p.wait_for_timeout(4700)
 other=station()
 def sample(q):
  return q.evaluate('Date.now()-Number(game.dataset.railPhase)')
 offsets=[]
 for _ in range(5):
  delta=(sample(p)-sample(other)+8000)%16000-8000
  offsets.append(abs(delta))
  p.wait_for_timeout(500)
 print('Median clock difference in ms',sorted(offsets)[2],flush=True)
 assert sorted(offsets)[2]<900,offsets
 other.close()
 for phase,name in [(1100,'exit'),(2780,'board'),(6200,'away'),(10100,'return')]:
  result=p.evaluate("""target=>new Promise((resolve,reject)=>{
   const start=performance.now();
   function watch(t){
    if(t-start>36000)return reject(Error('Missing tram phase'));
    if(Math.abs(Number(game.dataset.railPhase)-target)<210)
     return resolve([Number(game.dataset.railPhase),game.toDataURL('image/png')]);
    requestAnimationFrame(watch)
   }
   requestAnimationFrame(watch)
  })""",phase)
  (out/f'{name}.png').write_bytes(base64.b64decode(result[1].split(',')[1]))
  print(name,result[0],flush=True)
 assert not errors,errors
 b.close()
