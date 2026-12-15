"""Take a real canvas frame as opposing trams meet. No animation or clock overrides."""
from pathlib import Path
import base64,os
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('PASSING_DIR','/tmp/ginkgo-crossings'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1240,'height':940})
 p.set_default_timeout(45000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/life')
 p.click('[href="/city2d"]')
 p.wait_for_selector('#game[data-near=home]')
 p.click('#mobility')
 for label in ['轨道交通','直达杏林广场']:
  p.locator('#transport').get_by_role('button',name=label,exact=True).first.click()
 p.wait_for_selector('#transport',state='hidden')
 for _ in range(2):p.click('#zoomOut')
 for k in range(16):
  if k:p.click('#turnRight')
  p.wait_for_selector(f'#game[data-yaw="{k}"]')
  result=p.evaluate("""async()=>new Promise((resolve,reject)=>{
   const start=performance.now();
   function watch(t){
    if(t-start>36000)return reject(Error('No passing frame'));
    if(Math.abs(Number(game.dataset.railPhase)-14500)<150)
     return resolve([Number(game.dataset.railPhase),game.toDataURL('image/png')]);
    requestAnimationFrame(watch)
   }
   requestAnimationFrame(watch)
  })""")
  (out/f'pass-{k:02}.png').write_bytes(base64.b64decode(result[1].split(',')[1]))
  print(k,round(result[0]),flush=True)
  assert not errors,errors
 b.close()
