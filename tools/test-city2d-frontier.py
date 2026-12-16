"""Travel to the new frontiers and lease an apartment through the real UI."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/r75'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in (390,1280):
  mobile=width==390
  p=b.new_page(viewport={'width':width,'height':844},is_mobile=mobile,has_touch=mobile)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(os.environ['CITY_URL']+'/life')
  p.click('[href="/city2d"]')
  p.wait_for_selector('#pocket')
  def hit(loc):
   if mobile:loc.tap()
   else:loc.click()
  def photo(name):
   p.wait_for_timeout(600)
   p.screenshot(path=out/f'{name}-{width}.png')
  for n in range(10):
   hit(p.locator('#trip'))
   button=p.locator('[data-reserve]').nth(n)
   name=button.get_attribute('data-reserve')
   before=p.locator('#game').evaluate('e=>[e.dataset.x,e.dataset.y]')
   hit(button)
   p.wait_for_function('old=>game.dataset.near.startsWith("stop")&&(game.dataset.x!==old[0]||game.dataset.y!==old[1])',arg=before)
   photo('wild-'+str(n))
   assert p.locator('#places [data-place^=road-]').count()==0
   print(width,name,p.locator('#game').evaluate('e=>[e.dataset.x,e.dataset.y,e.dataset.people]'),flush=True)
  hit(p.locator('#civic'))
  s=p.locator('#society')
  hit(s.locator('nav button').nth(5))
  s.get_by_label('租房城市').select_option('9')
  assert s.get_by_label('可租住房').locator('option').count()==(30 if mobile else 29)
  photo('lease')
  hit(s.get_by_text('租住七天',exact=True))
  hit(s.get_by_text('回公寓',exact=True))
  p.wait_for_function('Number(game.dataset.x)>8000000')
  photo('tenant')
  p.reload()
  p.wait_for_selector('#pocket')
  data=p.evaluate("async()=> (await (await fetch('/api/world/society')).json()).me.lease")
  assert data['city']==9 and data['unit']==(270 if mobile else 271),data
  assert not errors,errors
  print(width,'lease',data,flush=True)
  p.close()
 b.close()
