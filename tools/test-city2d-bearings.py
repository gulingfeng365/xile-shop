"""Visit every travel stop using real map controls and observe a live animation interval per heading."""
import os,time,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('BEARING_DIR','/tmp/ginkgo-bearings'))
out.mkdir(exist_ok=True,parents=True)
interval=int(os.getenv('BEARING_MS','4000'))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1120,'height':800},has_touch=True)
 page.set_default_timeout(45000)
 faults=[]
 page.on('pageerror',lambda e:faults.append(str(e)))
 page.goto(os.environ['CITY_URL']+'/life')
 page.click('[href="/city2d"]')
 page.wait_for_selector('#game[data-near=home]')
 page.click('#trip')
 count=page.locator('#lines button').count()
 page.keyboard.press('Escape')
 started=time.monotonic()
 total=0
 for n in range(count):
  mobile=(n+int(os.getenv('MIRROR_LAYOUT','0')))%2
  page.set_viewport_size({'width':390 if mobile else 1120,'height':840})
  page.click('#trip')
  item=page.locator('#lines button').nth(n)
  label=item.evaluate('e=>e.firstChild.textContent')
  item.click()
  page.keyboard.press('x')
  page.wait_for_selector('#game[data-yaw="0"]')
  if os.getenv('ZOOM_STRESS'):
   page.keyboard.press('0')
   for _ in range(5):page.keyboard.press('Minus' if n%3==0 else 'Equal')
   expected='0.68' if n%3==0 else '1.55'
   assert page.get_attribute('#game','data-zoom')==expected
  before=page.eval_on_selector('#game','g=>[g.dataset.x,g.dataset.y,g.dataset.near]')
  times=[]
  for k in range(16):
   if k:
    if mobile:page.tap('#turnRight')
    else:page.keyboard.press('c')
   page.wait_for_selector(f'#game[data-yaw="{k}"]')
   rate=page.evaluate('''ms=>new Promise(resolve=>{
    const start=performance.now();let frames=0;
    function step(t){
      frames++;
      if(t-start<ms){requestAnimationFrame(step);return}
      const g=document.querySelector('#game'),c=g.getContext('2d');
      const pixels=new Set();
      for(let x=0;x<8;x++)for(let y=0;y<5;y++)
       pixels.add(c.getImageData(g.width*(x+.5)/8,g.height*(y+.5)/5,1,1).data.toString());
      resolve([Math.round(frames*10000/(t-start))/10,pixels.size,[g.dataset.x,g.dataset.y,g.dataset.near]])
    }requestAnimationFrame(step)
   })''',interval)
   assert rate[1]>3 and rate[2]==before,(n,k,before,rate)
   assert not faults,faults[:3]
   times.append(rate[0])
   if k in (0,3,8,13):
    page.locator('#game').screenshot(path=out/f'stop{n:02}-{k:02}.jpg',quality=83)
   total+=1
  page.click('#turnRight')
  page.wait_for_selector('#game[data-yaw="0"]')
  print(n,label,total,'angles',round(time.monotonic()-started),'seconds',min(times),statistics.median(times),'rAF/s',flush=True)
 assert total==16*count
 browser.close()
