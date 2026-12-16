"""Walk to a produce stall and buy two portions on a touch screen."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/market'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p.set_default_timeout(24000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/open-world')
 panel=p.locator('#society')
 def choose(label):panel.get_by_text(label,exact=True).first.tap()
 try:
  p.wait_for_timeout(2300)
  p.tap('#civic');choose('市集');choose('去菜市场')
  p.wait_for_selector('#game[data-near="district-0-10"]',timeout=120000)
  p.tap('#action')
  p.wait_for_selector('#game[data-floor="1"]')
  p.wait_for_timeout(1400)
  p.tap('#places [data-place=produce0]')
  p.wait_for_function("game.dataset.near==='produce0' && game.dataset.route==='idle'")
  p.screenshot(path=out/'market-hall.png')
  p.tap('#action')
  for n in [1,2]:
   panel.locator('button:has-text("买一份")').first.tap()
   panel.get_by_text('× '+str(n),exact=False).first.wait_for()
  p.screenshot(path=out/'market-basket.png')
  choose('做一份营养餐')
  panel.get_by_text('做好了一份',exact=False).first.wait_for()
  print(panel.locator('output').inner_text(),panel.locator('footer').inner_text(),flush=True)
  for i,label in enumerate(['时蔬','果品','田货','粮豆']):
   p.tap('#society form button')
   p.tap(f'#places [data-place=produce{i}]')
   p.wait_for_function(f"game.dataset.near==='produce{i}' && game.dataset.route==='idle'")
   p.tap('#action')
   panel.locator('article b:has-text("面前")').filter(has_text=label+'摊').wait_for()
   print(i,label,flush=True)
  p.tap('#society form button')
  p.tap('#places [data-place=counter]')
  p.wait_for_function("game.dataset.near==='counter' && game.dataset.route==='idle'")
  assert not errors,errors[:1]
 except Exception:
  print(errors[:2],p.inner_text('#status'),p.inner_text('#society footer'),flush=True)
  p.screenshot(path=out/'market-error.png')
  raise
 finally:b.close()
