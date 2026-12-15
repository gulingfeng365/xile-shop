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
 def transact(label,action='counter'):
  with p.expect_response(lambda r:r.request.method=='POST' and ('"type":"'+action+'"') in (r.request.post_data or '')) as reply:
   do(label)
  assert reply.value.ok,reply.value.text()[:160]
  p.wait_for_selector('#placeNote',state='hidden')
  return reply.value.json()
 p.set_viewport_size({'width':320,'height':720})
 p.click('#everyday')
 for label in ['善意行动','语言','场景行动','越轨行动','违法犯罪']:
  do(label)
  assert p.locator('#rides [aria-pressed=true]').inner_text()==label
  assert p.locator('#placeNote').evaluate('e=>e.scrollWidth<=e.clientWidth')
 do('善意行动');p.screenshot(path=out/'mobile.png')
 assert p.get_by_role('button',name='挥手招呼',exact=True).is_disabled()
 do('向大家挥手')
 p.set_viewport_size({'width':1230,'height':850})
 p.keyboard.press('f')
 p.select_option('#rides select',index=1)
 do('语言');assert p.input_value('#rides select')
 p.screenshot(path=out/'language.png')
 do('善意行动');do('挥手招呼')
 p.wait_for_timeout(1000);p.screenshot(path=out/'street.png')
 go(4,'中心医院')
 p.screenshot(path=out/'counter.png')
 p.click('#everyday');do('违法犯罪');p.screenshot(path=out/'risk.png')
 do('擅自取物');do('未经允许拿走')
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
 first=p
 p=player();go(5,'大学')
 p.click('#everyday');do('场景行动')
 assert not p.locator('#rides button:has-text("拾起植物图鉴")').count()
 second=p
 p=first
 p.wait_for_selector('#game[data-aiming=true]')
 p.get_by_role('button',name='投掷模式').click()
 p.wait_for_selector('#useItem[data-throw]')
 game=p.locator('#game')
 box=game.bounding_box()
 p.mouse.move(box['x']+box['width']*.255,box['y']+box['height']*.48)
 p.screenshot(path=out/'throw-aim.png')
 with p.expect_response(lambda r:'"type":"throwObject"' in (r.request.post_data or '')) as thrown:
  p.keyboard.press('j')
 assert thrown.value.ok,thrown.value.text()
 dropped=thrown.value.json()
 assert len(dropped['lostObjects'])==1 and 'carried' not in dropped['me']
 book=dropped['lostObjects'][0]
 assert book['landing']>dropped['now']
 assert ((book['x']-book['fromX'])**2+(book['y']-book['fromY'])**2)**.5<69,book
 p.wait_for_timeout(700)
 p=second
 do('刷新身边物品')
 p.wait_for_selector('#rides button:has-text("拾起植物图鉴")')
 p.screenshot(path=out/'found.png')
 assert transact('拾起植物图鉴','pickUp')['me']['carried']['found']
 p.click('#quick');returned=transact('归还植物图鉴')
 assert returned['firms'][5]['onShelf']==4 and not returned['lostObjects']
 print('Second player recovered and returned the book',flush=True)
 assert not errors,errors
 print('Reload, late registration, return, repair trust, university checkout passed',flush=True)
 b.close()
