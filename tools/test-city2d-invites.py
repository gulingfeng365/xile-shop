"""Select the other player in two sessions, consent to an activity and verify both ledgers."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/r75'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 errors=[]
 def start(mobile):
  p=b.new_page(viewport={'width':390 if mobile else 1240,'height':850},is_mobile=mobile,has_touch=mobile)
  p.set_default_timeout(20000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(os.environ['CITY_URL']+'/life');p.click('[href="/city2d"]');p.wait_for_selector('#pocket')
  return p
 a=start(False);m=start(True)
 a.wait_for_selector('#game[data-nearby="1"]')
 def panel(p):
  p.click('#everyday')
  menu=p.locator('#rides')
  menu.get_by_role('button',name='语言',exact=True).click()
  picker=menu.locator('select')
  peer=picker.locator('option').filter(has_text='街坊 ').first.get_attribute('value')
  picker.select_option(peer)
  return menu
 def send(p,action,label):
  with p.expect_response(lambda r:f'"op":"{action}"' in (r.request.post_data or '')) as ans:
   target=p.locator('#rides').get_by_role('button',name=label,exact=True)
   if p==m:target.tap()
   else:target.click()
  assert ans.value.ok,ans.value.text()[:160]
  return ans.value.json()['me']
 panel(a)
 sent=send(a,'invite','单独邀请 · 摄影')
 assert not sent.get('leisure')
 m.wait_for_timeout(3500)
 menu=panel(m)
 menu.get_by_role('button',name='接受邀约 · 摄影').scroll_into_view_if_needed()
 m.screenshot(path=out/'consent.png')
 received=send(m,'accept','接受邀约 · 摄影')
 assert received['leisure']['skills']['2']['together']==1
 for p in (a,m):
  p.wait_for_selector('#game[data-hobby="摄影"]')
  data=p.evaluate("async()=> (await (await fetch('/api/world/society')).json()).me")
  assert data['leisure']['skills']['2']['together']==1
  assert list(data['social'].values())[0]['affinity']==1
 a.screenshot(path=out/'paired.png')
 assert not errors,errors
 b.close()
