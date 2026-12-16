"""Wait at the real entrance for a resident to speak first."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('LIFE_DIR','/tmp/r75'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':840},is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/life');p.click('[href="/city2d"]')
 p.wait_for_selector('#pocket')
 menu=p.locator('#rides')
 for attempt in range(5):
  p.wait_for_function("game.dataset.inviter&&game.dataset.speech.includes('一起')",timeout=150000)
  who=p.get_attribute('#game','data-inviter')
  p.screenshot(path=out/'invitation-street.png')
  p.tap('#everyday')
  menu.get_by_role('button',name='语言',exact=True).tap()
  if menu.locator(f'option[value="{who}"]').count():
   menu.locator('select').select_option(who)
   answer=menu.locator('button').filter(has_text='好，一起')
   if answer.count():
    answer.first.scroll_into_view_if_needed()
    p.screenshot(path=out/'invitation-reply.png')
    with p.expect_response(lambda r:'"op":"respond"' in (r.request.post_data or '')) as result:
     answer.first.tap()
    if result.value.ok:
     data=result.value.json()
     assert data['me']['streetBonds'][who]['sharedDay']>=0
     assert data['routines'][who]['label'].startswith('一起')
     assert not errors,errors
     print(who,data['me']['history'][0],flush=True)
     break
    print(result.value.text()[:120],flush=True)
  p.keyboard.press('Escape')
  p.wait_for_timeout(3500)
 else:raise AssertionError('Could not meet an inviting resident')
 b.close()
