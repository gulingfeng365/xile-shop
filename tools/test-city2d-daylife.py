"""Public controls only. Validate independent activities and server persistence."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/r75'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in (390,1280):
  mobile=width==390
  p=b.new_page(viewport={'width':width,'height':850},is_mobile=mobile,has_touch=mobile)
  p.set_default_timeout(18000)
  errors=[]
  p.on('pageerror',lambda e:(errors.append(str(e)),print(str(e),flush=True)))
  p.goto(os.environ['CITY_URL']+'/life')
  p.click('[href="/city2d"]')
  p.wait_for_selector('#pocket')
  def hit(loc):
   if mobile:loc.tap()
   else:loc.click()
  menu=p.locator('#rides')
  def press(label):
   hit(menu.get_by_role('button',name=label,exact=True))
  def section(label):
   hit(p.locator('#everyday'));press('场景行动');press(label)
  def photo(name):
   p.wait_for_timeout(380)
   p.screenshot(path=out/f'{name}-{width}.png')
  def send(op,loc):
   with p.expect_response(lambda r:f'"op":"{op}"' in (r.request.post_data or '')) as wait:
    hit(loc)
   assert wait.value.ok,wait.value.text()[:150]
   p.wait_for_timeout(550)
   print(width,op,wait.value.json()['me']['history'][0],flush=True)
   return wait.value.json()
  section('家人')
  send('call',menu.locator('button').filter(has_text='打给家姐'))
  photo('family')
  send('later',menu.get_by_text('约个别的时间',exact=True))
  data=send('visit',menu.get_by_text('整理相册',exact=True))
  assert data['me']['daily']['family'][0]['closeness']==1
  p.keyboard.press('Escape')
  hit(p.locator('[data-place=school]').first)
  p.wait_for_selector('#game[data-near=school][data-route=idle]')
  section('校园生活')
  photo('school')
  send('class',menu.locator('button').filter(has_text='回答 ·').first)
  send('club',menu.locator('button').filter(has_text='自然社'))
  p.keyboard.press('Escape')
  hit(p.locator('#trip'));hit(p.locator('[data-city="9"]'))
  section('城市兼职')
  result=send('applyGig',menu.locator('button').filter(has_text='观鸟员'))
  photo('gig')
  num=result['me']['history'][0].split('单号 ')[1].split('，')[0]
  p.wait_for_timeout(6300)
  result=send('deliver',menu.get_by_text('交付 '+num+' 号',exact=True))
  assert result['account']['deposit']==2008
  p.keyboard.press('Escape')
  section('伸懒腰')
  photo('gesture')
  p.reload();p.wait_for_selector('#pocket')
  saved=p.evaluate("async()=> (await (await fetch('/api/world/society')).json()).me.daily")
  assert saved['jobs']['29']==1 and saved['school']['rehearsal']==2
  assert not errors,errors
  p.close()
 b.close()
