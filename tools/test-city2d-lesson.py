"""Take a seat, watch an open menu change, move a shared pencil, then leave."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('ACTION_DIR','/tmp/actions'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1150,'height':820})
 p.set_default_timeout(12000)
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
 p.goto(os.environ['CITY_URL']+'/life')
 p.click('[href="/city2d"]');p.wait_for_selector('#pocket')
 p.click('#civic');p.locator('#society').get_by_role('button',name='招聘',exact=True).click()
 p.select_option('#society section select','5')
 p.locator('#society').get_by_role('button',name='前往大学',exact=True).click()
 p.wait_for_selector('#game[data-near="district-0-5"]')
 p.click('#action')
 def walk(place):
  p.click('[data-place="'+place+'"]')
  p.wait_for_function("id=>game.dataset.near===id && game.dataset.route==='idle'",arg=place)
 def do(label):
  p.locator('#rides').get_by_role('button',name=label,exact=True).click()
 def confirm(label):
  do(label);do('确认'+label)
  p.wait_for_selector('#placeNote',state='hidden')
 def shot(name):p.screenshot(path=out/(name+'.png'))
 walk('stairs');p.click('#action');walk('seat');p.click('#quick')
 do('入座旁听');p.wait_for_selector('#placeNote',state='hidden')
 p.click('#everyday')
 assert '没有人需要帮忙' in p.inner_text('#rides')
 shot('before')
 p.wait_for_selector('#rides button:has-text("帮邻座捡起笔")')
 shot('kind');do('越轨行动');shot('mischief')
 if os.getenv('THROW_PEN'):
  window=os.getenv('THROW_PEN')=='window'
  confirm('从窗户扔出去' if window else '从门口扔到走廊')
  p.wait_for_timeout(1100);shot('window' if window else 'corridor')
  if window:
   assert '你怎么能把我的笔扔到楼下呢？' in p.get_attribute('#game','data-speech')
   p.wait_for_timeout(3000);shot('owner')
   p.click('#everyday');do('场景行动');do('向讲师请假离开')
   p.wait_for_selector('#game[data-floor="1"]')
   p.click('#quick');p.wait_for_selector('#game[data-near="district-0-5"]')
   shot('outside');p.click('#everyday');do('捡起笔交还失主')
  else:
   p.click('#everyday');do('场景行动');do('走到笔旁')
   p.wait_for_function("game.dataset.route==='idle' && +game.dataset.y>460")
   assert p.get_attribute('#game','data-floor')=='2'
   shot('door');p.click('#everyday');do('帮邻座捡起笔')
  p.wait_for_selector('#placeNote',state='hidden')
  user=p.request.get(os.environ['CITY_URL']+'/api/world/society').json()
  assert user['lessons']['0']['phase']=='returned'
  assert not errors,errors
  print('Pencil recovered', 'outside' if window else 'in same-floor corridor',flush=True)
  b.close()
  raise SystemExit
 confirm('踢走铅笔')
 p.wait_for_timeout(800);shot('aisle')
 p.click('#everyday');assert '先走近' in p.inner_text('#rides')
 do('场景行动');do('走到笔旁')
 p.wait_for_function("game.dataset.route==='idle' && +game.dataset.x>310")
 p.click('#everyday');do('帮邻座捡起笔')
 p.wait_for_selector('#placeNote',state='hidden');p.wait_for_timeout(800);shot('return')
 print('Menu changed with the drop, kicked and returned from aisle',flush=True)
 walk('seat');p.click('#everyday');do('违法犯罪')
 p.select_option('#rides select',value='lesson-0-1')
 do('动手打人')
 p.click('#contest button:has-text("动手打人")');p.click('#contest button:has-text("退让")')
 p.click('#everyday');do('越轨行动');confirm('溜出教室逃课')
 p.wait_for_selector('#game[data-floor="1"]')
 user=p.request.get(os.environ['CITY_URL']+'/api/world/society').json()['me']
 assert user['absences']==1 and user['classTrust']==-1 and not user.get('contests')
 assert not errors,errors
 print('Withdrew from conflict, walked to exit and absence persisted',flush=True)
 b.close()
