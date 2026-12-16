"""Hold one student through three complete unmodified 50x days on a private world."""
import os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/r75'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':850},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/life')
 p.click('[href="/city2d"]')
 p.wait_for_selector('#pocket')
 menu=p.locator('#rides')
 def read():
  return p.evaluate("async()=>{const {me,account,now}=await (await fetch('/api/world/society')).json();return {me,now,balance:account.deposit}}")
 def enter(label):
  p.tap('#everyday')
  menu.get_by_role('button',name='场景行动',exact=True).tap()
  menu.get_by_role('button',name=label,exact=True).tap()
 def choose(label,op):
  with p.expect_response(lambda r:f'"op":"{op}"' in (r.request.post_data or '')) as answer:
   menu.locator('button').filter(has_text=label).first.tap()
  assert answer.value.ok,answer.value.text()[:160]
  p.wait_for_timeout(750)
  return answer.value.json()['me']
 def leave():
  p.keyboard.press('Escape')
  p.wait_for_selector('#placeNote',state='hidden')
 initial=read();start=time.monotonic()
 enter('家人')
 choose('打给弟弟','call')
 choose('约个别的时间','later')
 leave()
 for d in range(4):
  if d and os.getenv('TERM_OFFSET'):
   print('Advancing test clock by one simulated day',flush=True)
   offset=Path(os.environ['TERM_OFFSET'])
   swap=offset.with_suffix('.tmp')
   swap.write_text(str(d));swap.replace(offset)
  target=initial['now']+d*86400000
  while True:
   v=read()
   assert not errors,errors
   assert v['balance']==initial['balance']
   remaining=target-v['now']
   if remaining<=0:break
   p.wait_for_timeout(min(60000,max(100,remaining/50)))
   assert time.monotonic()-start<1728*d+120
  if d:
   p.reload();p.wait_for_selector('#pocket')
   p.tap('#trip');p.locator('#lines button').filter(has_text='银杏路').first.tap()
   # The district shortcut stops at the bus stop. The family meets at home.
   p.tap('[data-place=home]');p.wait_for_selector('#game[data-near=home][data-route=idle]')
   enter('家人')
   if d==3:
    me=choose('合练节目','visit')
    assert me['daily']['family'][1]['closeness']==1
   else:assert menu.locator('button').filter(has_text='合练节目').count()==1
   leave()
  p.tap('[data-place=school]');p.wait_for_selector('#game[data-near=school][data-route=idle]')
  enter('校园生活')
  p.screenshot(path=out/f'term-{d}.png')
  choose('回答 ·','class')
  me=choose('自然社','club')
  school=me['daily']['school']
  assert school['rehearsal']==(2 if d%2==0 else None)
  assert me.get('classTrust',0)==(d+1)//2
  leave()
  print(d,round(time.monotonic()-start),school,flush=True)
 p.reload();p.wait_for_selector('#pocket')
 assert read()['me']['daily']['school']==school and not errors
 b.close()
