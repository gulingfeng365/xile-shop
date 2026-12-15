"""Exercise actions and receipt-backed handling at a real indoor counter."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('ACTION_DIR','/tmp/actions'))
out.mkdir(exist_ok=True,parents=True)
url=os.environ['CITY_URL']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 errors=[]
 def player():
  p=b.new_page(viewport={'width':1230,'height':850})
  p.set_default_timeout(14000)
  p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
  p.goto(url+'/life');p.click('[href="/city2d"]');p.wait_for_selector('#pocket')
  return p
 p=player()
 def do(label):
  p.locator('#rides').get_by_role('button',name=label,exact=True).click()
 def go(i,name):
  p.click('#civic');p.locator('#society').get_by_role('button',name='招聘',exact=True).click()
  p.select_option('#society section select',str(i))
  p.locator('#society').get_by_role('button',name='前往'+name,exact=True).click()
  p.wait_for_selector(f'#game[data-near="district-0-{i}"]')
  p.click('#action');p.click('[data-place="counter"]')
  p.wait_for_function("game.dataset.near==='counter' && game.dataset.route==='idle'")
  p.wait_for_timeout(1450)
 def transact(label):
  with p.expect_response(lambda r:r.request.method=='POST' and '"type":"counter"' in (r.request.post_data or '')) as reply:
   do(label)
  assert reply.value.ok,reply.value.text()[:160]
  p.wait_for_selector('#placeNote',state='hidden')
  return reply.value.json()
 p.click('#everyday');do('挥手招呼')
 p.wait_for_timeout(1000);p.screenshot(path=out/'street.png')
 go(4,'中心医院')
 p.screenshot(path=out/'counter.png')
 p.click('#quick');do('未经允许拿走')
 p.screenshot(path=out/'warning.png')
 v=transact('确认擅自拿走')
 assert v['me']['carried']['missing'] and v['firms'][4]['onShelf']==3
 p.wait_for_timeout(900);p.screenshot(path=out/'take.png')
 print('Unregistered item, trust and stock',v['me']['counterTrust'],flush=True)
 p.reload();p.wait_for_selector('#pocket');go(4,'中心医院')
 p.keyboard.press('e')
 assert not transact('补登记')['me']['carried']['missing']
 p.click('#quick')
 assert transact('归还星叶药盒')['firms'][4]['onShelf']==4
 p.click('#quick')
 assert transact('帮忙整理')['me']['counterTrust']==0
 p.reload();p.wait_for_selector('#pocket');go(5,'大学')
 p.click('#quick')
 assert not transact('登记领用')['me']['carried']['missing']
 p.click('#quick');transact('归还植物图鉴')
 assert not errors,errors
 print('Reload, late registration, return, repair trust, university checkout passed',flush=True)
 b.close()
