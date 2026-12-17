"""Walk to a produce stall and buy two portions on a touch screen."""
from pathlib import Path
import os
from playwright.sync_api import expect,sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/market'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p.set_default_timeout(24000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/open-world')
 panel=p.locator('#society')
 def choose(label):panel.get_by_text(label,exact=True).first.tap()
 try:
  expect(panel.get_by_role('button',name='市集',exact=True,include_hidden=True)).to_be_attached()
  p.tap('#civic');choose('市集');choose('去菜市场')
  p.wait_for_selector('#game[data-near="district-0-10"]',timeout=120000)
  p.tap('#action')
  p.wait_for_selector('#game[data-floor="1"]')
  p.wait_for_timeout(1400)
  p.tap('#places [data-place=produce0]')
  p.wait_for_function("game.dataset.near==='produce0' && game.dataset.route==='idle'")
  p.screenshot(path=out/'market-hall.png')
  p.tap('#action')
  selected=[]
  def buy_at_counter():
   offer=panel.locator('article').filter(has=p.locator('b:has-text("面前")')).get_by_role('button',name='买一份',exact=False)
   with p.expect_response(lambda r:r.request.method=='POST' and '/api/world/society' in r.url
      and r.request.post_data_json.get('type')=='produce' and r.request.post_data_json.get('op')=='buy') as bought:
    offer.tap()
   assert bought.value.ok,bought.value.text()
   return bought.value.request.post_data_json['item']
  selected.append(buy_at_counter())
  p.tap('#society form button')
  p.tap('#places [data-place=produce1]')
  p.wait_for_function("game.dataset.near==='produce1' && game.dataset.route==='idle'")
  p.tap('#action')
  selected.append(buy_at_counter())
  assert selected[0]!=selected[1]
  first=panel.get_by_label('食材一',exact=False);second=panel.get_by_label('食材二',exact=False)
  first.select_option(selected[1]);second.select_option(selected[0])
  p.screenshot(path=out/'market-basket.png')
  with p.expect_response(lambda r:r.request.method=='POST' and '/api/world/society' in r.url
      and r.request.post_data_json.get('type')=='produce' and r.request.post_data_json.get('op')=='cook') as cooked:
   choose('做一份营养餐')
  assert cooked.value.ok,cooked.value.text()
  assert cooked.value.request.post_data_json['ingredients']==list(reversed(selected))
  row=cooked.value.json()['me']
  assert row['bag']['6']==1
  assert all(row['basket'][item]==0 for item in selected)
  p.screenshot(path=out/'market-cooked.png')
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
