"""Rotate the camera and drag the visible stick along the eastbound lane.
Use real pointer events, never set the player's coordinates or camera state.
"""
import os,math
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('THUMB_DIR','/tmp/ginkgo-thumb'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width,height in [(1240,840),(390,850),(812,375),(320,720)]:
  mobile=width<1000
  p=b.new_page(viewport={'width':width,'height':height},has_touch=mobile)
  p.set_default_timeout(30000)
  faults=[]
  p.on('pageerror',lambda e:faults.append(str(e)))
  p.goto(os.environ['CITY_URL']+'/life')
  p.click('[href="/city2d"]')
  p.wait_for_selector('#game[data-near=home]')
  p.wait_for_selector('#pocket')
  dev=p.context.new_cdp_session(p)
  def touch(phase,x,y):
   dev.send('Input.dispatchTouchEvent',{'type':phase,'touchPoints':[] if phase=='touchEnd' else [{'x':x,'y':y,'id':7}]})
  for k in range(16):
   if k:p.click('#turnRight')
   p.wait_for_selector(f'#game[data-yaw="{k}"]')
   p.locator('#stick').scroll_into_view_if_needed()
   missing=p.evaluate("""()=>['stick','quick','everyday','run','jump','turnRight','vehicle','mobility'].filter(id=>{
    const e=document.getElementById(id),r=e.getBoundingClientRect();
    return !e.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))
   })""")
   if missing:p.screenshot(path=out/f'fault-{width}.png')
   assert not missing,(width,missing)
   box=p.locator('#stick').bounding_box()
   r=box['width']/2
   u=box['x']+r;v=box['y']+r
   a=k*math.pi/8;pitch=.62 if k else 1
   i=u+.84*r*math.cos(a);j=v+.84*r*math.sin(a)*pitch
   if mobile:
    touch('touchStart',u,v);touch('touchMove',i,j)
   else:
    p.mouse.move(u,v);p.mouse.down();p.mouse.move(i,j)
   p.wait_for_function("Number(game.dataset.x)>202",timeout=8000)
   if k in [1,5]:p.screenshot(path=out/f'drag-{width}-{k}.png')
   if mobile:touch('touchEnd',i,j)
   else:p.mouse.up()
   p.wait_for_timeout(200)
   x,y=p.evaluate('()=>[+game.dataset.x,+game.dataset.y]')
   assert abs(y-200)<=4,(width,k,x,y)
   p.wait_for_timeout(150)
   assert abs(int(p.get_attribute('#game','data-x'))-x)<2
   p.click('[data-place=home]')
   p.wait_for_function("game.dataset.near==='home' && game.dataset.route==='idle'")
   assert not faults,faults[:2]
  print('16 eastbound drags and returns',width,height,flush=True)
  p.close()
 b.close()
