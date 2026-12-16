"""On-site workplace incident, paid work and no duplicate reward."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1240,'height':840})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/life')
 p.click('[href="/city2d"]');p.wait_for_selector('#pocket')
 s=p.locator('#society')
 def hit(label):
  s.get_by_role('button',name=label,exact=True).first.click()
 def submit(op,fn):
  with p.expect_response(lambda r:f'"type":"{op}"' in (r.request.post_data or '')) as response:
   fn()
  assert response.value.ok,response.value.text()[:150]
  return response.value.json()
 p.click('#civic');hit('招聘')
 p.select_option('#society section select','6')
 submit('apply',lambda:hit('应聘'))
 hit('去单位')
 p.wait_for_selector('#game[data-near="district-0-6"]');p.click('#action')
 p.wait_for_selector('#game[data-location="district-0-6"]')
 p.click('[data-place=service]')
 p.wait_for_function("game.dataset.near==='service'&&game.dataset.route==='idle'")
 def desk():
  p.click('#action')
  p.click('#rides button:has-text("岗位与企业")')
  hit('我的')
 desk()
 submit('start',lambda:hit('接班'))
 p.keyboard.press('Escape')
 p.click('#everyday')
 menu=p.locator('#rides')
 for name in ('场景行动','职业事件'):
  menu.get_by_role('button',name=name,exact=True).click()
 p.screenshot(path=out/'counter-event.png')
 data=submit('daylife',lambda:menu.locator('button').filter(has_text='重新配货').click())
 assert data['me']['daily']['reputation']==2
 p.wait_for_timeout(500)
 p.screenshot(path=out/'counter-reply.png')
 p.keyboard.press('Escape')
 desk()
 result=submit('duty',lambda:hit('烘烤面包'))
 assert result['me']['work']['event']=='handled' and result['me']['work']['done']
 print('incident and shift duty passed',flush=True)
 p.wait_for_selector('#society button:enabled:has-text("领薪")',timeout=360000)
 paid=submit('pay',lambda:hit('领薪 12'))
 assert paid['account']['deposit']==2012 and paid['me']['work'] is None
 assert not errors,errors
 print('payroll passed',flush=True)
 b.close()
