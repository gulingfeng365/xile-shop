"""Walk through the official entry and check all 16 street bearings."""
from playwright.sync_api import sync_playwright
import os,time
from pathlib import Path
out=Path(os.getenv('ORBIT_DIR','/tmp/r70/angles'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1230,'height':850})
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
 p.goto(os.getenv('CITY_URL','http://localhost:3247')+'/life')
 p.click('[href="/city2d"]')
 p.wait_for_selector('#game[data-near=home]',timeout=9000)
 def loop(prefix):
  for n in range(17):
   if n:p.keyboard.press('c')
   p.wait_for_selector(f'#game[data-yaw="{n%16}"]',timeout=16000)
   assert not errors,errors[:3]
   if n<16:p.locator('#game').screenshot(path=out/f'{prefix}{n:02}.png',timeout=16000)
  print(prefix,'16 views',flush=True)
 loop('home')
 p.click('#mobility')
 for title in ['轨道交通','直达杏林广场']:
  p.locator('#transport').get_by_role('button',name=title,exact=True).first.click()
 p.wait_for_selector('#game:not([data-passenger])',timeout=180000)
 loop('city')
 p.set_viewport_size({'width':390,'height':844})
 p.click('#turnLeft')
 p.wait_for_selector('#game[data-yaw="15"]')
 p.screenshot(path=out/'mobile.png')
 p.click('#north')
 p.wait_for_selector('#game[data-yaw="0"]')
 assert not errors,errors
 b.close()
