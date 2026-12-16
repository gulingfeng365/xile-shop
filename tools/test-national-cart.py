"""Meet the day vendor in the street and settle with their indoor partner."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/cart'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p.set_default_timeout(30000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/open-world')
 panel=p.locator('#society')
 def choose(label):panel.get_by_text(label,exact=True).first.tap()
 try:
  p.wait_for_timeout(2200)
  p.tap('#civic');choose('市集');choose('去街市')
  p.wait_for_selector('#game[data-near="cart-0"]',timeout=120000)
  p.wait_for_timeout(1400)
  p.screenshot(path=out/'street.png')
  if os.getenv('CART_VIEWS'):
   start=int(p.get_attribute('#game','data-yaw'))
   for i in range(16):
    k=(start+i)%16
    p.wait_for_function('(k)=>+game.dataset.yaw===k',arg=k)
    assert p.get_attribute('#game','data-near')=='cart-0'
    p.locator('#game').screenshot(path=out/f'cart-{k}.png')
    p.tap('#turnRight')
   p.wait_for_function('(k)=>+game.dataset.yaw===k',arg=start)
  p.tap('#action')
  row=panel.locator('article').filter(has_text='面前 ·').first
  name=row.locator('b').inner_text()
  item=row.locator('button').first.inner_text()
  row.locator('button').first.tap()
  panel.get_by_text('× 1',exact=False).first.wait_for()
  print(name,item,panel.locator('footer').inner_text(),flush=True)
  p.screenshot(path=out/'receipt.png')
  choose('去菜市场')
  p.wait_for_selector('#game[data-near="district-0-10"]',timeout=120000)
  p.tap('#action')
  p.wait_for_selector('#game[data-floor="1"]')
  index=next(i for i,v in enumerate(['时蔬','果品','田货','粮豆']) if v in name)
  p.tap(f'#places [data-place=produce{index}]')
  p.wait_for_function(f"game.dataset.near==='produce{index}' && game.dataset.route==='idle'")
  p.tap('#action')
  choose(item)
  panel.get_by_text('× 2',exact=False).first.wait_for()
  choose('做一份营养餐')
  panel.get_by_text('做好了一份',exact=False).first.wait_for()
  print(panel.locator('output').inner_text(),panel.locator('footer').inner_text(),flush=True)
  assert not errors,errors[:2]
 except Exception:
  print(errors[:2],p.inner_text('#status'),p.inner_text('#society footer'),flush=True)
  p.screenshot(path=out/'error.png')
  raise
 finally:b.close()
